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
const start = () => new Date("2026-12-28T04:59:59Z");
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
test("One assigned kitchen, one order per date, seven available days", async () => {
  const { post } = fixture();
  const me = (await call("a")).json();
  assert.equal(me.operator, 0);
  assert.equal(me.dates.length, 7);
  assert.ok(me.catalog.length && me.catalog.every((x) => x.restaurant === 0));
  assert.equal(
    (await post({ ...draft, restaurant: 1, items: [{ id: 15, count: 1 }] }))
      .statusCode,
    400,
  );
  const results = await Promise.all([post(), post()]);
  assert.deepEqual(results.map((r) => r.statusCode).sort(), [200, 409]);
  assert.equal((await post({ ...draft, date: me.dates[6] })).statusCode, 200);
  assert.equal((await post({ ...draft, date: "2027-01-04" })).statusCode, 409);
});
test("Kazan cutoff closes both creation and cancellation", async (t) => {
  const { post, cancel, time } = fixture(t);
  const id = (await post()).json().orders[0].id;
  time("2026-12-28T05:00:00Z");
  assert.equal((await cancel("a", id)).statusCode, 409);
  assert.equal((await call("c", "/api/orders", draft)).statusCode, 409);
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
  assert.equal((await step("o", "deliver")).statusCode, 409);
  assert.equal((await step("k", "accept")).statusCode, 403);
  assert.equal((await step("o", "accept")).statusCode, 200);
  assert.equal((await cancel("a", id)).statusCode, 409);
  const ticket = (await me("k")).orders[0];
  assert.equal(ticket.recipient, "Анна Смирнова");
  assert.equal(ticket.total, undefined);
  assert.equal(ticket.lines[0].price, undefined);
  assert.equal((await step("k", "prepare")).statusCode, 200);
  assert.equal((await step("k", "pack")).statusCode, 409);
  assert.equal(
    (await call("k", "/api/orders/" + id + "/pack", { counts: [1] }))
      .statusCode,
    200,
  );
  assert.equal((await step("o", "dispatch")).statusCode, 200);
  assert.equal((await step("o", "deliver")).statusCode, 200);
  assert.equal((await me("a")).orders[0].status, "delivered");
  assert.equal((await me("s")).summary[0].amount, 230);
  assert.equal((await me("s")).orders, undefined);
});
test("Delivery is frozen, complete and settled once, restricted to its site", async () => {
  const send = (key, path, body) => call(key, "/api/" + path, body, "POST");
  const toggle = (key, hidden) =>
    call(key, "/api/availability", { date: draft.date, id: 0, hidden }, "PUT");
  assert.equal((await toggle("f", true)).statusCode, 400);
  assert.equal((await toggle("o", true)).statusCode, 200);
  assert.equal((await send("a", "orders", draft)).statusCode, 409);
  await toggle("o", false);
  const big = {
    ...draft,
    items: [
      { id: 1, count: 1 },
      { id: 2, count: 1 },
    ],
    simulated: 50,
  };
  const order = (await send("a", "orders", big)).json().orders[0];
  assert.equal(order.corporate, 400);
  const peer = (await send("c", "orders", draft)).json().orders[0];
  const step = (key, action, body, id = order.id) =>
    send(key, "orders/" + id + "/" + action, body);
  await step("o", "accept");
  assert.equal((await send("b", "orders", draft)).statusCode, 200);
  assert.equal((await step("k", "pack", { counts: [1, 1] })).statusCode, 409);
  const tickets = (await step("k", "prepare")).json().orders;
  assert.equal(tickets.length, 2);
  assert.equal((await step("k", "pack", { counts: [1, 2] })).statusCode, 409);
  await step("k", "pack", { counts: [1, 1] });
  assert.equal((await step("o", "dispatch")).statusCode, 409);
  await step("k", "pack", { counts: [1] }, peer.id);
  await step("o", "dispatch");
  await step("o", "deliver");
  assert.equal((await step("c", "receive")).statusCode, 404);
  const reason = { reason: "wrong" };
  assert.equal((await step("c", "claim", reason)).statusCode, 404);
  assert.equal((await step("a", "claim", reason)).statusCode, 200);
  assert.equal((await step("a", "claim", reason)).statusCode, 409);
  assert.equal(
    (await step("d", "resolve", { state: "accepted" })).statusCode,
    403,
  );
  assert.equal(
    (await step("s", "resolve", { state: "accepted" })).statusCode,
    200,
  );
  assert.equal(
    (await step("s", "resolve", { state: "declined" })).statusCode,
    409,
  );
  assert.equal((await call("a")).json().claims[0].state, "accepted");
  assert.equal((await call("c")).json().claims.length, 0);
  assert.equal((await step("a", "receive")).statusCode, 404);
  const code = (await call("a")).json().orders[0].pickup;
  assert.match(code, /^[A-F0-9]{16}$/);
  assert.equal((await call("o")).json().orders[0].pickup, undefined);
  assert.equal((await step("a", "issue", { code })).statusCode, 403);
  assert.equal((await step("f", "issue", { code })).statusCode, 404);
  assert.equal((await step("o", "issue", { code }, peer.id)).statusCode, 409);
  assert.equal((await step("o", "missed", {})).statusCode, 200);
  assert.ok((await call("a")).json().orders[0].flow.missed);
  assert.equal((await step("o", "issue", { code })).statusCode, 200);
  assert.equal((await step("o", "issue", { code })).statusCode, 409);
  const collected = (await call("a")).json().orders[0];
  assert.equal(collected.flow.received, true);
  assert.equal(collected.flow.missed, undefined);
  assert.equal(collected.pickup, null);
  assert.equal((await step("s", "verify")).statusCode, 409);
  assert.equal((await step("o", "submit")).statusCode, 200);
  const verified = (await step("s", "verify")).json();
  assert.equal(verified.registers.length, 2);
  const { settlement } = await import("../employee/flow.js");
  assert.deepEqual(
    settlement([verified.registers.find((x) => x.id === order.id)]),
    {
      gross: 450,
      personal: 50,
      corporate: 400,
      feeKop: 1350,
      payoutKop: 43650,
    },
  );
  assert.equal((await step("d", "approve")).statusCode, 200);
  assert.equal((await step("d", "approve")).statusCode, 409);
  assert.equal((await step("s", "payout")).statusCode, 404);
});
test("Invitation scope and minimum for one delivery", async () => {
  const date = "2026-12-30",
    value = { ...draft, date };
  const min = () => call("o", "/api/minimum", { date, amount: 5000 }, "PUT");
  assert.equal((await min()).statusCode, 200);
  const id = (await call("a", "/api/orders", value)).json().orders[0].id;
  const path = "/api/orders/" + id + "/";
  assert.equal((await min()).statusCode, 409);
  assert.equal(
    (await call("a", path + "invite", { login: "peer" })).statusCode,
    200,
  );
  assert.equal(
    (await call("b", "/api/orders", { ...value, join: id })).statusCode,
    403,
  );
  const peer = await call("c", "/api/orders", { ...value, join: id });
  assert.equal(peer.statusCode, 200, peer.body);
  assert.equal(peer.json().orders[0].party, id);
  assert.equal(
    (await call("o", path + "accept", undefined, "POST")).statusCode,
    409,
  );
  assert.equal(
    (await call("o", path + "release", undefined, "POST")).statusCode,
    200,
  );
  assert.equal((await call("c")).json().orders.length, 0);
  assert.equal((await call("c")).json().notices.length, 1);
});

