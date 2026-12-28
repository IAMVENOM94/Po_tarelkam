import menu from "./menu.json" with { type: "json" };

export const restaurants = [
  "Столовая «Смена»",
  "Домашняя столовая",
  "Зелёная кухня",
];
export const catalog = menu.map(
  ([name, price, weight, photo, category], id) => ({
    id,
    name,
    price,
    weight,
    photo,
    category,
    restaurant: id < 12 ? 0 : id < 18 ? 1 : 2,
  }),
);
export function schedule(now) {
  const local = new Date(now.getTime() + 3 * 3600000);
  // The same-day cutoff is 10:30 in Kazan.
  if (local.getUTCHours() * 60 + local.getUTCMinutes() >= 630)
    local.setUTCDate(local.getUTCDate() + 1);
  return [0, 1, 2].map((n) =>
    new Date(local.getTime() + n * 86400000).toISOString().slice(0, 10),
  );
}
import { event, one, reject, rows } from "./database.js";
export async function view(db, user, clock) {
  const { id, role, name, company, office, restaurant, allowance } = user;
  const base = {
    member: id,
    role,
    name,
    company,
    office,
    restaurant,
    restaurants,
  };
  const fields = "id,date::text,restaurant,status";
  if (role === "staff")
    return {
      ...base,
      limit: allowance,
      catalog,
      dates: schedule(clock()),
      orders: await rows(
        db,
        `SELECT ${fields},lines,total FROM lunches WHERE company=$1 AND employee=$2 AND status!='cancelled' ORDER BY id DESC`,
        company,
        id,
      ),
    };
  if (role === "admin")
    return {
      ...base,
      people: await rows(
        db,
        "SELECT id,name,allowance FROM members WHERE company=$1 AND role='staff' AND enabled ORDER BY name",
        company,
      ),
      orders: await rows(
        db,
        `SELECT ${fields},employee,total FROM lunches WHERE company=$1 AND status!='cancelled' ORDER BY id DESC`,
        company,
      ),
    };
  if (role === "owner")
    return {
      ...base,
      orders: await rows(
        db,
        `SELECT ${fields},company,office,lines,total FROM lunches WHERE restaurant=$1 AND status!='cancelled' ORDER BY id DESC`,
        restaurant,
      ),
    };
  if (role === "kitchen")
    return {
      ...base,
      orders: await rows(
        db,
        `SELECT ${fields},(SELECT jsonb_agg(item - 'price') FROM jsonb_array_elements(lines) AS item) AS lines FROM lunches WHERE restaurant=$1 AND status IN ('cooking','ready') ORDER BY date,id`,
        restaurant,
      ),
    };
  if (role === "service")
    return {
      ...base,
      summary: await rows(
        db,
        `SELECT restaurant,date::text,status,count(*)::int AS count,sum(total)::int AS amount FROM lunches WHERE status!='cancelled' GROUP BY restaurant,date,status ORDER BY date DESC,restaurant`,
      ),
    };
  reject("Нет доступа", 403);
}
export async function create(db, user, { date, restaurant, items }, clock) {
  await db.transaction(async (tx) => {
    const person = await one(
      tx,
      "SELECT allowance FROM members WHERE id=$1 AND company=$2 AND enabled FOR UPDATE",
      user.id,
      user.company,
    );
    if (!person) reject("Нет доступа", 403);
    if (!schedule(clock()).includes(date)) reject("Приём на эту дату закрыт");
    if (new Set(items.map((x) => x.id)).size !== items.length)
      reject("Повтор блюда", 400);
    const lines = items.map(({ id, count }) => {
      const dish = catalog[id];
      if (!dish || dish.restaurant !== restaurant)
        reject("Блюдо недоступно", 400);
      return { name: dish.name, price: dish.price, count };
    });
    const total = lines.reduce((s, l) => s + l.price * l.count, 0);
    const today = await rows(
      tx,
      "SELECT total,restaurant FROM lunches WHERE employee=$1 AND date=$2 AND status!='cancelled'",
      user.id,
      date,
    );
    if (today.some((o) => o.restaurant === restaurant))
      reject("Заказ уже оформлен");
    if (total + today.reduce((s, o) => s + o.total, 0) > person.allowance)
      reject("Не хватает лимита. Доплата пока недоступна");
    const order = await one(
      tx,
      "INSERT INTO lunches(company,employee,office,date,restaurant,lines,total) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id",
      user.company,
      user.id,
      user.office,
      date,
      restaurant,
      JSON.stringify(lines),
      total,
    );
    await event(tx, user, "create", order.id);
  });
}
export async function cancel(db, user, id, clock) {
  await db.transaction(async (tx) => {
    const order = await one(
      tx,
      "SELECT date::text,status FROM lunches WHERE id=$1 AND company=$2 AND employee=$3 AND status!='cancelled' FOR UPDATE",
      id,
      user.company,
      user.id,
    );
    if (!order) reject("Заказ не найден", 404);
    if (order.status !== "new" || !schedule(clock()).includes(order.date))
      reject("Отмена недоступна");
    await rows(tx, "UPDATE lunches SET status='cancelled' WHERE id=$1", id);
    await event(tx, user, "cancel", id);
  });
}
export const steps = {
  accept: ["owner", "new", "cooking"],
  pack: ["kitchen", "cooking", "ready"],
  deliver: ["owner", "ready", "delivered"],
};
export async function advance(db, user, id, action) {
  const [role, from, to] = steps[action];
  if (role !== user.role) reject("Нет доступа", 403);
  await db.transaction(async (tx) => {
    const updated = await one(
      tx,
      "UPDATE lunches SET status=$1 WHERE id=$2 AND restaurant=$3 AND status=$4 RETURNING id",
      to,
      id,
      user.restaurant,
      from,
    );
    if (!updated) reject("Нет подходящего заказа", 404);
    await event(tx, user, action, id);
  });
}
export async function setLimit(db, user, id, value, clock) {
  await db.transaction(async (tx) => {
    const person = await one(
      tx,
      "SELECT id FROM members WHERE id=$1 AND role='staff' AND company=$2 AND enabled FOR UPDATE",
      id,
      user.company,
    );
    if (!person) reject("Сотрудник не найден", 404);
    const spent = await one(
      tx,
      "SELECT date FROM lunches WHERE employee=$1 AND date >= $2 AND status!='cancelled' GROUP BY date HAVING SUM(total)>$3",
      id,
      schedule(clock())[0],
      value,
    );
    if (spent)
      reject(
        "Сначала проверьте оформленные заказы. Их сумма выше нового лимита.",
      );
    await rows(tx, "UPDATE members SET allowance=$1 WHERE id=$2", value, id);
    await event(tx, user, "limit:" + value, id);
  });
}
