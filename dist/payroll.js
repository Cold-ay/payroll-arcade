/* Amounts are derived from millisecond timestamps. Animation frames only paint them. */
const Payroll = (() => {
  "use strict";
  const roster = typeof Roster === "undefined" ? require("./roster.js") : Roster;
  const rates = typeof PayRates === "undefined" ? require("./pay-rates.js") : PayRates;
  const HOUR = 3_600_000;
  const samplePay = { salary: 24000, days: 22, hours: 8, autoStop: true };
  const sampleElapsed = (98 * 60 + 42) * 1000;

  const validPay = rates.valid, perHour = rates.hourly;

  function shiftOutlook(state, view) {
    if (state.rosterClock) return view.remaining;
    const hoursLeft = state.status === "finished" ? 0 : Math.max(0, state.pay.hours - view.elapsed / HOUR);
    return hoursLeft * perHour(state.pay);
  }

  // Without specific dates, a day of extra leave uses the average scheduled working day.
  function leaveSchedule(pay) {
    const month = pay.rosterEstimate;
    const days = month?.workDays ?? pay.rosterDays ?? pay.days;
    const dayHours = month?.workDays ? month.workHours / month.workDays : pay.rosterHours ?? pay.hours;
    const hours = month?.workHours ?? days * dayHours;
    const basePay = month?.forecast ?? rates.monthly(pay, days, dayHours);
    return { days, dayHours, hours, basePay, workPay: month?.workPay ?? basePay };
  }

  // A hypothetical month is independent of the shift ledger and uses the employee's chosen paid percentage.
  function leaveEstimate(pay, plan) {
    if (!validPay(pay) || !plan || !Number.isFinite(plan.duration) || plan.duration < 0 ||
        !["days", "hours"].includes(plan.unit) || !["paid", "partial", "unpaid"].includes(plan.kind)) return null;
    const paid = plan.kind === "partial" ? plan.percent : plan.kind === "paid" ? 100 : 0;
    if (!Number.isFinite(paid) || paid < 0 || paid > 100) return null;
    const { dayHours, hours: monthHours, basePay, workPay } = leaveSchedule(pay);
    const hours = plan.unit === "days" ? plan.duration * dayHours : plan.duration;
    if (hours > monthHours + 1e-8) return null;
    const leaveHours = Math.min(monthHours, hours);
    const fraction = monthHours ? leaveHours / monthHours : 0;
    const salaryCents = Math.round(basePay * 100);
    const initialWorkCents = Math.min(salaryCents, Math.round(workPay * 100));
    const workCents = Math.round(initialWorkCents * (1 - fraction));
    const totalCents = salaryCents - initialWorkCents + Math.round(initialWorkCents * (1 - fraction * (1 - paid / 100)));
    return {
      hours: leaveHours, paid, workPay: workCents / 100, leavePay: (totalCents - workCents) / 100,
      change: (salaryCents - totalCents) / 100, monthPay: totalCents / 100,
    };
  }

  function create(now, pay = samplePay, demo = true) {
    const elapsed = demo ? (rates.basis(pay) === "daily" ? Math.min(sampleElapsed, pay.hours * HOUR) : sampleElapsed) : 0;
    return {
      version: 1, demo, pay: { ...pay }, status: "running", prior: 0,
      earned: elapsed * perHour(pay) / HOUR, elapsed, started: now,
    };
  }

  function valid(state) {
    return state && state.version === 1 && typeof state.demo === "boolean" && validPay(state.pay) &&
      ["running", "paused", "finished"].includes(state.status) &&
      [state.prior, state.elapsed, state.earned].every(value => Number.isFinite(value) && value >= 0) &&
      (!("roster" in state) || roster.valid(state.roster)) &&
      (!("rosterClock" in state) || state.roster && roster.validClock(state.rosterClock)) &&
      (state.status === "running" ? Number.isFinite(state.started) && state.started >= 0 : state.started === null);
  }

  function snapshot(state, now) {
    if (state.rosterClock) return roster.live(state, now);
    const duration = state.status === "running" ? Math.max(0, now - state.started) : 0;
    const left = Math.max(0, Math.round(state.pay.hours * HOUR) - state.elapsed);
    const cap = state.pay.autoStop || rates.basis(state.pay) === "daily";
    const effective = cap ? Math.min(duration, left) : duration;
    const earned = state.earned + effective * perHour(state.pay) / HOUR;
    return {
      earned, elapsed: state.elapsed + effective, total: state.prior + earned,
      due: state.status === "running" && cap && duration >= left,
    };
  }

  function settle(state, now, status) {
    const view = snapshot(state, now);
    return { ...state, earned: view.earned, elapsed: view.elapsed, status, started: status === "running" ? now : null };
  }

  function settleIfDue(state, now) {
    return snapshot(state, now).due ? settle(state, now, "finished") : state;
  }

  function changeStatus(state, now, next) {
    if (state.rosterClock) return state;
    state = settleIfDue(state, now);
    if (next === "paused" && state.status === "running") return settle(state, now, next);
    if (next === "running" && state.status === "paused") return settle(state, now, next);
    if (next === "finished" && state.status !== "finished") return settle(state, now, next);
    if (next === "new" && state.status === "finished") {
      return { ...state, ...create(now, state.pay, false), demo: state.demo, prior: state.prior + state.earned };
    }
    return state;
  }

  function applyRoster(state, now, plan, enabled) {
    if (!roster.valid(plan)) throw new RangeError("invalid");
    if (roster.overlap(plan)) throw new RangeError("overlap");
    if (!enabled && !state.rosterClock) return { ...state, roster: plan };
    const view = snapshot(state, now);
    if (!enabled) {
      const { rosterClock, ...manual } = state;
      return { ...manual, roster: plan, status: "paused", started: null, prior: Math.max(0, view.total - view.earned),
        earned: view.earned, elapsed: view.elapsed };
    }
    const rosterClock = { since: now, base: view.total, key: view.key || roster.key(new Date(now)),
      carry: state.rosterClock ? view.earned : 0, elapsed: state.rosterClock ? view.elapsed : 0 };
    return { ...state, roster: plan, rosterClock, status: "paused", started: null };
  }

  function pauseOnClose(state, at) {
    if (state.pay.pauseOnClose !== true || state.rosterClock || state.status !== "running") return state;
    return { ...changeStatus(state, at, "paused"), deskRevision: (state.deskRevision ?? 0) + 1 };
  }

  function changePay(state, now, pay) {
    if (!validPay(pay)) throw new RangeError("Invalid pay settings");
    if (state.demo) {
      const fresh = create(now, pay, false);
      return state.roster ? applyRoster(fresh, now, state.roster, Boolean(state.rosterClock)) : fresh;
    }
    if (state.rosterClock) return { ...applyRoster(state, now, state.roster, true), pay: { ...pay } };
    state = settleIfDue(state, now);
    const updated = { ...settle(state, now, state.status), pay: { ...pay } };
    return settleIfDue(updated, now);
  }

  return { HOUR, valid, validPay, perHour, shiftOutlook, leaveSchedule, leaveEstimate, applyRoster, create, snapshot, settleIfDue, changeStatus, changePay, pauseOnClose };
})();
if (typeof module !== "undefined" && module.exports) module.exports = Payroll;
