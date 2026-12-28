import { batchKey, transition } from "./flow.js";
export function daily(base, entries = []) {
  return base.map((d) => {
    const row = entries.find((x) => x.id === d.id);
    return row
      ? { ...d, ...row, photo: row.name === d.name ? d.photo : null }
      : d;
  });
}
export function checkMenu(entries, base) {
  const ids = new Set();
  if (!entries.length || entries.length > base.length)
    throw Error("Проверьте число позиций");
  for (const v of entries) {
    if (
      ids.has(v.id) ||
      !base.some((d) => d.id === v.id) ||
      !v.name.trim() ||
      v.name.length > 80 ||
      !v.weight.trim() ||
      v.weight.length > 24 ||
      !Number.isInteger(v.price) ||
      v.price < 1 ||
      v.price > 10000 ||
      !Number.isInteger(v.category) ||
      v.category < 1 ||
      v.category > 6 ||
      typeof v.hidden !== "boolean"
    )
      throw Error("Проверьте позицию №" + v.id);
    ids.add(v.id);
  }
}
export function dueBatches(orders, minimums, first) {
  const batches = new Map();
  for (const o of orders) {
    if (o.date >= first || o.status !== "new") continue;
    const key = batchKey(o);
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(o);
  }
  const moved = [];
  for (const list of batches.values()) {
    const firstOrder = list[0];
    if (
      list.reduce((s, x) => s + x.total, 0) <
      (minimums[firstOrder.date + ":" + firstOrder.restaurant] || 0)
    )
      continue;
    transition(list, firstOrder.id, "accept");
    for (const o of list) {
      o.flow.automatic = true;
      moved.push(o);
    }
  }
  return moved;
}
export function issue(order, code, now) {
  if (order.status !== "delivered" || order.flow.received)
    throw Error("Заказ не ожидает выдачи");
  if (!code) {
    if (order.flow.missed) throw Error("Уже отмечено");
    order.flow.missed = now.toISOString();
  } else {
    if (!order.pickup || code !== order.pickup)
      throw Error("Код не подходит к этому заказу");
    delete order.flow.missed;
    order.flow.received = true;
    order.flow.issued = now.toISOString();
  }
}
