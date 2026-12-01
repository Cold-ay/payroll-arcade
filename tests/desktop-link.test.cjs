const test = require("node:test");
const assert = require("node:assert/strict");
const { createBridge, website } = require("../desktop/bridge.cjs");
const { parse, seal, closeTicket, newSessionKey } = require("../dist/desktop-link.js");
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
  const invite = parse(bridge.invite());
  const link = { ...invite, key: newSessionKey() };
  function post(value, origin = website, forwarded) {
    return fetch(endpoint, {
      method: "POST",
      headers: {
        Origin: origin,
        "Content-Type": "application/json",
        ...(forwarded && { "X-Arcade-Origin": forwarded }),
      },
      body: JSON.stringify(value),
    }).then((r) => r.status);
  }
  return {
    bridge,
    port,
    invite,
    link,
    enroll: async (region, state) => post(await seal(invite, region, state, link.key)),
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
  assert.equal(await f.enroll("zh-HK", state), 204);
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
  assert.equal(await f.enroll("zh-TW", state), 204);
  const next = +new Date(2026, 11, 1, 1);
  assert.deepEqual(Payroll.snapshot(f.data.state, next), Payroll.snapshot(state, next));
  assert.equal(Payroll.snapshot(f.data.state, next).earned, 180);
});
test("an opted-in close pauses the exact millisecond once, including when it overtakes a settings change", async (t) => {
  const f = await fixture(t),
    at = Date.now(),
    local = "http://127.0.0.1:" + f.port;
  const initial = Payroll.create(
    at - 30000,
    { basis: "hourly", salary: 72, days: 20, hours: 6, autoStop: true },
    false,
  );
  await f.enroll("en-US", initial);
  const next = { ...initial, pay: { ...initial.pay, pauseOnClose: true }, deskRevision: 1 };
  const ticket = await closeTicket(f.link, "en-US", 1);
  async function close(packet, time = at, source = website, relay = false) {
    const res = await fetch(local + "/pause-on-close", {
      method: "POST",
      headers: {
        "Content-Type": "text/plain;charset=UTF-8",
        Origin: relay ? local : source,
        ...(relay ? { "X-Arcade-Origin": source } : {}),
      },
      body: JSON.stringify({ packet, at: time }),
    });
    return res.status;
  }
  assert.equal(await close(ticket, at, "https://example.org"), 403);
  assert.equal(await close(ticket, at - 180000), 400);
  assert.equal(await close(await seal(f.link, "en-US", next)), 403);
  assert.equal(await close(ticket, at, website, true), 204);
  assert.equal(f.data.state.status, "running");
  assert.equal(await f.post(await seal(f.link, "en-US", next)), 204);
  const expected = Payroll.pauseOnClose(next, at);
  assert.deepEqual(f.data.state, expected);
  assert.equal(expected.earned, 0.6);
  assert.equal(await close(ticket), 204);
  const resumed = { ...Payroll.changeStatus(expected, at + 500, "running"), deskRevision: 3 };
  await f.post(await seal(f.link, "en-US", resumed));
  assert.equal(await close(ticket), 204);
  assert.deepEqual(f.data.state, resumed);
  assert.equal(await close(await closeTicket(f.link, "zh-TW", 3)), 403);
});
test("last-page pause preserves opt-out shifts, scheduled shifts, finished shifts and daily caps", () => {
  const at = Date.now(),
    base = Payroll.create(at - 3600000);
  assert.equal(Payroll.pauseOnClose(base, at), base);
  const opted = { ...base, pay: { ...base.pay, pauseOnClose: true } };
  const auto = Payroll.applyRoster(opted, at, Roster.defaults(opted.pay), true);
  assert.equal(Payroll.pauseOnClose(auto, at), auto);
  const finished = Payroll.changeStatus(opted, at, "finished");
  assert.equal(Payroll.pauseOnClose(finished, at), finished);
  const daily = Payroll.create(
    at - 7200000,
    { basis: "daily", salary: 80, days: 20, hours: 1, autoStop: false, pauseOnClose: true },
    false,
  );
  const capped = Payroll.pauseOnClose(daily, at);
  assert.equal(capped.status, "finished");
  assert.equal(capped.earned, 80);
  assert.equal(Payroll.validPay({ ...base.pay, pauseOnClose: "yes" }), false);
});
test("refuses unrelated sites, tampered messages, old pairings and unsolicited region switches", async (t) => {
  const f = await fixture(t),
    state = Payroll.create(Date.now());
  const packet = await seal(f.link, "zh-HK", state);
  assert.equal(await f.post(packet, "https://unrelated.example"), 403);
  assert.equal(await f.post({ ...packet, data: packet.data.slice(4) }), 403);
  assert.equal(f.writes, 0);
  assert.equal(await f.enroll("zh-HK", state), 204);
  assert.equal(await f.post(await seal(f.link, "en-US", state)), 409);
  const next = parse(f.bridge.invite());
  const nextSession = { ...next, key: newSessionKey() };
  assert.equal(await f.post(await seal(next, "en-US", state, nextSession.key)), 204);
  assert.equal(await f.post(packet), 403);
  await f.bridge.forget();
  assert.equal(f.data, null);
  assert.equal(await f.post(await seal(nextSession, "en-US", state)), 403);
});
test("a one-time invitation becomes a separate origin-bound session even when the enrollment reply is lost", async (t) => {
  const f = await fixture(t),
    state = Payroll.create(Date.now()),
    local = "http://127.0.0.1:" + f.port;
  assert.equal(f.invite.oneTime, true);
  const initial = await seal(f.invite, "zh-HK", state, f.link.key);
  assert.equal(await f.post(initial), 204);
  assert.equal(await f.post(initial), 403);
  const tick = await seal(f.link, "zh-HK", { ...state, deskRevision: 1 });
  assert.equal(await f.post(tick, local, website), 204);
  assert.equal(await f.post(tick, "https://payroll-arcade-hk.spicy-dog-4235.chatgpt.site"), 403);
  assert.equal(await f.post(tick, local, "https://example.org"), 403);
  assert.equal(await f.post(tick, local), 403);
  assert.equal(await f.post(await seal(f.invite, "zh-HK", state)), 403);
  assert.equal(f.writes, 2);
});
test("standalone file pairing requires an explicit copied invite", async (t) => {
  const f = await fixture(t),
    state = Payroll.create(Date.now()),
    local = "http://127.0.0.1:" + f.port;
  assert.equal(await f.post(await seal(f.invite, "en-US", state, f.link.key), local, "null"), 403);
  const copied = parse(f.bridge.invite(true)),
    session = { ...copied, key: newSessionKey() };
  assert.equal(await f.post(await seal(copied, "en-US", state, session.key), local, "null"), 204);
  assert.equal(await f.post(await seal(session, "en-US", state), local, "null"), 204);
  assert.equal(await f.post(await seal(session, "en-US", state)), 403);
});
test("expired invitations are rejected; async commits and clear are ordered", async (t) => {
  let now = 0;
  const writes = [];
  const bridge = createBridge(
    null,
    async (value) => {
      if (value?.state.deskRevision === 1) await new Promise((r) => setTimeout(r, 15));
      writes.push(value?.state.deskRevision ?? null);
    },
    { now: () => now },
  );
  const port = await bridge.listen();
  t.after(() => bridge.close());
  async function send(packet) {
    return (
      await fetch("http://127.0.0.1:" + port + "/sync", {
        method: "POST",
        headers: { Origin: website, "Content-Type": "application/json" },
        body: JSON.stringify(packet),
      })
    ).status;
  }
  const state = Payroll.create(Date.now()),
    expired = parse(bridge.invite()),
    session = newSessionKey();
  now = 600001;
  assert.equal(await send(await seal(expired, "zh-HK", state, session)), 403);
  const invite = parse(bridge.invite()),
    link = { ...invite, key: session };
  assert.equal(await send(await seal(invite, "zh-HK", state, session)), 204);
  const first = await seal(link, "zh-HK", { ...state, deskRevision: 1 }),
    second = await seal(link, "zh-HK", { ...state, deskRevision: 2 });
  assert.deepEqual(await Promise.all([send(first), send(second)]), [204, 204]);
  assert.equal(writes.at(-1), 2);
  await bridge.forget();
  assert.equal(writes.at(-1), null);
  assert.equal(await send(second), 403);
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
