import { unzipSync, strFromU8 } from "./zip.js";
import { download } from "./reports.js";
import { daily, checkMenu } from "./operations.js";
const categories = [
  "",
  "Основное",
  "Супы",
  "Салаты",
  "Гарниры",
  "Напитки",
  "Десерты",
];
const headers = [
  "Дата",
  "Позиция",
  "Блюдо",
  "Категория",
  "Выход",
  "Цена, ₽",
  "В продаже",
];
export function sheet(data) {
  return [
    headers,
    ...data.dates.flatMap((date) =>
      daily(data.dishes, data.menus?.[date]?.entries).map((x) => [
        date,
        x.id,
        x.name,
        categories[x.category],
        x.weight,
        x.price,
        data.soldOut[date + ":" + x.id] ? "Нет" : "Да",
      ]),
    ),
  ];
}
export function readSheet(bytes, data) {
  if (bytes.length > 1048576) throw Error("Максимальный размер файла 1 МБ");
  let total = 0,
    count = 0;
  const files = unzipSync(bytes, {
    filter: (f) => {
      if (++count > 128) throw Error("Слишком много файлов");
      if (
        !["xl/worksheets/sheet1.xml", "xl/sharedStrings.xml"].includes(f.name)
      )
        return false;
      total += Math.max(f.size, f.originalSize);
      if (total > 2097152) throw Error("Слишком большой лист");
      return true;
    },
  });
  const parse = (path) => {
    const text = strFromU8(files[path]);
    if (/<!DOCTYPE|<!ENTITY/i.test(text))
      throw Error("Недопустимый формат XML");
    const doc = new DOMParser().parseFromString(text, "application/xml");
    if (doc.querySelector("parsererror,f"))
      throw Error("Нужны значения без формул");
    return doc;
  };
  const strings = files["xl/sharedStrings.xml"]
    ? [...parse("xl/sharedStrings.xml").querySelectorAll("si")].map(
        (x) => x.textContent,
      )
    : [];
  const rows = [...parse("xl/worksheets/sheet1.xml").querySelectorAll("row")]
    .map((row) => {
      const values = [];
      for (const c of row.querySelectorAll("c")) {
        const ref = c.getAttribute("r");
        if (!/^[A-G]\d+$/.test(ref)) continue;
        const v =
          c.querySelector("v")?.textContent ??
          c.querySelector("is")?.textContent ??
          "";
        values[ref.charCodeAt(0) - 65] = (
          c.getAttribute("t") === "s" ? strings[Number(v)] : v
        )?.trim();
      }
      return values;
    })
    .filter((r) => r.some(Boolean));
  if (rows.shift()?.join("|") !== headers.join("|") || !rows.length)
    throw Error("Используйте шаблон меню без изменения заголовков");
  const groups = new Map();
  for (let [date, id, name, category, weight, price, sale] of rows) {
    if (/^\d{5}$/.test(date))
      date = new Date((Number(date) - 25569) * 86400000)
        .toISOString()
        .slice(0, 10);
    if (
      !data.dates.includes(date) ||
      !id ||
      !name ||
      !weight ||
      !["Да", "Нет"].includes(sale)
    )
      throw Error("Проверьте дату и значения в строке " + (name || id || date));
    if (!groups.has(date)) groups.set(date, []);
    groups
      .get(date)
      .push({
        id: Number(id),
        name,
        weight,
        price: Number(price),
        category: categories.indexOf(category),
        hidden: sale === "Нет",
      });
  }
  return [...groups].map(([date, entries]) => {
    checkMenu(entries, data.dishes);
    return { date, entries, revision: data.menus?.[date]?.revision || 0 };
  });
}
function el(tag, text) {
  const n = document.createElement(tag);
  if (text) n.textContent = text;
  return n;
}
export function editor(data, selected, run) {
  const box = el("details");
  box.className = "policy weekly";
  box.append(el("summary", "Изменить блюда · Загрузить Excel"));
  const template = el("button", "Скачать шаблон на 7 дней");
  template.className = "paperBtn";
  template.onclick = () => download(sheet(data));
  const file = el("input");
  file.type = "file";
  file.accept = ".xlsx";
  file.setAttribute("aria-label", "Загрузить меню Excel");
  const msg = el("p"),
    apply = el("button", "Опубликовать из Excel");
  msg.setAttribute("role", "status");
  apply.hidden = true;
  apply.className = "deskAction";
  file.onchange = async () => {
    apply.hidden = true;
    const source = file.files[0];
    if (!source) return;
    try {
      if (source.size > 1048576) throw Error("Максимальный размер файла 1 МБ");
      const days = readSheet(new Uint8Array(await source.arrayBuffer()), data);
      if (source !== file.files[0]) return;
      msg.textContent = days
        .map((x) => x.date + " · " + x.entries.length + " поз.")
        .join(" / ");
      apply.hidden = false;
      apply.onclick = () => run("menu", "PUT", { days });
    } catch (e) {
      msg.textContent = "Файл не загружен. " + e.message;
    }
  };
  box.append(
    el(
      "p",
      "Заполните первый лист. Сохраните номера позиций и заголовки. В продаже — Да или Нет. Меняются только строки из файла.",
    ),
    template,
    file,
    msg,
    apply,
  );
  const form = el("form");
  function field(title, kind = "text") {
    const label = el("label", title),
      input = el(kind === "select" ? "select" : "input");
    if (kind !== "select") input.type = kind;
    input.required = true;
    label.append(input);
    form.append(label);
    return input;
  }
  const items = daily(data.dishes, data.menus?.[selected]?.entries);
  const position = field("Позиция · " + selected, "select"),
    name = field("Блюдо"),
    category = field("Категория", "select"),
    weight = field("Выход"),
    price = field("Цена, ₽", "number");
  name.maxLength = 80;
  weight.maxLength = 24;
  price.min = 1;
  price.max = 10000;
  for (const x of items) position.add(new Option(x.name, x.id));
  categories
    .slice(1)
    .forEach((title, i) => category.add(new Option(title, i + 1)));
  position.onchange = () => {
    const x = items[position.selectedIndex];
    if (x) {
      name.value = x.name;
      category.value = x.category;
      weight.value = x.weight;
      price.value = x.price;
    }
  };
  position.onchange();
  const save = el("button", "Сохранить блюдо");
  save.className = "deskAction";
  form.append(save);
  form.onsubmit = (e) => {
    e.preventDefault();
    const id = Number(position.value);
    run("menu", "PUT", {
      days: [
        {
          date: selected,
          revision: data.menus?.[selected]?.revision || 0,
          entries: [
            {
              id,
              name: name.value.trim(),
              category: Number(category.value),
              weight: weight.value.trim(),
              price: Number(price.value),
              hidden: !!data.soldOut[selected + ":" + id],
            },
          ],
        },
      ],
    });
  };
  box.append(form);
  return box;
}
