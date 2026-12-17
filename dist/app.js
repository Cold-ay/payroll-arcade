const dashboardActivity = (() => {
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
  let prefersReduced = reducedMotion.matches;
  const goals = region.goals;
  const art = [
    destination,
    { poster: "assets/cat-cash-still.jpg", video: "assets/cat-cash.mp4" },
    { poster: "assets/cat-tea-still.jpg", video: "assets/cat-tea.mp4" },
    { poster: "assets/cat-tired-still.jpg", video: "assets/cat-tired.mp4" },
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
  let catOnscreen = !("IntersectionObserver" in window);

  function readKey(key) {
    try { return localStorage.getItem(key); }
    catch { usableStorage = false; return null; }
  }
  function writeKey(key, value, keepSaved = false) {
    try { localStorage.setItem(key, value); }
    catch {
      if (keepSaved) return false;
      usableStorage = false;
      $("privacy").lastElementChild.textContent = t("資料暫存喺呢個分頁");
      return false;
    }
    if (typeof CustomEvent === "function") window.dispatchEvent(new CustomEvent("arcade-save", { detail:key }));
    return true;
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
  let state = initial || ArcadeShiftActivity.identify(null, Payroll.create(Date.now(), { salary: region.sampleSalary, days: 22, hours: 8, autoStop: true }));
  if (!initial) writeKey(STORE, JSON.stringify(state));
  const activity = ArcadeShiftActivity.create(region.code, destination.code, () => usableStorage ? readState() : null);
  let sound = readKey(SOUND) === "on";
  let motionPreference = readKey(MOTION);
  if (!usableStorage) $("privacy").lastElementChild.textContent = t("資料暫存喺呢個分頁");
  function leavePay() {
    if (!state.rosterClock) return state.pay;
    const now = Date.now(), month = Roster.month(state.roster, state.pay, Roster.key(new Date(now)), now);
    return { ...state.pay, rosterHours: state.roster.minutes / 60, rosterEstimate: month };
  }
  const amounts = mountAmountPrivacy(t, refreshAmounts, notify);
  const refreshRoster = mountRoster(() => state, transact, region, cash, amounts);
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
  const treats = mountTreats(region, readAccount, readTotal, readKey, writeKey, amounts);
  const participation = ArcadeParticipation.mount(region);
  const wardrobe = ArcadeWardrobe.mount(region,destination,showCat,motionEnabled);
  const daily = ArcadeDaily.mount(region,wardrobe.daily);
  const weekly = ArcadeWeekly.mount(region,wardrobe.weekly);
  const cat = ArcadeCat.mount(region);
  const collection = mountCollection(region, readAccount, readTotal, () => chime("unlock"), treats.open, amounts, react, activity.use,
    { participation, daily, cat, weekly });
  const goalCount = total => {
    const points = ArcadeRewards.wholePoints(total);
    return goals.filter(goal => points >= goal.value).length;
  };
  const receipt = ArcadeReceipt.mount(region, amounts, () => state, cash, shiftTime, total => goals[goalCount(total)], wardrobe);
  let previousGoal = goalCount(Payroll.snapshot(state, Date.now()).total);
  function text(id, value) {
    const el = nodes[id];
    if (el.textContent !== value) el.textContent = value;
  }
  function formatCash(value) { return region.symbol + cents.format(value); }
  function cash(value) { return amounts.hidden ? amounts.mask : formatCash(value); }
  function refreshAmounts() {
    const now = Date.now();
    updateTitle(Payroll.snapshot(state, now), now, true);
    clearNotice();
    if (amounts.hidden) {
      text("amount-major", ""); text("amount-tail", "");
      text("finish-total", amounts.mask);
      clearPayPreview();
    }
    pin.setPrivacy(amounts.hidden);
    refreshControls();
    refreshRoster(true);
    refreshLeave();
    collection.refreshPrivacy();
    treats.refreshPrivacy();
    receipt.refreshPrivacy();
    paint(now, true);
  }
  function clearNotice() {
    participation.quiet();
    clearTimeout(toastTimer);
    $("toast").classList.remove("show");
    text("toast", "");
  }
  function notify(message) {
    if ($("boss-sheet").open) return;
    clearTimeout(toastTimer);
    text("toast", message);
    $("toast").classList.add("show");
    toastTimer = setTimeout(() => $("toast").classList.remove("show"), 3000);
  }

  async function transact(change, { requireSave = false } = {}) {
    const apply = () => {
      const current = (usableStorage && readState()) || state;
      const now = Date.now();
      let updated = change(current, now);
      if (updated !== current) {
        updated = { ...ArcadeShiftActivity.identify(current, updated, now), deskRevision: (current.deskRevision || 0) + 1 };
        // A failed confirmation must not publish a receipt or advance a saved shift.
        // Keep the existing session-only mode for browsers without storage.
        const keepSaved = requireSave && usableStorage;
        if (!writeKey(STORE, JSON.stringify(updated), keepSaved) && keepSaved) return false;
        if (usableStorage) weekly.manual(current, updated, now);
      }
      adopt(updated);
      // Publish the payroll change immediately, but keep the ledger lock until
      // its clock-out has been observed. Another tab can start a new shift next.
      if (updated.status === "finished") return observing;
    };
    if (!navigator.locks) return apply();
    let entered = false;
    try { return await navigator.locks.request(STORE, () => { entered = true; return apply(); }); }
    catch (error) { if (entered) throw error; return apply(); }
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
    if ($("finish").open && !$("confirm-finish").disabled && !sameShift(state, Date.now())) $("finish").close();
    refreshControls();
    if (settings.open && !savePay.disabled && settingsChanged(state)) {
      settings.close();
      notify(t("另一個分頁已更新設定，請重新開啟核對。"));
    }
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
      observeShift(view, now);
      updateTitle(view, now, true);
      if (view.due) finishIfDue();
    }, 10000);
    else frameId = requestAnimationFrame(loop);
  }
  function loop(timestamp) {
    if (!prefersReduced || timestamp - previousFrame >= 200) {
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
    if (amounts.hidden) {
      if (el.textContent) el.textContent = "";
      el.removeAttribute("title");
      return;
    }
    const pretty = value >= 1e6 ? compact.format(value) : cents.format(value);
    if (el.textContent === pretty) return;
    el.textContent = pretty;
    el.parentElement.classList.toggle("long-value", pretty.length > 8);
    if (value >= 1e6) el.title = cents.format(value);
    else el.removeAttribute("title");
  }
  let lastRosterStatus = "";
  function drawEarnings(view) {
    const [integer, decimals] = view.earned.toFixed(6).split(".");
    const wholePart = whole.format(Number(integer));
    text("amount-major", wholePart + "." + decimals.slice(0, 2));
    text("amount-tail", decimals.slice(2));
    if (wholePart.length !== lastAmountLength) {
      lastAmountLength = wholePart.length;
      const scale = Math.min(15.2, 94 / (3.96 + .8 * integer.length + .35 * (wholePart.length - integer.length)));
      $("amount-line").style.setProperty("--amount-size", scale.toFixed(2) + "cqw");
    }
  }
  let observed = "", observing;
  function observeShift(view, now = Date.now()) {
    const signature = [state.demo, state.deskRevision, view.key, view.payStatus, state.status, document.hidden].join("/");
    if (signature !== observed) {
      observed = signature;
      observing = activity.observe(!document.hidden);
      receipt.follow(state.demo, observing);
      participation.follow(state.demo, observing);
    }
    wardrobe.profile(state.demo);
    daily.observe(state, view, now, observing);
    weekly.observe(state, now, observing);
  }
  $("receipt-open").addEventListener("click", async () => {
    // A roster shift can end between timer ticks, while the previous receipt is still available.
    observeShift(Payroll.snapshot(state, Date.now()));
    const latest = observing;
    await latest;
    if (latest === observing) receipt.open();
  });
  function shiftTime(ms) {
    const pad = value => String(value).padStart(2, "0");
    return pad(Math.floor(ms / Payroll.HOUR)) + ":" + pad(Math.floor(ms / 60000) % 60) + ":" + pad(Math.floor(ms / 1000) % 60);
  }
  function paint(now, force) {
    const view = Payroll.snapshot(state, now);
    if (!amounts.hidden) drawEarnings(view);
    const ms = Math.floor(view.elapsed);
    text("elapsed-seconds", shiftTime(ms));
    text("elapsed-ms", "." + String(ms % 1000).padStart(3, "0"));
    if (force || Math.abs(now - lastAux) >= 200) {
      lastAux = now;
      observeShift(view, now);
      cat.observe(state, view, now);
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
    const title = $("boss-sheet").open ? t("部門營運摘要") : amounts.hidden ? t("出糧街機") :
      cash(view.earned) + " · " + (state.demo ? t("試玩") : "") + label + " | " + t("出糧街機");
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
    chip.classList.toggle("demo", state.demo);
    const status = auto ? rosterCopy.statuses[view.payStatus] : t(run ? "計薪中" : finished ? "已收工" : "已暫停");
    chip.lastElementChild.textContent = state.demo ? (run && !auto ? t("試玩中") : t("試玩") + status) : status;
    const showStart = state.demo && !companion;
    $("personal-start").hidden = !showStart;
    // Keep a single keyboard stop for each action, including the automatic clock's calendar link.
    $("settings-button").tabIndex = showStart ? -1 : 0;
    $("roster-launch").tabIndex = auto ? -1 : 0;
    $("clock-button").classList.toggle("action-primary", !showStart);
    $("clock-button").classList.toggle("action-secondary", showStart);
    const newShift = state.demo ? "開新一更 · 試玩" : "開新一更 · 個人";
    text("clock-label", auto ? rosterCopy.open : t(run ? "暫停計薪" : finished ? newShift : "繼續計薪"));
    Pixels.draw($("clock-button").querySelector("canvas"), auto ? "calendar" : run ? "pause" : "play");
    $("finish-button").hidden = auto;
    $("finish-button").disabled = finished;
    const rate = view.hourly ?? Payroll.perHour(state.pay);
    const msRate = (view.rate ?? rate) / Payroll.HOUR;
    const precision = Math.min(15, Math.max(6, 1 - Math.floor(Math.log10(msRate || 1))));
    text("ms-rate", amounts.hidden ? "" : "+" + region.symbol + (run ? msRate : 0).toFixed(precision));
    setStat("hourly", rate);
    if (amounts.hidden) {
      $("buying-label").removeAttribute("title");
      text("profile-note", t("薪金設定"));
      return;
    }
    $("buying-label").title = t("以每杯 HK$20 試算");
    const { salary, days, hours } = state.pay;
    const job = t(PayRates.employment(state.pay) === "part-time" ? "兼職" : "全職");
    const rateLabel = t(payOptions[PayRates.basis(state.pay)].name) + " " + region.symbol + grouped.format(salary);
    const scheduleLabel = auto ? rosterCopy.autoActive : regional(
      `每月 ${days} 日 · 每日 ${hours} 小時`, `每月 ${days} 天 · 每天 ${hours} 小時`, `${days} days/month · ${hours} h/day`);
    text("profile-note", (state.demo ? t("試玩") : "") + [job, rateLabel, scheduleLabel].join(" · "));
  }
  function updateGoals(total) {
    const count = goalCount(total);
    collection.update(total, state.demo);
    if (amounts.hidden) {
      text("goal-tag", "");
      text("goal-name", "");
      text("goal-amount", ""); text("remaining", ""); text("progress-pct", "");
      $("goal-progress").removeAttribute("aria-valuenow");
      $("progress-fill").style.width = "0%";
      if ($("next-art").dataset.pixel !== "bag") Pixels.draw($("next-art"), "bag");
      previousGoal = count;
      return;
    }
    const next = goals[count] || goals[goals.length - 1];
    const done = count === goals.length;
    const percent = Math.min(100, Math.floor(total / next.value * 100));
    text("goal-tag", t(done ? "收入成就已集齊" : "收入目標"));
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
      participation.income(goals[count - 1].name);
      burst("cash", 13);
      chime("unlock");
    }
    previousGoal = count;
  }

  const settings = $("settings"), payForm = $("settings-form"), savePay = $("save-pay");
  const payInputs = [$("salary"), $("days"), $("hours")];
  const settingsFields = payForm.querySelector(".settings-fields");
  let draft;
  function settingsChanged(latest) {
    const { profile } = draft;
    return latest.demo !== profile.demo || Boolean(latest.rosterClock) !== Boolean(profile.rosterClock) ||
      JSON.stringify(latest.pay) !== JSON.stringify(profile.pay);
  }
  const confirmAmounts = $("amount-confirm");
  let requestedOpener;
  function clearPayPreview() {
    $("salary").value = "";
    text("rate-preview", ""); text("pay-month-preview", "");
  }
  function openSettings(event) {
    if (settings.open || confirmAmounts.open) return;
    if (amounts.hidden) {
      requestedOpener = event?.currentTarget;
      confirmAmounts.showModal();
      return;
    }
    showSettings(event?.currentTarget);
  }
  $("amount-allow").addEventListener("click", () => {
    if (!confirmAmounts.open) return;
    confirmAmounts.close();
    amounts.reveal(settings);
    showSettings(requestedOpener);
  });
  confirmAmounts.addEventListener("close", () => {
    if (confirmAmounts.open) return;
    requestedOpener = null;
    if (!settings.open && location.hash === "#settings") clearSettingsHash();
  });
  function showSettings(opener) {
    const pay = state.pay;
    draft = { opener, profile: state, basis: PayRates.basis(pay), amounts: {} };
    payForm.elements.basis.value = draft.basis;
    payForm.elements.employment.value = PayRates.employment(pay);
    $("salary").value = pay.salary; $("days").value = pay.days; $("hours").value = pay.hours; $("auto-stop").checked = pay.autoStop;
    $("pause-on-close").checked = pay.pauseOnClose === true;
    text("settings-copy", t(state.demo ? "儲存後由零計薪。資料預設留喺呢個瀏覽器，試玩點數同收藏唔會帶入。" : "新時薪由儲存嗰刻開始計，之前賺落嘅收入會保留。"));
    $("keep-demo").hidden = !state.demo;
    text("save-pay", t(state.demo ? (state.rosterClock ? "儲存並按更表計薪" : "儲存並開工") : "儲存設定"));
    refreshPreview();
    settings.showModal();
    payForm.scrollTop = settingsFields.scrollTop = 0;
    fitSettings();
  }
  // A software keyboard can shrink or pan the visible viewport without resizing the layout.
  function fitSettings() {
    if (!settings.open) return;
    const viewport = window.visualViewport;
    const height = viewport?.height ?? window.innerHeight;
    settings.style.setProperty("--visible-height", height + "px");
    settings.style.setProperty("--visible-top", (viewport?.offsetTop ?? 0) + "px");
    const compact = height < 440;
    settings.classList.toggle("compact", compact);
    const field = document.activeElement;
    if (!payForm.contains(field)) return;
    const scroller = compact ? payForm : settingsFields;
    const area = scroller.getBoundingClientRect();
    const target = (field.closest("label, .field-wrap") || field).getBoundingClientRect();
    const error = $(field.getAttribute("aria-errormessage"));
    const end = error && !error.hidden ? error.getBoundingClientRect().bottom : target.bottom;
    if (target.top < area.top || end > area.bottom) {
      const bottom = Math.min(end, target.top + area.height);
      scroller.scrollTop += (target.top + bottom - area.top - area.bottom) / 2;
    }
  }
  (window.visualViewport || window).addEventListener("resize", fitSettings);
  window.visualViewport?.addEventListener("scroll", fitSettings);
  payForm.addEventListener("focusin", fitSettings);
  function readForm() {
    return { employment: payForm.elements.employment.value, basis: payForm.elements.basis.value,
      salary: $("salary").valueAsNumber, days: $("days").valueAsNumber, hours: $("hours").valueAsNumber, autoStop: $("auto-stop").checked,
      pauseOnClose: $("pause-on-close").checked };
  }
  function validatePayFields(submit = false) {
    let first;
    for (const field of payInputs) {
      const invalid = !field.validity.valid && (field.id === "salary" || !state.rosterClock);
      if (invalid && !first) first = field;
      const show = invalid && (submit || field.getAttribute("aria-invalid") === "true");
      $(field.id + "-error").hidden = !show;
      field.setAttribute("aria-invalid", String(show));
    }
    if (submit && first) {
      first.focus();
      fitSettings();
    }
    return !first;
  }
  function refreshPreview() {
    // Returning focus can deliver the final input change after the dialog has closed.
    if (!draft) return;
    const basis = payForm.elements.basis.value, auto = Boolean(state.rosterClock);
    if (basis !== draft.basis) {
      // A monthly salary is never silently reinterpreted as an hourly or daily quote.
      draft.amounts[draft.basis] = $("salary").value;
      $("salary").value = draft.amounts[basis] ?? "";
      $("salary").removeAttribute("aria-invalid");
      draft.basis = basis;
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
    if (!validatePayFields() || !Payroll.validPay(pay)) {
      text("rate-preview", "—"); text("pay-month-preview", "—"); return;
    }
    const month = auto ? Roster.month(state.roster, pay, Roster.key(new Date()), Date.now()) : null;
    text("rate-preview", formatCash(month?.hourly ?? Payroll.perHour(pay)));
    text("pay-month-preview", formatCash(month?.forecast ?? PayRates.monthly(pay)));
  }
  $("personal-start").addEventListener("click", openSettings);
  $("settings-button").addEventListener("click", openSettings);
  $("profile-note").addEventListener("click", openSettings);
  payForm.addEventListener("input", refreshPreview);
  payForm.addEventListener("change", refreshPreview);
  payForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!settings.open || savePay.disabled || !validatePayFields(true)) return;
    const pay = readForm();
    if (!Payroll.validPay(pay)) return;
    const submitted = draft;
    let changed = false;
    savePay.disabled = true;
    try {
      await transact((latest, now) => {
        // Recheck under the ledger lock in case another tab clocked in first.
        if (!settings.open || draft !== submitted || settingsChanged(latest)) return latest;
        changed = true;
        return Payroll.changePay(latest, now, pay);
      });
    } finally { savePay.disabled = false; }
    if (!settings.open || draft !== submitted) return;
    settings.close();
    if (!changed) return notify(t("另一個分頁已更新設定，請重新開啟核對。"));
    const started = state.rosterClock ? "已沿用更表，由零開始計薪。" : "打卡成功！今更由零開始。";
    notify(t(submitted.profile.demo ? started : "人工已更新，賺落嘅錢已保留。"));
    chime("unlock");
  });
  $("clock-button").addEventListener("click", async () => {
    if (state.rosterClock) {
      $("roster-launch").click();
      return;
    }
    const intent = { running: "paused", paused: "running", finished: "new" }[state.status];
    await transact((latest, now) => Payroll.changeStatus(latest, now, intent));
    chime("click");
  });
  let finishIntent;
  function sameShift(latest, now) {
    return !latest.rosterClock && latest.status !== "finished" && latest.demo === finishIntent?.demo &&
      ArcadeShiftActivity.phase(latest, now).id === finishIntent.id;
  }
  $("finish-button").addEventListener("click", () => {
    finishIntent = { id: ArcadeShiftActivity.phase(state, Date.now()).id, demo: state.demo };
    $("finish-error").hidden = true;
    text("finish-total", cash(Payroll.snapshot(state, Date.now()).earned));
    $("finish").showModal();
  });
  $("confirm-finish").addEventListener("click", async () => {
    const intent = finishIntent;
    let confirmed = false;
    $("confirm-finish").disabled = true;
    try {
      const result = await transact((latest, now) => {
        // Another tab may have already finished this shift and started the next one.
        if (!$("finish").open || intent !== finishIntent || !sameShift(latest, now)) return latest;
        confirmed = true;
        return Payroll.changeStatus(latest, now, "finished");
      }, { requireSave: true });
      if (result === false && intent === finishIntent) {
        text("finish-error", regional("未能儲存，今更未收工。請檢查瀏覽器儲存空間，再撳確認收工。", "未能儲存，尚未下班。請檢查瀏覽器儲存空間，再按確認下班。", "Couldn’t save. You’re still clocked in. Check browser storage and try again."));
        $("finish-error").hidden = false;
        return;
      }
    } finally { $("confirm-finish").disabled = false; }
    if (!$("finish").open || intent !== finishIntent) return;
    $("finish").close();
    if (!confirmed || state.status !== "finished" || state.demo !== intent.demo) return;
    const amount = cash(state.earned);
    if (!receipt.present(intent.id)) notify(t("已收工，暫時未能讀取收工紙。"));
    else notify(amounts.hidden ? t("已收工") : regional(`收工！今更袋咗 ${amount}。`, `下班啦！這班賺了 ${amount}。`, `Clocked out! You earned ${amount} this shift.`));
    chime("unlock");
  });
  for (const button of document.querySelectorAll("[data-close]")) button.addEventListener("click", () => button.closest("dialog").close());
  for (const dialog of document.querySelectorAll(".dialog")) {
    dialog.addEventListener("click", event => { if (event.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
    } });
  }
  const catPlayer = mountCatPlayer($("meme-image"), $("meme-video"), showCat);
  let reactionTimer;
  function react(goal, kind, quote) {
    const overlay = $("feed-reaction");
    if (!goal) {
      if (!reactionTimer) return;
      clearTimeout(reactionTimer);
      reactionTimer = null;
      overlay.hidden = true;
    } else {
      if (companion || $("boss-sheet").open || document.hidden) return;
      clearTimeout(reactionTimer);
      const visual = overlay.querySelector(".reaction-visual");
      visual.dataset.action = kind;
      Pixels.draw(visual.querySelector("canvas"), goal.itemIcon || goal.icon);
      text("feed-quote", quote);
      overlay.hidden = false;
      for (const animation of visual.getAnimations?.({ subtree: true }) ?? []) animation.currentTime = 0;
      reactionTimer = setTimeout(() => react(), 4200);
    }
    showCat();
  }
  function motionEnabled() {
    return motionPreference === "on" || motionPreference !== "off" && !prefersReduced;
  }
  function showCat() {
    document.body.classList.toggle("still-cats", !motionEnabled());
    const channel = region.channels[channelIndex];
    const reacting = Boolean(reactionTimer);
    $("scene-button").hidden = channelIndex !== 0 || reacting;
    const moving = motionEnabled() && catOnscreen && !document.hidden && !$("boss-sheet").open;
    const reaction = reacting ? $("feed-reaction").querySelector(".reaction-visual").dataset.action : null;
    const look = wardrobe.show(channelIndex,reaction,moving);
    $("meme-image").alt = look || (channelIndex === 0 ? destination.alt : channel.alt);
    void catPlayer.show(art[channelIndex], moving && !reacting && !look);
    const away = channelIndex === 0 && destination.code !== region.code;
    cat.tune(channelIndex, away ? regional("「換咗個景，鍵盤照響。」", "「換個風景，貓掌照常上班。」", "“Same paws, different office.”") : channel.quote);
    text("channel", "CH. " + String(channelIndex + 1).padStart(2, "0"));
    const button = $("motion-button");
    const supported = Boolean(look) || catPlayer.supported;
    const enabled = supported && motionEnabled() && (look || !catPlayer.blocked);
    const label = t(!supported ? "瀏覽器未能播放動畫，已顯示靜態圖。" : enabled ? "暫停貓動畫" : "播放貓動畫");
    button.disabled = !supported;
    button.setAttribute("aria-label", label); button.title = label;
    Pixels.draw(button.querySelector("canvas"), enabled ? "pause" : "play");
  }
  $("motion-button").addEventListener("click", () => {
    if ($("outfit-stage").hidden && catPlayer.blocked && motionEnabled()) return catPlayer.retry();
    motionPreference = motionEnabled() ? "off" : "on";
    writeKey(MOTION, motionPreference);
    if (motionEnabled()) catPlayer.retry();
    else showCat();
  });
  reducedMotion.addEventListener("change", event => {
    prefersReduced = event.matches;
    showCat();
  });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(entries => {
      catOnscreen = entries[entries.length - 1].isIntersecting;
      showCat();
    }).observe($("meme-image").parentElement);
  }
  $("channel-button").addEventListener("click", () => {
    channelIndex = (channelIndex + 1) % art.length;
    react();
    showCat();
    const screen = $("meme-image").parentElement;
    screen.classList.remove("tuning");
    requestAnimationFrame(() => screen.classList.add("tuning"));
    chime("click");
  });

  const pin = mountPinnedCompanion(now => {
    const view = Payroll.snapshot(state, now);
    return { earned: view.earned, elapsed: view.elapsed, status: view.due ? "finished" : view.status || state.status, payLabel: view.payStatus && rosterCopy.statuses[view.payStatus], demo: state.demo };
  }, motionEnabled, region, destination, amounts.hidden, { paint: wardrobe.companion, line: cat.companion });

  // The local shift reference never goes to a paired desktop.
  function forDesktop({ activityId, ...ledger }) { return ledger; }
  desktopPet = DesktopPetLink.mount(region, () => forDesktop(state));
  const ordinaryWindow = window.name?.startsWith("payroll-arcade-companion-");
  if (!ordinaryWindow) {
    mountShiftTabs(STORE, () => readState() || state, (next, previous, at) => {
      state = ArcadeShiftActivity.identify(previous, next, at);
      writeKey(STORE, JSON.stringify(state));
    }, (previous, at, paused) => desktopPet.closing(forDesktop(previous), at, forDesktop(paused)));
  }
  window.addEventListener("pagehide", desktopPet.detach);

  function applyCompanion() {
    const previous = companion;
    companion = location.hash === "#companion" || location.hash === "#companion-window";
    document.body.classList.toggle("companion", companion);
    if (previous !== companion) {
      if (!companion && $("pin-help").open) void pin.close();
      react(); refreshControls();
    }
    text("companion-label", t(companion ? "返回出糧台" : "陪工模式"));
    text("companion-short", companion ? regional("返回", "返回", "Back") : regional("陪工", "陪班", "Focus"));
    $("companion-button").title = $("companion-label").textContent;
    $("companion-button").setAttribute("aria-pressed", String(companion));
    $("popout-button").hidden = !companion;
    if (location.hash === "#companion-window" && !$("pin-help").open && !$("boss-sheet").open) pin.inline();
    showCat();
  }
  $("companion-button").addEventListener("click", () => {
    const target = companion ? "" : "#companion";
    try { history.replaceState(null, "", location.pathname + location.search + target); }
    catch { location.hash = target; }
    applyCompanion();
    window.scrollTo(0, 0);
  });
  let ordinaryPopup;
  $("ordinary-popup").hidden = ordinaryWindow;
  $("ordinary-popup").addEventListener("click", () => {
    const url = new URL(location.href);
    url.searchParams.set("region", region.code);
    url.searchParams.set("scene", destination.code);
    url.hash = "companion-window";
    const small = window.open(url.href, "payroll-arcade-companion-" + region.code, "popup=yes,width=465,height=670,resizable=yes,scrollbars=yes");
    if (small) {
      ordinaryPopup = small;
      void pin.close();
      small.focus();
    }
    else notify(t("瀏覽器未能開小窗，可以喺呢個分頁繼續陪工。"));
  });
  window.addEventListener("hashchange", applyCompanion);

  function updateSoundButton() {
    text("sound-label", t(sound ? "音效開啟" : "音效關閉"));
    const label = t(sound ? "音效開啟，撳掣靜音" : "音效關閉，撳掣開啟");
    $("sound-button").setAttribute("aria-label", label);
    $("sound-button").title = label;
    $("sound-button").setAttribute("aria-pressed", String(sound));
    Pixels.draw($("sound-button").querySelector("canvas"), sound ? "sound" : "mute");
  }
  async function chime(kind) {
    if (!sound || $("boss-sheet").open) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try {
      const context = audioContext ??= new Audio();
      if (context.state === "suspended") await context.resume();
      if (context !== audioContext || !sound || context.state !== "running" || $("boss-sheet").open) return;
      const notes = { click: [440, 660], unlock: [523, 659, 784, 1047], rain: [784, 1047, 1175, 1568], fish: [311, 392, 330] }[kind];
      notes.forEach((frequency, i) => {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        const when = context.currentTime + i * .065;
        oscillator.type = "square"; oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(.0001, when); gain.gain.exponentialRampToValueAtTime(.025, when + .006); gain.gain.exponentialRampToValueAtTime(.0001, when + .115);
        oscillator.connect(gain); gain.connect(context.destination);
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
    if ($("boss-sheet").open || prefersReduced || !Element.prototype.animate) return;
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
  $("fish-button").addEventListener("click", () => { burst("fish", 12); chime("fish"); });

  mountOffice(t, () => {
    react();
    pin.closeForOffice();
    // Cover the opening interval and browsers without BroadcastChannel.
    try {
      if (ordinaryPopup?.name.startsWith("payroll-arcade-companion-")) ordinaryPopup.close();
    } catch { /* The window has navigated away. */ }
    clearNotice();
    $("particle-layer").replaceChildren();
    // Discard scheduled notes without changing the sound preference or replaying them later.
    if (audioContext) {
      void audioContext.close().catch(() => {});
      audioContext = null;
    }
    showCat();
    const now = Date.now();
    updateTitle(Payroll.snapshot(state, now), now, true);
  }, () => {
    showCat();
    paint(Date.now(), true);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) react();
    showCat();
    if (!document.hidden) adopt(readState() || state);
    else {
      const now = Date.now();
      updateTitle(Payroll.snapshot(state, now), now, true);
      schedule();
    }
  });
  window.addEventListener("pageshow", () => {
    adopt(readState() || state);
    // Initial fragment navigation can move focus away from the consent dialog.
    if (confirmAmounts.open) $("amount-cancel").focus();
  });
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
  window.addEventListener("hashchange", () => {
    if (location.hash === "#settings") openSettings();
    else {
      if (confirmAmounts.open) confirmAmounts.close();
      if (settings.open && (!draft.opener || amounts.hidden)) settings.close();
    }
  });
  function clearSettingsHash() {
    try { history.replaceState(null, "", location.pathname + location.search); }
    catch { location.hash = ""; }
  }
  settings.addEventListener("close", () => {
    if (settings.open || !draft) return;
    if (amounts.hidden) clearPayPreview();
    if (location.hash === "#settings") clearSettingsHash();
    const fallback = $("personal-start").hidden ? $("clock-button") : $("personal-start");
    const target = draft.opener && !draft.opener.hidden ? draft.opener : fallback;
    draft = null;
    target.focus({ preventScroll: true });
    if (target.getBoundingClientRect().bottom > window.innerHeight) target.scrollIntoView({ block: "center" });
  });
  if (location.hash === "#collection") collection.open("catalog");
  if (location.hash === "#lunch") treats.open();
  function land(kind, status) {
    daily.land(kind);
    weekly.stamp(state.demo);
    cat.prepare(state.demo,kind)?.();
    return activity.land(kind, status);
  }
  function stamps(mask,before) {
    participation.stamps(mask,before);
    wardrobe.stamps(mask);
  }
  return { read: activity.read, land, stamps };
})();
