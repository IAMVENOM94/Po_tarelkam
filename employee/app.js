const el = (id) => document.getElementById(id);
const [
  login,
  screen,
  code,
  error,
  modal,
  venue,
  searchBox,
  cats,
  grid,
  basket,
  cartBtn,
  shade,
  profile,
] =
  "login screen code error modal venue searchBox cats grid basket cartBtn shade profile"
    .split(" ")
    .map(el);
const photos = Array.from({ length: 12 }, (_, i) => "dish-" + i + ".jpg");
el("fish").src = photos[8];
el("salad").src = photos[6];
const types = [
  "Все",
  "Основное",
  "Супы",
  "Салаты",
  "Гарниры",
  "Напитки",
  "Десерты",
];
let state,
  menu,
  dates,
  names,
  day = 0,
  r = 0,
  cat = "Все",
  pending = false;
const favs = new Set(),
  carts = {};
const key = () => state.dates[day] + "-" + r;
const getCart = () => (carts[key()] ??= {});
const used = () =>
  state.orders
    .filter((o) => o.date === state.dates[day])
    .reduce((s, o) => s + o.total, 0);
const exists = () =>
  state.orders.some((o) => o.date === state.dates[day] && o.restaurant === r);
const label = (date) =>
  new Date(date + "T12:00Z")
    .toLocaleDateString("ru-RU", {
      weekday: "short",
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    })
    .replaceAll(".", "");
