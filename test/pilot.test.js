import test from "node:test";
import assert from "node:assert/strict";
import { build } from "../backend/pilot/server.js";

const draft = {
  date: "2026-12-28",
  restaurant: 0,
  items: [{ id: 0, count: 1 }],
};
function fixture(t) {
  let now = new Date("2026-12-28T07:29:59Z");
  const accounts = new Map();
  for (const [key, company, id, role] of [
    ["a", "one", "1", "staff"],
    ["b", "two", "1", "staff"],
    ["c", "one", "2", "staff"],
    ["d", "one", "1", "admin"],
  ]) {
    accounts.set(key.repeat(64), {
      id,
      role,
      company,
      name: "Тест",
      limit: 400,
      expires: now.getTime() + 3600000,
    });
  }
  const app = build({ accounts, clock: () => now });
  t.after(() => app.close());
  const call = (
    key = "a",
    url = "/api/me",
    payload,
    method = payload ? "POST" : "GET",
  ) =>
    app.inject({
      method,
      url,
      payload,
      headers: key ? { authorization: "Bearer " + key.repeat(64) } : {},
    });
  const post = (payload = draft) => call("a", "/api/orders", payload);
  const cancel = (key, id) =>
    call(key, "/api/orders/" + id, undefined, "DELETE");
  return { app, call, post, cancel, time: (s) => (now = new Date(s)) };
}
test("Only active staff credentials, no legacy snapshot API", async (t) => {
  const { call, time } = fixture(t);
  for (const key of ["", "e"]) assert.equal((await call(key)).statusCode, 401);
  assert.equal((await call("d")).statusCode, 403);
  for (const path of [
    "/api/demo",
    "/sync.js",
    "/.local/access.txt",
    "/backend/server.js",
  ])
    assert.equal((await call("a", path)).statusCode, 404);
  time("2026-12-28T08:30:00Z");
  assert.equal((await call()).statusCode, 401);
});
test("Own orders are scoped by company and employee, including cancellation", async (t) => {
  const { call, post, cancel } = fixture(t);
  const order = (await post()).json().orders[0];
  assert.equal(order.total, 230);
  for (const key of ["b", "c"]) {
    assert.deepEqual(
      (await call(key, "/api/me?company=one&employee=1&role=admin")).json()
        .orders,
      [],
    );
    assert.equal((await cancel(key, order.id)).statusCode, 404);
  }
  assert.equal((await call()).json().orders.length, 1);
  assert.deepEqual((await cancel("a", order.id)).json().orders, []);
  assert.equal((await post()).statusCode, 200);
});
test("Reject client prices, extra fields, duplicate items and wrong restaurant", async (t) => {
  const { post } = fixture(t);
  for (const fields of [
    { total: 0 },
    { company: "two" },
    { limit: 1000 },
    { restaurant: 1 },
    { items: [...draft.items, ...draft.items] },
    { items: [{ id: 0, count: 1, price: 0 }] },
    { items: [{ id: 1, count: -1 }] },
  ]) {
    assert.equal((await post({ ...draft, ...fields })).statusCode, 400);
  }
});
test("Daily cap across restaurants and single active order per location", async (t) => {
  const { post } = fixture(t);
  const results = await Promise.all([
    post(),
    post({ restaurant: 2, date: draft.date, items: [{ id: 18, count: 1 }] }),
  ]);
  assert.deepEqual(results.map((r) => r.statusCode).sort(), [200, 409]);
  const cheap = { ...draft, restaurant: 1, items: [{ id: 15, count: 1 }] };
  assert.equal((await post(cheap)).statusCode, 200);
  assert.equal((await post(cheap)).statusCode, 409);
});
test("Kazan cutoff closes both creation and cancellation", async (t) => {
  const { post, cancel, time } = fixture(t);
  const id = (await post()).json().orders[0].id;
  time("2026-12-28T07:30:00Z");
  assert.equal((await cancel("a", id)).statusCode, 409);
  assert.equal(
    (await post({ ...draft, restaurant: 1, items: [{ id: 15, count: 1 }] }))
      .statusCode,
    409,
  );
  assert.equal((await post({ ...draft, date: "2026-12-29" })).statusCode, 200);
});
