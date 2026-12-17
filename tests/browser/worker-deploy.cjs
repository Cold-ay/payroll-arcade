const { test } = require("node:test");
const assert = require("node:assert/strict");
const { join } = require("node:path");
const { open, shiftKey, savedShift } = require("./dashboard.cjs");
const { shifts } = require("../fixtures/pa-01.cjs");

// These origins are intercepted before navigation. No live account, database or network.
test("Worker and preview keep the v1 ledger local while Pages still offers opt-in backup", async t => {
  const ctx = await open(t);
  ctx.setDefaultTimeout(5000);
  const before = shifts().paused;
  const calls = [];
  for (const [host, localOnly] of [
    ["payroll-arcade.example.workers.dev",true],
    ["abc123-payroll-arcade.example.workers.dev",true],
    ["payroll-arcade.pages.dev",false],
  ]) {
    const origin = "https://" + host;
    await ctx.route(origin + "/**", route => {
      const url = new URL(route.request().url());
      if (url.pathname.startsWith("/api/")) { calls.push(url.pathname); return route.abort(); }
      return route.fulfill({ path:join(__dirname,"../../dist",url.pathname === "/" ? "index.html" : url.pathname) });
    });
    const p = await ctx.newPage();
    await p.addInitScript(({site, key, value}) => {
      if (location.origin === site && !localStorage.getItem(key)) localStorage.setItem(key, value);
    }, {site:origin, key:shiftKey, value:JSON.stringify(before)});
    await p.goto(origin + "/#backup");
    await p.waitForSelector("#backup-dialog[open]");
    assert.equal(await p.isVisible("#backup-unavailable"), localOnly);
    assert.equal(await p.isVisible("#backup-setup"), !localOnly);
    assert.equal(await p.isVisible("#backup-import"), !localOnly);
    if (localOnly) {
      assert.match(await p.innerText("#backup-unavailable"), /主站/);
      assert.equal(await p.getAttribute("#backup-unavailable a","href"),"https://payroll-arcade.pages.dev/#backup");
      await p.click("#backup-close");
      await p.waitForFunction(() => !location.hash && !document.querySelector("#backup-dialog").open);
      await p.reload();
      await p.click("#backup-open");
      assert.equal(await p.isVisible("#backup-unavailable"), true);
    }
    assert.deepEqual(await savedShift(p),before);
    await p.close();
  }
  assert.deepEqual(calls,[]);
});
