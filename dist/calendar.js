function mountRoster(getState, transact, region, cash, amounts) {
  "use strict";
  const $ = id => document.getElementById("cal-" + id);
  const c = ArcadeRosterCopy.get(region.code);
  const text = (id, value) => { if ($(id).textContent !== value) $(id).textContent = value; };
  const fmt = options => new Intl.DateTimeFormat(region.code, options);
  const monthName = fmt({ year: "numeric", month: "long" });
  const shortDate = fmt({ month: "short", day: "numeric" });
  const longDate = fmt({ year: "numeric", month: "long", day: "numeric", weekday: "short" });
  const weekName = fmt({ weekday: "short" }), tinyWeek = fmt({ weekday: "narrow" });
  const num = new Intl.NumberFormat(region.code, { maximumFractionDigits: 2 });
  const time = minute => String(Math.floor(minute / 60) % 24).padStart(2, "0") + ":" + String(minute % 60).padStart(2, "0");
  const readTime = value => /^\d{2}:\d{2}$/.test(value) ? Number(value.slice(0, 2)) * 60 + Number(value.slice(3)) : NaN;
  const weekStart = region.code === "en-US" ? 0 : 1;
  const weekdays = Array.from({ length: 7 }, (_, n) => (n + weekStart) % 7);
  const weekdayDate = n => new Date(2023, 0, 1 + n);
  const today = () => Roster.key(new Date());
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  let selected = today(), page = Roster.first(selected), lastToday = selected, editor;
  let defaultHours, defaultPlan, drawnPlan, drawnPage, drawnPay, drawnAt = -Infinity, lastMode, lastMinute;
  function planOf(state) {
    if (state.roster) return state.roster;
    if (defaultHours !== state.pay.hours) { defaultHours = state.pay.hours; defaultPlan = Roster.defaults(state.pay); }
    return defaultPlan;
  }
  const labels = { title:"title", open:"open", week:"editWeek", today:"today", edit:"editDay", "forecast-label":"forecast",
    "earned-label":"earned", "hours-label":"hours", "division-label":"division", "day-label":"dayPay",
    "week-label":"daysOfWeek", "kind-label":"kindLabel", "start-label":"start", "end-label":"end", overnight:"overnight",
    "percent-label":"percent", cancel:"cancel", save:"save", reset:"resetDay" };
  for (const [id, field] of Object.entries(labels)) text(id, c[field]);
  for (const [id, label] of [["prev",c.previous],["next",c.next],["close",c.close]]) { $(id).setAttribute("aria-label", label); $(id).title = label; }
  const formulas = {
    hourly: region.t("每更收入按時薪乘以計薪時數計算。全薪假照計，部分有薪假按所填比例計。"),
    daily: region.t("完成一更有一份日薪，長短更都按該更時段逐步入帳。全薪假照計，部分有薪假按所填比例計。"),
    monthly: c.formula,
  };
  for (const n of weekdays) {
    const d = weekdayDate(n), label = document.createElement("label"), input = document.createElement("input");
    const day = document.createElement("span"); day.textContent = tinyWeek.format(d); $("weekdays").append(day);
    input.type = "checkbox"; input.value = n;
    label.append(input, weekName.format(d)); $("checks").append(label);
  }
  for (const kind of Roster.kinds) {
    const option = document.createElement("option"); option.value = kind; option.textContent = c.kinds[kind]; $("kind-select").append(option);
    const chip = document.createElement("span"); chip.dataset.kind = kind; chip.textContent = c.shortKinds[kind]; $("legend").append(chip);
  }
  function period(s) { return time(s.start) + "–" + time(s.start + s.minutes) + (s.start + s.minutes >= 1440 ? " · " + c.overnight : ""); }
  function shiftTime(s) {
    return s.kind === "off" ? "" : period(s) + (s.kind === "partial" ? " · " + num.format(s.percent) + "%" : "");
  }
  const division = (pay, hours) => amounts.hidden ? amounts.mask :
    region.symbol + num.format(pay.salary) + " ÷ " + num.format(hours) + " " + c.hourUnit;
  function drawClock(state, plan, now, nowKey) {
    const auto = Boolean(state.rosterClock), pay = state.pay, basis = PayRates.basis(pay);
    const shift = auto ? Roster.currentOrNext(plan, pay, now) : Roster.day(plan, pay, nowKey);
    const when = !auto ? c.todayLabel : !shift ? c.noShift : shift.startTime <= now ? c.current : c.upcoming;
    text("when", when + (shift && shift.key !== nowKey ? " · " + shortDate.format(Roster.date(shift.key)) : ""));
    text("shift", shift ? [c.kinds[shift.kind], shiftTime(shift)].filter(Boolean).join(" · ") : "");
    text("default", state.roster ? "" : c.defaultPlan);
    const mode = auto ? c.autoActive : c.manualActive;
    text("mode", mode);
    text("rate-source", mode);
    text("toggle", auto ? c.autoOff : c.autoOn);
    text("auto-note", auto ? c.pauseNote : c.autoNote);
    $("toggle").setAttribute("aria-pressed", String(auto));
    if (amounts.hidden) {
      text("rate", ""); text("basis", region.t("銀碼已隱藏"));
      return;
    }

    // The live rate follows the clock's own date, even while browsing a different month.
    const view = Payroll.snapshot(state, now);
    const rate = cash(view.hourly ?? Payroll.perHour(pay));
    if (basis === "hourly") {
      text("basis", c.fixedHourly);
      text("rate", rate + " / " + c.hourUnit);
      return;
    }
    let hours = pay.hours, label = c.manualHours;
    if (basis === "monthly") {
      hours = auto ? Roster.monthBase(plan, view.key) / 60 : pay.days * pay.hours;
      label = auto ? monthName.format(Roster.date(view.key)) + " · " + c.rosterHours : c.manualMonth(pay.days, num.format(pay.hours));
    } else if (auto) {
      hours = Roster.day(plan, pay, view.key).duration / Payroll.HOUR || plan.minutes / 60;
      label = c.shiftHours;
    }
    text("basis", label);
    text("rate", division(pay, hours) + " = " + rate + " / " + c.hourUnit);
  }
  function drawGrid(plan, nowKey) {
    const frag = document.createDocumentFragment(), end = Roster.first(page, 1);
    const skip = (Roster.date(page).getDay() - weekStart + 7) % 7;
    for (let k = page; k < end; k = Roster.add(k, 1)) {
      const s = Roster.slot(plan, k), cell = document.createElement("button");
      cell.type = "button"; cell.dataset.date = k; cell.dataset.kind = s.kind;
      if (k === page) cell.style.gridColumnStart = String(skip + 1);
      cell.tabIndex = k === selected ? 0 : -1;
      cell.setAttribute("aria-pressed", String(k === selected));
      if (k === nowKey) cell.setAttribute("aria-current", "date");
      const label = longDate.format(Roster.date(k)) + " · " + c.kinds[s.kind] + (s.kind === "off" ? "" : " · " + period(s));
      cell.setAttribute("aria-label", label); cell.title = label;
      const n = document.createElement("b"), kind = document.createElement("span");
      n.textContent = String(Number(k.slice(8))); kind.textContent = c.shortKinds[s.kind];
      cell.append(n, kind); frag.append(cell);
    }
    $("days").replaceChildren(frag);
    text("month", monthName.format(Roster.date(page)));
  }
  function drawSelected(plan, pay) {
    const s = Roster.day(plan, pay, selected);
    text("date", longDate.format(Roster.date(selected)));
    text("kind", c.kinds[s.kind]); $("kind").dataset.kind = s.kind;
    text("period", shiftTime(s));
    text("day-pay", cash(s.amount)); $("edit").setAttribute("aria-label", c.editDay + " · " + longDate.format(Roster.date(selected)));
  }
  function refresh(force = false) {
    const state = getState(), plan = planOf(state), pay = state.pay, now = Date.now(), nowKey = Roster.key(new Date(now));
    const changedDay = lastToday !== nowKey;
    if (changedDay && selected === lastToday && !$("dialog").open) { selected = nowKey; page = Roster.first(selected); }
    const redraw = force || changedDay || drawnPlan !== plan || drawnPage !== page || drawnPay !== pay;
    const minute = Math.floor(now / 60000);
    if (redraw || lastMode !== state.rosterClock || lastMinute !== minute) {
      drawClock(state, plan, now, nowKey);
      lastMode = state.rosterClock; lastMinute = minute;
    }
    if (force && amounts.hidden && $("details").hidden) {
      for (const id of ["forecast", "earned", "division", "hourly", "day-pay"]) text(id, amounts.mask);
    }
    if (!$("details").hidden && redraw) {
      drawGrid(plan, nowKey); drawSelected(plan, pay);
      text("formula", formulas[PayRates.basis(pay)] + " " + c.tz + (zone ? " · " + zone : ""));
    }
    if (!$("details").hidden && (redraw || now - drawnAt >= 30000)) {
      drawnAt = now;
      const m = Roster.month(plan, pay, page, now);
      const daily = PayRates.basis(pay) === "daily";
      text("forecast", cash(m.forecast)); text("earned", cash(m.accrued));
      text("hours", num.format(m.workHours) + " " + c.hourUnit);
      $("monthly").hidden = PayRates.basis(pay) !== "monthly";
      if (!$("monthly").hidden) text("division", division(pay, Roster.monthBase(plan, page) / 60));
      text("hourly-label", daily ? region.t("每更日薪") : c.hourly);
      text("hourly", cash(daily ? pay.salary : m.hourly));
      const hasLeave = !m.workDays && Object.entries(plan.days).some(([k, s]) => k.startsWith(page.slice(0, 7)) && s.kind !== "off");
      text("empty", m.workDays ? "" : amounts.hidden ? region.t("呢個月冇返工更。") : hasLeave ? c.noWork : c.allOff);
    }
    drawnPlan = plan; drawnPage = page; drawnPay = pay; lastToday = nowKey;
  }

  // This per-region display preference is independent of the ledger and cloud backup.
  const preference = "payroll-arcade.calendar-expanded.v1." + region.code;
  const panel = document.getElementById("calendar"), disclosure = $("disclosure");
  function setExpanded(expanded, remember = false) {
    const opening = expanded && $("details").hidden;
    $("details").hidden = !expanded;
    disclosure.setAttribute("aria-expanded", String(expanded));
    text("disclosure", expanded ? c.collapse : c.expand);
    if (opening) refresh(true);
    if (!remember) return;
    text("message", "");
    try { localStorage.setItem(preference, String(expanded)); } catch { /* Tab only. */ }
    if (!expanded && location.hash === "#calendar") {
      try { history.replaceState(history.state, "", location.pathname + location.search); }
      catch { location.hash = ""; }
    }
  }
  function reveal() {
    if (location.hash !== "#calendar") return;
    setExpanded(true);
    panel.scrollIntoView({ block: "start" });
    const showPause = getState().rosterClock && $("toggle").getBoundingClientRect().bottom <= window.innerHeight;
    (showPause ? $("toggle") : disclosure).focus({ preventScroll: true });
  }
  let expanded = false;
  try { expanded = localStorage.getItem(preference) === "true"; } catch { /* Start collapsed. */ }
  setExpanded(expanded);
  disclosure.addEventListener("click", () => setExpanded($("details").hidden, true));
  panel.addEventListener("keydown", e => {
    if (e.key !== "Escape" || $("details").hidden) return;
    e.preventDefault();
    setExpanded(false, true);
    disclosure.focus();
  });
  document.getElementById("roster-launch").addEventListener("click", e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    if (location.hash === "#calendar") { e.preventDefault(); reveal(); }
    else setExpanded(true, true);
  });
  window.addEventListener("hashchange", () => {
    if (location.hash === "#calendar") requestAnimationFrame(reveal);
  });
  if (location.hash === "#calendar") requestAnimationFrame(reveal);
  function choose(k, focus) {
    const old = selected; selected = k;
    if (Roster.first(k) !== page) { page = Roster.first(k); refresh(true); }
    else {
      const previous = $("days").querySelector('[data-date="' + old + '"]');
      if (previous) { previous.tabIndex = -1; previous.setAttribute("aria-pressed", "false"); }
      const cell = $("days").querySelector('[data-date="' + k + '"]'); cell.tabIndex = 0; cell.setAttribute("aria-pressed", "true");
      const s = getState(); drawSelected(planOf(s), s.pay);
    }
    if (focus) $("days").querySelector('[data-date="' + k + '"]').focus();
  }
  $("days").addEventListener("click", e => { const k = e.target.closest("button")?.dataset.date; if (k) choose(k, false); });
  $("days").addEventListener("keydown", e => {
    const offset = { ArrowLeft:-1, ArrowRight:1, ArrowUp:-7, ArrowDown:7 }[e.key];
    if (offset) { e.preventDefault(); choose(Roster.add(selected, offset), true); }
  });
  $("prev").addEventListener("click", () => choose(Roster.first(page, -1), false));
  $("next").addEventListener("click", () => choose(Roster.first(page, 1), false));
  $("today").addEventListener("click", () => choose(today(), true));
  function fields() {
    const week = editor.mode === "week", kind = $("kind-select").value;
    const usesTime = week || kind !== "off";
    $("time-fields").hidden = !usesTime;
    $("start").disabled = $("end").disabled = !usesTime;
    $("percent-field").hidden = week || kind !== "partial";
    $("percent").disabled = $("percent-field").hidden;
    $("overnight").hidden = !usesTime || !($("end").value && $("start").value >= $("end").value);
  }
  const daySignature = (p, k) => JSON.stringify([p.days[k] || null, Roster.slot(p, k)]);
  const weekSignature = p => JSON.stringify([p.week, p.start, p.minutes]);
  function open(mode) {
    const state = getState(), p = planOf(state), week = mode === "week", s = week ? p : Roster.slot(p, selected);
    editor = { mode, date: selected, demo: state.demo, original: week ? weekSignature(p) : daySignature(p, selected) };
    text("dialog-title", week ? c.weekTitle : longDate.format(Roster.date(selected)));
    $("source").hidden = week; text("source", p.days[selected] ? c.override : c.fromTemplate);
    $("week-field").hidden = !week; $("kind-field").hidden = week; $("reset").hidden = week || !p.days[selected];
    for (const box of $("checks").querySelectorAll("input")) box.checked = p.week.includes(Number(box.value));
    $("kind-select").value = s.kind || "work"; $("start").value = time(s.start); $("end").value = time(s.start + s.minutes);
    $("percent").value = s.kind === "partial" ? s.percent : 50;
    text("error", ""); fields(); $("dialog").showModal();
  }
  $("week").addEventListener("click", () => open("week"));
  $("edit").addEventListener("click", () => open("day"));
  $("form").addEventListener("input", fields);
  async function save(reset) {
    const { mode, date, demo, original } = editor, week = mode === "week";
    const start = readTime($("start").value), end = readTime($("end").value), minutes = (end - start + 1440) % 1440 || 1440;
    const kind = $("kind-select").value, percent = kind === "partial" ? $("percent").valueAsNumber : 100;
    const checked = [...$("checks").querySelectorAll("input:checked")].map(el => Number(el.value)).sort();
    try {
      await transact((latest, now) => {
        const p = planOf(latest), sig = week ? weekSignature(p) : daySignature(p, date);
        if (latest.demo !== demo || sig !== original) throw new Error("editConflict");
        const next = { ...p };
        if (week) Object.assign(next, { week: checked, start, minutes });
        else {
          next.days = { ...p.days };
          if (reset) delete next.days[date];
          else next.days[date] = kind === "off" ? { kind, start: p.start, minutes: p.minutes, percent: 0 } : { kind, start, minutes, percent };
        }
        return Payroll.applyRoster(latest, now, next, Boolean(latest.rosterClock));
      });
      $("dialog").close(); text("message", reset ? c.dayReset : week ? c.weekSaved : c.daySaved);
    } catch (err) { text("error", c[err.message] || c.invalid); }
  }
  $("form").addEventListener("submit", e => { e.preventDefault(); void save(false); });
  $("reset").addEventListener("click", () => void save(true));
  $("toggle").addEventListener("click", async () => {
    const state = getState(), enable = !state.rosterClock;
    await transact((latest, now) => latest.demo === state.demo && Boolean(latest.rosterClock) !== enable ?
      Payroll.applyRoster(latest, now, planOf(latest), enable) : latest);
    text("message", getState().rosterClock ? c.autoSaved : c.manualSaved);
  });
  return refresh;
}
