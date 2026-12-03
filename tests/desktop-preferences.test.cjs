const test = require("node:test");
const assert = require("node:assert/strict");
const { mkdtempSync, readFileSync, writeFileSync, rmSync } = require("node:fs");
const path = require("node:path");
const { tmpdir } = require("node:os");
const vm = require("node:vm");
const { openPreferences } = require("../desktop/preferences.cjs");
const Payroll = require("../dist/payroll.js");

test("slow settings acknowledgements preserve rapid edits to different cat options", async () => {
  const fields = new Map();
  function input(id) {
    if (!fields.has(id)) {
      fields.set(id, { addEventListener(name, fn) { this[name] = fn; } });
    }
    return fields.get(id);
  }
  const initial = { region: "zh-HK", size: 144, minSize: 96, maxSize: 360, showPay: true, edgeHide: true };
  const replies = [];
  let notify;
  vm.runInNewContext(readFileSync(require.resolve("../desktop/settings.js"), "utf8"), {
    document: { getElementById: input, documentElement: {}, addEventListener() {} },
    window: { catSettings: {
      read: async () => initial,
      onState(fn) { notify = fn; },
      change() { return new Promise(resolve => replies.push(resolve)); },
    } },
  });
  await Promise.resolve();
  const edge = input("edge-hide"), pay = input("show-pay");
  edge.checked = false;
  edge.change({ target: edge });
  pay.checked = false;
  pay.change({ target: pay });
  notify(initial);
  assert.equal(edge.checked, false);
  assert.equal(pay.checked, false);
  const both = { ...initial, edgeHide: false, showPay: false };
  notify(both);
  replies[1](both);
  await Promise.resolve();
  replies[0]({ ...initial, edgeHide: false });
  await Promise.resolve();
  assert.equal(edge.checked, false);
  assert.equal(pay.checked, false);
  notify({ ...both, edgeHide: true });
  assert.equal(edge.checked, true);
});

function setup(t) {
  const dir = mkdtempSync(path.join(tmpdir(), "arcade-prefs-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const values = new Map();
  const vault = {
    available: true,
    async isAsyncEncryptionAvailable() {
      return this.available;
    },
    async encryptStringAsync(text) {
      if (!this.available) throw Error("locked");
      const token = require("node:crypto").randomBytes(32);
      values.set(token.toString("hex"), text);
      return token;
    },
    async decryptStringAsync(bytes) {
      if (!this.available || !values.has(bytes.toString("hex"))) throw Error("locked");
      return { result: values.get(bytes.toString("hex")) };
    },
  };
  const file = path.join(dir, "desk-pet.json");
  const state = Payroll.create(Date.now(), { salary: 18765, hours: 8, days: 20, autoStop: true }, false);
  return { file, vault, state, disk: () => JSON.parse(readFileSync(file, "utf8")) };
}
test("legacy payroll migrates into protected storage and its old reusable invitation is retired", async (t) => {
  const { file, vault, state, disk } = setup(t);
  writeFileSync(
    file,
    JSON.stringify({
      port: 45001,
      size: "small",
      pair: { id: "old-id", key: "old-key", region: "zh-HK", state },
    }),
  );
  const store = await openPreferences(file, vault);
  assert.deepEqual(store.pair, { region: "zh-HK", state });
  assert.ok(disk().protectedPair);
  assert.equal(disk().port, 45001);
  assert.doesNotMatch(JSON.stringify(disk()), /salary|old-key|18765/);
  const again = await openPreferences(file, vault);
  assert.deepEqual(again.pair, store.pair);
});
test("a locked vault preserves the last encrypted record through layout changes and unlock", async (t) => {
  const { file, vault, state, disk } = setup(t);
  const store = await openPreferences(file, vault);
  const pair = {
    id: "0123456789abcdef",
    key: "secret",
    origin: "https://payroll-arcade.pages.dev",
    region: "zh-HK",
    state,
  };
  assert.equal(await store.setPair(pair), true);
  const sealed = disk().protectedPair;
  vault.available = false;
  const locked = await openPreferences(file, vault);
  assert.equal(locked.pair, null);
  locked.setLayout({ size: "small" });
  assert.equal(disk().protectedPair, sealed);
  await assert.rejects(locked.setPair(pair), { code: "VAULT_LOCKED" });
  vault.available = true;
  await locked.restore();
  assert.deepEqual(locked.pair, pair);
  await locked.setPair(null);
  assert.equal(disk().protectedPair, undefined);
});
test("a fresh cat still syncs for the session if the OS key store is unavailable", async (t) => {
  const { file, vault, state, disk } = setup(t);
  vault.available = false;
  const store = await openPreferences(file, vault);
  store.setLayout({ port: 44556 });
  assert.equal(await store.setPair({ region: "zh-TW", state }), false);
  assert.equal(store.pair.state, state);
  assert.equal(disk().protectedPair, undefined);
  assert.doesNotMatch(JSON.stringify(disk()), /salary|18765/);
  vault.available = true;
  await store.restore();
  assert.ok(disk().protectedPair);
});
test("a damaged preferences file survives startup and layout changes until the user pairs again", async (t) => {
  const { file, vault, state, disk } = setup(t);
  writeFileSync(file, "{");
  const store = await openPreferences(file, vault);
  store.setLayout({ size: "small" });
  assert.equal(readFileSync(file, "utf8"), "{");
  assert.equal(store.hasSavedPair, true);
  assert.equal(await store.setPair({ region: "zh-TW", state }), true);
  assert.ok(disk().protectedPair);
  vault.decryptStringAsync = async () => ({ result: "damaged payload" });
  const unreadable = await openPreferences(file, vault);
  assert.equal(unreadable.pair, null);
  assert.equal(unreadable.hasSavedPair, true);
});
