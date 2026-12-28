import test from "node:test";
import assert from "node:assert/strict";
import { build } from "../backend/pilot/server.js";

const draft = {
  date: "2026-12-28",
  restaurant: 0,
  items: [{ id: 0, count: 1 }],
};
import { database, rows } from "../backend/pilot/database.js";
import { seed, profiles } from "../backend/pilot/seed.js";
import { before, after, beforeEach } from "node:test";
let now, db, app, passwords;
const cookies = {};
const start = () => new Date("2026-12-28T07:29:59Z");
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
    headers: { "x-plates": "1", cookie: cookies[key] || "" },
  });
const login = (login, password) => call("", "/api/login", { login, password });
before(async () => {
  now = start();
  db = await database({ url: process.env.PLATES_TEMP_TEST_URL });
  if (
    (await rows(db, "SELECT 1 FROM members LIMIT 1")).length ||
    (await rows(db, "SELECT 1 FROM lunches LIMIT 1")).length
  )
    throw Error("Use an empty disposable test database");
  passwords = await seed(db, [
    ...profiles,
    ["other", "Тест", "staff", "Вектор", null],
    ["peer", "Тест", "staff", "Маяк", null],
    ["foreign", "Тест", "owner", null, 1],
  ]);
  app = await build({ db, clock: () => now });
  for (const [key, name] of Object.entries({
    a: "staff",
    b: "other",
    c: "peer",
    d: "admin",
    o: "owner",
    k: "kitchen",
    s: "service",
    f: "foreign",
  })) {
    const r = await login(name, passwords[name]);
    assert.equal(r.statusCode, 200, r.body);
    cookies[key] = r.headers["set-cookie"].split(";")[0];
  }
});
after(async () => {
  if (app) await app.close();
  else if (db) await db.close();
});
beforeEach(async () => {
  now = start();
  await rows(
    db,
    `DELETE FROM lunches WHERE employee IN (SELECT id FROM members WHERE login IN ('staff','peer','other'))`,
  );
});
function fixture() {
  const post = (payload = draft) => call("a", "/api/orders", payload);
  const cancel = (key, id) =>
    call(key, "/api/orders/" + id, undefined, "DELETE");
  return { app, call, post, cancel, time: (s) => (now = new Date(s)) };
}
test("Only active staff credentials, no legacy snapshot API", async (t) => {
  const { call, time } = fixture(t);
  for (const key of ["", "e"]) assert.equal((await call(key)).statusCode, 401);
  assert.equal((await call("d", "/api/orders", draft)).statusCode, 403);
  for (const path of [
    "/api/demo",
    "/sync.js",
    "/.local/access.txt",
    "/backend/server.js",
  ])
    assert.equal((await call("a", path)).statusCode, 404);
  time("2026-12-28T16:30:00Z");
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
test("Admin scope, restaurant transitions, kitchen privacy and aggregate reporting", async () => {
  const { post, cancel } = fixture();
  const id = (await post()).json().orders[0].id;
  const step = (key, action) =>
    call(key, "/api/orders/" + id + "/" + action, undefined, "POST");
  const me = async (key) => (await call(key)).json();
  const admin = await me("d");
  assert.equal(admin.people.length, 2);
  const staff = admin.people.find((p) => p.name === "Анна Смирнова");
  const limit = (key, id, value) =>
    call(key, "/api/members/" + id + "/limit", { value }, "PUT");
  assert.equal((await limit("a", staff.id, 500)).statusCode, 403);
  assert.equal(
    (
      await limit(
        "d",
        (await rows(db, "SELECT id FROM members WHERE login='other'"))[0].id,
        500,
      )
    ).statusCode,
    404,
  );
  assert.equal((await limit("d", staff.id, 100)).statusCode, 409);
  assert.equal((await limit("d", staff.id, 450)).statusCode, 200);
  assert.equal((await me("a")).limit, 450);
  await limit("d", staff.id, 400);
  assert.deepEqual((await me("f")).orders, []);
  assert.equal((await step("f", "accept")).statusCode, 404);
  assert.equal((await step("o", "deliver")).statusCode, 404);
  assert.equal((await step("k", "accept")).statusCode, 403);
  assert.equal((await step("o", "accept")).statusCode, 200);
  assert.equal((await cancel("a", id)).statusCode, 409);
  const ticket = (await me("k")).orders[0];
  assert.deepEqual(Object.keys(ticket).sort(), [
    "date",
    "id",
    "lines",
    "restaurant",
    "status",
  ]);
  assert.equal(ticket.lines[0].price, undefined);
  assert.equal((await step("k", "pack")).statusCode, 200);
  assert.equal((await step("o", "deliver")).statusCode, 200);
  assert.equal((await me("a")).orders[0].status, "delivered");
  assert.equal((await me("s")).summary[0].amount, 230);
  assert.equal((await me("s")).orders, undefined);
});
test("Session cookie, logout, login limits and cross-origin checks", async () => {
  assert.equal(
    (
      await app.inject({
        url: "/api/me",
        headers: { cookie: cookies.a, "x-plates-member": "99999" },
      })
    ).statusCode,
    401,
  );
  assert.equal((await login("staff", "wrong")).statusCode, 401);
  const r = await login("staff", passwords.staff);
  assert.match(r.headers["set-cookie"], /HttpOnly/);
  assert.match(r.headers["set-cookie"], /SameSite=Strict/);
  assert.equal(
    (
      await app.inject({
        url: "/api/me",
        headers: { cookie: cookies.a, origin: "https://example.org" },
      })
    ).statusCode,
    403,
  );
  assert.equal(
    (
      await app.inject({
        url: "/api/logout",
        method: "POST",
        headers: { cookie: cookies.a },
      })
    ).statusCode,
    403,
  );
  await call("a", "/api/logout", undefined, "POST");
  assert.equal((await call("a")).statusCode, 401);
  assert.equal((await login("staff", "wrong")).statusCode, 429);
});
