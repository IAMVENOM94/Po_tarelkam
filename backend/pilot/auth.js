import { randomBytes, createHash, timingSafeEqual, scrypt } from "node:crypto";
import { promisify } from "node:util";
import { one, rows, event, reject } from "./database.js";
const derive = promisify(scrypt);
const digest = (value) => createHash("sha256").update(value).digest("hex");
const cookie = "plates_session";
const lifetime = 8 * 3600;
export async function hash(password, salt = randomBytes(16).toString("hex")) {
  const key = await derive(password, salt, 32, {
    N: 32768,
    r: 8,
    p: 3,
    maxmem: 64 * 1024 * 1024,
  });
  return salt + ":" + key.toString("hex");
}
export async function registerAuth(app, db, clock) {
  const dummy = await hash(randomBytes(24).toString("hex"));
  app.post(
    "/api/login",
    {
      config: { rateLimit: { max: 10, timeWindow: 60000 } },
      schema: {
        body: {
          type: "object",
          additionalProperties: false,
          required: ["login", "password"],
          properties: {
            login: { type: "string", minLength: 1, maxLength: 80 },
            password: { type: "string", minLength: 1, maxLength: 128 },
          },
        },
      },
    },
    async (req, res) => {
      const user = await one(
        db,
        "SELECT id,password_hash FROM members WHERE login=$1 AND enabled",
        req.body.login,
      );
      const saved = user?.password_hash ?? dummy;
      const actual = await hash(req.body.password, saved.split(":")[0]);
      if (!timingSafeEqual(Buffer.from(actual), Buffer.from(saved)) || !user)
        reject("Проверьте логин и пароль", 401);
      const token = randomBytes(32).toString("hex");
      await db.transaction(async (tx) => {
        await rows(
          tx,
          "DELETE FROM sessions WHERE expires<=$1 OR digest=$2",
          clock().getTime(),
          digest(req.cookies[cookie] || ""),
        );
        await rows(
          tx,
          "INSERT INTO sessions VALUES($1,$2,$3)",
          digest(token),
          user.id,
          clock().getTime() + lifetime * 1000,
        );
        await event(tx, user, "login", user.id);
      });
      res.setCookie(cookie, token, {
        httpOnly: true,
        sameSite: "strict",
        path: "/api",
        maxAge: lifetime,
        secure: req.protocol === "https",
      });
      return { ok: true };
    },
  );
  app.post("/api/logout", async (req, res) => {
    await rows(
      db,
      "DELETE FROM sessions WHERE digest=$1",
      digest(req.cookies[cookie] || ""),
    );
    res.clearCookie(cookie, { path: "/api" });
    return { ok: true };
  });
  return async (req) => {
    const token = req.cookies[cookie];
    if (!token) reject("Войдите в кабинет", 401);
    const user = await one(
      db,
      `SELECT m.id,m.name,m.company,m.office,m.role,m.restaurant,m.allowance,m.policy
 FROM members m JOIN sessions s ON s.member=m.id WHERE s.digest=$1 AND s.expires>$2 AND m.enabled`,
      digest(token),
      clock().getTime(),
    );
    if (!user) reject("Сессия истекла", 401);
    if (
      req.headers["x-plates-member"] &&
      req.headers["x-plates-member"] !== String(user.id)
    )
      reject("Профиль изменился. Обновите страницу", 401);
    req.user = user;
  };
}
