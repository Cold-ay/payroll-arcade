import { keyboardCat } from "./model.mjs";

const pet = keyboardCat(document.getElementById("cat"));
const bubble = document.getElementById("bubble"),
  label = document.getElementById("shift");
const major = document.getElementById("amount"),
  tail = document.getElementById("tail");
const api = window.deskCat,
  reduce = matchMedia("(prefers-reduced-motion: reduce)");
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
  draw(performance.now());
}
function txt(hk, tw, en) {
  return region.code === "en-US" ? en : region.code === "zh-TW" ? tw : hk;
}
function put(el, text) {
  if (el.textContent !== text) el.textContent = text;
}
function draw(time) {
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
  pet.paint(reduce.matches && !pat ? 0 : time / 1000, status === "running" || !state, pat);
  document.body.dataset.action = pat ? "pat" : status === "running" || !state ? "type" : "rest";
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
  setTimeout(frame, interval);
}
function badgeHit(x, y) {
  const box = bubble.getBoundingClientRect();
  return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
}
function hit(x, y) {
  return badgeHit(x, y) || pet.hit(x, y);
}
api.onCursor(({ x, y }) => {
  api.hit(hit(x, y));
});
window.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || !hit(event.clientX, event.clientY)) return;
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
