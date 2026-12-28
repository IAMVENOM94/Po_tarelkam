import Fastify from "fastify";
import serve from "@fastify/static";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { catalog, restaurants, schedule, store } from "./orders.js";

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
export function build({
  file = ":memory:",
  accounts = new Map(),
  clock = () => new Date(),
} = {}) {
  const app = Fastify({
    bodyLimit: 4096,
    ajv: { customOptions: { removeAdditional: false, coerceTypes: false } },
  });
  const db = store(file);
  app.addHook("onClose", async () => db.close());
  app.addHook("onRequest", async (req, res) => {
    res.headers({
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy":
        "default-src 'self'; style-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'",
    });
    if (
      !["localhost", "127.0.0.1"].includes(req.hostname) ||
      (req.headers.origin && req.headers.origin !== "http://" + req.host)
    )
      return res.code(403).send();
  });
  app.setErrorHandler((err, req, res) => {
    const code = err.statusCode || 500;
    res
      .code(code)
      .send({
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
  app.register(
    async (api) => {
      api.decorateRequest("employee", null);
      api.addHook("onRequest", async (req, res) => {
        const token = /^Bearer ([a-f0-9]{64})$/.exec(
          req.headers.authorization || "",
        )?.[1];
        const user = token && accounts.get(token);
        if (!user || !(user.expires > clock().getTime()))
          return res
            .code(401)
            .send({ error: "Введите действующий код доступа" });
        if (user.role !== "staff")
          return res.code(403).send({ error: "Нет доступа" });
        req.employee = user;
      });
      function view(req) {
        const { name, limit, office } = req.employee;
        return {
          name,
          limit,
          office,
          catalog,
          restaurants,
          dates: schedule(clock()),
          orders: db.own(req.employee),
        };
      }
      api.get("/me", async (req) => view(req));
      api.post("/orders", { schema: { body } }, async (req) => {
        db.create(req.employee, req.body, clock());
        return view(req);
      });
      api.delete("/orders/:id", async (req, res) => {
        if (!/^[1-9]\d{0,14}$/.test(req.params.id))
          return res.code(404).send({ error: "Заказ не найден" });
        db.cancel(req.employee, Number(req.params.id), clock());
        return view(req);
      });
    },
    { prefix: "/api" },
  );
  return app;
}
