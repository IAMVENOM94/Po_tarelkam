import { rows, one, event, reject } from "./database.js";
import { schedule } from "../../employee/schedule.js";
import { dueBatches, issue, checkMenu } from "../../employee/operations.js";
import { randomBytes } from "node:crypto";
export const pickupCode = () => randomBytes(8).toString("hex").toUpperCase();
export async function publishMenu(db, user, days, catalog, clock) {
  await db.transaction(async (tx) => {
    await rows(tx, "LOCK TABLE lunches IN SHARE ROW EXCLUSIVE MODE");
    await rows(tx, "LOCK TABLE unavailable IN SHARE ROW EXCLUSIVE MODE");
    const open = schedule(clock());
    for (const { date, entries, revision } of days) {
      if (!open.includes(date)) reject("Приём на дату закрыт");
      try {
        checkMenu(
          entries,
          catalog.filter((d) => d.restaurant === user.restaurant),
        );
      } catch (e) {
        reject(e.message, 400);
      }
      const prev = await one(
        tx,
        "SELECT * FROM daily_menu WHERE restaurant=$1 AND date=$2",
        user.restaurant,
        date,
      );
      if ((prev?.revision ?? 0) !== revision)
        reject("Меню изменилось. Обновите список.");
      const next = new Map((prev?.entries || []).map((d) => [d.id, d]));
      for (const { hidden, ...dish } of entries) {
        next.set(dish.id, dish);
        await rows(
          tx,
          hidden
            ? "INSERT INTO unavailable VALUES($1,$2,$3) ON CONFLICT DO NOTHING"
            : "DELETE FROM unavailable WHERE restaurant=$1 AND date=$2 AND dish=$3",
          user.restaurant,
          date,
          dish.id,
        );
      }
      await rows(
        tx,
        "INSERT INTO daily_menu(restaurant,date,entries) VALUES($1,$2,$3) ON CONFLICT(restaurant,date) DO UPDATE SET entries=excluded.entries,revision=daily_menu.revision+1",
        user.restaurant,
        date,
        JSON.stringify([...next.values()]),
      );
      await event(tx, user, "menu:" + date, user.restaurant);
    }
  });
}
export async function sweep(db, now) {
  const first = schedule(now)[0];
  if (
    !(await one(
      db,
      "SELECT 1 FROM lunches WHERE status='new' AND date<$1 LIMIT 1",
      first,
    ))
  )
    return 0;
  return db.transaction(async (tx) => {
    await rows(tx, "LOCK TABLE lunches IN SHARE ROW EXCLUSIVE MODE");
    const pending = await rows(
      tx,
      "SELECT l.id,l.date::text,l.restaurant,l.company,l.office,l.status,l.flow,l.total,t.amount FROM lunches l LEFT JOIN thresholds t USING(date,restaurant) WHERE l.status='new' AND l.date<$1",
      first,
    );
    const moved = dueBatches(
      pending,
      Object.fromEntries(
        pending.map((o) => [o.date + ":" + o.restaurant, o.amount]),
      ),
      first,
    );
    for (const o of moved) {
      await rows(
        tx,
        "UPDATE lunches SET status='cooking',flow=$1 WHERE id=$2",
        JSON.stringify(o.flow),
        o.id,
      );
      await rows(
        tx,
        "INSERT INTO kitchen_handoffs(lunch,transferred) VALUES($1,$2)",
        o.id,
        now.toISOString(),
      );
    }
    return moved.length;
  });
}
export async function handout(db, user, id, code, clock) {
  await db.transaction(async (tx) => {
    await rows(tx, "LOCK TABLE lunches IN SHARE ROW EXCLUSIVE MODE");
    const order = await one(
      tx,
      "SELECT status,flow,pickup FROM lunches WHERE restaurant=$1 AND id=$2 FOR UPDATE",
      user.restaurant,
      id,
    );
    if (!order) reject("Заказ не найден", 404);
    try {
      issue(order, code, clock());
    } catch (e) {
      reject(e.message);
    }
    await rows(
      tx,
      "UPDATE lunches SET flow=$1,pickup=$2 WHERE id=$3",
      JSON.stringify(order.flow),
      code ? null : order.pickup,
      id,
    );
    await event(tx, user, code ? "issued" : "missed", id);
  });
}
