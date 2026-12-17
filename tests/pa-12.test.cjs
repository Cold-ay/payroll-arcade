const { test } = require("node:test");
const assert = require("node:assert/strict");
const { get } = require("../dist/locales.js");
const { shareCard } = require("../dist/shift-receipt.js");

const plain = { feeds: 0, plays: 0, reels: 0, newStamps: [] };
const secret = { id: "abcdef1234567890", demo: true, salary: 38192, earned: 733.65, prior: 12345,
  elapsed: 3120000, roster: { week: [1] }, price: 91.13, points: 500, cities: ["en-US"],
  rank: "private text", pose: "private pose", next: "private goal", caption: "do not copy" };

test("PA-12: only public counts, a fixed pose and a translated rank cross the export boundary", () => {
  const row = Object.freeze({ ...plain, ...secret, feeds: 1, hadDrink: true, plays: 2, reels: 4,
    newStamps: Object.freeze(["zh-MO.boot", "zh-HK.mouse", "zh-HK.mouse"]) });
  const card = shareCard(row, get("zh-HK").t);
  assert.deepEqual(card, { rank: "飲茶摸魚兩項全能", pose: "sip", feeds: 1, plays: 2, reels: 4, stamps: 2 });
  assert.deepEqual(shareCard({ ...row, ...plain, hadDrink: false }, get("zh-HK").t),
    { rank: "鍵盤守護員", pose: "play", feeds: 0, plays: 0, reels: 0, stamps: 0 });
});

test("PA-12: an older meal gets a snack pose and a public title in every language", () => {
  for (const [code, expected] of Object.entries({ "zh-HK": "貓咪開餐專員", "zh-MO": "澳門美食品評員",
    "zh-TW": "貓咪開飯專員", "en-US": "Cat Café Chef" })) {
    const { t } = get(code);
    const meal = shareCard({ ...plain, ...secret, feeds: 1 }, t);
    assert.equal(meal.pose, "snack");
    assert.equal(meal.rank, expected);
    assert.deepEqual(meal, shareCard({ ...plain, feeds: 1 }, t));
  }
});
