const {
  app,
  BrowserWindow,
  Tray,
  Menu,
  screen,
  nativeImage,
  ipcMain,
  shell,
  clipboard,
  powerMonitor,
  safeStorage,
} = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { pathToFileURL } = require("node:url");
const { createBridge, website } = require("./bridge.cjs");
const { openPreferences } = require("./preferences.cjs");

const smoke = !app.isPackaged && process.argv.includes("--pet-smoke");
if (smoke) app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "arcade-pet-test-")));
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (win) win.showInactive();
  });
  app
    .whenReady()
    .then(start)
    .catch((error) => {
      console.error(error);
      app.exit(1);
    });
}
const isMac = process.platform === "darwin",
  sizes = { small: 175, medium: 235, large: 300 };
let prefs,
  storage,
  win,
  tray,
  bridge,
  poll,
  gesture,
  lastCursor = null,
  ignoring = true,
  over = false;
let menu, preferredRegion;
function profile() {
  return {
    region: storage.pair?.region || preferredRegion,
    state: storage.pair?.state || null,
    needsLink: !storage.pair?.origin,
  };
}
function save(next) {
  storage.setLayout(next);
  prefs = next;
}
function inside(value, min, max) {
  return Math.max(min, Math.min(value, max));
}
function fit(bounds, area) {
  return {
    ...bounds,
    x: inside(Math.round(bounds.x), area.x, area.x + area.width - bounds.width),
    y: inside(Math.round(bounds.y), area.y, area.y + area.height - bounds.height),
  };
}
function boundsFor(size, old) {
  const width = sizes[size] || sizes.medium,
    height = Math.round(width * 0.91);
  const area = old ? screen.getDisplayMatching(old).workArea : screen.getPrimaryDisplay().workArea;
  return fit(
    {
      width,
      height,
      x: old ? old.x + old.width - width : area.x + area.width - width - 16,
      y: old ? old.y + old.height - height : area.y + area.height - height - 14,
    },
    area,
  );
}
function ignore(value) {
  if (value !== ignoring) {
    win.setIgnoreMouseEvents(value);
    ignoring = value;
  }
}
function refreshMouse() {
  if (win) ignore(prefs.passThrough || (!gesture && !over));
}
function updatePointer() {
  const pos = screen.getCursorScreenPoint();
  if (gesture) {
    const dx = pos.x - gesture.cursor.x,
      dy = pos.y - gesture.cursor.y;
    if (!gesture.dragged && Math.hypot(dx, dy) >= 5) gesture.dragged = true;
    if (gesture.dragged) {
      const target = { x: gesture.frame.x + dx, y: gesture.frame.y + dy };
      const [x, y] = win.getPosition();
      if (target.x !== x || target.y !== y) win.setPosition(target.x, target.y, false);
    }
    return;
  }
  if (prefs.passThrough) return;
  const b = win.getBounds(),
    x = pos.x - b.x,
    y = pos.y - b.y;
  if (x < 0 || y < 0 || x >= b.width || y >= b.height) {
    if (lastCursor) {
      lastCursor = null;
      over = false;
      refreshMouse();
      win.webContents.send("pet-cursor", { x: -1, y: -1 });
    }
  } else if (!lastCursor || x !== lastCursor.x || y !== lastCursor.y) {
    lastCursor = { x, y };
    win.webContents.send("pet-cursor", { x, y });
  }
}
function endGesture(cancel = false) {
  if (!gesture) return;
  updatePointer();
  const previous = gesture;
  gesture = null;
  if (previous.dragged) {
    const b = win.getBounds(),
      fitted = fit(b, screen.getDisplayMatching(b).workArea);
    win.setBounds(fitted, false);
    save({ ...prefs, bounds: fitted });
  } else if (!cancel) {
    if (previous.part === "badge" && !storage.pair?.origin) void pairInBrowser();
    else win.webContents.send("pet-pat");
  }
  lastCursor = null;
  refreshMouse();
}
function txt(hk, tw, en) {
  const code = profile().region;
  return code === "en-US" ? en : code === "zh-TW" ? tw : hk;
}
function websiteRoot() {
  return smoke ? "http://127.0.0.1:8000" : website;
}
function pairInBrowser() {
  const url = new URL(websiteRoot());
  url.hash = "deskpet=" + bridge.invite();
  return shell.openExternal(url.href);
}
function makeMenu() {
  menu = Menu.buildFromTemplate([
    {
      label: txt("連接出糧街機", "連接出糧街機", "Connect to Payroll Arcade"),
      click: () => void pairInBrowser(),
    },
    {
      label: txt("複製配對碼", "複製配對碼", "Copy pairing code"),
      click: () => clipboard.writeText(bridge.invite(true)),
    },
    { type: "separator" },
    { label: txt("摸摸貓", "摸摸貓咪", "Pet the cat"), click: () => win.webContents.send("pet-pat") },
    {
      label: txt("滑鼠穿透", "滑鼠穿透", "Click through cat"),
      type: "checkbox",
      checked: prefs.passThrough,
      click: (item) => {
        endGesture(true);
        save({ ...prefs, passThrough: item.checked });
        over = false;
        lastCursor = null;
        refreshMouse();
      },
    },
    {
      label: txt("桌寵大小", "貓咪大小", "Cat size"),
      submenu: Object.keys(sizes).map((size, i) => ({
        label: [txt("細", "小", "Small"), txt("中", "中", "Medium"), txt("大", "大", "Large")][i],
        type: "radio",
        checked: prefs.size === size,
        click: () => {
          const bounds = boundsFor(size, win.getBounds());
          win.setBounds(bounds, false);
          save({ ...prefs, size, bounds });
          lastCursor = null;
        },
      })),
    },
    {
      label: txt("返到主螢幕角落", "回到主螢幕角落", "Move to primary screen corner"),
      click: () => {
        const bounds = boundsFor(prefs.size);
        win.setBounds(bounds, false);
        save({ ...prefs, bounds });
        win.showInactive();
        lastCursor = null;
      },
    },
    ...(storage.pair || storage.hasSavedPair
      ? [
          { type: "separator" },
          {
            label: txt("清除桌寵嘅薪金資料", "清除貓咪的薪資資料", "Clear pay data from this cat"),
            click: () => void bridge.forget().catch(() => console.error("Unable to clear desktop data")),
          },
        ]
      : []),
    { type: "separator" },
    { label: txt("退出桌寵", "結束桌面貓咪", "Quit desktop cat"), click: () => app.quit() },
  ]);
  tray.setContextMenu(menu);
}
async function start() {
  storage = await openPreferences(path.join(app.getPath("userData"), "desk-pet.json"), safeStorage);
  const previous = storage.layout;
  prefs = {
    ...previous,
    size: Object.hasOwn(sizes, previous.size) ? previous.size : "medium",
    passThrough: previous.passThrough === true,
  };
  const locale = app.getLocale().toLowerCase();
  preferredRegion = locale.startsWith("zh") ? (locale.includes("tw") ? "zh-TW" : "zh-HK") : "en-US";
  bridge = createBridge(
    storage.pair,
    async (pair) => {
      const durable = await storage.setPair(pair);
      if (win) win.webContents.send("pet-state", profile());
      if (tray) makeMenu();
      return durable;
    },
    smoke ? { allowedOrigins: [website, "http://127.0.0.1:8000"] } : undefined,
  );
  const port = await bridge.listen(
    Number.isInteger(prefs.port) && prefs.port >= 1024 && prefs.port <= 65535 ? prefs.port : 0,
  );
  const old = prefs.bounds;
  const bounds = boundsFor(
    prefs.size,
    old && ["x", "y", "width", "height"].every((k) => Number.isInteger(old[k])) ? old : null,
  );
  if (isMac) app.dock.hide();
  win = new BrowserWindow({
    ...bounds,
    frame: false,
    transparent: true,
    backgroundColor: "#00000000",
    resizable: false,
    focusable: false,
    alwaysOnTop: true,
    show: false,
    skipTaskbar: true,
    hasShadow: false,
    acceptFirstMouse: true,
    ...(isMac ? { type: "panel" } : {}),
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
      devTools: !app.isPackaged,
    },
  });
  win.setAlwaysOnTop(true, "floating");
  if (isMac) win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  win.setIgnoreMouseEvents(true);
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  win.webContents.on("will-attach-webview", (e) => e.preventDefault());
  win.webContents.session.setPermissionRequestHandler((_wc, _p, reply) => reply(false));
  win.webContents.session.setPermissionCheckHandler(() => false);
  const petPage = path.join(__dirname, "pet.html");
  const petUrl = pathToFileURL(petPage).href;
  const trusted = (e) =>
    e.sender === win.webContents && e.senderFrame === win.webContents.mainFrame && e.senderFrame.url === petUrl;
  ipcMain.handle("pet-initial", (e) => {
    if (!trusted(e)) return null;
    // Persist a new port only once the cat renderer has loaded and requested its paycheck.
    if (prefs.port !== port) save({ ...prefs, port });
    return profile();
  });
  const handle = (name, fn) =>
    ipcMain.on(name, (e, arg) => {
      if (trusted(e)) fn(arg);
    });
  handle("pet-hit", (flag) => {
    over = flag === true;
    refreshMouse();
  });
  handle("pet-down", (part) => {
    if (!prefs.passThrough && !gesture) {
      gesture = { cursor: screen.getCursorScreenPoint(), frame: win.getBounds(), part, dragged: false };
      refreshMouse();
    }
  });
  handle("pet-up", () => endGesture());
  handle("pet-cancel", () => endGesture(true));
  handle("pet-menu", () => menu.popup({ window: win }));
  const icon = nativeImage
    .createFromPath(path.join(__dirname, "tray.png"))
    .resize({ width: isMac ? 18 : 24, height: isMac ? 18 : 24 });
  tray = new Tray(icon);
  tray.setToolTip("Payroll Arcade Pet");
  makeMenu();
  if (!isMac) tray.on("click", () => tray.popUpContextMenu());
  win.once("ready-to-show", () => win.showInactive());
  await win.loadFile(petPage);
  const realign = () => {
    win.setBounds(boundsFor(prefs.size, win.getBounds()), false);
    lastCursor = null;
  };
  screen.on("display-removed", realign);
  screen.on("display-metrics-changed", realign);
  const onWake = () => {
    lastCursor = null;
    void bridge
      .restore(async () => {
        await storage.restore();
        win.webContents.send("pet-state", profile());
        makeMenu();
        return storage.pair;
      })
      .catch(() => console.error("Unable to restore the desktop paycheck"));
  };
  powerMonitor.on("resume", onWake);
  powerMonitor.on("unlock-screen", onWake);
  poll = setInterval(updatePointer, 32);
  if (smoke)
    await require("./smoke.cjs")({ app, win, bridge, screen, profile, menu, mouseIgnored: () => ignoring });
}
app.on("will-quit", () => {
  clearInterval(poll);
  bridge?.close();
});
