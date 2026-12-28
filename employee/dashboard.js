import { daily } from "./operations.js";
import { editor } from "./week.js";
import { issuePanel } from "./pickup.js";
import { plans, reasons, decisions } from "./benefits.js";
import { batchKey, settlement, portions } from "./flow.js";
import { download, printSheet } from "./reports.js";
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
const rub = (value) =>
  value.toLocaleString("ru-RU", {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
  }) + " ₽";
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
  let inventoryOpen = false,
    menuDay = 0;
  let data = initial,
    filter = "";
  const notice = node("p", null, "deskNotice");
  notice.setAttribute("role", "status");
  async function run(url = "me", method = "GET", body, feedback) {
    root.inert = true;
    try {
      const next = await api(url, method, body);
      if (next.role !== initial.role || next.name !== initial.name) {
        location.reload();
        return;
      }
      const accepted = url.match(/^orders\/(\d+)\/accept$/);
      data = next;
      draw();
      if (accepted) {
        const result = root.querySelector(
          '[data-order="' + accepted[1] + '"] .kitchenState',
        );
        if (result) {
          result.tabIndex = -1;
          result.focus({ preventScroll: true });
          result.scrollIntoView?.({ block: "center" });
        }
      }
      notice.textContent =
        method === "GET" ? "Данные обновлены" : "Изменения сохранены";
    } catch (err) {
      notice.textContent = err.message;
      if (feedback)
        feedback.textContent =
          err.message + " Нажмите «Обновить», чтобы сверить заказы.";
    } finally {
      root.inert = false;
    }
  }
  let refresh;
  function draw() {
    clearTimeout(refresh);
    if (data.refreshIn && ["owner", "kitchen"].includes(data.role))
      refresh = setTimeout(() => {
        if (notice.isConnected && !root.hidden && !root.inert) run();
      }, data.refreshIn + 800);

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
    if (role === "owner") {
      const panel = node("details", null, "inventory");
      panel.open = inventoryOpen;
      panel.ontoggle = () => {
        if (panel.isConnected) inventoryOpen = panel.open;
      };
      const selected = data.dates[menuDay];
      const hidden = (d) => data.soldOut[selected + ":" + d.id];
      panel.append(
        node(
          "summary",
          "Меню и наличие · " +
            data.dishes.filter((d) => !hidden(d)).length +
            " из " +
            data.dishes.length +
            " в продаже",
        ),
      );
      const days = node("div", null, "tabs");
      data.dates.forEach((d, i) =>
        days.append(
          button(
            date(d),
            () => {
              inventoryOpen = true;
              menuDay = i;
              draw();
            },
            i === menuDay ? "on" : "",
          ),
        ),
      );
      panel.append(
        days,
        node(
          "p",
          "Изменения касаются только выбранной даты. Уже оформленные заказы сохранятся.",
        ),
      );
      const amount = node("input");
      amount.type = "number";
      amount.min = 0;
      amount.max = 100000;
      amount.value = data.minimums[selected + ":" + restaurant] ?? 0;
      const label = node("label", "Минимум поставки, руб. ");
      label.append(amount);
      const fixed = data.orders.some(
        (o) => o.date === selected && o.status !== "cancelled",
      );
      amount.disabled = fixed;
      panel.append(
        label,
        fixed
          ? node("p", "Минимум зафиксирован после первого заказа")
          : button(
              "Сохранить минимум",
              () =>
                run("minimum", "PUT", {
                  date: selected,
                  amount: Number(amount.value),
                }),
              "paperBtn",
            ),
      );
      panel.append(editor(data, selected, run));
      const menu = node("div", null, "inventoryList");
      for (const dish of daily(data.dishes, data.menus?.[selected]?.entries)) {
        const row = node("div", null, "stockRow"),
          img = node("img");
        img.alt = "";
        img.src =
          dish.photo === null
            ? "brand-mark.png"
            : "dish-" + dish.photo + ".jpg";
        const info = node("div");
        info.append(
          node("b", dish.name),
          node(
            "p",
            dish.price +
              " руб. · " +
              (hidden(dish) ? "Нет в наличии" : "В продаже"),
          ),
        );
        const control = button(
          hidden(dish) ? "Вернуть" : "Снять",
          () => {
            inventoryOpen = true;
            run("availability", "PUT", {
              id: dish.id,
              date: selected,
              hidden: !hidden(dish),
            });
          },
          hidden(dish) ? "deskAction" : "stopSale",
        );
        row.append(img, info, control);
        menu.append(row);
      }
      panel.append(menu);
      main.append(panel);
    }
    if (people) main.append(accountPanel(data, run), groupPanel(people, run));
    if (role === "service") claimsPanel(main, data.claims, run);
    if (
      ["admin", "owner"].includes(role) &&
      visible.some((o) => o.status === "delivered")
    )
      main.append(issuePanel(visible, role, run));
    batches(main, data, visible, run, filter);
    if (role === "kitchen") {
      if (!visible.length)
        main.append(node("article", "Нет поставок на сборку", "ticket"));
      root.replaceChildren(top, main);
      return;
    }
    if (people) {
      main.append(node("h2", "Сотрудники и правила"));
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
        line.append(
          node(
            "b",
            person.name +
              (person.personnel ? " · №" + person.personnel : "") +
              (person.policy?.group ? " · " + person.policy.group : ""),
          ),
          button(
            "Табельный номер",
            () => {
              const value = prompt(
                "Табельный номер для " + person.name,
                person.personnel || "",
              );
              if (value !== null)
                run("personnel", "PUT", {
                  id: person.id,
                  personnel: value.trim(),
                });
            },
            "paperBtn",
          ),
          controls,
          policyEditor(person, run),
        );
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
      if (o.group)
        info.append(
          node(
            "p",
            "Вместе №" + o.group + (people ? "" : " · " + o.participant),
            "groupLabel",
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
      if (o.flow?.sent && o.status === "ready")
        right.firstChild.textContent = "В пути";
      if (o.flow?.received) right.append(node("span", "Получен", "pillStatus"));
      if (o.flow?.missed && !o.flow.received)
        right.append(node("span", "Не забрали", "pillStatus"));
      box.append(info, right);
      main.append(box);
    }
    root.replaceChildren(top, main);
  }
  draw();
}
function batches(main, data, visible, run, filter) {
  const { role, restaurants, people } = data;
  const employee = (id) =>
    people?.find((x) => x.id === id)?.name || "Сотрудник";
  if (role === "admin") {
    const report = () =>
      download([
        [
          "Дата",
          "Сотрудник",
          "Ресторан",
          "Площадка",
          "Заказ",
          "Статус",
          "За счёт компании, руб.",
        ],
        ...visible.map((o) => [
          o.date,
          employee(o.employee),
          restaurants[o.restaurant],
          o.office,
          o.id,
          statuses[o.status],
          o.total,
        ]),
        ["Итого", "", "", "", "", "", visible.reduce((s, o) => s + o.total, 0)],
      ]);
    main.append(button("Скачать расходы в Excel", report, "deskAction"));
  }
  const grouped = new Map();
  for (const o of role === "service"
    ? data.registers.filter((o) => !filter || o.date === filter)
    : visible) {
    const key = batchKey(o);
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(o);
  }
  const title = {
    admin: "Документы компании",
    owner: "Поставки",
    kitchen: "План кухни и комплектация",
    service: "Проверка реестров",
  };
  const heading = node("h2", title[role]);
  let count = 0;
  const groups = [...grouped.values()];
  if (role === "owner")
    groups.sort(
      (a, b) =>
        Number(b[0].status === "new") - Number(a[0].status === "new") ||
        a[0].date.localeCompare(b[0].date),
    );
  for (const orders of groups) {
    const o = orders[0],
      flow = o.flow ?? {},
      stage = flow.docs ?? o.stage ?? 0;
    if (role === "admin" && stage < 2) continue;
    if (!count++) main.append(heading);
    const box = node("article", null, "batch");
    box.dataset.order = String(o.id);
    const headingText = restaurants[o.restaurant] + " · " + date(o.date);
    const address = o.company + " · " + o.office;
    const label = headingText + " · " + address;
    box.append(
      node("h3", headingText),
      node("p", address + " · Пакетов: " + orders.length),
    );
    if (flow.automatic)
      box.append(node("p", "Автоматически передано на кухню по сроку 08:00"));
    const controls = node("div", null, "batchControls");
    const action = (text, name) =>
      controls.append(
        button(
          text,
          () => run("orders/" + o.id + "/" + name, "POST"),
          "deskAction",
        ),
      );
    if (role === "kitchen") {
      const summary = portions(orders).map((l) => l.name + " × " + l.count);
      const plan = node("section", null, "plan");
      plan.append(
        node("b", "Приготовить на поставку"),
        ...summary.map((x) => node("p", x)),
      );
      box.append(plan);
      controls.append(
        button(
          "Печать свода",
          () => printSheet("Свод кухни", [label, ...summary]),
          "paperBtn",
        ),
      );
      if (!flow.prepared) action("Порции готовы", "prepare");
      box.append(controls);
      for (const item of orders) {
        const name = "№" + item.id + " · " + item.recipient;
        const ticket = node("section", null, "pack");
        ticket.append(node("b", name));
        const checks = [];
        const ready = item.status === "ready";
        const pack = button(
          ready ? "Собрано" : "Закрыть пакет",
          () =>
            run("orders/" + item.id + "/pack", "POST", {
              counts: item.lines.map((l) => l.count),
            }),
          "deskAction",
        );
        pack.disabled = true;
        for (const line of item.lines) {
          const row = node("label"),
            input = node("input");
          input.type = "checkbox";
          input.checked = ready;
          input.disabled = ready || !item.flow?.prepared;
          input.onchange = () => {
            pack.disabled = !checks.every((x) => x.checked);
          };
          checks.push(input);
          row.append(input, line.name + " × " + line.count);
          ticket.append(row);
        }
        const tools = node("div", null, "batchControls");
        tools.append(
          pack,
          button(
            "Этикетка с QR",
            () =>
              printSheet(
                name,
                [label, ...item.lines.map((l) => l.name + " × " + l.count)],
                item,
              ),
            "paperBtn",
          ),
        );
        ticket.append(tools);
        box.append(ticket);
      }
    } else {
      if (role === "owner") {
        const missing =
          (data.minimums[o.date + ":" + o.restaurant] || 0) -
          orders.reduce((sum, x) => sum + x.total, 0);
        if (orders.every((x) => x.status === "new")) {
          const short = missing > 0;
          box.append(
            node(
              "strong",
              short
                ? "До минимума ещё " + rub(missing)
                : "Ожидает приёма · " +
                    rub(orders.reduce((sum, item) => sum + item.total, 0)),
            ),
          );
          const open = button(
            short ? "Отменить поставку" : "Закрыть приём и передать на кухню",
            () => {
              const message = node(
                "p",
                short
                  ? "Отменить все заказы поставки и вернуть лимиты?"
                  : "Приём и отмена заказов на эту поставку закроются. Передать все пакеты на кухню?",
              );
              message.className = "batchPrompt";
              message.setAttribute("role", "status");
              const submit = button(
                short ? "Подтвердить отмену" : "Подтвердить передачу",
                async () => {
                  if (submit.disabled) return;
                  submit.disabled = true;
                  back.disabled = true;
                  message.textContent = short
                    ? "Отменяем поставку…"
                    : "Передаём заказы на кухню…";
                  await run(
                    "orders/" + o.id + (short ? "/release" : "/accept"),
                    "POST",
                    undefined,
                    message,
                  );
                  submit.disabled = false;
                  back.disabled = false;
                },
                "deskAction",
              );
              const back = button(
                "Назад",
                () => {
                  controls.replaceChildren(open);
                  open.focus();
                },
                "paperBtn",
              );
              controls.replaceChildren(message, submit, back);
              submit.focus();
            },
            short ? "paperBtn" : "deskAction",
          );
          controls.append(open);
        } else if (orders.every((x) => x.status === "ready")) {
          if (flow.sent) action("Подтвердить доставку", "deliver");
          else action("Отправить поставку", "dispatch");
        } else if (orders.every((x) => x.status === "delivered")) {
          if (!stage) action("Передать реестр", "submit");
        } else
          box.append(
            node("strong", "Передано на кухню · Приём закрыт", "kitchenState"),
            node(
              "p",
              "Собрано пакетов: " +
                orders.filter((x) => x.status === "ready").length +
                " из " +
                orders.length,
            ),
          );
      }
      if (stage) {
        const f = settlement(orders);
        box.append(
          node(
            "p",
            [
              "",
              "На проверке у оператора",
              "Документы у компании",
              "Компания приняла документы",
            ][stage],
            "groupLabel",
          ),
        );
        const companyRows = orders.map(
          (x) =>
            "№" + x.id + " · " + employee(x.employee) + " · " + rub(x.total),
        );
        if (role === "admin") {
          const amount = "За счёт компании: " + rub(f.corporate);
          box.append(node("b", amount));
          for (const type of ["Счёт", "Акт", "Реестр"])
            controls.append(
              button(
                type,
                () =>
                  printSheet(type + " · образец", [
                    label,
                    type === "Акт"
                      ? "Услуга доставки обедов выполнена."
                      : "Корпоративное питание",
                    ...(type === "Реестр" ? companyRows : []),
                    amount,
                    "Демонстрационный документ без юридической силы.",
                  ]),
                "paperBtn",
              ),
            );
          if (stage === 2) action("Принять комплект", "approve");
        } else {
          const lines = [
            "Стоимость: " + rub(f.gross),
            "Компания: " + rub(f.corporate),
            "Личная часть: " + rub(f.personal),
            "Комиссия 3%: " + rub(f.feeKop / 100),
            "Ресторану: " + rub(f.payoutKop / 100),
          ];
          box.append(node("p", lines.join(" · ")));
          controls.append(
            button(
              "Отчёт о расчётах",
              () =>
                printSheet("Расчёт · образец", [
                  label,
                  ...orders.map((x) => "№" + x.id + " · " + rub(x.total)),
                  ...lines,
                ]),
              "paperBtn",
            ),
          );
          if (role === "service" && stage === 1)
            action("Проверено · выставить документы", "verify");
          if (role === "service")
            box.append(node("p", "Выплата отключена до согласования условий."));
        }
      }
      box.append(controls);
    }
    main.append(box);
  }
}
function accountPanel(data, run) {
  const panel = node("section", null, "accountBox");
  panel.append(node("h2", "Счёт компании · демо"));
  const row = node("div", null, "funds");
  for (const [key, label] of [
    ["funded", "Зачислено"],
    ["reserved", "В резерве"],
    ["paid", "Доставлено"],
    ["free", "Доступно"],
  ]) {
    const box = node("div");
    box.append(node("p", label), node("strong", rub(data.balance[key])));
    row.append(box);
  }
  const input = node("input");
  input.type = "number";
  input.placeholder = "Сумма в рублях";
  input.required = true;
  input.min = 1;
  input.max = 1000000;
  input.setAttribute("aria-label", "Тестовое пополнение");
  const ref = crypto.randomUUID();
  const controls = node("div", null, "batchControls");
  controls.append(
    input,
    button(
      "Тестовое пополнение",
      () => {
        if (input.reportValidity())
          run("credits", "POST", { ref, amount: input.valueAsNumber });
      },
      "deskAction",
    ),
  );
  panel.append(row, controls);
  return panel;
}
function policyEditor(person, run) {
  const policy = person.policy || {};
  const box = node("details", null, "policy");
  box.append(
    node(
      "summary",
      "Дотация · " + plans[policy.mode || "daily"] + " · Отсутствия",
    ),
  );
  if (policy.mode === "work")
    box.append(
      node(
        "p",
        "Нерабочие даты — " +
          (policy.holidays?.join(", ") || "нет") +
          ". Рабочие выходные — " +
          (policy.workdays?.join(", ") || "нет"),
      ),
    );
  const form = node("form");
  const field = (label, key, type) => {
    const control = node(type === "select" ? "select" : "input");
    if (type !== "select") control.type = type;
    else
      for (const [value, title] of Object.entries(plans))
        control.add(new Option(title, value));
    control.value =
      key === "mode"
        ? policy.mode || "daily"
        : key === "shifts"
          ? (policy.shifts || []).join(", ")
          : policy[key] || "";
    const line = node("label", label);
    line.append(control);
    form.append(line);
    return control;
  };
  const mode = field("Группа", "mode", "select"),
    from = field("Отпуск с", "from", "date"),
    until = field("Отпуск по", "until", "date"),
    end = field("Увольнение с", "end", "date"),
    shifts = field("Даты смен через запятую", "shifts", "text");
  shifts.placeholder = "2027-01-11, 2027-01-14";
  mode.onchange = () => (shifts.parentNode.hidden = mode.value !== "shift");
  mode.onchange();
  const submit = node("button", "Применить правила", "deskAction");
  submit.type = "submit";
  form.append(submit);
  form.onsubmit = (e) => {
    e.preventDefault();
    run("members/" + person.id + "/policy", "PUT", {
      mode: mode.value,
      from: from.value,
      until: until.value,
      end: end.value,
      shifts: shifts.value
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean),
    });
  };
  box.append(
    form,
    node(
      "p",
      "Сумма лимита применяется к выбранному периоду. Правила действуют на новые заказы. В отпуске доступна только тестовая личная оплата.",
    ),
  );
  return box;
}