test("08:00 handoff recovers once, skips short and future batches", async () => {
  const { sweep } = await import("../backend/pilot/operations.js");
  const { post } = fixture();
  const placed = await post();
  const id = placed.json().orders[0].id;
  await post({ ...draft, date: "2026-12-29" });
  await post({ ...draft, date: "2026-12-30" });
  assert.equal(await sweep(db, now), 0);
  now = new Date("2026-12-28T05:00:00Z");
  const kitchen = (await call("k")).json();
  assert.deepEqual(
    kitchen.orders.map((o) => o.id),
    [id],
  );
  assert.equal(kitchen.orders[0].flow.automatic, true);
  assert.equal(await sweep(db, now), 0);
  assert.equal(await sweep(db, new Date("2026-12-30T06:00:00Z")), 1);
  assert.equal((await rows(db, "SELECT * FROM kitchen_handoffs")).length, 2);
});
test("Menu publishing is atomic, scoped and preserves previous order lines", async () => {
  const date = "2027-01-02";
  const entry = {
    id: 0,
    name: "Уха",
    category: 2,
    price: 250,
    weight: "220 г",
    hidden: false,
  };
  const day = { date, revision: 0, entries: [entry] };
  const put = (key, days) => call(key, "/api/menu", { days }, "PUT");
  assert.equal((await put("a", [day])).statusCode, 403);
  assert.equal((await put("f", [day])).statusCode, 400);
  assert.equal(
    (await put("o", [day, { ...day, date: "2027-02-01" }])).statusCode,
    409,
  );
  assert.equal((await put("o", [day])).statusCode, 200);
  assert.equal((await put("o", [day])).statusCode, 409);
  const { post } = fixture();
  assert.equal((await post({ ...draft, date })).statusCode, 409);
  const saved = await post({ ...draft, date, revision: 1 });
  assert.equal(saved.statusCode, 200, saved.body);
  assert.equal(saved.json().orders[0].total, 250);
  await put("o", [
    { ...day, revision: 1, entries: [{ ...entry, price: 270 }] },
  ]);
  assert.equal((await call("a")).json().orders[0].lines[0].price, 250);
  const another = await post();
  assert.equal(
    another.json().orders.find((x) => x.date === draft.date).total,
    230,
  );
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
test("Policy periods, company reserve and replay-safe test credit", async () => {
  const { budget } = await import("../employee/benefits.js");
  const person = { allowance: 500, policy: { mode: "week" } };
  assert.equal(
    budget(person, "2026-12-29", [{ date: "2026-12-28", corporate: 400 }])
      .available,
    100,
  );
  const get = async () => (await call("d")).json();
  const id = (await get()).people.find((x) => x.name === "Тест").id;
  const policy = {
    mode: "daily",
    from: draft.date,
    until: draft.date,
    end: "",
    shifts: [],
  };
  const change = (body) =>
    call("d", "/api/members/" + id + "/policy", body, "PUT");
  assert.equal((await change(policy)).statusCode, 200);
  assert.equal((await call("c", "/api/orders", draft)).statusCode, 409);
  assert.equal(
    (await change({ ...policy, from: "", until: "" })).statusCode,
    200,
  );
  const start = (await get()).balance.free;
  for (let i = 0; i < 2; i++)
    assert.equal(
      (
        await call("d", "/api/credits", {
          ref: "test-123456789012345",
          amount: 100,
        })
      ).statusCode,
      200,
    );
  assert.equal((await get()).balance.free, start + 100);
  assert.equal((await call("c", "/api/orders", draft)).statusCode, 200);
  assert.equal((await get()).balance.reserved, 230);
  assert.equal((await get()).balance.free, start - 130);
  assert.equal(
    (await call("c", "/api/orders", { ...draft, date: "2026-12-29" }))
      .statusCode,
    200,
  );
  const week = { ...policy, mode: "week", from: "", until: "" };
  assert.equal((await change(week)).statusCode, 409);
  const limit = (value) =>
    call("d", "/api/members/" + id + "/limit", { value }, "PUT");
  assert.equal((await limit(500)).statusCode, 200);
  assert.equal((await change(week)).statusCode, 200);
  assert.equal((await limit(450)).statusCode, 409);
});

import { importStaff } from "../backend/pilot/import.js";
test("Staff import is atomic, only creates staff and rejects duplicates", async () => {
  const entry = {
    name: "Тест",
    office: "Цех",
    company: "Маяк",
    allowance: 250,
    login: "batch01",
  };
  const save = (values) => assert.ok(values.batch01.length >= 20);
  await assert.rejects(
    importStaff(db, [entry, { ...entry, login: "admin" }], save),
    /Логин занят/,
  );
  await assert.rejects(
    importStaff(db, [{ ...entry, role: "admin" }], save),
    /Проверьте/,
  );
  await assert.rejects(
    importStaff(db, [entry], () => {
      throw Error("disk");
    }),
    /disk/,
  );
  await importStaff(db, [entry], save);
  assert.deepEqual(
    await rows(db, "SELECT role,allowance FROM members WHERE login='batch01'"),
    [{ role: "staff", allowance: 250 }],
  );
});

test("Company roster, calendar exceptions, rollback and personnel numbers", async () => {
  const people = async () => (await call("d")).json().people;
  const [a, b] = await people();
  const update = (ids, changes = {}) =>
    call(
      "d",
      "/api/roster",
      {
        ids,
        group: "Цех 2",
        mode: "work",
        amount: 620,
        holidays: ["2026-12-29"],
        workdays: ["2027-01-02"],
        ...changes,
      },
      "PUT",
    );
  assert.equal((await update([a.id, 9999])).statusCode, 403);
  assert.equal((await people())[0].allowance, a.allowance);
  assert.equal(
    (await update([a.id], { workdays: ["2026-12-29"] })).statusCode,
    400,
  );
  assert.equal((await update([a.id, b.id])).statusCode, 200);
  const { budget } = await import("../employee/benefits.js");
  for (const p of (await people()).filter((person) =>
    [a.id, b.id].includes(person.id),
  )) {
    assert.equal(budget(p, "2026-12-29", []).cap, 0);
    assert.equal(budget(p, "2027-01-02", []).cap, 620);
  }
  const number = (id) =>
    call("d", "/api/personnel", { id, personnel: "M-123" }, "PUT");
  assert.equal((await number(a.id)).statusCode, 200);
  assert.equal((await number(b.id)).statusCode, 409);
});
test("Site assignment selects a different supplier without renumbering dishes", async () => {
  await rows(
    db,
    "INSERT INTO plant_operators SELECT company,office,1 FROM members WHERE login='other'",
  );
  const me = (await call("b")).json();
  assert.equal(me.operator, 1);
  assert.equal(me.catalog[0].id, 12);
  assert.equal((await call("b", "/api/orders", draft)).statusCode, 400);
  assert.equal(
    (
      await call("b", "/api/orders", {
        ...draft,
        restaurant: 1,
        items: [{ id: 12, count: 1 }],
      })
    ).statusCode,
    200,
  );
});
test("Kazan clock refreshes at midnight and at 08:00 without shifting a future cart", async () => {
  const { orderingWindow } = await import("../employee/schedule.js");
  const before = orderingWindow(new Date("2026-12-31T20:59:59Z"));
  const after = orderingWindow(new Date("2026-12-31T21:00:00Z"));
  assert.equal(before.refreshIn, 1000);
  assert.equal(after.refreshIn, 8 * 3600000);
  assert.equal(after.dates[0], "2027-01-01");
  assert.deepEqual(before.dates, after.dates);
  assert.equal(after.closedToday, false);
});
