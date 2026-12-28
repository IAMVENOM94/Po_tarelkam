export const statuses = {
  new: "Новый",
  cooking: "Готовится",
  ready: "Собран",
  delivered: "Доставлен",
};
const roles = {
  admin: "Сотрудники и лимиты",
  owner: "Заказы ресторана",
  kitchen: "Сборка заказов",
  service: "Сводка по столовым",
};
const rub = (value) => value.toLocaleString("ru-RU") + " ₽";
const date = (value) =>
  new Date(value + "T12:00Z").toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
function node(tag, text, cls) {
  const element = document.createElement(tag);
  if (cls) element.className = cls;
  if (text != null) element.textContent = text;
  return element;
}
function button(label, fn, cls = "") {
  const b = node("button", label, cls);
  b.onclick = fn;
  return b;
}
export function dashboard(initial, api, logout) {
  const root = document.getElementById("desk");
  root.hidden = false;
  let data = initial,
    filter = "";
  const notice = node("p", null, "deskNotice");
  notice.setAttribute("role", "status");
  async function run(url = "me", method = "GET", body) {
    root.inert = true;
    try {
      const next = await api(url, method, body);
      if (next.role !== initial.role || next.name !== initial.name) {
        location.reload();
        return;
      }
      data = next;
      draw();
      notice.textContent =
        method === "GET" ? "Данные обновлены" : "Изменения сохранены";
    } catch (err) {
      notice.textContent = err.message;
    } finally {
      root.inert = false;
    }
  }
  function draw() {
    const { role, name, company, restaurants, restaurant, people } = data;
    const list = data.orders || data.summary;
    const top = node("header");
    const brand = node("div", null, "logo flex"),
      img = node("img");
    img.src = "brand-mark.png";
    img.alt = "";
    brand.append(img, "По тарелкам");
    top.append(brand, button("Выйти", logout));
    const main = node("main"),
      hero = node("section", null, "deskHero");
    hero.append(
      node("p", company || restaurants[restaurant] || "Все столовые"),
      node("h1", roles[role]),
      node("p", name + " · Тестовый режим"),
    );
    const tools = node("div", null, "row deskTools");
    const select = node("select");
    select.setAttribute("aria-label", "Дата заказа");
    select.add(new Option("Все даты", ""));
    for (const d of [...new Set(list.map((x) => x.date))].sort())
      select.add(new Option(date(d), d));
    select.value = filter;
    if (!select.value) filter = select.value = "";
    select.onchange = () => {
      filter = select.value;
      draw();
    };
    tools.append(
      select,
      button("Обновить", () => run()),
    );
    const visible = list.filter((x) => !filter || x.date === filter);
    const stats = node("div", null, "metrics");
    function metric(title, value) {
      const box = node("article");
      box.append(node("p", title), node("strong", value));
      stats.append(box);
    }
    if (people) metric("Сотрудники", people.length);
    metric(
      "Заказы",
      visible.reduce((sum, o) => sum + (o.count ?? 1), 0),
    );
    if (role === "kitchen")
      metric(
        "Порции к сборке",
        visible
          .filter((x) => x.status === "cooking")
          .flatMap((x) => x.lines)
          .reduce((s, l) => s + l.count, 0),
      );
    else
      metric(
        "Сумма заказов",
        rub(visible.reduce((s, o) => s + (o.total ?? o.amount), 0)),
      );
    if (role !== "admin")
      metric(
        role === "kitchen" ? "Собрано" : "Доставлено",
        visible
          .filter(
            (x) => x.status === (role === "kitchen" ? "ready" : "delivered"),
          )
          .reduce((s, x) => s + (x.count ?? 1), 0),
      );
    main.append(hero, tools, stats, notice);
    if (people) {
      main.append(node("h2", "Дневные лимиты"));
      for (const person of people) {
        const line = node("article", null, "ticket");
        const input = node("input");
        input.type = "number";
        input.min = 0;
        input.max = 100000;
        input.required = true;
        input.value = person.allowance;
        input.setAttribute("aria-label", "Лимит в рублях · " + person.name);
        const controls = node("div", null, "flex");
        controls.append(
          input,
          "₽",
          button(
            "Сохранить",
            () => {
              if (input.reportValidity())
                run("members/" + person.id + "/limit", "PUT", {
                  value: input.valueAsNumber,
                });
            },
            "deskAction",
          ),
        );
        line.append(node("b", person.name), controls);
        main.append(line);
      }
    }
    main.append(
      node("h2", role === "service" ? "Оборот по статусам" : "Заказы"),
    );
    if (!visible.length)
      main.append(
        node(
          "article",
          role === "kitchen"
            ? "Здесь появятся заказы, принятые рестораном."
            : "Заказов за выбранный период пока нет.",
          "ticket",
        ),
      );
    for (const o of visible) {
      const box = node("article", null, "ticket"),
        info = node("div");
      info.append(
        node(
          "b",
          (o.id ? "№" + o.id + " · " : "") +
            date(o.date) +
            " · " +
            restaurants[o.restaurant],
        ),
      );
      if (o.office) info.append(node("p", o.company + " · " + o.office));
      if (people)
        info.append(
          node(
            "p",
            people.find((p) => p.id === o.employee)?.name || "Сотрудник",
          ),
        );
      if (o.lines)
        info.append(
          node("p", o.lines.map((l) => l.name + " × " + l.count).join(", ")),
        );
      if (o.count) info.append(node("p", "Заказов: " + o.count));
      const right = node("div", null, "flex");
      right.append(node("span", statuses[o.status], "pillStatus"));
      if (o.total || o.amount)
        right.append(node("b", rub(o.total ?? o.amount)));
      const step =
        role === "owner"
          ? { new: ["accept", "На кухню"], ready: ["deliver", "Доставлено"] }[
              o.status
            ]
          : role === "kitchen" && o.status === "cooking"
            ? ["pack", "Собрано"]
            : null;
      if (step)
        right.append(
          button(
            step[1],
            () => run("orders/" + o.id + "/" + step[0], "POST"),
            "deskAction",
          ),
        );
      box.append(info, right);
      main.append(box);
    }
    root.replaceChildren(top, main);
  }
  draw();
}
