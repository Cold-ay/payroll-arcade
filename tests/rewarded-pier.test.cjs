const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const settings = require("../dist/pier-settings.js");
const src = (file) => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const unit = "/4812345/payroll/fishing";

function testSlot(overrides = {}) {
  const listeners = new Map(),
    scripts = [],
    destroyed = [],
    states = [];
  let timer,
    slots = 0,
    visible = 0;
  const slot = { addService() {} };
  const pub = {
    setPrivacySettings(v) {
      states.push(JSON.parse(JSON.stringify(v)));
    },
    setForceSafeFrame() {},
    addEventListener(k, fn) {
      listeners.set(k, fn);
    },
    removeEventListener(k, fn) {
      if (listeners.get(k) === fn) listeners.delete(k);
    },
  };
  const g = {
    cmd: [],
    enums: { OutOfPageFormat: { REWARDED: "rewarded" } },
    pubads: () => pub,
    defineOutOfPageSlot() {
      slots++;
      return overrides.unsupported ? null : slot;
    },
    enableServices() {},
    display() {},
    destroySlots(x) {
      destroyed.push(...x);
    },
  };
  const doc = {
    hidden: false,
    documentElement: { dataset: { ads: "eligible" } },
    querySelector: () => ({ nonce: "test-nonce" }),
    createElement: () => ({ remove() {} }),
    head: {
      append(s) {
        scripts.push(s);
      },
    },
  };
  const win = { googletag: g };
  win.top = win;
  const ctx = {
    window: win,
    document: doc,
    location: { origin: settings.gameOrigin, pathname: "/" },
    navigator: { onLine: true },
    ArcadePierSettings: { ...settings, adUnitPath: unit },
    setTimeout(fn) {
      timer = fn;
      return 1;
    },
    clearTimeout() {
      timer = null;
    },
    queueMicrotask,
  };
  Object.assign(ctx, overrides.context);
  const ads = vm.runInNewContext(src("pier/rewarded.js") + "\nPierRewarded", ctx);
  const calls = [];
  const events = {
    ready: () => calls.push("ready"),
    granted: () => calls.push("reward"),
    end: (r) => calls.push(r),
  };
  return {
    ads,
    doc,
    ctx,
    g,
    scripts,
    calls,
    events,
    states,
    destroyed,
    slots: () => slots,
    visible: () => visible,
    timeout: () => timer?.(),
    loaded() {
      g.apiReady = true;
      for (const fn of g.cmd.splice(0)) fn();
      g.cmd.push = (fn) => fn();
    },
    emit(name, fields = {}) {
      listeners.get(name)?.({
        slot,
        makeRewardedVisible() {
          visible++;
          return true;
        },
        ...fields,
      });
    },
  };
}

test("blank publisher settings stay off; seller and approval records use actual account data", async () => {
  const { accountMeta, sellerFile, eligible } = await import("../server/pier-publisher.mjs");
  const pier = new Request(settings.gameOrigin);
  const unpublished = { ...settings, adUnitPath: "", publisherId: "", authorizedSellers: [] };
  assert.equal(settings.validUnit(unpublished.adUnitPath), false);
  assert.equal(accountMeta(pier, unpublished), null);
  assert.equal(sellerFile(pier, unpublished).status, 404);
  assert.equal(settings.validUnit("/6355419/Travel/Europe/France/Paris"), false);
  assert.equal(settings.validUnit("/22639388115/rewarded_web_example"), false);
  assert.equal(settings.validUnit(unit), true);
  assert.equal(settings.validUnit("/123,456/pier/after_round"), true);
  const config = {
    ...settings,
    adUnitPath: unit,
    publisherId: "pub-1234567890123456",
    authorizedSellers: ["google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0"],
  };
  assert.equal(accountMeta(pier, config), "ca-pub-1234567890123456");
  assert.equal(await sellerFile(pier, config).text(), config.authorizedSellers[0] + "\n");
  for (const origin of [...settings.dashboardOrigins, "https://preview.payroll-arcade-pier.pages.dev"]) {
    assert.equal(accountMeta(new Request(origin), config), null);
    assert.equal(sellerFile(new Request(origin), config).status, 404);
  }
  const req = (origin, country, gpc) => ({
    url: origin + "/",
    cf: { country },
    headers: new Headers(gpc ? { "Sec-GPC": "1" } : {}),
  });
  assert.equal(eligible(req(settings.gameOrigin, "HK"), config), true);
  assert.equal(eligible(req(settings.gameOrigin, "US", true), config), false);
  assert.equal(eligible(req(settings.gameOrigin, "GB"), config), false);
  assert.equal(eligible(req(settings.home, "HK"), config), false);
  for (const path of ["/privacy", "/guide/taipei/", "/ads.txt", "/missing"]) {
    const request = req(settings.gameOrigin, "HK");
    request.url = settings.gameOrigin + path;
    assert.equal(eligible(request, config), false);
  }
});

