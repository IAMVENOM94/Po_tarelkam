import qrcode from "./qrcode.js";
import { download } from "./reports.js";
function el(tag, text, cls) {
  const n = document.createElement(tag);
  if (text) n.textContent = text;
  if (cls) n.className = cls;
  return n;
}
export function pass(o) {
  const box = el("details", null, "pickupPass");
  const qr = qrcode(0, "M");
  qr.addData("MEAL:" + o.id + ":" + o.pickup);
  qr.make();
  const image = el("div");
  image.innerHTML = qr.createSvgTag(5, 16);
  box.append(
    el("summary", "Показать QR для выдачи №" + o.id),
    image,
    el("b", o.pickup),
    el("p", "Покажите этот код сотруднику выдачи."),
  );
  return box;
}
export function issuePanel(list, role, run) {
  const orders = list.filter((o) => o.status === "delivered");
  const pending = orders.filter((o) => !o.flow.received);
  const box = el("details", null, "batch policy");
  const missed = pending.filter((o) => o.flow.missed);
  box.append(
    el(
      "summary",
      "Выдача · Ожидают " +
        (pending.length - missed.length) +
        " · Не забрали " +
        missed.length,
    ),
  );
  const report = el("button", "Скачать список невыданных", "paperBtn");
  report.onclick = () =>
    download([
      ["Дата", "№ заказа", "Компания", "Площадка", "Статус"],
      ...pending.map((o) => [
        o.date,
        o.id,
        o.company,
        o.office,
        o.flow.missed ? "Не забрали" : "Ожидает выдачи",
      ]),
    ]);
  box.append(report);
  if (role === "owner" && pending.length) {
    const form = el("form"),
      code = el("input"),
      label = el("label", "Код с экрана сотрудника"),
      msg = el("p");
    code.placeholder = "QR или 16 символов";
    code.required = true;
    label.append(code);
    const select = el("select");
    select.setAttribute("aria-label", "Номер пакета");
    for (const o of pending)
      select.add(
        new Option("№" + o.id + " · " + o.date + " · " + o.office, o.id),
      );
    const submit = el("button", "Выдать обед", "deskAction");
    form.append(select, label, submit);
    form.onsubmit = (e) => {
      e.preventDefault();
      const parts = /^(?:MEAL:(\d+):)?([A-F0-9]{16})$/.exec(
        code.value.trim().toUpperCase(),
      );
      if (!parts || (parts[1] && parts[1] !== select.value)) {
        msg.textContent = "Сверьте номер пакета и код сотрудника";
        return;
      }
      run("orders/" + select.value + "/issue", "POST", { code: parts[2] });
    };
    const video = el("video");
    video.muted = true;
    video.playsInline = true;
    video.hidden = true;
    const scan = el("button", "Сканировать QR", "paperBtn");
    let timer,
      active = false;
    function stop() {
      active = false;
      clearTimeout(timer);
      video.srcObject?.getTracks().forEach((t) => t.stop());
      video.srcObject = null;
      video.hidden = true;
      scan.textContent = "Сканировать QR";
    }
    box.ontoggle = () => {
      if (!box.open) stop();
    };
    scan.onclick = async () => {
      if (active) return stop();
      active = true;
      scan.textContent = "Остановить камеру";
      try {
        const detector = new BarcodeDetector({ formats: ["qr_code"] });
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
        });
        video.srcObject = stream;
        if (!box.isConnected || !box.open || !active) return stop();
        video.hidden = false;
        await video.play();
        async function frame() {
          if (!box.isConnected || !active || document.hidden) return stop();
          try {
            const found = await detector.detect(video);
            if (!active) return;
            const token = found.find((x) =>
              /^MEAL:\d+:[A-F0-9]{16}$/.test(x.rawValue),
            );
            if (token) {
              code.value = token.rawValue;
              stop();
              msg.textContent =
                "Сверьте пакет №" +
                token.rawValue.split(":")[1] +
                " и нажмите «Выдать обед»";
              return;
            }
            timer = setTimeout(frame, 250);
          } catch {
            stop();
            msg.textContent = "Введите код вручную";
          }
        }
        frame();
      } catch {
        stop();
        msg.textContent =
          "Камера или распознавание QR недоступны. Введите код вручную.";
      }
    };
    box.append(form, scan, video, msg);
  }
  for (const o of pending) {
    const row = el(
      "p",
      "№" +
        o.id +
        " · " +
        o.date +
        " · " +
        o.company +
        " · " +
        o.office +
        (o.flow.missed ? " · Не забрали" : " · Ожидает выдачи"),
    );
    if (role === "owner" && !o.flow.missed) {
      const mark = el("button", "Не забрали №" + o.id, "paperBtn");
      mark.onclick = () => run("orders/" + o.id + "/missed", "POST", {});
      row.append(" ", mark);
    }
    box.append(row);
  }
  return box;
}
