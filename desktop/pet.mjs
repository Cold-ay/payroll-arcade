import { keyboardCat } from "./model.mjs";

const pet = keyboardCat(document.getElementById("cat"));
const bubble = document.getElementById("bubble"),
  label = document.getElementById("shift");
const major = document.getElementById("amount"),
  tail = document.getElementById("tail");
const api = window.deskCat,
  reduce = matchMedia("(prefers-reduced-motion: reduce)");
const paw = document.getElementById("paw");
let panel = { phase: "open", edge: null, showPay: true };
let held = false,
  lift = 0,
  lastDraw = 0,
  landed = -Infinity,
  stretched = -Infinity;
let nextStretch = performance.now() + 45000,
  emergeTimer;
let profile,
  region,
  grouped,
  patUntil = 0,
  activePointer = null;
function setProfile(next) {
  profile = next;
  region = ArcadeLocale.get(next.region);
  document.documentElement.lang = region.code;
  grouped = new Intl.NumberFormat(region.code, { maximumFractionDigits: 0 });
  paw.title = txt("撳貓掌叫返隻貓出嚟", "點肉球讓貓咪回來", "Tap the paw to bring your cat back");
  paw.setAttribute("aria-label", paw.title);
  applyView(next.view);
  draw(performance.now());
}
function applyView(next) {
  if (!next) return;
  const old = panel;
  panel = next;
  const body = document.body;
  body.dataset.pay = next.showPay ? "on" : "off";
  body.dataset.phase = next.phase;
  if (next.phase !== "open") {
    clearTimeout(emergeTimer);
    body.classList.remove("emerging");
    body.dataset.edge = next.edge;
  } else if (old.phase !== "open") {
    body.dataset.edge = old.edge;
    body.classList.add("emerging");
    emergeTimer = setTimeout(() => {
      body.classList.remove("emerging");
      delete body.dataset.edge;
    }, 280);
  }
}
function txt(hk, tw, en) {
  return region.code === "en-US" ? en : region.code === "zh-TW" ? tw : hk;
}
function put(el, text) {
  if (el.textContent !== text) el.textContent = text;
}
function draw(time) {
  if (panel.phase === "tucked") {
    document.body.dataset.action = "tucked";
    return;
  }
  const state = profile?.state,
    view = state && Payroll.snapshot(state, Date.now());
  const status = view?.due ? "finished" : (view?.status ?? state?.status ?? "unpaired");
  let name = "";
  if (state) {
    if (profile.needsLink) name = txt("重新連接", "重新連線", "Reconnect");
    else if (state.demo) name = txt("試玩", "試玩", "Demo");
    else if (view.payStatus === "paid" || view.payStatus === "partial")
      name = txt("有薪假", "有薪假", "Paid leave");
    else if (status === "running") name = txt("今更", "本班", "Shift");
    else if (status === "finished") name = txt("收工", "下班", "Done");
    else name = txt("休息", "休息", "Rest");
    // Use the same six decimal places as the dashboard, including the two prominent cents digits.
    const [whole, fraction] = view.earned.toFixed(6).split(".");
    put(major, region.symbol + grouped.format(Number(whole)) + "." + fraction.slice(0, 2));
    put(tail, fraction.slice(2));
  } else {
    name = txt("連接出糧街機", "連接出糧街機", "Connect to Payroll Arcade");
    put(major, "");
    put(tail, "");
  }
  put(label, name);
  bubble.dataset.status = status;
  bubble.dataset.long = String(major.textContent.length > 15);
  const remaining = Math.max(0, Math.min(1, (patUntil - time) / 760));
  const pat = Math.min(1, Math.max(0, (time - (patUntil - 1500)) / 130)) * remaining;
  const working = status === "running" || !state;
  if (!reduce.matches && !held && !pat && panel.phase === "open" && time >= nextStretch) startStretch(time);
  const age = time - stretched;
  const stretch = age >= 0 && age < 2000 ? Math.min(1, age / 400, (2000 - age) / 520) : 0;
  const landingAge = (time - landed) / 380;
  const landing =
    !reduce.matches && landingAge >= 0 && landingAge < 1
      ? Math.sin(landingAge * Math.PI) * (1 - landingAge)
      : 0;
  const target = held ? 1 : 0;
  lift += (target - lift) * (reduce.matches ? 1 : Math.min(1, (time - lastDraw) / 95));
  lastDraw = time;
  pet.paint(reduce.matches ? 0 : time / 1000, working, pat, lift, landing, stretch);
  document.body.dataset.action =
    panel.phase === "tucking"
      ? "tuck"
      : held
        ? "lift"
        : landing
          ? "land"
          : stretch
            ? "stretch"
            : pat
              ? "pat"
              : working
                ? "type"
                : "rest";
}
function startStretch(time) {
  stretched = time;
  nextStretch = time + 45000 + Math.random() * 30000;
}
function frame() {
  const time = performance.now();
  if (profile) draw(time);
  const resting = bubble.dataset.status === "paused" || bubble.dataset.status === "finished";
  const interval =
    reduce.matches && time > patUntil
      ? 200
      : resting && time > patUntil
        ? 82
        : pet.engine === "software"
          ? 65
          : 33;
  // Some compositors suspend animation frames in non-activating or occluded windows.
  setTimeout(
    frame,
    panel.phase === "tucked" ? 600 : held || time - landed < 380 || time - stretched < 2000 ? 33 : interval,
  );
}
function badgeHit(x, y) {
  const box = bubble.getBoundingClientRect();
  return panel.showPay && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
}
function hit(x, y) {
  if (panel.phase === "tucked") return x >= 0 && y >= 0 && x < innerWidth && y < innerHeight;
  return panel.phase === "open" && (badgeHit(x, y) || pet.hit(x, y));
}
api.onView((next) => {
  applyView(next);
  if (profile) draw(performance.now());
});
api.onLift((value) => {
  held = value;
  document.body.dataset.lift = String(held);
  if (held) {
    patUntil = 0;
    stretched = -Infinity;
  } else landed = performance.now();
  if (profile) draw(performance.now());
});
api.onStretch(() => {
  if (!held) {
    patUntil = 0;
    startStretch(performance.now());
    if (profile) draw(performance.now());
  }
});
paw.addEventListener("click", () => api.reveal());
api.onCursor(({ x, y }) => {
  api.hit(x, y, hit(x, y));
});
window.addEventListener("pointerdown", (event) => {
  if (panel.phase !== "open" || event.button !== 0 || !hit(event.clientX, event.clientY)) return;
  activePointer = event.pointerId;
  event.target.setPointerCapture(event.pointerId);
  api.down(badgeHit(event.clientX, event.clientY) ? "badge" : "cat");
});
window.addEventListener("pointerup", (event) => {
  if (event.button === 0 && event.pointerId === activePointer) {
    activePointer = null;
    api.up();
  }
});
window.addEventListener("pointercancel", () => {
  activePointer = null;
  api.cancel();
});
window.addEventListener("lostpointercapture", () => {
  if (activePointer !== null) {
    activePointer = null;
    api.cancel();
  }
});
window.addEventListener("contextmenu", (event) => {
  event.preventDefault();
  if (hit(event.clientX, event.clientY)) api.menu();
});
api.onPat(() => {
  stretched = -Infinity;
  patUntil = performance.now() + 1500;
});
let received = false;
api.onState((next) => {
  received = true;
  setProfile(next);
});
const initial = await api.initial();
if (!received) setProfile(initial);
document.body.dataset.engine = pet.engine;
frame();
