import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { dashboard } from "../employee/dashboard.js";
import { transition } from "../employee/flow.js";
test("Restaurant inline acceptance, back, failure, retry and kitchen handoff", async (t) => {
  const { window } = new JSDOM('<div id="desk"></div>');
  Object.assign(globalThis, {
    document: window.document,
    Option: window.Option,
  });
  t.after(() => {
    window.close();
    delete globalThis.document;
    delete globalThis.Option;
  });
  const orders = [1, 2].map((id) => ({
    id,
    company: "Цех",
    office: "Завод",
    recipient: "Тест " + id,
    date: "2027-01-08",
    restaurant: 0,
    status: "new",
    flow: {},
    lines: [{ name: "Суп", count: 1 }],
    total: 100,
  }));
  const model = {
    role: "owner",
    restaurant: 0,
    restaurants: ["Столовая"],
    name: "Тест",
    minimums: {},
    soldOut: {},
    dates: [orders[0].date],
    dishes: [],
    orders,
  };
  let calls = 0;
  const api = async (path, method) => {
    calls++;
    assert.equal(path, "orders/1/accept");
    assert.equal(method, "POST");
    if (calls === 1) throw Error("Нет связи");
    transition(orders, 1, "accept");
    return model;
  };
  dashboard(model, api, () => {});
  const click = (text) =>
    [...document.querySelectorAll("button")]
      .find((x) => x.textContent === text)
      .click();
  const start = "Закрыть приём и передать на кухню",
    send = "Подтвердить передачу";
  click(start);
  click("Назад");
  assert.equal(calls, 0);
  click(start);
  click(send);
  await new Promise(setImmediate);
  assert.match(document.querySelector(".batchPrompt").textContent, /Нет связи/);
  click(send);
  click(send);
  await new Promise(setImmediate);
  assert.equal(calls, 2);
  assert.match(
    document.querySelector(".kitchenState").textContent,
    /Передано на кухню/,
  );
  assert.ok(orders.every((o) => o.status === "cooking"));
  dashboard({ ...model, role: "kitchen" }, api, () => {});
  assert.equal(document.querySelectorAll(".pack").length, 2);
  assert.match(document.querySelector(".plan").textContent, /Суп × 2/);
});
test("Excel menu round trip and duplicate positions", async (t) => {
  const { sheet, readSheet } = await import("../employee/week.js");
  const { workbook } = await import("../employee/reports.js");
  const { window } = new JSDOM();
  globalThis.DOMParser = window.DOMParser;
  t.after(() => {
    delete globalThis.DOMParser;
    window.close();
  });
  const data = {
    dates: ["2027-01-10"],
    dishes: [
      { id: 0, name: "Суп & хлеб", weight: "300 г", price: 210, category: 2 },
    ],
    soldOut: {},
  };
  const records = sheet(data);
  const published = readSheet(workbook(records), data);
  assert.equal(published[0].entries[0].name, "Суп & хлеб");
  assert.throws(() => readSheet(workbook([...records, records[1]]), data));
});
