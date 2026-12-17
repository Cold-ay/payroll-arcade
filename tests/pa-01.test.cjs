const test = require("node:test");
const assert = require("node:assert/strict");
const Payroll = require("../dist/payroll.js");
const Roster = require("../dist/roster.js");
const Rewards = require("../dist/rewards.js");
const { start, at, hourly, daily, shifts, legacy } = require("./fixtures/pa-01.cjs");
const hour = 3_600_000;

function reload(shift) {
  const saved = JSON.parse(JSON.stringify(shift));
  assert.ok(Payroll.valid(saved));
  return saved;
}

test("PA-01: a fresh demo becomes a zero-balance monthly shift, 36 seconds earns exactly HK$1", () => {
  const { demo, running, paused, finished } = shifts();
  assert.equal(demo.demo, true);
  assert.equal(Payroll.snapshot(demo, start).earned.toFixed(6), "224.318182");
  assert.equal(running.demo, false);
  assert.equal(Payroll.perHour(running.pay), 100);
  assert.equal(Payroll.snapshot(running, start).total, 0);
  const first = { earned: 1, elapsed: 36_000, total: 1, due: false };
  assert.deepEqual(Payroll.snapshot(reload(running), start + 36_000), first);
  for (const saved of [paused, finished]) {
    assert.deepEqual(Payroll.snapshot(reload(saved), start + 24 * hour), first);
  }
  const resumed = Payroll.changeStatus(reload(paused), start + hour, "running");
  assert.deepEqual(Payroll.snapshot(resumed, start + hour + 36_000),
    { earned: 2, elapsed: 72_000, total: 2, due: false });
});

test("PA-01: hourly and daily four-hour shifts stop once at HK$320 and HK$600", () => {
  for (const [pay, half, full] of [[hourly, 160, 320], [daily, 300, 600]]) {
    const shift = Payroll.create(start, pay, false);
    const mid = Payroll.snapshot(shift, start + 2 * hour);
    assert.equal(mid.earned, half);
    assert.equal(mid.due, false);
    assert.equal(Payroll.snapshot(shift, start + 4 * hour - 1).due, false);
    const done = Payroll.settleIfDue(reload(shift), start + 4 * hour);
    assert.equal(done.status, "finished");
    const later = Payroll.settleIfDue(reload(done), start + 24 * hour);
    assert.deepEqual(later, done);
    assert.deepEqual(Payroll.snapshot(later, start + 24 * hour),
      { earned: full, elapsed: 4 * hour, total: full, due: false });
  }
});

test("PA-01: a scheduled four-hour day earns HK$300 halfway and HK$600 in full", () => {
  const pay = { ...daily, hours: 8 };
  const plan = { ...Roster.defaults(pay), minutes: 240 };
  const morning = at(16, 9);
  const shift = Payroll.applyRoster(Payroll.create(morning, pay, false), morning, plan, true);
  assert.equal(Payroll.snapshot(shift, at(16, 11)).earned, 300);
  assert.equal(Payroll.snapshot(reload(shift), at(16, 13)).total, 600);
});

test("PA-01: switching from monthly to hourly pay preserves both past and current earnings", () => {
  const { finished } = shifts();
  const next = Payroll.changeStatus(reload(finished), start + hour, "new");
  const changed = Payroll.changePay(next, start + 2 * hour, hourly);
  assert.equal(Payroll.snapshot(changed, start + 2 * hour).total, 101);
  assert.deepEqual(Payroll.snapshot(reload(changed), start + 3 * hour),
    { earned: 180, elapsed: 2 * hour, total: 181, due: false });
});

test("PA-01: overnight pay carries to the rest day and four hours of 50% leave add HK$160", () => {
  const { automatic } = shifts();
  const midnight = Payroll.snapshot(automatic, at(17, 0));
  assert.equal(midnight.key, "2026-12-16");
  assert.equal(midnight.earned, 160);
  assert.equal(midnight.remaining, 160);
  const reopened = reload(automatic);
  for (const time of [at(17, 2), at(17, 13), at(17, 23)]) {
    const off = Payroll.snapshot(reopened, time);
    assert.equal(off.payStatus, "off");
    assert.equal(off.earned, 0);
    assert.equal(off.total, 320);
  }
  const leave = Payroll.snapshot(reopened, at(18, 11));
  assert.equal(leave.payStatus, "partial");
  assert.equal(leave.rate, 40);
  assert.equal(leave.total, 400);
  const end = Payroll.snapshot(reload(reopened), at(18, 13));
  assert.equal(end.status, "finished");
  assert.equal(end.earned, 160);
  assert.equal(end.total, 480);
});

test("PA-01: a v1 monthly profile, old items and lunch receipt retain their original values", () => {
  const profile = JSON.parse(legacy.settings["payroll-arcade.shift.v1.zh-MO"]);
  assert.ok(Payroll.valid(profile));
  assert.equal(Payroll.perHour(profile.pay), 100);
  const { total } = Payroll.snapshot(profile, start);
  assert.equal(total, 600);
  const bag = legacy.records.find(({ key }) => key[0] === "zh-MO" && key[1] === "personal" && key.length === 2);
  const wallet = Rewards.view(total, bag.value);
  assert.equal(wallet.counts["egg-tart"], 2);
  assert.equal(wallet.tried["coloane-postcard"], true);
  assert.equal(wallet.spent, 424);
  assert.equal(wallet.available, 176);
  const receipts = legacy.records.find(({ key }) => key[2] === "treats").value;
  assert.equal(receipts.length, 1);
  assert.ok(Rewards.validReceipt(receipts[0]));
  assert.equal(receipts[0].cents, 5550);
});
