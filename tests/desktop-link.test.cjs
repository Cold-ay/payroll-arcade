const test = require("node:test");
const assert = require("node:assert/strict");
const { createBridge, website } = require("../desktop/bridge.cjs");
const { parse, seal } = require("../dist/desktop-link.js");
const Payroll = require("../dist/payroll.js");
const Roster = require("../dist/roster.js");

async function fixture(t) {
  let latest,
    writes = 0;
  const bridge = createBridge(null, (value) => {
    latest = value;
    writes++;
  });
  const port = await bridge.listen();
  t.after(() => bridge.close());
  const endpoint = "http://127.0.0.1:" + port + "/sync";
  function post(value, origin = website) {
    return fetch(endpoint, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify(value),
    }).then((r) => r.status);
  }
  return {
    bridge,
    port,
    link: parse(bridge.invite()),
    post,
    get data() {
      return latest;
    },
    get writes() {
      return writes;
    },
  };
}
test("paired browser and offline cat share manual pay, pause, caps and revision ordering", async (t) => {
  const f = await fixture(t),
    start = Date.now(),
    pay = { basis: "daily", employment: "part-time", salary: 640, days: 20, hours: 4, autoStop: false };
  const state = Payroll.create(start, pay, false),
    pause = { ...Payroll.changeStatus(state, start + 3600000, "paused"), deskRevision: 1 };
  const packet = await seal(f.link, "zh-HK", state);
  assert.ok(!JSON.stringify(packet).includes("salary"));
  assert.equal(await f.post(packet), 204);
  assert.equal(Payroll.snapshot(f.data.state, start + 2 * 3600000).earned, 320);
  assert.equal(Payroll.snapshot(f.data.state, start + 9 * 3600000).earned, 640);
  const stopped = await seal(f.link, "zh-HK", pause);
  assert.equal(await f.post(stopped), 204);
  assert.equal(await f.post(packet), 204);
  assert.equal(await f.post(stopped), 204);
  assert.equal(f.writes, 2);
  assert.equal(Payroll.snapshot(f.data.state, start + 2 * 3600000).earned, 160);
});
test("regional roster, partial leave and midnight accrue identically after the browser exits", async (t) => {
  const f = await fixture(t),
    start = +new Date(2026, 10, 30, 18),
    pay = { basis: "hourly", employment: "part-time", salary: 90, days: 20, hours: 6, autoStop: true };
  const plan = Roster.defaults(pay);
  plan.days["2026-11-30"] = { kind: "partial", start: 1260, minutes: 300, percent: 50 };
  const state = Payroll.applyRoster(Payroll.create(start, pay, false), start, plan, true);
  assert.equal(await f.post(await seal(f.link, "zh-TW", state)), 204);
  const next = +new Date(2026, 11, 1, 1);
  assert.deepEqual(Payroll.snapshot(f.data.state, next), Payroll.snapshot(state, next));
  assert.equal(Payroll.snapshot(f.data.state, next).earned, 180);
});
test("refuses unrelated sites, tampered messages, old pairings and unsolicited region switches", async (t) => {
  const f = await fixture(t),
    state = Payroll.create(Date.now());
  const packet = await seal(f.link, "zh-HK", state);
  assert.equal(await f.post(packet, "https://unrelated.example"), 403);
  assert.equal(await f.post({ ...packet, data: packet.data.slice(4) }), 403);
  assert.equal(f.writes, 0);
  assert.equal(await f.post(packet), 204);
  assert.equal(await f.post(await seal(f.link, "en-US", state)), 409);
  const next = parse(f.bridge.invite());
  assert.equal(await f.post(await seal(next, "en-US", state)), 204);
  assert.equal(await f.post(packet), 403);
  f.bridge.forget();
  assert.equal(f.data, null);
  assert.equal(await f.post(await seal(next, "en-US", state)), 403);
});
test("the local relay is top-level only and only accepts the app Host header", async (t) => {
  const f = await fixture(t),
    url = "http://127.0.0.1:" + f.port + "/link";
  const res = await fetch(url);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-security-policy"), /frame-ancestors 'none'/);
  const http = require("node:http");
  const status = await new Promise((resolve) =>
    http.get(url, { headers: { Host: "elsewhere.example" } }, (r) => {
      r.resume();
      resolve(r.statusCode);
    }),
  );
  assert.equal(status, 403);
  assert.equal(parse("1.deadbeef12345678." + "a".repeat(43)), null);
});
