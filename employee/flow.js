export const batchKey = (o) =>
  JSON.stringify([o.restaurant, o.date, o.company, o.office]);
export const actions = {
  release: "owner",
  accept: "owner",
  prepare: "kitchen",
  pack: "kitchen",
  dispatch: "owner",
  deliver: "owner",
  receive: "staff",
  submit: "owner",
  verify: "service",
  approve: "admin",
};
export function portions(orders) {
  const result = new Map();
  for (const o of orders)
    for (const line of o.lines)
      result.set(line.name, (result.get(line.name) || 0) + line.count);
  return Array.from(result, ([name, count]) => ({ name, count }));
}
export function settlement(orders) {
  const gross = orders.reduce((s, o) => s + o.total, 0);
  const corporate = orders.reduce((s, o) => s + (o.corporate ?? o.total), 0);
  // Prices are integer rubles. Three kopecks per ruble, with no partial kopecks.
  const feeKop = gross * 3;
  return {
    gross,
    corporate,
    personal: gross - corporate,
    feeKop,
    payoutKop: gross * 100 - feeKop,
  };
}
export function transition(orders, id, action, payload = {}) {
  const target = orders.find((o) => o.id === id);
  const requireState = (
    ok,
    message = "Обновите поставку и проверьте статус",
  ) => {
    if (!ok) throw Object.assign(Error(message), { statusCode: 409 });
  };
  requireState(target);
  const all = (status) => orders.every((o) => o.status === status);
  const set = (status) => orders.forEach((o) => (o.status = status));
  for (const o of orders) o.flow ??= {};
  switch (action) {
    case "accept":
      requireState(all("new"));
      set("cooking");
      break;
    case "prepare":
      requireState(all("cooking") && orders.every((o) => !o.flow.prepared));
      orders.forEach((o) => (o.flow.prepared = true));
      break;
    case "pack":
      requireState(target.status === "cooking" && target.flow.prepared);
      requireState(
        Array.isArray(payload.counts) &&
          payload.counts.length === target.lines.length &&
          target.lines.every((l, i) => l.count === payload.counts[i]),
        "Сверьте каждую позицию пакета",
      );
      target.flow.checked = payload.counts;
      target.status = "ready";
      break;
    case "dispatch":
      requireState(
        all("ready") && orders.every((o) => !o.flow.sent && o.flow.checked),
        "Сначала соберите все пакеты",
      );
      orders.forEach((o) => (o.flow.sent = true));
      break;
    case "deliver":
      requireState(all("ready") && orders.every((o) => o.flow.sent));
      set("delivered");
      break;
    case "receive":
      requireState(target.status === "delivered" && !target.flow.received);
      target.flow.received = true;
      break;
    case "submit":
    case "verify":
    case "approve": {
      const stages = { submit: [0, 1], verify: [1, 2], approve: [2, 3] };
      const [from, to] = stages[action];
      requireState(
        all("delivered") && orders.every((o) => (o.flow.docs ?? 0) === from),
      );
      orders.forEach((o) => (o.flow.docs = to));
      break;
    }
    default:
      requireState(false);
  }
  return ["pack", "receive"].includes(action) ? [target] : orders;
}
