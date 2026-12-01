const test = require("node:test");
const assert = require("node:assert/strict");
const P = require("../dist/payroll.js");
const R = require("../dist/roster.js");

const standard = { salary: 23000, days: 20, hours: 8, autoStop: true };
const at = (day, hour = 0) => +new Date(2026, 11, day, hour);
const date = "2026-12-01";
const week = R.defaults(standard);
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-7, actual + " vs " + expected);
const shift = (kind, minutes, percent = 100) => ({ kind, start: 540, minutes, percent });

test("both employment types support every pay basis with the same math and persist on reload", () => {
  for (const employment of ["part-time", "full-time"]) {
    for (const [basis, salary, expected] of [["hourly", 85, 340], ["daily", 640, 320], ["monthly", 25600, 640]]) {
      const pay = { ...standard, employment, basis, salary };
      const state = P.changePay(P.create(at(1, 9)), at(1, 9), pay);
      const restored = JSON.parse(JSON.stringify(state));
      assert.ok(P.valid(restored)); assert.equal(restored.pay.employment, employment);
      close(P.snapshot(restored, at(1, 13)).earned, expected);
    }
  }
});
test("daily manual shifts stop at one day rate, while hourly overtime can continue", () => {
  const daily = P.create(at(1, 9), { ...standard, basis: "daily", salary: 640, hours: 4, autoStop: false }, false);
  const done = P.settleIfDue(daily, at(1, 17));
  assert.equal(done.status, "finished");
  close(P.snapshot(done, at(2)).total, 640);
  const next = P.changeStatus(done, at(2, 9), "new");
  close(P.snapshot(next, at(2, 11)).total, 960);
  const hourly = P.create(at(1, 9), { ...standard, basis: "hourly", salary: 80, hours: 4, autoStop: false }, false);
  close(P.snapshot(hourly, at(1, 17)).earned, 640);
});
test("a short shift changes hourly pay while a complete short shift still earns one full day rate", () => {
  const plan = { ...week, days: { [date]: shift("work", 120), "2026-12-02": shift("partial", 240, 50), "2026-12-03": shift("unpaid", 480) } };
  const hourly = { ...standard, basis: "hourly", salary: 80 }, daily = { ...hourly, basis: "daily", salary: 640 };
  close(R.day(plan, hourly, date).amount, 160); close(R.day(plan, daily, date).amount, 640);
  close(R.day(plan, hourly, "2026-12-02").amount, 160); close(R.day(plan, daily, "2026-12-02").amount, 320);
  close(R.month(plan, hourly, date, at(1, 10)).forecast, 20 * 640 + 320);
  close(R.month(plan, daily, date, at(1, 10)).forecast, 21 * 640 + 320);
  const auto = P.applyRoster(P.create(at(1, 9), daily, false), at(1, 9), plan, true);
  close(P.snapshot(auto, at(1, 10)).earned, 320);
  close(P.snapshot(auto, at(1, 10)).remaining, 320);
  close(P.snapshot(auto, at(3, 18)).total, 960);
});
test("time-off estimates use the monthly equivalent for hourly and daily contracts", () => {
  for (const [basis, salary] of [["hourly", 100], ["daily", 400], ["monthly", 4800]]) {
    const pay = { ...standard, basis, salary, hours: 4, days: 12 };
    const result = P.leaveEstimate(pay, { unit: "days", duration: 1, kind: "partial", percent: 50 });
    close(result.monthPay, 4600); close(result.leavePay, 200); close(result.workPay, 4400);
  }
  const rosterPay = { ...standard, basis: "daily", salary: 500, rosterDays: 8, rosterHours: 4 };
  close(P.leaveEstimate(rosterPay, { unit: "hours", duration: 2, kind: "unpaid" }).monthPay, 3750);
});
test("legacy and mid-shift basis changes preserve banked pay in manual and automatic mode", () => {
  const legacy = { ...standard, salary: 16000 };
  assert.ok(P.validPay(legacy));
  const hourly = { ...legacy, salary: 80, basis: "hourly", employment: "part-time" };
  const daily = { ...hourly, basis: "daily", salary: 640 };
  const manual = P.changePay(P.create(at(1, 9), legacy, false), at(1, 11), hourly);
  close(P.snapshot(manual, at(1, 12)).total, 280);
  const plan = { ...week, days: { [date]: shift("work", 240) } };
  const auto = P.applyRoster(manual, at(1, 12), plan, true);
  const changed = P.changePay(auto, at(1, 12) + P.HOUR/2, daily);
  close(P.snapshot(changed, at(1, 18)).total, 280 + 40 + 80);
  for (const invalid of [{ basis:"weekly" }, { employment:"contract" }, { basis:null }]) {
    assert.equal(P.validPay({...legacy,...invalid}),false);
  }
});
test("an hourly night shift uses real elapsed hours across daylight saving", () => {
  const old = process.env.TZ;
  try {
    process.env.TZ = "America/New_York";
    const plan = { ...week, week: [6], start: 1320 };
    for (const [key, hours] of [["2026-03-07", 7], ["2026-10-31", 9]]) {
      close(R.day(plan, { ...standard, basis: "hourly", salary: 20 }, key).amount, hours * 20);
      close(R.day(plan, { ...standard, basis: "daily", salary: 160 }, key).amount, 160);
    }
  } finally { if (old === undefined) delete process.env.TZ; else process.env.TZ=old; }
});
test("extra leave starts from the edited calendar forecast and keeps existing paid leave in the month", () => {
  const pay = { ...standard, basis: "hourly", salary: 80 };
  const p = { ...week, days: { [date]: shift("work",120), "2026-12-02": shift("paid",240), "2026-12-03": shift("unpaid",480) } };
  const month = R.month(p,pay,date,at(1,9)), actual = { ...pay, rosterEstimate: month };
  close(month.forecast,13280);
  const full = P.leaveEstimate(actual, {unit:"hours", duration:2, kind:"paid"});
  close(full.monthPay,month.forecast); close(full.leavePay,480);
  const half = P.leaveEstimate(actual, {unit:"hours", duration:2, kind:"partial",percent:50});
  close(half.monthPay,13200); close(half.leavePay,400);
  const rest = { ...pay, rosterEstimate: { forecast:640, workPay:0, workHours:0, workDays:0 } };
  close(P.leaveEstimate(rest,{unit:"days",duration:0,kind:"unpaid"}).monthPay,640);
  assert.equal(P.leaveEstimate(rest,{unit:"days",duration:1,kind:"unpaid"}),null);
});