test("one rewarded slot, real readiness, deliberate show, grant once; closing always destroys", () => {
  const t = testSlot();
  assert.equal(t.scripts.length, 0);
  const ad = t.ads.request(t.events);
  assert.equal(t.scripts.length, 1);
  assert.match(t.scripts[0].src, /^https:\/\/pagead2\.googlesyndication\.com\//);
  assert.equal(t.scripts[0].nonce, "test-nonce");
  t.loaded();
  assert.equal(t.slots(), 1);
  assert.deepEqual(t.states, [{ limitedAds: true, restrictDataProcessing: true }]);
  t.emit("rewardedSlotGranted");
  t.emit("rewardedSlotReady", { slot: {} });
  assert.deepEqual(t.calls, []);
  t.emit("rewardedSlotReady");
  t.emit("rewardedSlotReady");
  assert.deepEqual(t.calls, ["ready"]);
  assert.equal(t.visible(), 0);
  assert.equal(ad.show(), true);
  assert.equal(t.visible(), 1);
  t.emit("rewardedSlotGranted");
  t.emit("rewardedSlotGranted");
  t.emit("rewardedSlotClosed");
  assert.deepEqual(t.calls, ["ready", "reward", "closed"]);
  assert.equal(t.destroyed.length, 1);
  ad.cancel();
  assert.equal(t.destroyed.length, 1);
});

test("skip, no fill, unsupported, timeout, late grant, concurrent attempts and hidden tab earn nothing", async () => {
  const t = testSlot(),
    a = t.ads.request(t.events);
  const other = [];
  t.ads.request({ ...t.events, end: (r) => other.push(r) });
  await Promise.resolve();
  assert.deepEqual(other, ["unavailable"]);
  t.loaded();
  t.emit("rewardedSlotReady");
  a.show();
  t.emit("rewardedSlotClosed");
  t.emit("rewardedSlotGranted");
  assert.deepEqual(t.calls, ["ready", "closed"]);
  const empty = testSlot();
  empty.ads.request(empty.events);
  empty.loaded();
  empty.emit("slotRenderEnded", { isEmpty: true });
  assert.deepEqual(empty.calls, ["empty"]);
  const late = testSlot();
  late.ads.request(late.events);
  late.timeout();
  late.loaded();
  assert.equal(late.slots(), 0);
  assert.deepEqual(late.calls, ["unavailable"]);
  const no = testSlot({ unsupported: true });
  no.ads.request(no.events);
  no.loaded();
  assert.deepEqual(no.calls, ["unavailable"]);
  const hidden = testSlot();
  const ad = hidden.ads.request(hidden.events);
  hidden.loaded();
  hidden.emit("rewardedSlotReady");
  hidden.doc.hidden = true;
  assert.equal(ad.show(), false);
  assert.deepEqual(hidden.calls, ["ready", "unavailable"]);
  const cancel = testSlot();
  cancel.ads.request(cancel.events).cancel();
  cancel.loaded();
  assert.equal(cancel.slots(), 0);
});

test("default unconfigured mode, non-game origin, embedded windows and privacy signals never load a tag", async () => {
  for (const alter of [
    (x) => (x.ctx.ArcadePierSettings.adUnitPath = ""),
    (x) => (x.ctx.location.origin = settings.home),
    (x) => (x.ctx.location.pathname = "/guide/macao/"),
    (x) => (x.doc.querySelector = () => null),
    (x) => (x.ctx.window.top = {}),
    (x) => (x.ctx.navigator.globalPrivacyControl = true),
    (x) => (x.doc.documentElement.dataset.ads = "off"),
  ]) {
    const t = testSlot();
    alter(t);
    t.ads.request(t.events);
    await Promise.resolve();
    assert.equal(t.scripts.length, 0);
    assert.deepEqual(t.calls, ["unavailable"]);
  }
});

test("a toy return consumes one dashboard-issued pass and survives a dashboard reload", () => {
  const values = new Map();
  let saved = 0;
  const link = () =>
    vm.runInNewContext(src("dist/pier-link.js") + '\nArcadePierLink.home("zh-HK", "zh-HK")', {
      window: { addEventListener() {} },
      ArcadePierSettings: settings,
      localStorage: {
        getItem: (key) => values.get(key) ?? null,
        removeItem: (key) => values.delete(key),
      },
      ArcadeFishing: {
        save() {
          saved++;
          return true;
        },
      },
    });
  const id = "a".repeat(32);
  const key = "payroll-arcade.pier-pass.v1." + id;
  for (const invalid of [null, "invalid", Date.now() - 10, Date.now() + 86400000]) {
    values.set(key, invalid);
    assert.equal(link().collect(id), false);
  }
  assert.equal(saved, 0);
  values.set(key, String(Date.now() + 60000));
  assert.equal(link().collect(id), true);
  assert.equal(link().collect(id), false);
  assert.equal(saved, 1);
});
