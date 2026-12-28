const dayMs = 86400000;
export function orderingWindow(now) {
  const local = new Date(now.getTime() + 3 * 3600000);
  const closed = local.getUTCHours() >= 8;
  const first =
    Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) +
    (closed ? dayMs : 0);
  return {
    dates: Array.from({ length: 7 }, (_, i) =>
      new Date(first + i * dayMs).toISOString().slice(0, 10),
    ),
    closedToday: closed,
    refreshIn: first + (closed ? -3 : 5) * 3600000 - now.getTime(),
  };
}
export const schedule = (now) => orderingWindow(now).dates;
