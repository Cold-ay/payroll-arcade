const test = require("node:test");
const assert = require("node:assert/strict");
const Roster = require("../dist/roster.js");
const Payroll = require("../dist/payroll.js");

const pay = { salary: 24000, days: 22, hours: 8, autoStop: true };
const at = (day, hour) => +new Date(2026, 11, day, hour);
const slot = (kind, start = 540, minutes = 480, percent = 100) => ({ kind, start, minutes, percent });
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, a + " != " + b);

test("PA-04: 176 clock hours and 184 December template hours preserve the total at both switches", () => {
  const plan = Roster.defaults(pay);
  const original = Payroll.create(at(16, 8), pay, false);
  const oneHour = Payroll.snapshot(original, at(16, 9)).total;
  assert.equal(pay.days * pay.hours, 176);
  assert.equal(oneHour.toFixed(2), "136.36");
  assert.equal(Roster.monthBase(plan, "2026-12-01") / 60, 184);
  const automatic = Payroll.applyRoster(original, at(16, 9), plan, true);
  const switched = Payroll.snapshot(automatic, at(16, 9));
  assert.equal(switched.hourly.toFixed(2), "130.43");
  close(switched.total, oneHour);
  const manual = Payroll.applyRoster(automatic, at(16, 10), plan, false);
  const beforePause = 24000 / 176 + 24000 / 184;
  close(Payroll.snapshot(manual, at(16, 11)).total, beforePause);
  close(Payroll.snapshot(Payroll.changeStatus(manual, at(16, 11), "running"), at(16, 12)).total, beforePause + oneHour);
});

test("PA-04: overnight summary uses the starting month until the exact shift end", () => {
  const plan = { ...Roster.defaults(pay), days: { "2026-12-31": slot("work", 1320, 240) } };
  const state = Payroll.applyRoster(Payroll.create(at(31, 22), pay, false), at(31, 22), plan, true);
  const clock = Payroll.snapshot(state, at(32, 1));
  const night = Roster.currentOrNext(plan, pay, at(32, 1));
  assert.equal(night.key, "2026-12-31");
  assert.equal(night.key, clock.key);
  close(night.hourly, 24000 / 184);
  const next = Roster.currentOrNext(plan, pay, at(32, 2));
  assert.equal(next.key, "2027-01-01");
  close(next.hourly, 24000 / 168);
  assert.equal(Roster.currentOrNext(plan, pay, at(32, 17)).key, "2027-01-04");
});

test("PA-04: paid, partial and unpaid leave keep the template rate and match the day details", () => {
  const plan = { ...Roster.defaults(pay), days: {
    "2026-12-16": slot("paid"), "2026-12-17": slot("partial", 540, 480, 25),
    "2026-12-18": slot("unpaid"), "2026-12-19": slot("work", 1200, 360),
  } };
  const summary = Roster.month(plan, pay, "2026-12-01", at(32, 1));
  assert.equal(summary.workHours, 166);
  close(summary.hourly, 24000 / 184);
  close(summary.forecast, 176 * 24000 / 184);
  close(summary.accrued, summary.forecast);
  for (const [date, kind, hours] of [[16, "paid", 8], [17, "partial", 2], [18, "unpaid", 0], [19, "work", 6]]) {
    const next = Roster.currentOrNext(plan, pay, at(date, 7));
    assert.equal(next.kind, kind);
    close(next.amount, hours * summary.hourly);
  }
});

test("PA-04: an entire month off has no hours and still finds the next date beyond it", () => {
  const plan = Roster.defaults(pay);
  for (let k = "2026-12-01"; k < "2027-01-01"; k = Roster.add(k, 1)) plan.days[k] = slot("off");
  assert.ok(Roster.valid(plan));
  const m = Roster.month(plan, pay, "2026-12-01", at(16, 12));
  assert.deepEqual([m.workDays, m.workHours, m.accrued, m.forecast], [0, 0, 0, 0]);
  assert.equal(Roster.currentOrNext(plan, pay, at(1, 0)).key, "2027-01-01");
  assert.equal(Roster.currentOrNext({ ...plan, week: [] }, pay, at(1, 0)), null);
});
