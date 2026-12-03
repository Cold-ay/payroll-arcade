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
const {
  minSize,
  maxSize,
  defaultSize,
  edges,
  petSize,
  sizedBounds,
  anchoredBounds,
  tabBounds,
  dropEdge,
} = require("./window-layout.cjs");

const smoke = !app.isPackaged && process.argv.includes("--pet-smoke");
if (smoke) app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "arcade-pet-test-")));
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (win) revealCat();
  });
  app
    .whenReady()
    .then(start)
    .catch((error) => {
      console.error(error);
      app.exit(1);
    });
}
const isMac = process.platform === "darwin";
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
let menu,
  preferredRegion,
  settingsWin,
  foldTimer,
  phase = "open";
const petPage = path.join(__dirname, "pet.html"),
  settingsPage = path.join(__dirname, "settings.html");
function view() {
  return { phase, edge: prefs.dock, showPay: prefs.showPay };
}
function profile() {
  return {
    region: storage.pair?.region || preferredRegion,
    state: storage.pair?.state || null,
    needsLink: !storage.pair?.origin,
    view: view(),
  };
}
function save(next) {
  storage.setLayout(next);
  prefs = next;
}
function layoutDisplay(bounds) {
  return bounds ? screen.getDisplayMatching(bounds) : screen.getPrimaryDisplay();
}
function settingsState() {
  return {
    region: profile().region,
    size: prefs.size,
    minSize,
    maxSize,
    edgeHide: prefs.edgeHide,
    showPay: prefs.showPay,
  };
}
function notifySettings() {
  settingsWin?.webContents.send("settings-state", settingsState());
}
function resetHit() {
  over = false;
  lastCursor = null;
  refreshMouse();
}
function place(full, display, edge = null, animate = false) {
  clearTimeout(foldTimer);
  const area = display.workArea;
  const bounds = anchoredBounds(full, area, edge);
  save({ ...prefs, bounds, dock: edge });
  phase = edge ? (animate ? "tucking" : "tucked") : "open";
  win.setBounds(phase === "tucked" ? tabBounds(bounds, area, edge) : bounds, false);
  win.webContents.send("pet-view", view());
  resetHit();
  if (phase === "tucking")
    foldTimer = setTimeout(() => {
      phase = "tucked";
      win.setBounds(tabBounds(bounds, area, edge), false);
      win.webContents.send("pet-view", view());
      resetHit();
    }, 240);
  if (tray) makeMenu();
}
function revealCat(primary = false) {
  const display = primary ? screen.getPrimaryDisplay() : layoutDisplay(prefs.bounds);
  place(sizedBounds(prefs.size, primary ? null : prefs.bounds, display.workArea), display);
  win.showInactive();
}
function setSize(value) {
  if (!Number.isInteger(value) || value < minSize || value > maxSize) return;
  endGesture(true);
  const old = prefs.dock ? prefs.bounds : win.getBounds(),
    display = layoutDisplay(old);
  prefs = { ...prefs, size: value };
  place(sizedBounds(value, old, display.workArea, prefs.dock), display, prefs.dock);
  notifySettings();
}
function setOption(key, value) {
  if (key === "size") return setSize(value);
  if (!["edgeHide", "showPay"].includes(key) || typeof value !== "boolean") return;
  save({ ...prefs, [key]: value });
  if (key === "edgeHide" && !value && prefs.dock) revealCat();
  else win.webContents.send("pet-view", view());
  notifySettings();
}
function localOnly(window) {
  const wc = window.webContents;
  wc.setWindowOpenHandler(() => ({ action: "deny" }));
  wc.on("will-navigate", (e) => e.preventDefault());
  wc.on("will-attach-webview", (e) => e.preventDefault());
  wc.session.setPermissionRequestHandler((_wc, _p, reply) => reply(false));
  wc.session.setPermissionCheckHandler(() => false);
}
function fromPage(e, window, file) {
  return (
    window &&
    !window.isDestroyed() &&
    e.sender === window.webContents &&
    e.senderFrame === window.webContents.mainFrame &&
    e.senderFrame?.url === pathToFileURL(file).href
  );
}
function openSettings() {
  if (settingsWin) {
    settingsWin.show();
    settingsWin.focus();
    return;
  }
  settingsWin = new BrowserWindow({
    title: txt("桌寵設定", "貓咪設定", "Cat settings"),
    width: 352,
    height: 315,
    useContentSize: true,
    show: false,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    autoHideMenuBar: true,
    backgroundColor: "#f8f5ec",
    webPreferences: {
      preload: path.join(__dirname, "settings-preload.cjs"),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      devTools: !app.isPackaged,
    },
  });
  localOnly(settingsWin);
  settingsWin.once("ready-to-show", () => settingsWin?.show());
  settingsWin.on("closed", () => {
    settingsWin = null;
  });
  void settingsWin.loadFile(settingsPage).catch(() => settingsWin?.close());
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
    if (!gesture.dragged && Math.hypot(dx, dy) >= 5) {
      gesture.dragged = true;
      win.webContents.send("pet-lift", true);
    }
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
    const point = screen.getCursorScreenPoint(),
      display = screen.getDisplayNearestPoint(point);
    const edge = !cancel && prefs.edgeHide ? dropEdge(point, display, screen.getAllDisplays()) : null;
    win.webContents.send("pet-lift", false);
    place(win.getBounds(), display, edge, Boolean(edge));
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
    {
      id: "reveal",
      label: txt("叫隻貓出嚟", "讓貓咪回來", "Bring the cat back"),
      visible: Boolean(prefs.dock),
      click: () => revealCat(),
    },
    {
      label: txt("摸摸貓", "摸摸貓咪", "Pet the cat"),
      click: () => {
        if (prefs.dock) revealCat();
        win.webContents.send("pet-pat");
      },
    },
    {
      id: "stretch",
      label: txt("伸個懶腰", "伸個懶腰", "Stretch"),
      click: () => {
        if (prefs.dock) revealCat();
        win.webContents.send("pet-stretch");
      },
    },
    {
      label: txt("滑鼠穿透", "滑鼠穿透", "Click through cat"),
      type: "checkbox",
      id: "pass-through",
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
      submenu: [
        ...[104, defaultSize, 175, 235, 300].map((size) => ({
          id: "size-" + size,
          label: size + " px",
          type: "radio",
          checked: prefs.size === size,
          click: () => setSize(size),
        })),
        { type: "separator" },
        { label: txt("自訂大小…", "自訂大小…", "Custom size…"), click: openSettings },
      ],
    },
    { id: "settings", label: txt("桌寵設定…", "貓咪設定…", "Cat settings…"), click: openSettings },
    {
      label: txt("返到主螢幕角落", "回到主螢幕角落", "Move to primary screen corner"),
      click: () => revealCat(true),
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
    size: petSize(previous.size),
    passThrough: previous.passThrough === true,
    edgeHide: previous.edgeHide !== false,
    showPay: previous.showPay !== false,
    dock: previous.edgeHide !== false && edges.includes(previous.dock) ? previous.dock : null,
  };
  const locale = app.getLocale().toLowerCase();
  preferredRegion = locale.startsWith("zh") ? (locale.includes("tw") ? "zh-TW" : "zh-HK") : "en-US";
  bridge = createBridge(
    storage.pair,
    async (pair) => {
      const durable = await storage.setPair(pair);
      if (win) win.webContents.send("pet-state", profile());
      if (tray) makeMenu();
      notifySettings();
      return durable;
    },
    smoke ? { allowedOrigins: [website, "http://127.0.0.1:8000"] } : undefined,
  );
  const port = await bridge.listen(
    Number.isInteger(prefs.port) && prefs.port >= 1024 && prefs.port <= 65535 ? prefs.port : 0,
  );
  const old = prefs.bounds;
  const validOld =
    old &&
    ["x", "y", "width", "height"].every((k) => Number.isSafeInteger(old[k])) &&
    old.width > 0 &&
    old.height > 0
      ? old
      : null;
  const display = layoutDisplay(validOld);
  const full = sizedBounds(prefs.size, validOld, display.workArea, prefs.dock);
  prefs.bounds = full;
  phase = prefs.dock ? "tucked" : "open";
  const bounds = prefs.dock ? tabBounds(full, display.workArea, prefs.dock) : full;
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
  localOnly(win);
  const trusted = (e) => fromPage(e, win, petPage);
  ipcMain.handle("settings-read", (e) => (fromPage(e, settingsWin, settingsPage) ? settingsState() : null));
  ipcMain.handle("settings-change", (e, key, value) => {
    if (!fromPage(e, settingsWin, settingsPage)) return null;
    setOption(key, value);
    return settingsState();
  });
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
  handle("pet-hit", (result) => {
    if (!lastCursor || result?.x !== lastCursor.x || result?.y !== lastCursor.y) return;
    over = result.over === true;
    refreshMouse();
  });
  handle("pet-down", (part) => {
    if (!prefs.passThrough && !gesture && phase === "open") {
      gesture = { cursor: screen.getCursorScreenPoint(), frame: win.getBounds(), part, dragged: false };
      refreshMouse();
    }
  });
  handle("pet-up", () => endGesture());
  handle("pet-cancel", () => endGesture(true));
  handle("pet-menu", () => menu.popup({ window: win }));
  handle("pet-reveal", () => {
    if (phase === "tucked" && !prefs.passThrough) revealCat();
  });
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
    if (gesture) endGesture(true);
    const old = prefs.dock ? prefs.bounds : win.getBounds(),
      display = layoutDisplay(old);
    place(sizedBounds(prefs.size, old, display.workArea, prefs.dock), display, prefs.dock);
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
    await require("./smoke.cjs")({
      app,
      win,
      bridge,
      screen,
      profile,
      getMenu: () => menu,
      mouseIgnored: () => ignoring,
      currentGesture: () => gesture,
    });
}
app.on("will-quit", () => {
  clearInterval(poll);
  clearTimeout(foldTimer);
  bridge?.close();
});