function escapeText(value) {
  const span = document.createElement("span");
  span.textContent = value;
  return span.innerHTML;
}
let member;
async function api(path, method = "GET", body) {
  const headers = { "X-Plates": "1" };
  if (member) headers["X-Plates-Member"] = String(member);
  if (body) headers["Content-Type"] = "application/json";
  const res = await fetch("/api/" + path, {
    method,
    headers,
    body: JSON.stringify(body),
  });
  if (res.status === 401 && login.hidden) {
    location.reload();
    return;
  }
  const json = await res.json();
  if (!res.ok) throw Error(json.error || "Ошибка запроса");
  return json;
}
function render(next) {
  const previous = state?.dates[day];
  state = next;
  names = state.restaurants;
  menu = state.catalog.map((x) => [
    escapeText(x.name),
    x.price,
    escapeText(x.weight),
    x.photo,
    x.category,
  ]);
  dates = state.dates.map(label);
  buttons.forEach((b, i) => (b.textContent = dates[i]));
  profile.textContent = state.name
    .split(" ")
    .map((x) => x[0])
    .join("");
  document
    .querySelectorAll(".office")
    .forEach((x) => (x.textContent = state.office));
  chooseDay(dates[Math.max(0, state.dates.indexOf(previous))]);
}
import { dashboard, statuses } from "./dashboard.js";
async function logout() {
  try {
    await api("logout", "POST");
    location.reload();
  } catch (err) {
    alert("Не удалось выйти. Повторите попытку.");
  }
}
function openCabinet(next) {
  member = next.member;
  if (next.role === "staff") {
    render(next);
    screen.hidden = false;
  } else dashboard(next, api, logout);
  login.hidden = true;
}
login.onsubmit = async (e) => {
  e.preventDefault();
  login.querySelector("button").disabled = true;
  const password = code.value;
  code.value = "";
  try {
    await api("login", "POST", {
      login: el("username").value.trim(),
      password,
    });
    openCabinet(await api("me"));
  } catch (err) {
    error.textContent = err.message;
  } finally {
    login.querySelector("button").disabled = false;
  }
};
function historyView() {
  popup(
    "Мои заказы",
    [],
    null,
    state.orders.length ? "Заказы локального пилота" : "Заказов пока нет",
  );
  for (const o of state.orders) {
    const p = document.createElement("p");
    p.textContent =
      statuses[o.status] +
      " · " +
      label(o.date) +
      " · " +
      names[o.restaurant] +
      "\n" +
      o.lines.map((l) => l.name + " × " + l.count).join(", ") +
      " — " +
      o.total +
      " руб.";
    modal.lastChild.before(p);
    if (o.status === "new" && state.dates.includes(o.date)) {
      const b = document.createElement("button");
      b.textContent = "Отменить заказ №" + o.id;
      b.onclick = () => {
        if (confirm("Отменить заказ №" + o.id + "?")) {
          modal.close();
          send(o.id);
        }
      };
      modal.lastChild.before(b);
    }
  }
}
async function send(id) {
  if (pending) return;
  const cartKey = key(),
    restaurant = r,
    date = state.dates[day];
  const items = Object.entries(getCart()).map(([id, count]) => ({
    id: Number(id),
    count,
  }));
  pending = true;
  screen.inert = true;
  try {
    const next = id
      ? await api("orders/" + id, "DELETE")
      : await api("orders", "POST", { date, restaurant, items });
    if (!id) delete carts[cartKey];
    render(next);
    if (basket.classList.contains("open")) toggleCart();
    popup(
      id ? "Заказ отменён" : "Заказ сохранён",
      [],
      null,
      "Тестовый заказ. Реальная доставка отключена.",
    );
  } catch (err) {
    try {
      render(await api("me"));
    } catch {}
    popup("Проверьте «Мои заказы»", [], null, err.message);
  } finally {
    screen.inert = false;
    pending = false;
    draw();
  }
}
function note(title) {
  if (title === "Мои заказы")
    return api("me")
      .then((next) => {
        render(next);
        historyView();
      })
      .catch((err) => popup("Ошибка", [], null, err.message));
  if (title === "profile")
    return popup(
      state.name,
      ["Выйти"],
      logout,
      "Локальный пилот · " + state.office,
    );
  popup(
    title,
    [],
    null,
    title === "Оплата"
      ? "Компания оплачивает до " +
          state.limit +
          " руб. в день. Доплата пока недоступна."
      : state.office,
  );
}
const actions = {
  search() {
    searchBox.hidden = !searchBox.hidden;
    searchBox.focus();
  },
  venue: () => popup("Выберите столовую", names, chooseRest),
  menu: () =>
    popup("Меню", ["Все", "Избранное", "Мои заказы", "Оплата"], (x) =>
      ["Все", "Избранное"].includes(x) ? filterBy(x) : note(x),
    ),
  date: () => popup("Дата доставки", dates, chooseDay),
  clear() {
    delete carts[key()];
    draw();
  },
  cart: toggleCart,
  close: () => modal.close(),
  submit: () => send(),
};
searchBox.oninput = () => draw();
document.addEventListener("click", (e) => {
  const button = e.target.closest(
    "[data-action],[data-note],[data-filter],[data-change],[data-fav]",
  );
  if (!button) return;
  const d = button.dataset;
  if (d.note) note(d.note);
  else if (d.action) actions[d.action]();
  else if (d.filter) filterBy(d.filter);
  else if (d.change) change(Number(d.change), Number(d.step));
  else if (d.fav) fav(Number(d.fav));
});
function popup(title, options = [], fn, msg = "") {
  modal.innerHTML = "<h2></h2><p></p>";
  modal.querySelector("h2").textContent = title;
  modal.querySelector("p").textContent = msg;
  options.forEach((x) => {
    const b = document.createElement("button");
    b.textContent = x;
    b.onclick = () => {
      modal.close();
      fn(x);
    };
    modal.append(b);
  });
  modal.insertAdjacentHTML(
    "beforeend",
    '<button class="primary" data-action="close">Закрыть</button>',
  );
  modal.showModal();
}
const buttons = Array.from(document.querySelectorAll(".days button")).slice(
  0,
  3,
);
buttons.forEach((b, i) => (b.onclick = () => chooseDay(dates[i])));
function chooseDay(d) {
  day = dates.indexOf(d);
  buttons.forEach((b, i) => {
    b.classList.toggle("on", day === i);
    b.style.display =
      day === 2 && i === 2
        ? "flex"
        : day === 2 && i === 1 && innerWidth < 701
          ? "none"
          : "";
  });
  draw();
}
function chooseRest(x) {
  r = names.indexOf(x);
  filterBy("Все");
}
function filterBy(x) {
  cat = x;
  searchBox.value = "";
  draw();
}
function toggleCart() {
  basket.classList.toggle("open");
  shade.classList.toggle("open");
}
function change(i, n) {
  let c = getCart();
  c[i] = Math.min(9, (c[i] || 0) + n);
  if (!c[i]) delete c[i];
  draw();
}
function qty(i) {
  return getCart()[i]
    ? '<div class="qty"><button aria-label="Уменьшить" data-change="' +
        i +
        '" data-step="-1"><svg   class="lucide lucide-minus"   xmlns="http://www.w3.org/2000/svg"   width="24"   height="24"   viewBox="0 0 24 24"   fill="none"   stroke="currentColor"   stroke-width="2"   stroke-linecap="round"   stroke-linejoin="round" >   <path d="M5 12h14" /> </svg></button><b>' +
        getCart()[i] +
        '</b><button aria-label="Увеличить" data-change="' +
        i +
        '" data-step="1"><svg   class="lucide lucide-plus"   xmlns="http://www.w3.org/2000/svg"   width="24"   height="24"   viewBox="0 0 24 24"   fill="none"   stroke="currentColor"   stroke-width="2"   stroke-linecap="round"   stroke-linejoin="round" >   <path d="M5 12h14" />   <path d="M12 5v14" /> </svg></button></div>'
    : '<button class="add" aria-label="Добавить" data-change="' +
        i +
        '" data-step="1"><svg   class="lucide lucide-plus"   xmlns="http://www.w3.org/2000/svg"   width="24"   height="24"   viewBox="0 0 24 24"   fill="none"   stroke="currentColor"   stroke-width="2"   stroke-linecap="round"   stroke-linejoin="round" >   <path d="M5 12h14" />   <path d="M12 5v14" /> </svg></button>';
}
function pic(i) {
  return menu[i][3] === null ? "brand-mark.png" : photos[menu[i][3]];
}
function draw() {
  venue.textContent = names[r];
  cats.innerHTML = [...types, ...(cat === "Избранное" ? [cat] : [])]
    .map(
      (x) =>
        '<button class="' +
        (x === cat ? "on" : "") +
        '" data-filter="' +
        x +
        '">' +
        x +
        "</button>",
    )
    .join("");
  grid.innerHTML =
    menu
      .map(([name, price, w, img, k], i) => {
        if (
          state.catalog[i].restaurant !== r ||
          !(
            cat === "Все" ||
            cat === types[k] ||
            (cat === "Избранное" && favs.has(i))
          ) ||
          !name.toLowerCase().includes(searchBox.value.toLowerCase())
        )
          return "";
        return (
          '<article><img class="photo ' +
          (img === null ? "placeholder" : "") +
          '" src="' +
          pic(i) +
          '"><button aria-label="В избранное" class="heart ' +
          (favs.has(i) ? "love" : "") +
          '" data-fav="' +
          i +
          '"><svg   class="lucide lucide-heart"   xmlns="http://www.w3.org/2000/svg"   width="24"   height="24"   viewBox="0 0 24 24"   fill="none"   stroke="currentColor"   stroke-width="2"   stroke-linecap="round"   stroke-linejoin="round" >   <path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5" /> </svg></button><div class="info"><h3>' +
          name +
          "</h3><small>" +
          w +
          '</small><div class="row price">' +
          price +
          " руб." +
          qty(i) +
          "</div></div></article>"
        );
      })
      .join("") || "Здесь пока нет блюд";
  const c = getCart(),
    ids = Object.keys(c),
    total = ids.reduce((v, i) => v + c[i] * menu[i][1], 0),
    available = Math.max(0, state.limit - used()),
    cover = Math.min(total, available),
    n = Object.values(c).reduce((a, b) => a + b, 0);
  basket.innerHTML =
    '<div class="row"><h2>Ваш обед</h2><div class="flex"><button class="bin" aria-label="Очистить" data-action="clear"><svg   class="lucide lucide-trash-2"   xmlns="http://www.w3.org/2000/svg"   width="24"   height="24"   viewBox="0 0 24 24"   fill="none"   stroke="currentColor"   stroke-width="2"   stroke-linecap="round"   stroke-linejoin="round" >   <path d="M10 11v6" />   <path d="M14 11v6" />   <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />   <path d="M3 6h18" />   <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /> </svg></button><button class="mobile" data-action="cart"><svg   class="lucide lucide-x"   xmlns="http://www.w3.org/2000/svg"   width="24"   height="24"   viewBox="0 0 24 24"   fill="none"   stroke="currentColor"   stroke-width="2"   stroke-linecap="round"   stroke-linejoin="round" >   <path d="M18 6 6 18" />   <path d="m6 6 12 12" /> </svg></button></div></div><div class="flex slot"><svg   class="lucide lucide-truck"   xmlns="http://www.w3.org/2000/svg"   width="24"   height="24"   viewBox="0 0 24 24"   fill="none"   stroke="currentColor"   stroke-width="2"   stroke-linecap="round"   stroke-linejoin="round" >   <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />   <path d="M15 18H9" />   <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />   <circle cx="17" cy="18" r="2" />   <circle cx="7" cy="18" r="2" /> </svg> Доставка в офис · 12:30–13:00</div>' +
    (ids
      .map(
        (i) =>
          '<div class="item"><img src="' +
          pic(i) +
          '"><div>' +
          menu[i][0] +
          '<div class="row">' +
          qty(i) +
          "<b>" +
          menu[i][1] * c[i] +
          " руб.</b></div></div></div>",
      )
      .join("") || "Выберите блюда из меню") +
    '<div class="budget"><div class="row"><div class="flex"><svg   class="lucide lucide-wallet"   xmlns="http://www.w3.org/2000/svg"   width="24"   height="24"   viewBox="0 0 24 24"   fill="none"   stroke="currentColor"   stroke-width="2"   stroke-linecap="round"   stroke-linejoin="round" >   <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />   <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" /> </svg> Лимит на день</div><b>' +
    state.limit +
    ' руб.</b></div><div class="bar"><div></div></div><p>Осталось ' +
    (available - cover) +
    ' руб.</p></div><div class="row sum">Сумма заказа<b>' +
    total +
    ' руб.</b></div><div class="row sum">Оплатит компания<b class="covered">' +
    cover +
    ' руб.</b></div><div class="row total">К доплате<span>' +
    (total - cover) +
    ' руб.</span></div><button class="primary" data-action="submit" ' +
    (!total || total > cover || exists() || pending ? "disabled" : "") +
    '>Оформить заказ <svg   class="lucide lucide-arrow-right"   xmlns="http://www.w3.org/2000/svg"   width="24"   height="24"   viewBox="0 0 24 24"   fill="none"   stroke="currentColor"   stroke-width="2"   stroke-linecap="round"   stroke-linejoin="round" >   <path d="M5 12h14" />   <path d="m12 5 7 7-7 7" /> </svg></button>';
  basket.querySelector(".bar div").style.width =
    (100 * (used() + cover)) / Math.max(1, state.limit) + "%";
  if (total > cover || exists()) {
    const p = document.createElement("p");
    p.className = "blocked";
    p.textContent = exists()
      ? "Заказ уже оформлен. См. «Мои заказы»."
      : "Лимит превышен. Доплата пока недоступна.";
    basket.lastChild.before(p);
  }
  cartBtn.innerHTML =
    '<span class="flex"><svg   class="lucide lucide-shopping-bag"   xmlns="http://www.w3.org/2000/svg"   width="24"   height="24"   viewBox="0 0 24 24"   fill="none"   stroke="currentColor"   stroke-width="2"   stroke-linecap="round"   stroke-linejoin="round" >   <path d="M16 10a4 4 0 0 1-8 0" />   <path d="M3.103 6.034h17.794" />   <path d="M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z" /> </svg> Обед · ' +
    total +
    ' руб.</span><span class="surcharge">Доплата ' +
    (total - cover) +
    " руб.</span>";
}
function fav(i) {
  if (favs.has(i)) favs.delete(i);
  else favs.add(i);
  draw();
}

try {
  openCabinet(await api("me"));
} catch (err) {
  if (err.message !== "Войдите в кабинет") error.textContent = err.message;
}
