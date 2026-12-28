import { pickupCode } from "./operations.js";
import { daily } from "../../employee/operations.js";
import { budget, balance, checkPolicy } from "../../employee/benefits.js";
import { actions, transition } from "../../employee/flow.js";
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
import { schedule, orderingWindow } from "../../employee/schedule.js";
export { schedule };
import { event, one, reject, rows } from "./database.js";
async function account(db, company) {
  const { funded } = await one(
    db,
    "SELECT 50000+coalesce(sum(amount),0)::int AS funded FROM demo_credit WHERE company=$1",
    company,
  );
  const orders = await rows(
    db,
    "SELECT corporate,status FROM lunches WHERE company=$1 AND status!='cancelled'",
    company,
  );
  return balance(funded, orders);
}
export async function credit(db, user, { amount, ref }) {
  await db.transaction(async (tx) => {
    const added = await one(
      tx,
      "INSERT INTO demo_credit VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING amount",
      user.company,
      ref,
      amount,
    );
    if (added) await event(tx, user, "test-credit", amount);
  });
}
async function ensureCoverage(tx, id, person, clock) {
  const orders = await rows(
    tx,
    "SELECT id,date::text,corporate FROM lunches WHERE employee=$1 AND status!='cancelled' AND corporate>0",
    id,
  );
  const first = schedule(clock())[0];
  for (const order of orders) {
    if (order.date < first) continue;
    if (
      budget(
        person,
        order.date,
        orders.filter((x) => x.id !== order.id),
      ).available < order.corporate
    )
      reject(
        "Новые условия не покрывают оформленные заказы. Проверьте лимит и даты.",
      );
  }
}
export async function policy(db, user, id, body, clock) {
  checkPolicy(body);
  await db.transaction(async (tx) => {
    const saved = await one(
      tx,
      "UPDATE members SET policy=policy || $1::jsonb WHERE id=$2 AND company=$3 AND role='staff' RETURNING allowance,policy",
      JSON.stringify(body),
      id,
      user.company,
    );
    if (!saved) reject("Сотрудник не найден", 404);
    await ensureCoverage(tx, id, saved, clock);
    await event(tx, user, "policy", id);
  });
}
async function plant(db, user) {
  return (
    (
      await one(
        db,
        "SELECT restaurant FROM plant_operators WHERE company=$1 AND office=$2",
        user.company,
        user.office,
      )
    )?.restaurant ?? 0
  );
}
export async function view(db, user, clock) {
  const { id, role, name, company, office, allowance } = user;
  const restaurant = role === "staff" ? await plant(db, user) : user.restaurant;
  const base = {
    member: id,
    role,
    name,
    company,
    office,
    restaurant,
    restaurants,
  };
  const fields = "id,date::text,restaurant,status,company,office,flow,party";
  if (role === "staff" || role === "owner") {
    base.minimums = Object.fromEntries(
      (
        await rows(
          db,
          "SELECT restaurant,date::text,amount FROM thresholds WHERE ($1::integer IS NULL OR restaurant=$1)",
          restaurant,
        )
      ).map((x) => [x.date + ":" + x.restaurant, x.amount]),
    );
  }
  const window = orderingWindow(clock());
  const { dates } = window;
  base.refreshIn = window.refreshIn;
  if (role === "owner" || role === "staff")
    base.menus = Object.fromEntries(
      (
        await rows(
          db,
          "SELECT date::text,entries,revision FROM daily_menu WHERE restaurant=$1 AND date BETWEEN $2 AND $3",
          restaurant,
          dates[0],
          dates.at(-1),
        )
      ).map((m) => [m.date, m]),
    );
  const soldOut = {};
  if (role === "staff" || role === "owner") {
    for (const item of await rows(
      db,
      "SELECT date::text,dish FROM unavailable WHERE date >= $1 AND ($2::integer IS NULL OR restaurant=$2)",
      dates[0],
      restaurant,
    ))
      soldOut[item.date + ":" + item.dish] = true;
  }
  if (role === "staff") {
    base.invitations = await rows(
      db,
      `SELECT l.id,l.date::text,l.restaurant,l.recipient FROM lunches l JOIN lunch_invites i ON l.id=i.origin WHERE i.colleague=$1 AND l.company=$2 AND l.office=$3 AND l.status='new' AND l.date>=$4 AND l.restaurant=$5`,
      user.id,
      company,
      office,
      dates[0],
      restaurant,
    );
    const previous = await rows(
      db,
      "SELECT date::text,corporate FROM lunches WHERE employee=$1 AND status!='cancelled'",
      id,
    );
    const budgets = dates.map((d) => budget(user, d, previous));
    const closed = (
      await rows(
        db,
        "SELECT DISTINCT date::text,restaurant FROM lunches WHERE company=$1 AND office=$2 AND date>=$3 AND status NOT IN ('new','cancelled')",
        company,
        office,
        dates[0],
      )
    ).map((o) => o.date + ":" + o.restaurant);
    return {
      ...base,
      claims: await rows(
        db,
        "SELECT lunch,reason,state FROM claims JOIN lunches ON lunch=lunches.id WHERE employee=$1 AND company=$2",
        id,
        company,
      ),
      notices: await rows(
        db,
        "SELECT id,date::text,total-corporate AS personal FROM lunches WHERE employee=$1 AND company=$2 AND status='cancelled' ORDER BY id DESC LIMIT 10",
        id,
        company,
      ),
      budgets,
      closed,
      limit: allowance,
      catalog: catalog.filter((x) => x.restaurant === restaurant),
      operator: restaurant,
      ...window,
      soldOut,
      orders: await rows(
        db,
        `SELECT ${fields},lines,total,corporate,CASE WHEN status='delivered' AND NOT(flow ? 'received') THEN pickup END AS pickup FROM lunches WHERE company=$1 AND employee=$2 AND status!='cancelled' ORDER BY id DESC`,
        company,
        id,
      ),
    };
  }
  if (role === "admin")
    return {
      ...base,
      balance: await account(db, company),
      people: await rows(
        db,
        "SELECT id,name,allowance,policy,personnel FROM members WHERE company=$1 AND role='staff' AND enabled ORDER BY name,id",
        company,
      ),
      orders: await rows(
        db,
        `SELECT ${fields},employee,corporate AS total FROM lunches WHERE company=$1 AND status!='cancelled' ORDER BY id DESC`,
        company,
      ),
    };
  if (role === "owner")
    return {
      ...base,
      dates,
      soldOut,
      dishes: catalog.filter((d) => d.restaurant === restaurant),
      orders: await rows(
        db,
        `SELECT ${fields},lines,total,corporate FROM lunches WHERE restaurant=$1 AND status!='cancelled' ORDER BY id DESC`,
        restaurant,
      ),
    };
  if (role === "kitchen")
    return {
      ...base,
      orders: await rows(
        db,
        `SELECT ${fields},recipient,(SELECT jsonb_agg(item - 'price' ORDER BY idx) FROM jsonb_array_elements(lines) WITH ORDINALITY AS t(item,idx)) AS lines FROM lunches WHERE restaurant=$1 AND status IN ('cooking','ready') AND NOT (flow ? 'sent') ORDER BY date,id`,
        restaurant,
      ),
    };
  if (role === "service")
    return {
      ...base,
      claims: await rows(
        db,
        "SELECT lunch,reason,state,date::text,company,office,total,corporate FROM claims JOIN lunches ON lunch=lunches.id ORDER BY claims.created DESC",
      ),
      registers: await rows(
        db,
        `SELECT id,date::text,restaurant,company,office,total,corporate,flow->'docs' AS stage FROM lunches WHERE status='delivered' AND flow ? 'docs' ORDER BY id`,
      ),
      summary: await rows(
        db,
        `SELECT restaurant,date::text,status,count(*)::int AS count,sum(total)::int AS amount FROM lunches WHERE status!='cancelled' GROUP BY restaurant,date,status ORDER BY date DESC,restaurant`,
      ),
    };
  reject("Нет доступа", 403);
}
export async function availability(db, user, { id, date, hidden }, clock) {
  if (
    catalog[id]?.restaurant !== user.restaurant ||
    !schedule(clock()).includes(date)
  )
    reject("Проверьте дату и точку", 400);
  await db.transaction(async (tx) => {
    await rows(tx, "LOCK TABLE unavailable IN SHARE ROW EXCLUSIVE MODE");
    await rows(
      tx,
      hidden
        ? "INSERT INTO unavailable VALUES($1,$2,$3) ON CONFLICT DO NOTHING"
        : "DELETE FROM unavailable WHERE restaurant=$1 AND date=$2 AND dish=$3",
      user.restaurant,
      date,
      id,
    );
    await rows(
      tx,
      "INSERT INTO daily_menu(restaurant,date,entries) VALUES($1,$2,'[]') ON CONFLICT(restaurant,date) DO UPDATE SET revision=daily_menu.revision+1",
      user.restaurant,
      date,
    );
    await event(tx, user, (hidden ? "stop:" : "resume:") + date, id);
  });
}
export async function create(
  db,
  user,
  { date, restaurant, items, simulated = 0, join, revision },
  clock,
) {
  await db.transaction(async (tx) => {
    await rows(tx, "LOCK TABLE lunches IN SHARE ROW EXCLUSIVE MODE");
    const person = await one(
      tx,
      "SELECT allowance,policy FROM members WHERE id=$1 AND company=$2 AND enabled FOR UPDATE",
      user.id,
      user.company,
    );
    if (!person) reject("Нет доступа", 403);
    if (!schedule(clock()).includes(date)) reject("Приём на эту дату закрыт");
    if (restaurant !== (await plant(tx, user)))
      reject("Для площадки назначен другой оператор", 400);
    if (new Set(items.map((x) => x.id)).size !== items.length)
      reject("Повтор блюда", 400);
    await rows(tx, "LOCK TABLE unavailable IN SHARE MODE");
    const blocked = await rows(
      tx,
      "SELECT dish FROM unavailable WHERE restaurant=$1 AND date=$2",
      restaurant,
      date,
    );
    if (items.some((item) => blocked.some((x) => x.dish === item.id)))
      reject("Блюдо снято с продажи");
    if (
      await one(
        tx,
        "SELECT id FROM lunches WHERE restaurant=$1 AND date=$2 AND company=$3 AND office=$4 AND status NOT IN ('new','cancelled')",
        restaurant,
        date,
        user.company,
        user.office,
      )
    )
      reject("Приём на поставку закрыт");
    const published = await one(
      tx,
      "SELECT entries,revision FROM daily_menu WHERE date=$1 AND restaurant=$2",
      date,
      restaurant,
    );
    if (
      (revision ?? 0) !== (published?.revision ?? 0) &&
      published?.entries.length
    )
      reject("Меню изменилось. Проверьте блюда и цены заново.");
    const active = daily(catalog, published?.entries);
    const lines = items.map(({ id, count }) => {
      const dish = active[id];
      if (!dish || dish.restaurant !== restaurant)
        reject("Блюдо недоступно", 400);
      return { name: dish.name, price: dish.price, count };
    });
    const total = lines.reduce((s, l) => s + l.price * l.count, 0);
    const today = await rows(
      tx,
      "SELECT corporate AS total,restaurant FROM lunches WHERE employee=$1 AND date=$2 AND status!='cancelled'",
      user.id,
      date,
    );
    if (today.some((o) => o.restaurant === restaurant))
      reject("Заказ уже оформлен");
    const funds = budget(
      person,
      date,
      await rows(
        tx,
        "SELECT date::text,corporate FROM lunches WHERE employee=$1 AND status!='cancelled'",
        user.id,
      ),
    );
    if (funds.ended) reject("Сотрудник выведен из программы", 403);
    const corporate = Math.min(total, funds.available);
    if (corporate > (await account(tx, user.company)).free)
      reject("Недостаточно средств компании");
    if (total - corporate !== simulated)
      reject("Проверьте сумму тестовой доплаты");
    if (
      join &&
      !(await one(
        tx,
        `SELECT 1 FROM lunch_invites i JOIN lunches l ON l.id=i.origin WHERE i.colleague=$1 AND l.status='new' AND l.id=$2 AND l.date=$3 AND l.restaurant=$4 AND l.company=$5 AND l.office=$6`,
        user.id,
        join,
        date,
        restaurant,
        user.company,
        user.office,
      ))
    )
      reject("Приглашение недоступно", 403);
    const order = await one(
      tx,
      "INSERT INTO lunches(company,employee,office,date,restaurant,lines,total,corporate,recipient) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id",
      user.company,
      user.id,
      user.office,
      date,
      restaurant,
      JSON.stringify(lines),
      total,
      corporate,
      user.name,
    );
    if (join)
      await rows(tx, "UPDATE lunches SET party=$1 WHERE id=$2", join, order.id);
    await event(tx, user, "create", order.id);
  });
}
export async function cancel(db, user, id, clock) {
  await db.transaction(async (tx) => {
    await rows(tx, "LOCK TABLE lunches IN SHARE ROW EXCLUSIVE MODE");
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
    await rows(
      tx,
      "UPDATE lunches SET party=NULL WHERE party=$1 AND status='new'",
      id,
    );
    await event(tx, user, "cancel", id);
  });
}
export const steps = actions;
export async function advance(db, user, id, action, payload) {
  if (actions[action] !== user.role) reject("Нет доступа", 403);
  await db.transaction(async (tx) => {
    await rows(tx, "LOCK TABLE lunches IN SHARE ROW EXCLUSIVE MODE");
    const target = await one(
      tx,
      "SELECT company,office,restaurant,date::text,employee,status FROM lunches WHERE id=$1 AND status<>$2",
      id,
      "cancelled",
    );
    if (
      !target ||
      (["owner", "kitchen"].includes(user.role) &&
        target.restaurant !== user.restaurant) ||
      (user.role === "admin" && target.company !== user.company) ||
      (user.role === "staff" && target.employee !== user.id)
    )
      reject("Заказ не найден", 404);
    const batch = await rows(
      tx,
      "SELECT id,status,lines,flow,total FROM lunches WHERE company=$1 AND office=$2 AND restaurant=$3 AND date=$4 AND status!='cancelled' ORDER BY id FOR UPDATE",
      target.company,
      target.office,
      target.restaurant,
      target.date,
    );
    const minimum =
      (
        await one(
          tx,
          "SELECT amount FROM thresholds WHERE date=$1 AND restaurant=$2",
          target.date,
          target.restaurant,
        )
      )?.amount ?? 0;
    if (action === "accept" && batch.reduce((s, x) => s + x.total, 0) < minimum)
      reject("Не достигнут минимум поставки");
    if (action === "release") {
      if (
        !batch.every((x) => x.status === "new") ||
        batch.reduce((s, x) => s + x.total, 0) >= minimum
      )
        reject("Отмена по недобору недоступна");
      for (const item of batch) {
        await rows(
          tx,
          "UPDATE lunches SET status='cancelled' WHERE id=$1",
          item.id,
        );
        await event(tx, user, "release", item.id);
      }
      return;
    }
    const changed = transition(batch, id, action, payload);
    for (const o of changed) {
      await rows(
        tx,
        "UPDATE lunches SET status=$1,flow=$2 WHERE id=$3",
        o.status,
        JSON.stringify(o.flow),
        o.id,
      );
      if (action === "deliver")
        await rows(
          tx,
          "UPDATE lunches SET pickup=$1 WHERE id=$2",
          pickupCode(),
          o.id,
        );
      await event(tx, user, action, o.id);
    }
  });
}
export async function setLimit(db, user, id, value, clock) {
  await db.transaction(async (tx) => {
    const person = await one(
      tx,
      "SELECT policy FROM members WHERE id=$1 AND role='staff' AND company=$2 AND enabled FOR UPDATE",
      id,
      user.company,
    );
    if (!person) reject("Сотрудник не найден", 404);
    await ensureCoverage(tx, id, { ...person, allowance: value }, clock);
    await rows(tx, "UPDATE members SET allowance=$1 WHERE id=$2", value, id);
    await event(tx, user, "limit:" + value, id);
  });
}
export async function invite(db, user, id, login, clock) {
  await db.transaction(async (tx) => {
    await rows(tx, "LOCK TABLE lunches IN SHARE ROW EXCLUSIVE MODE");
    const order = await one(
      tx,
      "SELECT date::text,party FROM lunches WHERE id=$1 AND employee=$2 AND status='new' FOR UPDATE",
      id,
      user.id,
    );
    if (
      !order ||
      !schedule(clock()).includes(order.date) ||
      (order.party && order.party !== id)
    )
      reject("Приглашение недоступно");
    const other = await one(
      tx,
      "SELECT id FROM members WHERE company=$1 AND office=$2 AND role='staff' AND enabled AND login=$3 AND id<>$4",
      user.company,
      user.office,
      login,
      user.id,
    );
    if (!other) reject("Коллега не найден на площадке", 404);
    await rows(
      tx,
      "INSERT INTO lunch_invites VALUES($1,$2) ON CONFLICT DO NOTHING",
      id,
      other.id,
    );
    await rows(tx, "UPDATE lunches SET party=id WHERE id=$1", id);
    await event(tx, user, "invite", id);
  });
}
export async function minimum(db, user, body, clock) {
  if (!schedule(clock()).includes(body.date)) reject("Проверьте дату", 400);
  await db.transaction(async (tx) => {
    await rows(tx, "LOCK TABLE lunches IN SHARE ROW EXCLUSIVE MODE");
    if (
      await one(
        tx,
        "SELECT id FROM lunches WHERE date=$1 AND restaurant=$2 AND status!='cancelled'",
        body.date,
        user.restaurant,
      )
    )
      reject("Изменение минимума доступно до первого заказа");
    await rows(
      tx,
      "INSERT INTO thresholds VALUES($1,$2,$3) ON CONFLICT(restaurant,date) DO UPDATE SET amount=excluded.amount",
      user.restaurant,
      body.date,
      body.amount,
    );
    await event(tx, user, "minimum:" + body.date, body.amount);
  });
}

