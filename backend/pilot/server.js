import { sweep, publishMenu, handout, pickupCode } from "./operations.js";
import { orderingWindow } from "../../employee/schedule.js";
import { rows } from "./database.js";
import Fastify from "fastify";
import serve from "@fastify/static";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import {
  roster,
  claim,
  catalog,
  restaurants,
  create,
  cancel,
  advance,
  steps,
  view,
  invite,
  minimum,
  policy,
  credit,
  availability,
  setLimit,
} from "./orders.js";

const object = (properties) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const integer = (minimum, maximum) => ({ type: "integer", minimum, maximum });
const body = object({
  date: { type: "string", pattern: "^[0-9]{4}-[0-9]{2}-[0-9]{2}$" },
  restaurant: integer(0, restaurants.length - 1),
  items: {
    type: "array",
    minItems: 1,
    maxItems: catalog.length,
    items: object({ id: integer(0, catalog.length - 1), count: integer(1, 9) }),
  },
});
body.properties.revision = integer(0, 2147483647);
body.properties.join = integer(1, 999999999);
body.properties.simulated = integer(0, 100000);
import cookie from "@fastify/cookie";
import rateLimit from "@fastify/rate-limit";
import { registerAuth } from "./auth.js";
import { reject } from "./database.js";
export async function build({ db, clock = () => new Date() }) {
  const app = Fastify({
    bodyLimit: 4096,
    ajv: { customOptions: { removeAdditional: false, coerceTypes: false } },
  });
  await app.register(cookie);
  await app.register(rateLimit, { global: false });
  let timer,
    stopped = false,
    running;
  const tick = async () => {
    if (stopped) return;
    try {
      running = sweep(db, clock());
      await running;
    } catch {
      console.error(
        "Не удалось передать заказы на кухню. Повтор через минуту.",
      );
    } finally {
      if (!stopped) {
        timer = setTimeout(
          tick,
          Math.min(60000, orderingWindow(clock()).refreshIn + 10),
        );
        timer.unref();
      }
    }
  };
  app.addHook("onReady", async () => {
    for (const o of await rows(
      db,
      "SELECT id FROM lunches WHERE status='delivered' AND pickup IS NULL AND NOT(flow ? 'received')",
    ))
      await rows(
        db,
        "UPDATE lunches SET pickup=$1 WHERE id=$2 AND pickup IS NULL AND NOT(flow ? 'received')",
        pickupCode(),
        o.id,
      );
    await tick();
  });
  app.addHook("onClose", async () => {
    stopped = true;
    clearTimeout(timer);
    await running?.catch(() => {});
    await db.close();
  });
  app.addHook("onRequest", async (req, res) => {
    res.headers({
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy":
        "default-src 'self'; style-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'",
    });
    if (
      (!["GET", "HEAD"].includes(req.method) &&
        req.headers["x-plates"] !== "1") ||
      !["localhost", "127.0.0.1"].includes(req.hostname) ||
      (req.headers.origin && req.headers.origin !== "http://" + req.host)
    )
      return res.code(403).send();
  });
  app.setErrorHandler((err, req, res) => {
    const code = err.statusCode || 500;
    res.code(code).send({
      error:
        code >= 500
          ? "Ошибка сервера"
          : err.validation
            ? "Некорректный запрос"
            : err.message,
    });
  });
  app.register(serve, {
    root: fileURLToPath(new URL("../../employee/", import.meta.url)),
  });
  for (const name of [
    "brand-mark.png",
    ...Array.from({ length: 12 }, (_, i) => "dish-" + i + ".jpg"),
  ]) {
    const image = readFileSync(
      new URL("../../frontend/" + name, import.meta.url),
    );
    app.get("/" + name, async (req, res) =>
      res.type(name.endsWith("png") ? "image/png" : "image/jpeg").send(image),
    );
  }
  const authorize = await registerAuth(app, db, clock);
  app.register(
    async (api) => {
      api.decorateRequest("user", null);
      api.addHook("onRequest", authorize);
      const allow = (role) => async (req) => {
        if (req.user.role !== role) reject("Нет доступа", 403);
      };
      const current = (req) => view(db, req.user, clock);
      const id = (req) => {
        if (!/^[1-9]\d{0,8}$/.test(req.params.id)) reject("Не найдено", 404);
        return Number(req.params.id);
      };
      api.get("/me", async (req) => {
        if (["owner", "kitchen"].includes(req.user.role))
          await sweep(db, clock());
        return current(req);
      });
      const entry = object({
        id: integer(0, catalog.length - 1),
        name: { type: "string", minLength: 1, maxLength: 80 },
        weight: { type: "string", minLength: 1, maxLength: 24 },
        price: integer(1, 10000),
        category: integer(1, 6),
        hidden: { type: "boolean" },
      });
      api.put(
        "/menu",
        {
          bodyLimit: 65536,
          onRequest: allow("owner"),
          schema: {
            body: object({
              days: {
                type: "array",
                minItems: 1,
                maxItems: 7,
                items: object({
                  date: body.properties.date,
                  revision: body.properties.revision,
                  entries: {
                    type: "array",
                    minItems: 1,
                    maxItems: catalog.length,
                    items: entry,
                  },
                }),
              },
            }),
          },
        },
        async (req) => {
          await publishMenu(db, req.user, req.body.days, catalog, clock);
          return current(req);
        },
      );
      for (const action of ["issue", "missed"]) {
        api.post(
          "/orders/:id/" + action,
          {
            config: { rateLimit: { max: 90, timeWindow: 60000 } },
            onRequest: allow("owner"),
            schema: {
              body: object(
                action === "issue"
                  ? { code: { type: "string", pattern: "^[0-9A-F]{16}$" } }
                  : {},
              ),
            },
          },
          async (req) => {
            await handout(db, req.user, id(req), req.body.code, clock);
            return current(req);
          },
        );
      }

      api.post(
        "/orders",
        { onRequest: allow("staff"), schema: { body } },
        async (req) => {
          await create(db, req.user, req.body, clock);
          return current(req);
        },
      );
      api.delete("/orders/:id", { onRequest: allow("staff") }, async (req) => {
        await cancel(db, req.user, id(req), clock);
        return current(req);
      });
      const day = { type: "string", maxLength: 10 };
      const calendar = {
        type: "array",
        items: body.properties.date,
        uniqueItems: true,
        maxItems: 80,
      };
      for (const [path, fields] of Object.entries({
        personnel: {
          id: integer(1, 999999999),
          personnel: {
            type: "string",
            pattern: "^[a-zA-Zа-яА-ЯёЁ0-9_-]{0,32}$",
          },
        },
        roster: {
          ids: {
            type: "array",
            minItems: 1,
            maxItems: 200,
            uniqueItems: true,
            items: integer(1, 999999999),
          },
          mode: { enum: ["daily", "work", "week", "month", "none"] },
          amount: integer(0, 100000),
          group: {
            type: "string",
            minLength: 1,
            maxLength: 40,
            pattern: "[^ ]",
          },
          holidays: calendar,
          workdays: calendar,
        },
      })) {
        api.put(
          "/" + path,
          { onRequest: allow("admin"), schema: { body: object(fields) } },
          async (req) => {
            await roster(db, req.user, req.body, clock);
            return current(req);
          },
        );
      }
      for (const [path, role, fields] of [
        [
          "claim",
          "staff",
          { reason: { enum: ["missing", "quality", "wrong", "other"] } },
        ],
        ["resolve", "service", { state: { enum: ["accepted", "declined"] } }],
      ]) {
        api.post(
          "/orders/:id/" + path,
          { onRequest: allow(role), schema: { body: object(fields) } },
          async (req) => {
            await claim(db, req.user, id(req), req.body);
            return current(req);
          },
        );
      }
      api.put(
        "/members/:id/policy",
        {
          onRequest: allow("admin"),
          schema: {
            body: object({
              mode: { type: "string" },
              from: day,
              until: day,
              end: day,
              shifts: { type: "array", items: day, maxItems: 365 },
            }),
          },
        },
        async (req) => {
          await policy(db, req.user, id(req), req.body, clock);
          return current(req);
        },
      );
      api.post(
        "/credits",
        {
          onRequest: allow("admin"),
          schema: {
            body: object({
              amount: integer(1, 1000000),
              ref: { type: "string", pattern: "^[a-zA-Z0-9-]{16,64}$" },
            }),
          },
        },
        async (req) => {
          await credit(db, req.user, req.body);
          return current(req);
        },
      );
      api.put(
        "/minimum",
        {
          onRequest: allow("owner"),
          schema: {
            body: object({
              date: body.properties.date,
              amount: integer(0, 100000),
            }),
          },
        },
        async (req) => {
          await minimum(db, req.user, req.body, clock);
          return current(req);
        },
      );
      api.post(
        "/orders/:id/invite",
        {
          onRequest: allow("staff"),
          schema: {
            body: object({
              login: { type: "string", minLength: 1, maxLength: 80 },
            }),
          },
        },
        async (req) => {
          await invite(db, req.user, id(req), req.body.login, clock);
          return current(req);
        },
      );
      api.put(
        "/availability",
        {
          onRequest: allow("owner"),
          schema: {
            body: object({
              id: integer(0, catalog.length - 1),
              date: body.properties.date,
              hidden: { type: "boolean" },
            }),
          },
        },
        async (req) => {
          await availability(db, req.user, req.body, clock);
          return current(req);
        },
      );
      for (const [action, role] of Object.entries(steps)) {
        api.post(
          "/orders/:id/" + action,
          { onRequest: allow(role) },
          async (req) => {
            await advance(db, req.user, id(req), action, req.body);
            return current(req);
          },
        );
      }
      api.put(
        "/members/:id/limit",
        {
          onRequest: allow("admin"),
          schema: { body: object({ value: integer(0, 100000) }) },
        },
        async (req) => {
          await setLimit(db, req.user, id(req), req.body.value, clock);
          return current(req);
        },
      );
    },
    { prefix: "/api" },
  );
  await app.ready();
  return app;
}
