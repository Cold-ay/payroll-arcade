// Run on a real desktop with "npm run test:desktop". Use a fresh Electron profile and a local test ledger.
const assert = require("node:assert/strict");
const http = require("node:http");
const path = require("node:path");
const fs = require("node:fs");
const { BrowserWindow } = require("electron");
const { setTimeout: delay } = require("node:timers/promises");
const exec = require("node:util").promisify(require("node:child_process").execFile);
const Payroll = require("../dist/payroll.js");
async function until(check, name) {
  for (let i = 0; i < 120; i++) {
    if (await check()) return;
    await delay(100);
  }
  throw Error("Timed out: " + name);
}
async function movePointer(screen, pos) {
  if (process.platform === "darwin") {
    await exec("/usr/bin/osascript", [
      "-l",
      "JavaScript",
      "-e",
      "ObjC.import('CoreGraphics'); $.CGWarpMouseCursorPosition({x:" + pos.x + ",y:" + pos.y + "});",
    ]);
  } else {
    const point = screen.dipToScreenPoint(pos);
    await exec("powershell.exe", [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.Cursor]::Position = [System.Drawing.Point]::new(" +
        point.x +
        "," +
        point.y +
        ")",
    ]);
  }
}
module.exports = async function smoke({ app, win, bridge, screen, profile, menu, mouseIgnored }) {
  const root = path.resolve(__dirname, "../dist");
  const server = http.createServer((req, res) => {
    const name = new URL(req.url, "http://localhost").pathname,
      file = path.join(root, name === "/" ? "/index.html" : name);
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) {
      res.writeHead(404);
      return res.end();
    }
    const type = {
      ".html": "text/html",
      ".js": "text/javascript",
      ".css": "text/css",
      ".mp4": "video/mp4",
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".gif": "image/gif",
      ".ttf": "font/ttf",
    };
    res.setHeader("Content-Type", type[path.extname(file)] || "application/octet-stream");
    fs.createReadStream(file).pipe(res);
  });
  let board;
  try {
    await new Promise((resolve, reject) => server.once("error", reject).listen(8000, "127.0.0.1", resolve));
    const pet = (code) => win.webContents.executeJavaScript(code);
    await until(() => pet("!!document.body.dataset.engine"), "3D scene");
    assert.equal(win.isAlwaysOnTop(), true);
    assert.equal(win.isFocusable(), false);
    board = new BrowserWindow({ width: 640, height: 640, show: true, webPreferences: { sandbox: true } });
    const page = (code) => board.webContents.executeJavaScript(code);
    await board.loadURL("http://127.0.0.1:8000/?region=zh-HK");
    const state = Payroll.create(
      Date.now() - 3600000,
      { basis: "hourly", salary: 100, days: 20, hours: 8, autoStop: true },
      false,
    );
    await page("localStorage.setItem('payroll-arcade.shift.v1'," + JSON.stringify(JSON.stringify(state)) + ")");
    await board.loadURL("http://127.0.0.1:8000/?region=zh-HK&test=1#deskpet=" + bridge.invite());
    await until(() => page("document.querySelector('#desktop-dialog').open"), "pairing dialog");
    // Drop the first acknowledgement after the desktop has accepted the invitation.
    await page(`const directFetch = window.fetch;
      window.fetch = async (...args) => {
        const response = await directFetch(...args);
        if (String(args[0]).endsWith('/sync') && response.ok) {
          window.fetch = directFetch;
          throw Error('Test lost acknowledgement');
        }
        return response;
      }; void 0`);
    await page("document.querySelector('#desktop-connect').click()");
    await until(() => profile().state?.pay.salary === 100, "existing browser ledger");
    await until(
      () => page("document.querySelector('#desktop-status').textContent.includes('未連到')"),
      "lost acknowledgement",
    );
    await page("document.querySelector('#desktop-connect').click()");
    const synced = () => page("document.querySelector('#desktop-status').textContent.includes('已同步')");
    await until(synced, "retry consumed invite with the new session key");
    assert.equal(
      await page(`new Promise((resolve, reject) => {
      const open = indexedDB.open('payroll-arcade.desktop-keys');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result, request = db.transaction('links').objectStore('links').get('active');
        request.onsuccess = () => {
          const key = request.result?.key;
          db.close();
          const marker = JSON.parse(localStorage.getItem('payroll-arcade.desktop-link.v1'));
          resolve(key instanceof CryptoKey && !key.extractable && key.algorithm.name === 'AES-GCM' &&
            key.usages.includes('encrypt') && !marker.code && marker.id === request.result.id);
        };
        request.onerror = () => reject(request.error);
      };
    })`),
      true,
    );
    const savedSettings = JSON.parse(
      fs.readFileSync(path.join(app.getPath("userData"), "desk-pet.json"), "utf8"),
    );
    assert.doesNotMatch(JSON.stringify(savedSettings), /"salary"|"key"|"pair"/);
    console.log("Desktop secure storage:", savedSettings.protectedPair ? "protected on disk" : "session only");
    const readMoney = () =>
      pet("document.querySelector('#amount').textContent+document.querySelector('#tail').textContent");
    const first = await readMoney();
    await until(async () => (await readMoney()) !== first, "live counter in a background panel");
    await page(
      "document.querySelector('#desktop-dialog').close();document.querySelector('#clock-button').click()",
    );
    await until(() => profile().state?.status === "paused", "pause from the website");
    const boardMoney = await page(
      "'HK$'+document.querySelector('#amount-major').textContent+document.querySelector('#amount-tail').textContent",
    );
    assert.equal(await readMoney(), boardMoney);
    await delay(200);
    assert.equal(await readMoney(), boardMoney);
    await board.loadURL("http://127.0.0.1:8000/?region=zh-HK&test=reconnect");
    await until(synced, "reload and reconnect from the stored browser key without a pairing code");
    assert.equal(await readMoney(), boardMoney);
    // Exercise the fallback path with direct fetch deliberately unavailable.
    await page(
      "window.fetch = new Proxy(window.fetch, {apply(target,self,args){if(String(args[0]).endsWith('/sync')) return Promise.reject(Error('direct disabled'));return Reflect.apply(target,self,args);}}); void 0",
    );
    await page(
      "document.querySelector('#desktop-pet').click();document.querySelector('#desktop-relay').click()",
    );
    await until(
      () => BrowserWindow.getAllWindows().some((w) => w.webContents.getURL().includes("/link#")),
      "local relay",
    );
    await page(
      "document.querySelector('#desktop-dialog').close();document.querySelector('#clock-button').click()",
    );
    await until(() => profile().state?.status === "running", "resume through the local relay");
    board.focus();
    await page(
      "const field=document.createElement('textarea');field.id='test-editor';document.body.append(field);field.focus();",
    );
    await until(() => page("document.activeElement.id==='test-editor'"), "editor focus");
    const [w, h] = win.getSize(),
      x = Math.round(w * 0.48),
      y = Math.round(h * 0.43);
    for (const type of ["mouseDown", "mouseUp"])
      win.webContents.sendInputEvent({ type, button: "left", clickCount: 1, x, y });
    await until(() => pet("document.body.dataset.action==='pat'"), "tap the cat");
    assert.equal(await page("document.activeElement.id"), "test-editor");
    assert.equal(win.isFocused(), false);
    const clickThrough = menu.items.find((i) => i.type === "checkbox");
    const setClickThrough = (value) => {
      const stored = () =>
        JSON.parse(fs.readFileSync(path.join(app.getPath("userData"), "desk-pet.json"), "utf8")).passThrough;
      if (stored() !== value) clickThrough.click(clickThrough);
      assert.equal(stored(), value);
    };
    setClickThrough(true);
    assert.equal(win.isFocusable(), false);
    assert.equal(mouseIgnored(), true);
    const size = menu.items.find((i) => i.submenu).submenu.items[0];
    size.click(size);
    assert.equal(win.getSize()[0], 175);
    size.checked = true;
    setClickThrough(false);
    const med = menu.items.find((i) => i.submenu).submenu.items[1];
    med.click(med);
    if (process.env.PAYROLL_TEST_POINTER === "1") {
      const previous = screen.getCursorScreenPoint(),
        original = win.getBounds();
      try {
        const center = { x: original.x + x, y: original.y + y };
        await movePointer(screen, center);
        console.log("Native pointer", screen.getCursorScreenPoint(), "target", center);
        await until(() => !mouseIgnored(), "cat silhouette receives a click");
        win.webContents.sendInputEvent({ type: "mouseDown", button: "left", clickCount: 1, x, y });
        await delay(130);
        await movePointer(screen, { x: center.x - 62, y: center.y - 28 });
        await until(() => Math.abs(win.getBounds().x - original.x + 62) < 3, "drag repositions native window");
        win.webContents.sendInputEvent({ type: "mouseUp", button: "left", clickCount: 1, x, y });
        await delay(150);
        const moved = win.getBounds();
        await movePointer(screen, { x: moved.x + 3, y: moved.y + 3 });
        await until(mouseIgnored, "transparent corner passes pointer to the app below");
        await movePointer(screen, { x: moved.x + x, y: moved.y + y });
        await until(() => !mouseIgnored(), "hover the cat again");
        setClickThrough(true);
        assert.equal(mouseIgnored(), true);
        setClickThrough(false);
        await until(() => !mouseIgnored(), "restore touch from tray");
        assert.equal(await page("document.activeElement.id"), "test-editor");
        console.log("PASS: native cursor drag, transparent corner and reversible click-through");
      } finally {
        await movePointer(screen, previous);
      }
    }
    for (const other of BrowserWindow.getAllWindows()) if (other !== win) other.destroy();
    const closed = await readMoney();
    await until(async () => (await readMoney()) !== closed, "offline ticking");
    const output = process.env.PAYROLL_PET_PREVIEW;
    if (output) {
      await delay(1500);
      const image = await win.webContents.capturePage();
      fs.writeFileSync(output, image.toPNG());
    }
    console.log(
      "PASS: " +
        process.platform +
        " / " +
        (await pet("document.body.dataset.engine")) +
        " · always on top, keyboard focus, pat, size, both transports, exact paused pay and earnings after browser exit",
    );
  } finally {
    server.close();
    if (board && !board.isDestroyed()) board.destroy();
  }
  app.quit();
};
