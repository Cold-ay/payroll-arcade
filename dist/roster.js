/* Civil dates own shifts. A shift crossing midnight keeps its starting month's pay rate. */
const Roster = (() => {
  "use strict";
  const MINUTE = 60000;
  const kinds = ["work", "off", "paid", "partial", "unpaid"];
  const pad = n => String(n).padStart(2, "0");
  const key = date => date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
  const date = k => new Date(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1, Number(k.slice(8, 10)));
  function add(k, delta) { const d = date(k); d.setDate(d.getDate() + delta); return key(d); }
  function first(k, offset = 0) { const d = date(k); return key(new Date(d.getFullYear(), d.getMonth() + offset, 1)); }
  const goodKey = k => typeof k === "string" && /^\d{4}-\d{2}-\d{2}$/.test(k) && key(date(k)) === k;
  const integer = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
  const goodTime = s => integer(s.start, 0, 1439) && integer(s.minutes, 1, 1440);
  function defaults(pay) { return { week: [1, 2, 3, 4, 5], start: 540, minutes: Math.round(pay.hours * 60), days: {} }; }
  function valid(p) {
    return Boolean(p && Array.isArray(p.week) && p.week.length && p.week.every(n => integer(n, 0, 6)) &&
      new Set(p.week).size === p.week.length && goodTime(p) && p.days && typeof p.days === "object" && !Array.isArray(p.days) &&
      Object.entries(p.days).every(([k, s]) => goodKey(k) && s && kinds.includes(s.kind) && goodTime(s) &&
        Number.isFinite(s.percent) && s.percent >= 0 && s.percent <= 100));
  }
  function slot(p, k) {
    return p.days[k] || { kind: p.week.includes(date(k).getDay()) ? "work" : "off", start: p.start, minutes: p.minutes, percent: 100 };
  }
  // Identical weekly start times cannot overlap. Only an exception or its neighbour can introduce a conflict.
  function overlap(p) {
    const crosses = (a, b) => a.kind !== "off" && b.kind !== "off" && a.start + a.minutes > 1440 + b.start;
    return Object.keys(p.days).some(k => crosses(slot(p, add(k, -1)), slot(p, k)) || crosses(slot(p, k), slot(p, add(k, 1))));
  }
  const weights = { work: 1, paid: 1, unpaid: 0, off: 0 };
  const cache = new WeakMap();
  function monthBase(p, k) {
    const id = k.slice(0, 7);
    let months = cache.get(p);
    if (!months) { months = new Map(); cache.set(p, months); }
    if (months.has(id)) return months.get(id);
    const d = date(id + "-01"), index = d.getMonth();
    let minutes = 0;
    while (d.getMonth() === index) {
      if (p.week.includes(d.getDay())) minutes += p.minutes;
      d.setDate(d.getDate() + 1);
    }
    months.set(id, minutes);
    return minutes;
  }
  function day(p, salary, k) {
    const s = slot(p, k);
    const weight = s.kind === "partial" ? s.percent / 100 : weights[s.kind];
    const start = date(k), end = date(k);
    start.setMinutes(s.start); end.setMinutes(s.start + s.minutes);
    // During a spring-forward gap civil times may normalize to the same instant.
    const duration = Math.max(0, +end - +start);
    const hourly = salary * 60 / monthBase(p, k);
    const amount = duration > 0 ? hourly * s.minutes / 60 * weight : 0;
    return { ...s, key: k, startTime: +start, endTime: +end, duration, hourly, amount };
  }
  function portion(s, from, to) {
    if (!s.duration || s.kind === "off") return 0;
    return Math.max(0, Math.min(to, s.endTime) - Math.max(from, s.startTime));
  }
  function payFor(s, ms) { return s.amount && ms ? s.amount * ms / s.duration : 0; }
  function month(p, salary, k, now) {
    let forecast = 0, accrued = 0, workHours = 0;
    const start = first(k), end = first(k, 1);
    for (let i = start; i < end; i = add(i, 1)) {
      const s = day(p, salary, i);
      forecast += s.amount; accrued += payFor(s, portion(s, -Infinity, now));
      if (s.kind === "work") workHours += s.minutes / 60;
    }
    return { forecast, accrued, workHours, hourly: salary * 60 / monthBase(p, k) };
  }
  function active(s, now) { return s.kind !== "off" && now >= s.startTime && now < s.endTime; }
  const clocks = new WeakMap();
  function clockDay(state, now) {
    const stored = clocks.get(state);
    if (stored && now >= stored.start && now < stored.end) return stored;
    const p = state.roster, salary = state.pay.salary, anchor = state.rosterClock;
    const today = key(new Date(now)), previous = add(today, -1);
    // Cache all completed shifts before yesterday. At frame time only two adjacent shifts need evaluation.
    let past = 0;
    for (let k = add(key(new Date(anchor.since)), -1); k < previous; k = add(k, 1)) {
      const s = day(p, salary, k);
      past += payFor(s, portion(s, anchor.since, now));
    }
    const entry = { start: +date(today), end: +date(add(today, 1)), past, yesterday: day(p, salary, previous), today: day(p, salary, today) };
    clocks.set(state, entry);
    return entry;
  }
  function live(state, now) {
    const a = state.rosterClock, { past, yesterday, today } = clockDay(state, now);
    const s = active(yesterday, now) ? yesterday : today;
    const inShift = active(s, now);
    const payStatus = inShift || s.kind === "off" ? s.kind : now < s.startTime ? "before" : "after";
    const paidMs = slot => slot.amount > 0 ? portion(slot, a.since, now) : 0;
    const ms = paidMs(s);
    const total = a.base + past + payFor(yesterday, paidMs(yesterday)) + payFor(today, paidMs(today));
    const earned = payFor(s, ms) + (s.key === a.key ? a.carry : 0);
    const elapsed = ms + (s.key === a.key ? a.elapsed : 0);
    const remaining = payFor(s, portion(s, now, Infinity));
    const rate = inShift && s.duration ? s.amount * 3600000 / s.duration : 0;
    return { key: s.key, payStatus, status: rate > 0 ? "running" : payStatus === "after" ? "finished" : "paused",
      due: false, total, earned, elapsed, rate, hourly: s.hourly, remaining };
  }
  function validClock(a) {
    return Boolean(a && [a.since, a.base, a.carry, a.elapsed].every(n => Number.isFinite(n) && n >= 0) && goodKey(a.key));
  }
  return { kinds, key, date, add, first, defaults, valid, validClock, overlap, slot, day, month, monthBase, live };
})();
if (typeof module !== "undefined" && module.exports) module.exports = Roster;
