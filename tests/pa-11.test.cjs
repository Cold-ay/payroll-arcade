const { test } = require("node:test");
const assert = require("node:assert/strict");
const { get } = require("../dist/locales.js");
const { advance } = require("../dist/shift-activity.js");
const { highlights, suggestion } = require("../dist/shift-receipt.js");

const hk = get("zh-HK"), active = { active: true, id: "v1-3" };
const row = { feeds: 0, plays: 0, reels: 0, newStamps: [] };
test("PA-11: actual interactions determine titles, older meals never imply milk tea", () => {
  for (const [fields, name] of [
    [{}, "鍵盤守護員"],
    [{ plays: 3 }, "貓咪最佳玩伴"],
    [{ feeds: 1 }, "貓咪開餐專員"],
    [{ feeds: 1, hadDrink: true }, "凍奶茶首席品評員"],
    [{ reels: 2 }, "碼頭提竿高手"],
    [{ feeds: 2, reels: 1 }, "開餐摸魚兩項全能"],
    [{ feeds: 1, hadDrink: true, reels: 1 }, "飲茶摸魚兩項全能"],
  ]) assert.equal(highlights({ ...row, ...fields }, hk.t).rank, name);
});

test("PA-11: only an accepted drink updates the recap, including after a later snack and retries", () => {
  const action = { id: active.id, count: "feeds", seq: 1, source: "1234567890abcdef" };
  const plain = advance(undefined, active, hk.code, action);
  assert.deepEqual(advance(plain, active, hk.code, { ...action, drink: true }), plain);
  const tea = advance(plain, active, hk.code, { ...action, seq: 2, drink: true });
  const snack = advance(tea, active, hk.code, { ...action, seq: 3 });
  const end = { ...active, active: false, ended: true };
  const receipt = advance(snack, end);
  assert.deepEqual(advance(receipt, end), receipt);
  assert.equal(receipt.last.feeds, 3);
  assert.equal(receipt.last.hadDrink, true);
  const next = advance(receipt, { ...active, id: "v1-4" }, hk.code);
  assert.equal(next.current.hadDrink, undefined);
  assert.deepEqual(next.last, receipt.last);
});

test("PA-11: highlights allow only non-financial fields and real new stamps, without mutating the original", () => {
  const last = Object.freeze({ ...row, id: "v1-7", cities: ["zh-HK"], completed: true,
    newStamps: Object.freeze(["zh-HK.boot", "zh-HK.boot", "zh-MO.boot"]), reels: 4,
    salary: 13245, earned: 129, elapsed: 8000000, points: 120, roster: {}, demo: true, activityId: "hidden" });
  assert.deepEqual(highlights(last, hk.t), {
    rank: "碼頭提竿高手", feeds: 0, plays: 0, reels: 4, newStamps: ["zh-HK.boot", "zh-MO.boot"],
  });
  for (const code of ["zh-HK", "zh-MO", "zh-TW", "en-US"]) {
    for (const entry of [row, last, { ...last, feeds: 1 }, { ...last, feeds: 1, plays: 1 }]) {
      const [icon, suggestionKey] = suggestion(entry);
      assert.ok(icon);
      assert.doesNotMatch(get(code).t(suggestionKey), /[0-9$%]/);
    }
  }
});
