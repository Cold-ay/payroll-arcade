const { test } = require("node:test");
const assert = require("node:assert/strict");
const { open, tab, savedShift, shiftKey } = require("./dashboard.cjs");
const { shifts } = require("../fixtures/pa-01.cjs");

test("R06: refused clock-out keeps the original shift and retries in place once", async t => {
  const initial = shifts().paused;
  const context = await open(t, { settings:{ [shiftKey]:JSON.stringify(initial) } });
  const page = await tab(context);
  await page.evaluate(key => {
    const set = Storage.prototype.setItem;
    window.commits = 0;
    window.blockShift = true;
    Storage.prototype.setItem = function(k,v) {
      if (k === key && window.blockShift) throw new DOMException("test", "QuotaExceededError");
      const result = set.call(this,k,v);
      if (k === key && JSON.parse(v).status === "finished") window.commits++;
      return result;
    };
  }, shiftKey);
  await page.click("#finish-button");
  await page.click("#confirm-finish");
  await page.waitForFunction(() => !document.querySelector("#confirm-finish").disabled);
  assert.deepEqual(await savedShift(page), initial);
  assert.equal(await page.isVisible("#finish"), true, "Keep the retry control on screen");
  assert.match(await page.innerText("#finish"), /未能儲存/);
  assert.equal(await page.evaluate(() => window.commits), 0);
  await page.evaluate(() => { window.blockShift = false; });
  await page.click("#confirm-finish");
  await page.waitForSelector("#finish", {state:"hidden"});
  const saved = await savedShift(page);
  assert.equal(saved.status,"finished");
  assert.equal(saved.earned,initial.earned);
  assert.equal(await page.evaluate(() => window.commits), 1);
  await page.reload();
  assert.deepEqual(await savedShift(page), saved);
});