function groupPanel(people, run) {
  const box = node("details", null, "policy batch");
  box.append(node("summary", "Группы дотаций и рабочий календарь"));
  const form = node("form"),
    list = node("div", null, "staffList");
  const selected = people.map((person) => {
    const label = node("label"),
      check = node("input");
    check.type = "checkbox";
    check.value = person.id;
    label.append(
      check,
      person.name +
        (person.personnel ? " · " + person.personnel : "") +
        (person.policy?.group ? " · " + person.policy.group : ""),
    );
    list.append(label);
    return check;
  });
  box.append(
    node(
      "p",
      "Выберите сотрудников. Новые условия заменят их лимит, период и календарь. Отпуска и даты увольнения сохранятся.",
    ),
    button(
      "Выбрать всех",
      () => selected.forEach((x) => (x.checked = true)),
      "paperBtn",
    ),
    button(
      "Снять выбор",
      () => selected.forEach((x) => (x.checked = false)),
      "paperBtn",
    ),
    list,
  );
  function field(text, control = node("input")) {
    const label = node("label", text);
    label.append(control);
    form.append(label);
    return control;
  }
  const group = field("Название группы");
  group.required = true;
  group.maxLength = 40;
  const mode = field("Период", node("select"));
  for (const [id, title] of Object.entries(plans))
    if (id !== "shift") mode.add(new Option(title, id));
  const amount = field("Лимит, ₽");
  amount.type = "number";
  amount.min = 0;
  amount.max = 100000;
  amount.required = true;
  const holidays = field("Нерабочие даты"),
    workdays = field("Рабочие выходные");
  for (const x of [holidays, workdays]) x.placeholder = "ГГГГ-ММ-ДД, …";
  mode.onchange = () => {
    for (const x of [holidays, workdays])
      x.parentElement.hidden = mode.value !== "work";
  };
  mode.onchange();
  const dates = (x) =>
    mode.value === "work"
      ? x.value
          .split(",")
          .map((d) => d.trim())
          .filter(Boolean)
      : [];
  form.append(node("button", "Применить к выбранным", "deskAction"));
  form.onsubmit = (e) => {
    e.preventDefault();
    const ids = selected.filter((x) => x.checked).map((x) => Number(x.value));
    if (!ids.length || !group.value.trim())
      return alert("Выберите сотрудников и укажите группу");
    if (confirm("Изменить условия для " + ids.length + " сотрудников?"))
      run("roster", "PUT", {
        ids,
        group: group.value.trim(),
        amount: amount.valueAsNumber,
        mode: mode.value,
        holidays: dates(holidays),
        workdays: dates(workdays),
      });
  };
  box.append(form);
  return box;
}
function claimsPanel(main, claims, run) {
  if (!claims?.length) return;
  main.append(node("h2", "Обращения по заказам"));
  for (const c of claims) {
    const card = node("article", null, "batch");
    card.append(
      node("strong", "№" + c.lunch + " · " + reasons[c.reason]),
      node("p", date(c.date) + " · " + c.company + " · " + c.office),
      node(
        "p",
        "Компания " +
          rub(c.corporate) +
          " · Сотрудник " +
          rub(c.total - c.corporate),
      ),
      node("p", decisions[c.state]),
    );
    if (c.state === "pending")
      for (const [state, title] of [
        ["accepted", "Принять претензию"],
        ["declined", "Отклонить"],
      ])
        card.append(
          button(
            title,
            () => {
              if (
                confirm(
                  title + " по заказу №" + c.lunch + "? Деньги не переводятся.",
                )
              )
                run("orders/" + c.lunch + "/resolve", "POST", { state });
            },
            "paperBtn",
          ),
        );
    main.append(card);
  }
}
