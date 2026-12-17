const { before, after } = require("node:test");
const assert = require("node:assert/strict");
const { join } = require("node:path");
const { chromium } = require("playwright");
const { start } = require("../fixtures/pa-01.cjs");

const origin = "https://payroll-arcade.test";
const shiftKey = "payroll-arcade.shift.v1";
let browser;
before(async () => {
  browser = await chromium.launch({ channel: "chrome" });
  console.log("Chrome", browser.version());
});
after(async () => browser?.close());

async function open(t, { width = 1440, height = 900, settings = {}, records = [], time = start, reducedMotion = "reduce", timezoneId = "Asia/Hong_Kong" } = {}) {
  const mobile = width < 600;
  const context = await browser.newContext({
    locale: "zh-HK", timezoneId, reducedMotion,
    viewport: { width, height }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1,
    storageState: { cookies: [], origins: [{
      origin,
      localStorage: Object.entries(settings).map(([name, value]) => ({ name, value })),
      indexedDB: records.length ? [{
        name: "payroll-arcade.rewards", version: 1,
        stores: [{ name: "bags", autoIncrement: false, indexes: [], records }],
      }] : [],
    }] },
  });
  const errors = [];
  t.after(async () => {
    await context.close();
    assert.deepEqual(errors, []);
  });
  context.on("weberror", event => errors.push(event.error().message));
  // Supply the actual site files to Chrome without a server or access to live endpoints.
  await context.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    const file = url.pathname === "/" ? "index.html" : url.pathname;
    return route.fulfill({ path: join(__dirname, "../../dist", file) });
  });
  // Leave the browser's Navigation Timing API intact for real reloads.
  if (time !== null) await context.clock.setFixedTime(new Date(time));
  return context;
}

async function tab(context, suffix = "") {
  const page = await context.newPage();
  await page.goto(origin + "/" + suffix);
  return page;
}

const savedShift = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), shiftKey);

async function checkPay(page, status, amount, elapsed, total = amount) {
  await page.waitForFunction(([status, elapsed]) =>
    document.querySelector("#run-state").textContent === status &&
    document.querySelector(".elapsed").textContent === elapsed, [status, elapsed]);
  assert.equal(await page.locator("#amount-major").textContent(), amount);
  assert.equal(await page.locator("#amount-tail").textContent(), "0000");
  assert.equal(await page.locator("#all-time").textContent(), total);
}

module.exports = { open, tab, shiftKey, savedShift, checkPay };
