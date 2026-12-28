import { readFileSync } from "node:fs";
import pg from "pg";
import { PGlite } from "@electric-sql/pglite";
export async function database({ url, dir } = {}) {
  const pool = url
    ? new pg.Pool({ connectionString: url, max: 8 })
    : new PGlite(dir);
  const sql = readFileSync(new URL("./schema.sql", import.meta.url), "utf8");
  if (url) await pool.query(sql);
  else await pool.exec(sql);
  return {
    query: (...args) => pool.query(...args),
    close: () => (url ? pool.end() : pool.close()),
    async transaction(fn) {
      if (!url) return pool.transaction(fn);
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const value = await fn(client);
        await client.query("COMMIT");
        return value;
      } catch (e) {
        await client.query("ROLLBACK");
        throw e;
      } finally {
        client.release();
      }
    },
  };
}
export async function rows(db, sql, ...params) {
  return (await db.query(sql, params)).rows;
}
export async function one(...args) {
  return (await rows(...args))[0];
}
export function reject(message, statusCode = 409) {
  throw Object.assign(Error(message), { statusCode });
}
export function event(db, user, action, target) {
  return rows(
    db,
    "INSERT INTO events(actor,action,target) VALUES($1,$2,$3)",
    user.id,
    action,
    target,
  );
}
