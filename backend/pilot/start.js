import { randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { build } from "./server.js";
process.umask(0o077);
mkdirSync(".local", { recursive: true, mode: 0o700 });
const token = randomBytes(32).toString("hex");
const user = {
  id: "a1",
  company: "mayak",
  name: "Анна Смирнова",
  office: "Петербургская, 40",
  limit: 400,
  role: "staff",
  expires: Date.now() + 8 * 3600000,
};
const app = build({
  file: ".local/pilot.sqlite",
  accounts: new Map([[token, user]]),
});
const url = await app.listen({
  host: "127.0.0.1",
  port: Number(process.env.PORT || 3000),
});
const path = ".local/access.txt";
rmSync(path, { force: true });
writeFileSync(path, token, { mode: 0o600, flag: "wx" });
console.log(
  url,
  "Код тестового сотрудника находится в",
  path,
  "и действует до перезапуска, максимум 8 часов.",
);
