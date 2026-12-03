(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const region = activeRegion;
  const destination = activeDestination;
  const rosterCopy = ArcadeRosterCopy.get(region.code);
  const payOptions = {
    hourly: { name: "時薪", amount: "每小時人工", unit: "／小時", rule: "每個計薪鐘都跟呢個時薪，短更長更按時間計。" },
    daily: { name: "日薪", amount: "每更日薪", unit: "／更",
      rule: "每更慢慢儲滿一份日薪。手動打卡按每日工時攤分，計足就收工。",
      rosterRule: "每更慢慢儲滿一份日薪。按當日更表工時攤分，長更短更都係一份。" },
    monthly: { name: "月薪", amount: "每月人工", unit: "／月", rule: "月薪按每月工作日數同每日工時攤分。",
      rosterRule: "月薪按今個月每週更表嘅原定工時攤分。" },
  };
  const t = source => region.t(source);
  const regional = (cantonese, taiwan, english) =>
    region.code === "en-US" ? english : region.code === "zh-TW" ? taiwan : cantonese;
  // Hong Kong keeps the original storage keys, including shifts saved before region selection.
  const ledgerKey = base => region.code === "zh-HK" ? base : base + "." + region.code;
  const STORE = ledgerKey("payroll-arcade.shift.v1");
  const SOUND = "payroll-arcade.sound.v1";
  const MOTION = "payroll-arcade.cat-motion.v1";
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const goals = region.goals;
  const art = [
    { image: destination.poster, loop: destination.loop },
    { image: "assets/cat-cash.jpg", loop: "assets/cat-cash.gif" },
    { image: "assets/cat-tea.jpg", loop: "assets/cat-tea.gif" },
    { image: "assets/cat-tired.jpg", loop: "assets/cat-tired.gif" },
  ];
  const cents = new Intl.NumberFormat(region.code, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const grouped = new Intl.NumberFormat(region.code, { maximumFractionDigits: 2 });
  const compact = new Intl.NumberFormat(region.code, { notation: "compact", maximumFractionDigits: 2 });
  const whole = new Intl.NumberFormat(region.code, { maximumFractionDigits: 0 });
  const dateLabel = new Intl.DateTimeFormat(region.code, { year: "numeric", month: "short", day: "numeric", weekday: "short" });
  const nodes = Object.fromEntries(Array.from(document.querySelectorAll("[id]"), el => [el.id, el]));
  let usableStorage = true;
  let audioContext;
  let toastTimer;
  let frameId = 0;
  let previousFrame = -Infinity;
  let lastAux = -Infinity;
  let lastDay = "";
  let lastAmountLength = 0;
  let pendingAutoStop = false;
  let channelIndex = 0;
  let backgroundTick = 0;
  let titleUpdatedAt = -Infinity;
  let companion = false;
  let desktopPet;
  let catOnscreen = true;
  let catFrame = "";

  function readKey(key) {
    try { return localStorage.getItem(key); }
    catch { usableStorage = false; return null; }
  }
  function writeKey(key, value) {
    try { localStorage.setItem(key, value); window.dispatchEvent(new CustomEvent("arcade-save", { detail:key })); }
    catch {
      usableStorage = false;
      $("privacy").lastElementChild.textContent = t("資料暫存喺呢個分頁");
    }
  }
  function readState() {
    const raw = readKey(STORE);
    if (!raw) return null;
    try {
      const candidate = JSON.parse(raw);
      return Payroll.valid(candidate) ? candidate : null;
    } catch { return null; }
  }
  const initial = readState();
  let state = initial || Payroll.create(Date.now(), { salary: region.sampleSalary, days: 22, hours: 8, autoStop: true });
  if (!initial) writeKey(STORE, JSON.stringify(state));
  let sound = readKey(SOUND) === "on";
  let motionPreference = readKey(MOTION);
  if (!usableStorage) $("privacy").lastElementChild.textContent = t("資料暫存喺呢個分頁");
  function leavePay() {
    if (!state.rosterClock) return state.pay;
    const now = Date.now(), month = Roster.month(state.roster, state.pay, Roster.key(new Date(now)), now);
    return { ...state.pay, rosterHours: state.roster.minutes / 60, rosterEstimate: month };
  }
  const refreshRoster = mountRoster(() => state, transact, region, cash);
  const refreshLeave = mountLeavePlanner(leavePay, readKey, writeKey, cash, region, ledgerKey("payroll-arcade.leave.v1"));

  function readAccount() {
    const { total, earned, hourly } = Payroll.snapshot(state, Date.now());
    return { total, earned, demo: state.demo, hourly: hourly ?? Payroll.perHour(state.pay) };
  }
  function readTotal(demo) {
    // Re-read inside the bag transaction: another tab may have begun a personal shift.
    const current = usableStorage ? readState() : state;
    return current?.demo === demo ? Payroll.snapshot(current, Date.now()).total : null;
  }
  const treats = mountTreats(region, readAccount, readTotal, readKey, writeKey);
  const collection = mountCollection(region, readAccount, readTotal, () => chime("unlock"), treats.open);
  const goalCount = total => {
    const points = ArcadeRewards.wholePoints(total);
    return goals.filter(goal => points >= goal.value).length;
  };
  let previousGoal = goalCount(Payroll.snapshot(state, Date.now()).total);
  function text(id, value) {
    const el = nodes[id];
    if (el.textContent !== value) el.textContent = value;
  }
  function cash(value) { return region.symbol + cents.format(value); }
  function notify(message) {
    clearTimeout(toastTimer);
    text("toast", message);
    $("toast").classList.add("show");
    toastTimer = setTimeout(() => $("toast").classList.remove("show"), 3000);
  }

  async function transact(change) {
    const apply = () => {
      const current = (usableStorage && readState()) || state;
      let updated = change(current, Date.now());
      if (updated !== current) {
        updated = { ...updated, deskRevision: (current.deskRevision || 0) + 1 };
        writeKey(STORE, JSON.stringify(updated));
      }
      adopt(updated);
    };
    if (!navigator.locks) return apply();
    let entered = false;
    try { await navigator.locks.request(STORE, () => { entered = true; apply(); }); }
    catch (error) { if (entered) throw error; apply(); }
  }
  function adopt(updated) {
    const switchedProfile = state.demo !== updated.demo;
    const oldPay = state.pay, oldPlan = state.roster, wasAuto = Boolean(state.rosterClock);
    state = updated;
    desktopPet?.changed();
    const ratesChanged = PayRates.basis(oldPay) !== PayRates.basis(state.pay) || oldPay.salary !== state.pay.salary ||
      oldPay.days !== state.pay.days || oldPay.hours !== state.pay.hours;
    if (ratesChanged || oldPlan !== state.roster || wasAuto !== Boolean(state.rosterClock)) refreshLeave();
    if (switchedProfile) previousGoal = goalCount(Payroll.snapshot(state, Date.now()).total);
    refreshControls();
    paint(Date.now(), true);
    schedule();
  }
  function schedule() {
    cancelAnimationFrame(frameId);
    clearInterval(backgroundTick);
    const status = Payroll.snapshot(state, Date.now()).status || state.status;
    if (!document.hidden && status !== "running") {
      backgroundTick = setInterval(() => {
        const now = Date.now();
        paint(now, false);
        if (state.rosterClock && Payroll.snapshot(state, now).status === "running") schedule();
      }, state.rosterClock ? 1000 : 30000);
      return;
    }
    if (document.hidden) backgroundTick = setInterval(() => {
      const now = Date.now(), view = Payroll.snapshot(state, now);
      updateTitle(view, now, true);
      if (view.due) finishIfDue();
    }, 10000);
    else frameId = requestAnimationFrame(loop);
  }
  function loop(timestamp) {
    if (!reducedMotion.matches || timestamp - previousFrame >= 200) {
      previousFrame = timestamp;
      paint(Date.now(), false);
    }
    if (!document.hidden) {
      if (state.rosterClock && Payroll.snapshot(state, Date.now()).status !== "running") schedule();
      else frameId = requestAnimationFrame(loop);
    }
  }
  function setStat(id, value) {
    const el = nodes[id];
    const pretty = value >= 1e6 ? compact.format(value) : cents.format(value);
    if (el.textContent === pretty) return;
    el.textContent = pretty;
    el.parentElement.classList.toggle("long-value", pretty.length > 8);
    if (value >= 1e6) el.title = cents.format(value);
    else el.removeAttribute("title");
  }
  let lastRosterStatus = "";
  function paint(now, force) {
    const view = Payroll.snapshot(state, now);
    const [integer, decimals] = view.earned.toFixed(6).split(".");
    const wholePart = whole.format(Number(integer));
    text("amount-major", wholePart + "." + decimals.slice(0, 2));
    text("amount-tail", decimals.slice(2));
    if (wholePart.length !== lastAmountLength) {
      lastAmountLength = wholePart.length;
      const scale = Math.min(15.2, 94 / (3.96 + .8 * integer.length + .35 * (wholePart.length - integer.length)));
      $("amount-line").style.setProperty("--amount-size", scale.toFixed(2) + "cqw");
    }
    const ms = Math.floor(view.elapsed);
    const pad = value => String(value).padStart(2, "0");
    text("elapsed-seconds", pad(Math.floor(ms / Payroll.HOUR)) + ":" + pad(Math.floor(ms / 60000) % 60) + ":" + pad(Math.floor(ms / 1000) % 60));
    text("elapsed-ms", "." + String(ms % 1000).padStart(3, "0"));
    if (force || Math.abs(now - lastAux) >= 200) {
      lastAux = now;
      const remaining = Payroll.shiftOutlook(state, view);
      const atTarget = !state.rosterClock && view.elapsed >= state.pay.hours * Payroll.HOUR;
      const finished = (view.status || state.status) === "finished" || view.due;
      text("outlook-label", t(finished ? "今更袋穩" : atTarget ? "已達工時目標" : "今更仲可以賺"));
      text("shift-outlook", cash(finished || atTarget ? view.earned : remaining));
      text("outlook-hours", finished ? t("收工，好好抖吓") : atTarget ? t("繼續累積中") :
        regional(`按 ${state.pay.hours} 小時一更`, `每班 ${state.pay.hours} 小時`, `${state.pay.hours}-hour shift`));
      if (state.rosterClock) {
        text("outlook-label", finished ? rosterCopy.dayTotal : rosterCopy.outlook);
        text("outlook-hours", rosterCopy.statuses[view.payStatus]);
        const signature = view.key + view.payStatus + view.rate;
        if (signature !== lastRosterStatus) { lastRosterStatus = signature; refreshControls(view); refreshLeave(); }
      }
      refreshRoster();
      updateTitle(view, now, force);
      setStat("all-time", view.total);
      setStat("tea-count", view.earned / region.teaPrice);
      updateGoals(view.total);
      treats.update();
      updateDate(now);
      if ($("finish").open) text("finish-total", cash(view.earned));
    }
    if (view.due) finishIfDue();
  }
  function finishIfDue() {
    if (pendingAutoStop) return;
    pendingAutoStop = true;
    transact((latest, time) => Payroll.settleIfDue(latest, time)).then(() => {
      if (state.status === "finished" && !document.hidden) notify(t("夠鐘！今更已自動收工。"));
    }).finally(() => { pendingAutoStop = false; });
  }
  function updateTitle(view, now, force) {
    if (!force && Math.abs(now - titleUpdatedAt) < 1000) return;
    titleUpdatedAt = now;
    const label = state.rosterClock ? rosterCopy.statuses[view.payStatus] : t(state.status === "finished" || view.due ? "已收工" : state.status === "paused" ? "休息中" : "今更已賺");
    const title = $("boss-sheet").open ? t("部門營運摘要") : cash(view.earned) + " · " + (state.demo ? t("試玩") : "") + label + " | " + t("出糧街機");
    if (document.title !== title) document.title = title;
  }
  function updateDate(now) {
    const date = new Date(now);
    const dateString = date.getFullYear() + "." + String(date.getMonth() + 1).padStart(2, "0") + "." + String(date.getDate()).padStart(2, "0");
    if (dateString === lastDay) return;
    lastDay = dateString;
    $("today").dateTime = dateString.replaceAll(".", "-");
    $("today").lastElementChild.textContent = dateLabel.format(date);
  }
  function refreshControls(view = Payroll.snapshot(state, Date.now())) {
    const auto = Boolean(state.rosterClock);
    const run = (view.status || state.status) === "running";
    const finished = (view.status || state.status) === "finished";
    const chip = $("run-state");
    chip.classList.toggle("idle", !run);
    chip.lastElementChild.textContent = (state.demo ? t("試玩") : "") + (auto ? rosterCopy.statuses[view.payStatus] : t(run ? "計薪中" : finished ? "已收工" : "已暫停"));
    text("clock-label", auto ? rosterCopy.open : t(run ? "暫停計薪" : finished ? "開新一更" : "繼續計薪"));
    Pixels.draw($("clock-button").querySelector("canvas"), auto ? "calendar" : run ? "pause" : "play");
    $("finish-button").hidden = auto;
    $("finish-button").disabled = finished;
    const rate = view.hourly ?? Payroll.perHour(state.pay);
    const msRate = (view.rate ?? rate) / Payroll.HOUR;
    const precision = Math.min(15, Math.max(6, 1 - Math.floor(Math.log10(msRate || 1))));
    text("ms-rate", "+" + region.symbol + (run ? msRate : 0).toFixed(precision));
    setStat("hourly", rate);
    const { salary, days, hours } = state.pay;
    const job = t(PayRates.employment(state.pay) === "part-time" ? "兼職" : "全職");
    const rateLabel = t(payOptions[PayRates.basis(state.pay)].name) + " " + region.symbol + grouped.format(salary);
    const scheduleLabel = auto ? rosterCopy.autoActive : regional(
      `每月 ${days} 日 · 每日 ${hours} 小時`, `每月 ${days} 天 · 每天 ${hours} 小時`, `${days} days/month · ${hours} h/day`);
    text("profile-note", (state.demo ? t("試玩") : "") + [job, rateLabel, scheduleLabel].join(" · "));
  }
  function updateGoals(total) {
    const count = goalCount(total);
    const next = goals[count] || goals[goals.length - 1];
    const done = count === goals.length;
    const percent = Math.min(100, Math.floor(total / next.value * 100));
    text("goal-tag", t(done ? "全部成就已解鎖" : "下個解鎖目標"));
    text("goal-name", next.name);
    text("goal-amount", region.symbol + grouped.format(next.value));
    text("remaining", done ? t("揀件道具入袋啦！") : t("已累積") + " " + cash(total));
    text("progress-pct", percent + "%");
    if ($("goal-progress").getAttribute("aria-valuenow") !== String(percent)) {
      $("goal-progress").setAttribute("aria-valuenow", percent);
      $("progress-fill").style.width = percent + "%";
    }
    if ($("next-art").dataset.pixel !== next.icon) Pixels.draw($("next-art"), next.icon);
    if (count > previousGoal && !companion && !document.hidden && !$("boss-sheet").open) {
      notify(t("解鎖成就！") + goals[count - 1].name);
      burst("cash", 13);
      chime("unlock");
    }
    collection.update(total, state.demo);
    previousGoal = count;
  }

  const payForm = $("settings-form");
  let draftBasis, draftAmounts;
  function openSettings() {
    if ($("settings").open) return;
    const pay = state.pay;
    draftBasis = PayRates.basis(pay); draftAmounts = {};
    payForm.elements.basis.value = draftBasis;
    payForm.elements.employment.value = PayRates.employment(pay);
    $("salary").value = pay.salary; $("days").value = pay.days; $("hours").value = pay.hours; $("auto-stop").checked = pay.autoStop;
    $("pause-on-close").checked = pay.pauseOnClose === true;
    text("settings-copy", t(state.demo ? "而家係試玩模式。填入自己嘅人工，今更收入就會由零開始計。" : "新時薪由儲存嗰刻開始計，之前賺落嘅收入會保留。"));
    text("save-pay", t(state.demo ? "儲存並開工" : "儲存設定"));
    refreshPreview();
    $("settings").showModal();
  }
  function readForm() {
    return { employment: payForm.elements.employment.value, basis: payForm.elements.basis.value,
      salary: $("salary").valueAsNumber, days: $("days").valueAsNumber, hours: $("hours").valueAsNumber, autoStop: $("auto-stop").checked,
      pauseOnClose: $("pause-on-close").checked };
  }
  function refreshPreview() {
    const basis = payForm.elements.basis.value, auto = Boolean(state.rosterClock);
    if (basis !== draftBasis) {
      // A monthly salary is never silently reinterpreted as an hourly or daily quote.
      draftAmounts[draftBasis] = $("salary").value;
      $("salary").value = draftAmounts[basis] ?? "";
      draftBasis = basis;
    }
    const pay = readForm();
    const option = payOptions[basis];
    text("pay-amount-label", t(option.amount));
    text("pay-unit", t(option.unit));
    text("pay-rule", t(auto && option.rosterRule ? option.rosterRule : option.rule));
    $("manual-pay-fields").hidden = auto;
    $("manual-stop-field").hidden = auto || basis === "daily";
    $("manual-close-field").hidden = auto;
    text("preview-month-label", t(auto ? "按更表預計本月收入" : "按打卡設定預計月入"));
    if (!Payroll.validPay(pay)) {
      text("rate-preview", "—"); text("pay-month-preview", "—"); return;
    }
    const month = auto ? Roster.month(state.roster, pay, Roster.key(new Date()), Date.now()) : null;
    text("rate-preview", cash(month?.hourly ?? Payroll.perHour(pay)));
    text("pay-month-preview", cash(month?.forecast ?? PayRates.monthly(pay)));
  }
  $("settings-button").addEventListener("click", openSettings);
  $("profile-note").addEventListener("click", openSettings);
  payForm.addEventListener("input", refreshPreview);
  payForm.addEventListener("change", refreshPreview);
  $("settings-form").addEventListener("submit", async event => {
    event.preventDefault();
    const pay = readForm();
    if (!Payroll.validPay(pay) || !$("settings-form").reportValidity()) return;
    const demo = state.demo;
    await transact((latest, now) => Payroll.changePay(latest, now, pay));
    $("settings").close();
    notify(t(demo ? "打卡成功！今更由零開始。" : "人工已更新，賺落嘅錢已保留。"));
    chime("unlock");
  });
  $("clock-button").addEventListener("click", async () => {
    if (state.rosterClock) {
      location.hash = "calendar"; applyCompanion(); $("calendar").scrollIntoView(); $("cal-toggle").focus({ preventScroll: true }); return;
    }
    const intent = { running: "paused", paused: "running", finished: "new" }[state.status];
    await transact((latest, now) => Payroll.changeStatus(latest, now, intent));
    chime("click");
  });
  $("finish-button").addEventListener("click", () => {
    text("finish-total", cash(Payroll.snapshot(state, Date.now()).earned));
    $("finish").showModal();
  });
  $("confirm-finish").addEventListener("click", async () => {
    await transact((latest, now) => Payroll.changeStatus(latest, now, "finished"));
    $("finish").close();
    const amount = cash(state.earned);
    notify(regional(`收工！今更袋咗 ${amount}。`, `下班啦！這班賺了 ${amount}。`, `Clocked out! You earned ${amount} this shift.`));
    chime("unlock");
  });
  for (const button of document.querySelectorAll("[data-close]")) button.addEventListener("click", () => button.closest("dialog").close());
  for (const dialog of document.querySelectorAll(".dialog")) {
    dialog.addEventListener("click", event => { if (event.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
    } });
  }
  function motionEnabled() {
    return motionPreference === "on" || motionPreference !== "off" && !reducedMotion.matches;
  }
  function showCat() {
    document.body.classList.toggle("still-cats", !motionEnabled());
    const channel = region.channels[channelIndex];
    $("scene-button").hidden = channelIndex !== 0;
    const moving = motionEnabled() && catOnscreen && !document.hidden && !$("boss-sheet").open;
    const frame = channelIndex + (moving ? "-moving" : "-still");
    const img = $("meme-image");
    if (frame !== catFrame) {
      catFrame = frame;
      img.src = moving ? art[channelIndex].loop : art[channelIndex].image;
      img.alt = channelIndex === 0 ? destination.alt : channel.alt;
    }
    const away = channelIndex === 0 && destination.code !== region.code;
    text("meme-quote", away ? regional("「換咗個景，鍵盤照響。」", "「換個風景，貓掌照常上班。」", "“Same paws, different office.”") : channel.quote);
    text("channel", "CH. " + String(channelIndex + 1).padStart(2, "0"));
    const button = $("motion-button");
    const label = t(motionEnabled() ? "暫停貓動畫" : "播放貓動畫");
    button.setAttribute("aria-label", label); button.title = label;
    Pixels.draw(button.querySelector("canvas"), motionEnabled() ? "pause" : "play");
  }
  $("motion-button").addEventListener("click", () => {
    motionPreference = motionEnabled() ? "off" : "on";
    writeKey(MOTION, motionPreference); showCat();
  });
  reducedMotion.addEventListener("change", showCat);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(entries => {
      catOnscreen = entries[0].isIntersecting;
      showCat();
    }).observe($("meme-image").parentElement);
  }
  $("channel-button").addEventListener("click", () => {
    channelIndex = (channelIndex + 1) % art.length;
    showCat();
    const screen = $("meme-image").parentElement;
    screen.classList.remove("tuning");
    requestAnimationFrame(() => screen.classList.add("tuning"));
    chime("click");
  });

  const pin = mountPinnedCompanion(now => {
    const view = Payroll.snapshot(state, now);
    return { earned: view.earned, elapsed: view.elapsed, status: view.due ? "finished" : view.status || state.status, payLabel: view.payStatus && rosterCopy.statuses[view.payStatus], demo: state.demo };
  }, motionEnabled, region, destination);

  desktopPet = DesktopPetLink.mount(region, () => state);
  if (!window.name?.startsWith("payroll-arcade-companion-")) {
    mountShiftTabs(STORE, () => readState() || state, next => {
      state = next;
      writeKey(STORE, JSON.stringify(next));
    }, (previous, at, paused) => desktopPet.closing(previous, at, paused));
  }
  window.addEventListener("pagehide", desktopPet.detach);

  function applyCompanion() {
    companion = location.hash === "#companion" || location.hash === "#companion-window";
    document.body.classList.toggle("companion", companion);
    text("companion-label", t(companion ? "返回出糧台" : "陪工模式"));
    $("companion-button").setAttribute("aria-pressed", String(companion));
    $("popout-button").hidden = !companion;
    if (companion) pin.prime();
    if (location.hash === "#companion-window" && !$("pin-help").open) pin.inline();
    showCat();
  }
  $("companion-button").addEventListener("click", () => {
    const target = companion ? "" : "#companion";
    try { history.replaceState(null, "", location.pathname + location.search + target); }
    catch { location.hash = target; }
    applyCompanion();
    window.scrollTo(0, 0);
  });
  $("ordinary-popup").addEventListener("click", () => {
    $("pin-help").close();
    const url = new URL(location.href);
    url.searchParams.set("region", region.code);
    url.searchParams.set("scene", destination.code);
    url.hash = "companion-window";
    const small = window.open(url.href, "payroll-arcade-companion-" + region.code, "popup=yes,width=465,height=670,resizable=yes,scrollbars=yes");
    if (small) small.focus();
    else notify(t("瀏覽器未能開小窗，可以喺呢個分頁繼續陪工。"));
  });
  window.addEventListener("hashchange", applyCompanion);

  function updateSoundButton() {
    text("sound-label", t(sound ? "音效開啟" : "音效關閉"));
    $("sound-button").setAttribute("aria-label", t(sound ? "音效開啟，撳掣靜音" : "音效關閉，撳掣開啟"));
    $("sound-button").setAttribute("aria-pressed", String(sound));
    Pixels.draw($("sound-button").querySelector("canvas"), sound ? "sound" : "mute");
  }
  async function chime(kind) {
    if (!sound) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try {
      if (!audioContext) audioContext = new Audio();
      if (audioContext.state === "suspended") await audioContext.resume();
      if (!sound || audioContext.state !== "running") return;
      const notes = { click: [440, 660], unlock: [523, 659, 784, 1047], rain: [784, 1047, 1175, 1568], fish: [311, 392, 330] }[kind];
      notes.forEach((frequency, i) => {
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        const when = audioContext.currentTime + i * .065;
        oscillator.type = "square"; oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(.0001, when); gain.gain.exponentialRampToValueAtTime(.025, when + .006); gain.gain.exponentialRampToValueAtTime(.0001, when + .115);
        oscillator.connect(gain); gain.connect(audioContext.destination);
        oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
        oscillator.start(when); oscillator.stop(when + .12);
      });
    } catch { /* Audio output can be suspended by the browser while a tab is in the background. */ }
  }
  $("sound-button").addEventListener("click", () => {
    sound = !sound;
    writeKey(SOUND, sound ? "on" : "off");
    updateSoundButton();
    if (sound) chime("click");
    else if (audioContext) audioContext.suspend().catch(() => {});
  });

  const random = (min, max) => min + Math.random() * (max - min);
  function burst(kind, count) {
    const layer = $("particle-layer");
    if (reducedMotion.matches || !Element.prototype.animate) return;
    while (layer.children.length + count > 65) layer.firstElementChild?.remove();
    for (let i = 0; i < count; i++) {
      const sprite = document.createElement("canvas");
      sprite.className = "particle";
      const size = random(29, 58);
      const fish = kind === "fish";
      sprite.style.cssText = "width:" + size + "px;height:" + size + "px;left:" + (fish ? -size + "px" : random(-5, 99) + "%") + ";top:" + (fish ? random(8, 88) + "%" : -size + "px");
      layer.append(sprite);
      Pixels.draw(sprite, kind);
      const drift = random(-100, 100);
      const far = innerHeight + size * 2;
      const run = innerWidth + size * 2;
      const frames = fish ? [
        { transform: "translate(0,0) rotate(-9deg)" }, { transform: "translate(" + run * .45 + "px,-38px) rotate(8deg)" }, { transform: "translate(" + run + "px,16px) rotate(-6deg)" }
      ] : [
        { transform: "translate(0,0) rotate(-25deg)" }, { transform: "translate(" + drift + "px," + far * .5 + "px) rotate(60deg)" }, { transform: "translate(" + drift * .4 + "px," + far + "px) rotate(175deg)" }
      ];
      const animation = sprite.animate(frames, { duration: random(1400, 2800), delay: random(0, 650), easing: fish ? "ease-in-out" : "ease-in", fill: "both" });
      animation.onfinish = () => sprite.remove();
    }
  }
  $("rain-button").addEventListener("click", () => { burst("cash", 28); chime("rain"); notify(t("天文台發出鈔票雨警告，請打開銀包。")); });
  $("fish-button").addEventListener("click", () => { burst("fish", 12); chime("fish"); notify(t((Payroll.snapshot(state, Date.now()).status || state.status) === "running" ? "成功摸到魚！人工繼續游入嚟。" : "成功摸到魚！條魚陪你唞吓。")); });

  function openOffice() {
    void pin.close();
    const table = $("office-table");
    if (!table.rows.length) {
      const entries = [
        [], ["", "季度工作項目跟進"], [],
        ["", "工作項目", "負責組別", "進度", "狀態", "備註"],
        ["", "供應商資料整合", "營運", "82%", "進行中", "已覆核"],
        ["", "月度數據整理", "分析", "100%", "已完成", "已歸檔"],
        ["", "成本預算核對", "財務", "67%", "進行中", "待確認"],
        ["", "內部流程檢視", "行政", "75%", "進行中", "本週跟進"],
        ["", "下季人手安排", "營運", "50%", "待覆核", "草擬中"],
      ];
      for (let row = 0; row <= 40; row++) {
        const tr = table.insertRow();
        for (let col = 0; col <= 9; col++) {
          const cell = document.createElement(row === 0 || col === 0 ? "th" : "td");
          cell.textContent = row === 0 ? (col ? String.fromCharCode(64 + col) : "") : col === 0 ? row : t(entries[row - 1]?.[col - 1] || "");
          if (row === 4 && col >= 2 && col <= 6) cell.className = "sheet-label";
          tr.append(cell);
        }
      }
    }
    $("boss-sheet").showModal();
    showCat();
    updateTitle(Payroll.snapshot(state, Date.now()), Date.now(), true);
  }
  $("boss-button").addEventListener("click", openOffice);
  $("boss-sheet").addEventListener("close", () => { showCat(); paint(Date.now(), true); });
  document.addEventListener("visibilitychange", () => {
    showCat();
    if (!document.hidden) adopt(readState() || state);
    else {
      const now = Date.now();
      updateTitle(Payroll.snapshot(state, now), now, true);
      schedule();
    }
  });
  window.addEventListener("pageshow", () => adopt(readState() || state));
  window.addEventListener("storage", event => {
    if (event.key === STORE) adopt(readState() || state);
    if (event.key === SOUND) { sound = readKey(SOUND) === "on"; updateSoundButton(); }
    if (event.key === MOTION) { motionPreference = readKey(MOTION); showCat(); }
  });
  document.querySelector(".stat-pink .stat-icon canvas").dataset.pixel = region.buyingIcon;
  for (const canvas of document.querySelectorAll("canvas[data-pixel]")) Pixels.draw(canvas);
  updateSoundButton();
  applyCompanion();
  adopt(state);
  if (location.hash === "#settings") openSettings();
  window.addEventListener("hashchange", () => { if (location.hash === "#settings") openSettings(); });
  $("settings").addEventListener("close", () => {
    if (location.hash !== "#settings") return;
    try { history.replaceState(null, "", location.pathname + location.search); }
    catch { location.hash = ""; }
  });
  if (location.hash === "#collection") collection.open("catalog");
  if (location.hash === "#lunch") treats.open();
})();
