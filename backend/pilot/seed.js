import { randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { database, rows } from "./database.js";
import { hash } from "./auth.js";
export const profiles = [
  ["staff", "Анна Смирнова", "staff", "Маяк", null],
  ["admin", "Иван Лапин", "admin", "Маяк", null],
  ["owner", "Столовая «Смена»", "owner", null, 0],
  ["kitchen", "Смена · кухня", "kitchen", null, 0],
  ["service", "Оператор сервиса", "service", null, null],
];
const extraVenues = [
  ["peer", "Илья Новиков", "staff", "Маяк", null],
  ["home", "Домашняя столовая", "owner", null, 1],
  ["home-kitchen", "Домашняя · кухня", "kitchen", null, 1],
  ["green", "Зелёная кухня", "owner", null, 2],
  ["green-kitchen", "Зелёная · кухня", "kitchen", null, 2],
];
export async function seed(db, accounts = [...profiles, ...extraVenues]) {
  const passwords = {};
  await db.transaction(async (tx) => {
    for (const [login, name, role, company, restaurant] of accounts) {
      const password = randomBytes(18).toString("base64url");
      const added = await rows(
        tx,
        `INSERT INTO members(login,password_hash,name,role,company,restaurant,office)
 VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(login) DO NOTHING RETURNING id`,
        login,
        await hash(password),
        name,
        role,
        company,
        restaurant,
        company ? "Петербургская, 40" : null,
      );
      if (added.length) passwords[login] = password;
    }
  });
  return passwords;
}
if (import.meta.main) {
  process.umask(0o077);
  mkdirSync(".local", { recursive: true });
  const db = await database({
    url: process.env.DATABASE_URL,
    dir: ".local/pg",
  });
  try {
    const passwords = await seed(db);
    if (Object.keys(passwords).length) {
      const path = ".local/profiles-" + Date.now() + ".json";
      writeFileSync(path, JSON.stringify(passwords, null, 2), {
        flag: "wx",
        mode: 0o600,
      });
      console.log("Данные входа для новых тестовых профилей:", path);
    } else
      console.log("Профили уже существуют. Пароли сохранены без изменений.");
  } finally {
    await db.close();
  }
}
