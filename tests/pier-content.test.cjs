const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");

test("a region preference wins over language negotiation; unknown inputs stay within the four editions", async () => {
  const { editionFor } = await import("../pier/editions.mjs");
  const decide = (query, languages) => editionFor(new Request("https://pier.test/" + query, {
    headers: { "Accept-Language": languages },
  }));
  assert.equal(decide("?region=zh-MO", "en-US"), "zh-MO");
  assert.equal(decide("?region=constructor", "zh-Hant-TW,en;q=0.5"), "zh-TW");
  assert.equal(decide("", "zh-HK;q=0.1, en-US;q=0.9"), "en-US");
  assert.equal(decide("", "de, en;q=0, zh-MO;q=0.4"), "zh-MO");
  assert.equal(decide("?region=unknown", "ja"), "zh-HK");
});

test("each edition publishes playable instructions, catch descriptions and a linked script-free illustrated guide in its original HTML", async () => {
  const { editions, guideHref } = await import("../pier/editions.mjs");
  const { renderPage } = await import("../pier/render-book.mjs");
  const { fieldNotes } = await import("../pier/field-notes.mjs");
  const template = fs.readFileSync(path.join(root, "pier/index.html"), "utf8");
  const controls = fs.readFileSync(path.join(root, "dist/index.html"), "utf8").match(/<!-- pier-round -->([\s\S]*?)<!-- \/pier-round -->/)[1];
  for (const [code, edition] of Object.entries(editions)) {
    const props = { template, code, round: controls, gameOrigin: "https://pier.test" };
    const game = renderPage(props), guide = renderPage({ ...props, guide: true }), notes = fieldNotes(code);
    assert.ok(game.includes('<html lang="' + code + '"'));
    assert.ok(game.includes('href="' + guideHref(code) + '"'));
    assert.ok(game.includes('<img src="/art/' + edition.slug + '.png"'));
    assert.ok(game.includes(notes.introduction));
    for (const entry of notes.steps) assert.ok(game.includes(entry.body));
    for (const [kind, entry] of Object.entries(notes.catches)) {
      assert.ok(game.includes(entry.identify));
      assert.ok(game.includes(entry.note));
      assert.ok(fs.existsSync(path.join(root, "pier/art", kind + ".png")));
    }
    assert.ok(guide.includes(notes.guideIntroduction));
    assert.doesNotMatch(guide, /<script\b|googlesyndication/i);
    for (const [port, info] of Object.entries(notes.ports)) {
      assert.ok(guide.includes(info.sketch));
      assert.ok(guide.includes(info.look));
      assert.ok(guide.includes('region=' + code + '&amp;port=' + port));
      assert.ok(fs.existsSync(path.join(root, "pier/art", editions[port].slug + ".png")));
    }
  }
});
