import { mkdirSync } from "node:fs";
import { build } from "./server.js";
import { database } from "./database.js";
process.umask(0o077);
mkdirSync(".local", { recursive: true });
const db = await database({ url: process.env.DATABASE_URL, dir: ".local/pg" });
const app = await build({ db });
console.log(
  await app.listen({
    host: "127.0.0.1",
    port: Number(process.env.PORT || 3000),
  }),
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () => app.close());
