const { test } = require("node:test");
const assert = require("node:assert/strict");
const { create, bit, decode, encode } = require("../dist/pier-book.js");

const prefix = "payroll-arcade.pier-stamp.v1.";
const ports = ["zh-HK", "zh-MO", "zh-TW", "en-US"];
const kinds = ["fish", "mouse", "boot"];
function storage(rows = {}) {
  const data = new Map(Object.entries(rows));
  let writes = 0;
  return {
    data, get writes() { return writes; },
    getItem: key => data.get(key) ?? null,
    setItem(key, value) { writes++; data.set(key, value); },
  };
}

test("PA-09: two fresh stores merge only real pier + species pairs, including original v1 records", () => {
  const home = storage({ "payroll-arcade.pier-toy.v1": "submarine" });
  const pier = storage({
    [prefix + "zh-HK.boot"]: "1", [prefix + "zh-MO.mouse"]: "1",
    [prefix + "zh-HK.mouse"]: "0", [prefix + "zh-HK.crab"]: "1", [prefix + "unknown.fish"]: "1",
  });
  const a = create(() => home), b = create(() => pier);
  assert.equal(a.read(), 0);
  assert.equal(b.read(), bit("zh-HK", "boot") | bit("zh-MO", "mouse"));
  assert.equal(a.land("zh-HK", "mouse"), "new");
  assert.equal(a.land("zh-HK", "mouse"), "repeat");
  assert.equal(home.writes, 1);
  b.merge(a.read());
  a.merge(b.read());
  assert.equal(a.read(), b.read());
  assert.equal(a.read(), bit("zh-HK", "mouse") | bit("zh-HK", "boot") | bit("zh-MO", "mouse"));
  assert.equal(b.land("zh-MO", "mouse"), "repeat");
  assert.equal(pier.writes, 1);
  assert.equal(home.data.get("payroll-arcade.pier-toy.v1"), "submarine");
  assert.equal(pier.data.get(prefix + "zh-HK.crab"), "1");
});

test("PA-09: concurrent stores keep each distinct stamp, cap at twelve and never mint from unknown data", () => {
  const db = storage(), a = create(() => db), b = create(() => db);
  for (const value of [-1, 4096, "fff", null, 1.3, NaN]) a.merge(value);
  for (const [port, kind] of [["HK","fish"], ["zh-HK","constructor"], ["zh-HK",["boot"]]]) a.land(port, kind);
  assert.equal(db.writes, 0);
  for (const port of ports) for (const kind of kinds) {
    assert.equal(a.land(port, kind), "new");
    assert.equal(b.land(port, kind), "repeat");
  }
  assert.equal(db.writes, 12);
  assert.equal(b.read(), 4095);
  a.merge(4095);
  assert.equal(db.writes, 12);
});

test("PA-09: fragments encode exactly twelve slots and reject malformed, oversized and extra fields", () => {
  for (let n = 0; n < 4096; n++) assert.equal(decode(encode(n)), n);
  for (const s of ["", "0", "ff", "ffff", "1.2", "-01", "XYZ", "002&salary=100", "002\n", null, 123]) {
    assert.equal(decode(s), null);
  }
  assert.equal(encode(null), null);
});

test("PA-09: a partial merge, storage denial and a silent write failure never report unsaved stamps", () => {
  const db = storage(), book = create(() => db);
  const save = db.setItem;
  db.setItem = (key, value) => { if (key.endsWith("mouse")) throw Error("Quota"); save(key, value); };
  book.merge(7);
  assert.equal(book.read(), 5);
  assert.ok(book.pending);
  db.setItem = () => {};
  assert.equal(book.land("zh-HK", "mouse"), "unsaved");
  assert.equal(book.read(), 5);
  db.setItem = save;
  book.retry();
  assert.equal(book.read(), 7);
  assert.equal(book.pending, 0);
  const blocked = create(() => { throw Error("denied"); });
  assert.equal(blocked.land("zh-HK", "boot"), "unsaved");
  assert.equal(blocked.read(), null);
});
