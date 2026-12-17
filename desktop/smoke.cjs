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
module.exports = async function smoke({
  app,
  win,
  bridge,
  screen,
  profile,
  getMenu,
  mouseIgnored,
  currentGesture,
}) {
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
    async function captureMotion(pose, count) {
      const folder = process.env.PAYROLL_PET_FRAMES;
      if (!folder) return;
      for (let i = 0; i < count; i++) {
        const image = await win.webContents.capturePage();
        fs.writeFileSync(path.join(folder, pose + "-" + String(i).padStart(2, "0") + ".png"), image.toPNG());
        await delay(75);
      }
    }
    const prefs = () =>
      JSON.parse(fs.readFileSync(path.join(app.getPath("userData"), "desk-pet.json"), "utf8"));
    const choose = (id) => {
      const item = getMenu().getMenuItemById(id);
      assert.ok(item, id);
      item.click(item);
    };
    const newBoard = () => {
      const board = new BrowserWindow({
        width: 640,
        height: 640,
        show: true,
        webPreferences: { sandbox: true },
      });
      // Browser popup tabs can stay open when their opener closes. Electron's test windows require an explicit opt-in.
      board.webContents.setWindowOpenHandler(({ url }) => {
        const target = new URL(url);
        return target.protocol === "http:" && target.hostname === "127.0.0.1" && target.pathname === "/link"
          ? { action: "allow", outlivesOpener: true }
          : { action: "deny" };
      });
      return board;
    };
    const closeWindow = (w) =>
      new Promise((resolve) => {
        w.once("closed", resolve);
        w.close();
      });
    const boardURL = "http://127.0.0.1:8000/?region=zh-HK";
    await until(() => pet("!!document.body.dataset.engine"), "3D scene");
    assert.equal(win.isAlwaysOnTop(), true);
    assert.equal(win.isFocusable(), false);
    assert.equal(win.getSize()[0], 144);
    board = newBoard();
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
    assert.equal(await page("location.hash.includes('deskpet=')"), false);
    assert.equal(await page(`(async () => {
      const marker = JSON.parse(localStorage.getItem('payroll-arcade.desktop-link.v1'));
      const snapshot = JSON.stringify(await ArcadeBackupData.snapshot());
      return !!marker?.id && !snapshot.includes(marker.id) && !snapshot.includes('desktop-link') &&
        !snapshot.includes('desktop-keys');
    })()`), true, "the actual paired browser backup excludes the desktop link");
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
    const webHidden = () => page("document.body.classList.contains('amounts-hidden')");
    const toggle = () => page("document.getElementById('amount-toggle').click()");
    const bubble = () => pet("getComputedStyle(document.querySelector('#bubble')).display !== 'none'");
    await toggle();
    assert.equal(await webHidden(), true);
    assert.equal(prefs().showPay, true);
    assert.equal(await bubble(), true);
    assert.equal(await readMoney(), boardMoney);
    await toggle();
    assert.equal(await webHidden(), false);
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
    // The pointer test runs after two resizes. Target the current silhouette on each drag.
    function grabPoint() {
      const [w, h] = win.getSize();
      return { x: Math.round(w * 0.48), y: Math.round(h * 0.43) };
    }
    const { x, y } = grabPoint();
    for (const type of ["mouseDown", "mouseUp"])
      win.webContents.sendInputEvent({ type, button: "left", clickCount: 1, x, y });
    await until(() => pet("document.body.dataset.action==='pat'"), "tap the cat");
    assert.equal(await page("document.activeElement.id"), "test-editor");
    assert.equal(win.isFocused(), false);
    const setClickThrough = (value) => {
      if (prefs().passThrough !== value) choose("pass-through");
      assert.equal(prefs().passThrough, value);
    };
    setClickThrough(true);
    assert.equal(win.isFocusable(), false);
    assert.equal(mouseIgnored(), true);
    choose("size-104");
    assert.equal(win.getSize()[0], 104);
    setClickThrough(false);
    choose("settings");
    const settings = () =>
      BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().endsWith("/settings.html"));
    await until(
      async () =>
        settings() &&
        (await settings().webContents.executeJavaScript(
          "document.getElementById('size-value')?.value==='104'",
        )),
      "open local cat settings",
    );
    const edit = (code) => settings().webContents.executeJavaScript(code);
    await edit(
      "const n=document.querySelector('#size-value');n.value=121;n.dispatchEvent(new Event('change'));",
    );
    await until(() => win.getSize()[0] === 121 && prefs().size === 121, "custom size");
    await edit("document.querySelector('#show-pay').click()");
    await until(async () => !await bubble(), "hide pay");
    assert.equal(await webHidden(), false);
    await toggle();
    await toggle();
    assert.equal(await bubble(), false);
    assert.equal(prefs().showPay, false);
    await edit("document.querySelector('#show-pay').click();document.querySelector('#edge-hide').click();");
    await until(() => !prefs().edgeHide && prefs().showPay, "independent edge and pay preferences");
    await until(bubble, "restore the desktop bubble");
    console.log("PA-20 paired backup and independent web and desktop amount controls passed");
    await edit("document.querySelector('#edge-hide').click()");
    await until(() => prefs().edgeHide, "edge hiding enabled again");
    await closeWindow(settings());
    choose("size-144");
    await captureMotion("typing", 10);
    choose("stretch");
    await until(() => pet("document.body.dataset.action==='stretch'"), "full-body stretch");
    await captureMotion("stretch", 17);
    board.focus();
    await page("document.querySelector('#test-editor').focus()");
    if (process.env.PAYROLL_TEST_POINTER === "1") {
      const previous = screen.getCursorScreenPoint(),
        original = win.getBounds();
      try {
        const { x, y } = grabPoint();
        const center = { x: original.x + x, y: original.y + y };
        await movePointer(screen, center);
        console.log("Native pointer", screen.getCursorScreenPoint(), "target", center);
        await until(() => !mouseIgnored(), "cat silhouette receives a click");
        win.webContents.sendInputEvent({ type: "mouseDown", button: "left", clickCount: 1, x, y });
        await until(currentGesture, "native press reached the cat");
        const grab = currentGesture();
        await movePointer(screen, { x: grab.cursor.x - 62, y: grab.cursor.y - 28 });
        await until(
          () => Math.abs(win.getBounds().x - grab.frame.x + 62) < 3,
          "drag repositions native window",
        );
        await until(() => pet("document.body.dataset.action==='lift'"), "held cat dangles during a drag");
        await captureMotion("lift", 10);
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
        const area = screen.getDisplayMatching(moved).workArea;
        const edge = { x: area.x + area.width - 2, y: area.y + Math.round(area.height * 0.46) };
        async function tuck() {
          const b = win.getBounds();
          const { x, y } = grabPoint();
          await movePointer(screen, { x: b.x + x, y: b.y + y });
          await until(() => !mouseIgnored(), "grabbable cat before tucking");
          win.webContents.sendInputEvent({ type: "mouseDown", button: "left", clickCount: 1, x, y });
          await until(currentGesture, "native press before edge drag");
          await movePointer(screen, edge);
          await until(() => pet("document.body.dataset.action==='lift'"), "carry to screen edge");
          win.webContents.sendInputEvent({ type: "mouseUp", button: "left", clickCount: 1, x, y });
          await until(() => pet("document.body.dataset.phase==='tucked'"), "tuck at outer screen edge");
          assert.equal(prefs().dock, "right");
          assert.equal(win.getBounds().width, 32);
        }
        await tuck();
        await captureMotion("paw", 1);
        const paw = win.getBounds(),
          px = Math.floor(paw.width / 2),
          py = Math.floor(paw.height / 2);
        await movePointer(screen, { x: paw.x + px, y: paw.y + py });
        await until(() => !mouseIgnored(), "paw can be clicked");
        for (const type of ["mouseDown", "mouseUp"])
          win.webContents.sendInputEvent({ type, button: "left", clickCount: 1, x: px, y: py });
        await until(() => win.getBounds().width === 144 && !prefs().dock, "tap the paw to return");
        // The native bounds change before the renderer finishes sliding back into view.
        await until(
          () => pet("document.body.dataset.phase==='open' && !document.body.classList.contains('emerging') && innerWidth===144"),
          "cat fully visible after paw return",
        );
        await tuck();
        setClickThrough(true);
        choose("reveal");
        await until(
          () => !prefs().dock && win.getBounds().width === 144,
          "recover a click-through cat from its tray",
        );
        setClickThrough(false);
        assert.equal(win.isFocused(), false);
        console.log("PASS: native lift, drag, edge tuck, paw return, tray recovery, focus and click-through");
      } finally {
        await movePointer(screen, previous);
      }
    }
    await closeWindow(board);
    for (const other of BrowserWindow.getAllWindows()) if (other !== win) other.destroy();
    const closed = await readMoney();
    await until(async () => (await readMoney()) !== closed, "offline ticking");
    board = newBoard();
    await board.loadURL(boardURL);
    await until(synced, "return to the running ledger");
    await page(
      "document.querySelector('#settings-button').click();document.querySelector('#pause-on-close').click();document.querySelector('#save-pay').click()",
    );
    await until(() => profile().state?.pay.pauseOnClose === true, "save last-page preference");
    const extra = newBoard();
    await extra.loadURL(boardURL);
    await until(
      () =>
        extra.webContents.executeJavaScript(
          "document.querySelector('#desktop-status').textContent.includes('已同步')",
        ),
      "second main tab syncs",
    );
    const beforeClose = profile().state.deskRevision;
    await closeWindow(extra);
    await delay(250);
    assert.equal(profile().state.deskRevision, beforeClose);
    assert.equal(profile().state.status, "running");
    board.hide();
    await delay(180);
    assert.equal(profile().state.status, "running");
    board.show();
    const loaded = new Promise((resolve) => board.webContents.once("did-finish-load", resolve));
    board.reload();
    await loaded;
    await until(
      () => profile().state?.status === "running" && profile().state.deskRevision >= beforeClose + 2,
      "reload preserves the running shift",
    );
    async function checkLastClose(viaRelay) {
      if (viaRelay) {
        await page(
          "window.fetch=new Proxy(window.fetch,{apply(target,self,args){if(/\\/(sync|pause-on-close)$/.test(String(args[0]))) return Promise.reject(Error('direct disabled'));return Reflect.apply(target,self,args);}});document.querySelector('#desktop-pet').click();document.querySelector('#desktop-relay').click()",
        );
        await until(synced, "local connection tab ready before close");
        const opener = board;
        board = newBoard();
        const blocked = board.webContents.id;
        board.webContents.session.webRequest.onBeforeRequest((request, reply) => {
          const url = new URL(request.url);
          reply({
            cancel:
              request.webContentsId === blocked &&
              url.hostname === "127.0.0.1" &&
              ["/sync", "/pause-on-close"].includes(url.pathname),
          });
        });
        await board.loadURL(boardURL);
        await until(synced, "another main tab inherits the loopback relay while direct sync is blocked");
        await closeWindow(opener);
        await page("document.querySelector('#clock-button').click()");
        await until(
          () => profile().state.status === "paused",
          "remaining tab can pause via the relay after its opener closes",
        );
        await page("document.querySelector('#clock-button').click()");
        await until(() => profile().state.status === "running", "remaining tab can resume via the relay");
      }
      await closeWindow(board);
      await until(
        () => profile().state?.status === "paused",
        viaRelay ? "last-page pause through relay" : "last-page pause from direct connection",
      );
      const paused = await readMoney();
      await delay(230);
      assert.equal(await readMoney(), paused);
      board = newBoard();
      await board.loadURL(boardURL);
      await until(synced, "reopen the paused shift");
      const { activityId, ...canonical } = await page("JSON.parse(localStorage.getItem('payroll-arcade.shift.v1'))");
      assert.ok(activityId, "the browser retains its local interaction reference");
      assert.equal("activityId" in profile().state, false, "interaction references must stay off the desktop");
      assert.deepEqual(profile().state, canonical);
      assert.equal(canonical.status, "paused");
    }
    await checkLastClose(false);
    await page("document.querySelector('#clock-button').click()");
    await until(() => profile().state.status === "running", "user resumes a paused shift");
    await checkLastClose(true);
    console.log(
      "PASS: closing one of two dashboards, switching apps, reload, opt-in last close on both transports, exact offline pay",
    );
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
    server.closeAllConnections();
    for (const window of BrowserWindow.getAllWindows()) {
      if (!window.isDestroyed()) window.destroy();
    }
  }
  app.exit(0);
};
