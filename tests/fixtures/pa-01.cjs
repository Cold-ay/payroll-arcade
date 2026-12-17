const Payroll = require("../../dist/payroll.js");

const start = Date.parse("2026-12-16T09:00:00+08:00");
const monthly = { employment: "full-time", basis: "monthly", salary: 17600, days: 22, hours: 8, autoStop: true };
const hourly = { ...monthly, employment: "part-time", basis: "hourly", salary: 80, hours: 4 };
const daily = { ...hourly, basis: "daily", salary: 600 };

// Roster dates are civil times in the device's own time zone.
const at = (day, hour) => +new Date(2026, 11, day, hour);
function shifts() {
  const demo = Payroll.create(start);
  const running = Payroll.changePay(demo, start, monthly);
  const paused = Payroll.changeStatus(running, start + 36_000, "paused");
  const finished = Payroll.changeStatus(paused, start + 60_000, "finished");
  const night = at(16, 22);
  const automatic = Payroll.applyRoster(Payroll.create(night, hourly, false), night, {
    week: [1, 2, 3, 4, 5], start: 540, minutes: 240,
    days: {
      "2026-12-16": { kind: "work", start: 1320, minutes: 240, percent: 100 },
      "2026-12-17": { kind: "off", start: 540, minutes: 240, percent: 100 },
      "2026-12-18": { kind: "partial", start: 540, minutes: 240, percent: 50 },
    },
  }, true);
  return { demo, running, paused, finished, automatic };
}

// Keep old records literal. Modern constructors must not silently upgrade the fixture.
const oldShift = {
  version: 1, demo: false, status: "paused", started: null,
  pay: { salary: 17600, days: 22, hours: 8, autoStop: true },
  prior: 500, elapsed: 3_600_000, earned: 100,
};
const legacy = {
  settings: {
    "payroll-arcade.region.v1": "zh-MO",
    "payroll-arcade.scene.v1.zh-MO": "zh-TW",
    "payroll-arcade.shift.v1": JSON.stringify({ ...oldShift, prior: 0 }),
    "payroll-arcade.shift.v1.zh-MO": JSON.stringify(oldShift),
    "payroll-arcade.treat-price.v1.zh-MO.personal.lunch": "55.5",
  },
  records: [
    { key: ["zh-HK", "personal"], value: { "milk-tea": { count: 1, spent: 20 } } },
    { key: ["zh-MO", "demo"], value: { "egg-tart": { count: 4, spent: 48 } } },
    { key: ["zh-MO", "personal"], value: {
      "egg-tart": { count: 2, spent: 24 },
      "coloane-postcard": { count: 1, spent: 400, played: true },
    } },
    { key: ["zh-MO", "personal", "treats"], value: [{ id: "pa-01-lunch", item: "lunch", cents: 5550 }] },
  ],
};

module.exports = { start, at, monthly, hourly, daily, shifts, legacy };
