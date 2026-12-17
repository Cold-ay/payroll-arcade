// PA_RELEASE_BEFORE points to the previous release with its pier/public already built.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const { start, legacy } = require("../fixtures/pa-01.cjs");

const old = process.env.PA_RELEASE_BEFORE;
const next = path.resolve(__dirname, "../..");
const types = { ".css":"text/css", ".js":"text/javascript", ".html":"text/html", ".mp4":"video/mp4", ".png":"image/png", ".jpg":"image/jpeg", ".woff2":"font/woff2", ".svg":"image/svg+xml" };
const stamp = "payroll-arcade.pier-stamp.v1.zh-HK.boot";
const ledger = "payroll-arcade.shift.v1.zh-MO";

test("R03 R08 G02: warm cache update, concurrent old tab, rollback and upgrade", {skip: !old}, async t => {
  let version = old;
  const errors = [], scripts = new Set();
  let fetched = 0;
  async function serve(folder) {
    const server = http.createServer((req,res) => {
      const url = new URL(req.url, "http://127.0.0.1");
      const root = path.resolve(version,folder);
      const file = path.resolve(root, "." + url.pathname + (url.pathname.endsWith("/") ? "index.html" : ""));
      if (!file.startsWith(root + path.sep) || !fs.statSync(file,{throwIfNoEntry:false})?.isFile()) {
        if (url.pathname !== "/favicon.ico") errors.push("missing " + url.pathname);
        return res.writeHead(404).end();
      }
      if (url.pathname.endsWith(".js") && folder === "dist") {
        fetched++;
        if (version === old) scripts.add(url.pathname + url.search);
      }
      res.writeHead(200,{"Content-Type": types[path.extname(file)] || "application/octet-stream",
        "Cache-Control": url.searchParams.has("v") ? "public, max-age=86400, immutable" : "no-store"});
      fs.createReadStream(file).pipe(res);
    });
    await new Promise(ok => server.listen(0,"127.0.0.1",ok));
    t.after(() => server.close());
    return "http://127.0.0.1:" + server.address().port;
  }
  const home = await serve("dist"), pier = await serve("pier/public");
  const browser = await chromium.launch({channel:"chrome",args:["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1","--no-proxy-server"]});
  t.after(() => browser.close());
  const context = await browser.newContext({ timezoneId:"Asia/Hong_Kong",locale:"zh-HK",reducedMotion:"reduce",storageState:{cookies:[],origins:[
    {origin:home,localStorage:Object.entries(legacy.settings).map(([name,value]) => ({name,value})),
      indexedDB:[{name:"payroll-arcade.rewards",version:1,stores:[{name:"bags",autoIncrement:false,indexes:[],records:legacy.records}]}]},
    {origin:pier,localStorage:[{name:stamp,value:"1"}]}]} });
  context.setDefaultTimeout(8000);
  await context.clock.setFixedTime(new Date(start));
  context.on("weberror", e => errors.push(e.error().message));
  context.on("request", req => { if(![home,pier].includes(new URL(req.url()).origin) && /^https?:/.test(req.url())) errors.push("offsite"); });
  const visit = async (origin, isNew) => {
    const p = await context.newPage();
    await p.goto(origin);
    await p.waitForSelector(origin === home ? "#clock-button" : "#live-round:not([hidden])");
    assert.equal(await p.evaluate(() => typeof ArcadePierBook !== "undefined"), isNew);
    return p;
  };
  const check = async (p, balance) => {
    const data = await p.evaluate(async ([ledger,stamp]) => {
      const shift = JSON.parse(localStorage.getItem(ledger));
      const wallet = ArcadeRewards.view(600, await ArcadeRewards.load("zh-MO",false));
      return [Payroll.snapshot(shift,Date.now()).total,shift.status,wallet.available,wallet.counts["egg-tart"],wallet.counts["coloane-postcard"],
        (await ArcadeRewards.loadTreats("zh-MO",false))[0].cents,localStorage.getItem(stamp),localStorage.getItem("payroll-arcade.sound.v1")];
    }, [ledger,stamp]);
    assert.deepEqual(data,[600,"paused",balance,2,1,5550,"1","off"]);
    assert.equal(await p.innerText("#all-time"),"600.00");
  };
  const clock = async p => {
    for (const s of ["running","paused"]) {
      await p.click("#clock-button");
      await p.waitForFunction(([key,status]) => JSON.parse(localStorage.getItem(key)).status === status,[ledger,s]);
    }
  };
  const seal = p => p.evaluate(async () => {
    const api = ArcadeBackupData, code = api.newCode(), snap = await api.snapshot();
    return { code, item:await api.seal(snap,await api.keys(code)), digest:await api.digest(snap) };
  });
  const read = async (p,data) => assert.equal(await p.evaluate(async ({code,item,digest}) => {
    const api = ArcadeBackupData;
    return await api.digest(await api.open(item,await api.keys(code))) === digest;
  },data), true);
  const previous = await visit(home,false);
  await clock(previous);
  await previous.click("#sound-button");
  await previous.click("#sound-button");
  await previous.evaluate(key => localStorage.setItem(key,"1"),stamp);
  await check(previous,176);
  const copy = await seal(previous);
  const first = await visit(pier,false);
  await first.close();
  version = next;
  fetched = 0;
  const current = await visit(home,true);
  await check(current,176);
  await read(current,copy);
  const loaded = await current.evaluate(() => Array.from(document.scripts, s => s.getAttribute("src")).filter(Boolean));
  const hits = loaded.length - fetched;
  assert.equal(hits,loaded.filter(src => scripts.has("/" + src)).length);
  assert.ok(hits > 0);
  console.log("Upgrade: MOP 600, 176 points, 55.50 meal, stamp, sound, encrypted v1,",hits,"cached scripts");
  const spend = p => p.evaluate(async () => (await ArcadeRewards.redeem("zh-MO",false,{id:"test-item",value:100},() => 600)).status);
  assert.deepEqual((await Promise.all([spend(previous),spend(current)])).sort(),["insufficient","ok"]);
  await check(current,76);
  await previous.close();
  await clock(current);
  const after = await seal(current);
  await current.close();
  for (const build of [next,old,next]) {
    version = build;
    const book = await visit(pier,build === next);
    assert.equal(await book.evaluate(k => localStorage.getItem(k),stamp),"1");
    await book.close();
    const page = await visit(home,build === next);
    await check(page,76);
    await read(page,after);
    await clock(page);
    await check(page,76);
    await page.close();
    console.log(build === old ? "Rollback" : "Release", "MOP 600, 76 points, stamp on both sites, clock and encrypted backup OK");
  }
  assert.deepEqual(errors,[]);
});
