export const plans = {
  daily: "Каждый день",
  work: "Будни",
  week: "На неделю",
  month: "На месяц",
  shift: "По сменам",
  none: "Без начислений",
};
export function checkPolicy(p) {
  const valid = (d) =>
    !d ||
    (/^\d{4}-\d\d-\d\d$/.test(d) &&
      !Number.isNaN(Date.parse(d)) &&
      new Date(d).toISOString().slice(0, 10) === d);
  if (
    !Object.hasOwn(plans, p.mode) ||
    ![
      p.from,
      p.until,
      p.end,
      ...p.shifts,
      ...(p.holidays || []),
      ...(p.workdays || []),
    ].every(valid) ||
    (p.holidays || []).some((d) => p.workdays?.includes(d)) ||
    !!p.from !== !!p.until ||
    p.from > p.until ||
    p.shifts.length > 365
  )
    throw Object.assign(
      Error("Проверьте даты календаря, отпуска, смен и увольнения"),
      {
        statusCode: 400,
      },
    );
}
export function budget(person, date, orders) {
  const { mode = "daily", from, until, end, shifts = [] } = person.policy || {};
  const weekday = (new Date(date).getUTCDay() + 6) % 7;
  const period = (d) =>
    mode === "month"
      ? d.slice(0, 7)
      : mode === "week"
        ? Date.parse(d) - ((new Date(d).getUTCDay() + 6) % 7) * 86400000
        : d;
  const paused =
    (from && date >= from && date <= until) ||
    (end && date >= end) ||
    mode === "none" ||
    (mode === "work" &&
      (person.policy.holidays?.includes(date) ||
        (weekday >= 5 && !person.policy.workdays?.includes(date)))) ||
    (mode === "shift" && !shifts.includes(date));
  const cap = paused ? 0 : person.allowance;
  const spent = orders
    .filter((o) => period(o.date) === period(date))
    .reduce((s, o) => s + o.corporate, 0);
  return {
    cap,
    available: Math.max(0, cap - spent),
    ended: !!end && date >= end,
    period: plans[mode],
  };
}
export function balance(funded, orders) {
  const sum = (delivered) =>
    orders
      .filter((o) => (o.status === "delivered") === delivered)
      .reduce((n, o) => n + o.corporate, 0);
  const reserved = sum(false),
    paid = sum(true);
  return { funded, reserved, paid, free: funded - paid - reserved };
}

export const reasons = {
  missing: "Не получил обед",
  quality: "Качество блюда",
  wrong: "Ошибка комплектации",
  other: "Другая причина",
};
export const decisions = {
  pending: "На рассмотрении",
  accepted: "Претензия принята, возврат не проведён",
  declined: "Отклонено",
};
