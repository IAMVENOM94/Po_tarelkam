import { DatabaseSync } from "node:sqlite";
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
function reject(message, statusCode = 409) {
  throw Object.assign(new Error(message), { statusCode });
}
export function store(file) {
  const db = new DatabaseSync(file);
  db.exec(`CREATE TABLE IF NOT EXISTS orders(
 id INTEGER PRIMARY KEY,company TEXT NOT NULL,employee TEXT NOT NULL,
 date TEXT NOT NULL,restaurant INTEGER NOT NULL,lines TEXT NOT NULL,
 total INTEGER NOT NULL CHECK(total>0),created TEXT NOT NULL,cancelled TEXT);
 CREATE UNIQUE INDEX IF NOT EXISTS active_order ON orders(company,employee,date,restaurant) WHERE cancelled IS NULL;`);
  const list = db.prepare(
    "SELECT id,date,restaurant,total,lines FROM orders WHERE company=? AND employee=? AND cancelled IS NULL ORDER BY id DESC",
  );
  const insert = db.prepare(
    "INSERT INTO orders(company,employee,date,restaurant,lines,total,created) VALUES(?,?,?,?,?,?,?)",
  );
  const cancel = db.prepare(
    "UPDATE orders SET cancelled=? WHERE company=? AND employee=? AND id=? AND cancelled IS NULL",
  );
  function own(user) {
    return list
      .all(user.company, user.id)
      .map((o) => ({ ...o, lines: JSON.parse(o.lines) }));
  }
  function transaction(fn) {
    db.exec("BEGIN IMMEDIATE");
    try {
      fn();
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  return {
    own,
    close: () => db.close(),
    create(user, { date, restaurant, items }, now) {
      transaction(() => {
        if (!schedule(now).includes(date)) reject("Приём на эту дату закрыт");
        if (new Set(items.map((x) => x.id)).size !== items.length)
          reject("Повтор блюда", 400);
        const lines = items.map(({ id, count }) => {
          const dish = catalog[id];
          if (!dish || dish.restaurant !== restaurant)
            reject("Блюдо недоступно", 400);
          return { name: dish.name, price: dish.price, count };
        });
        const total = lines.reduce((s, l) => s + l.price * l.count, 0);
        const today = own(user).filter((o) => o.date === date);
        if (today.some((o) => o.restaurant === restaurant))
          reject("Заказ в этой столовой уже оформлен");
        if (total + today.reduce((s, o) => s + o.total, 0) > user.limit)
          reject("Не хватает лимита. Доплата пока недоступна");
        insert.run(
          user.company,
          user.id,
          date,
          restaurant,
          JSON.stringify(lines),
          total,
          now.toISOString(),
        );
      });
    },
    cancel(user, id, now) {
      transaction(() => {
        const order = own(user).find((o) => o.id === id);
        if (!order) reject("Заказ не найден", 404);
        if (!schedule(now).includes(order.date)) reject("Время отмены истекло");
        cancel.run(now.toISOString(), user.company, user.id, id);
      });
    },
  };
}