export async function roster(db, user, body, clock) {
  await db
    .transaction(async (tx) => {
      if (body.personnel !== undefined) {
        const changed = await one(
          tx,
          "UPDATE members SET personnel=$1 WHERE company=$2 AND role='staff' AND enabled AND id=$3 RETURNING id",
          body.personnel || null,
          user.company,
          body.id,
        );
        if (!changed) reject("Нет доступа", 403);
        await event(tx, user, "personnel", body.id);
        return;
      }
      for (const id of [...body.ids].sort((a, b) => a - b)) {
        const person = await one(
          tx,
          "SELECT policy FROM members WHERE company=$1 AND role='staff' AND enabled AND id=$2 FOR UPDATE",
          user.company,
          id,
        );
        if (!person) reject("Нет доступа", 403);
        const next = {
          shifts: [],
          ...person.policy,
          mode: body.mode,
          group: body.group.trim(),
          holidays: body.holidays,
          workdays: body.workdays,
        };
        checkPolicy(next);
        await ensureCoverage(
          tx,
          id,
          { policy: next, allowance: body.amount },
          clock,
        );
        await rows(
          tx,
          "UPDATE members SET policy=$1, allowance=$2 WHERE id=$3",
          JSON.stringify(next),
          body.amount,
          id,
        );
        await event(tx, user, "roster", id);
      }
    })
    .catch((e) => {
      if (e.code === "23505") reject("Табельный номер уже занят");
      throw e;
    });
}
export async function claim(db, user, id, body) {
  await db.transaction(async (tx) => {
    if (user.role === "staff") {
      const lunch = await one(
        tx,
        "SELECT id FROM lunches WHERE id=$1 AND employee=$2 AND company=$3 AND status='delivered' FOR UPDATE",
        id,
        user.id,
        user.company,
      );
      if (!lunch) reject("Доставленный заказ не найден", 404);
      if (
        !(await one(
          tx,
          "INSERT INTO claims(lunch,reason) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING lunch",
          id,
          body.reason,
        ))
      )
        reject("Обращение уже зарегистрировано");
      await event(tx, user, "claim", id);
    } else if (user.role === "service") {
      if (
        !(await one(
          tx,
          "UPDATE claims SET state=$1,resolved=now() WHERE lunch=$2 AND state='pending' RETURNING lunch",
          body.state,
          id,
        ))
      )
        reject("Нет открытого обращения");
      await event(tx, user, "claim:" + body.state, id);
    } else reject("Нет доступа", 403);
  });
}
