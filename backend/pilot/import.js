import { randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { database, rows, one } from "./database.js";
import { hash } from "./auth.js";

export async function importStaff(db, list, save) {
  const valid = (s) =>
    typeof s === "string" &&
    s.trim() === s &&
    s.length > 0 &&
    s.length <= 80 &&
    !/[\p{Cc}\p{Cf}]/u.test(s);
  if (!Array.isArray(list) || !list.length || list.length > 200)
    throw Error("Нужно от 1 до 200 записей");
  const passwords = Object.create(null);
  for (const [i, p] of list.entries()) {
    if (
      !p ||
      Object.keys(p).sort().join() !== "allowance,company,login,name,office" ||
      ![p.name, p.company, p.office, p.login].every(valid) ||
      !/^[a-z0-9][a-z0-9_.-]{1,79}$/.test(p.login) ||
      Object.hasOwn(passwords, p.login) ||
      !Number.isInteger(p.allowance) ||
      p.allowance < 0 ||
      p.allowance > 100000
    )
      throw Error("Проверьте запись " + (i + 1));
    passwords[p.login] = randomBytes(18).toString("base64url");
  }
  await db.transaction(async (tx) => {
    for (const [i, p] of list.entries()) {
      if (
        !(await one(
          tx,
          "SELECT id FROM members WHERE company=$1 AND role='admin' AND enabled",
          p.company,
        ))
      )
        throw Error("Неизвестная компания в записи " + (i + 1));
      const added = await rows(
        tx,
        "INSERT INTO members(login,password_hash,name,role,company,office,allowance) VALUES($1,$2,$3,'staff',$4,$5,$6) ON CONFLICT(login) DO NOTHING RETURNING id",
        p.login,
        await hash(passwords[p.login]),
        p.name,
        p.company,
        p.office,
        p.allowance,
      );
      if (!added.length) throw Error("Логин занят в записи " + (i + 1));
    }
    await save(passwords);
  });
}
if (import.meta.main) {
  process.umask(0o077);
  mkdirSync(".local", { recursive: true });
  const path = ".local/profiles-" + randomBytes(12).toString("hex") + ".json";
  const db = await database({
    url: process.env.DATABASE_URL,
    dir: ".local/pg",
  });
  try {
    const list = JSON.parse(readFileSync(0, "utf8"));
    await importStaff(db, list, (values) =>
      writeFileSync(path, JSON.stringify(values, null, 2), {
        flag: "wx",
        mode: 0o600,
      }),
    );
    console.log("Добавлено", list.length, "Файл доступа", path);
  } catch (e) {
    console.error(e instanceof SyntaxError ? "Проверьте JSON" : e.message);
    process.exitCode = 1;
  } finally {
    await db.close();
  }
}
