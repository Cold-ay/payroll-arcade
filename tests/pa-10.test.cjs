const { test } = require("node:test");
const assert = require("node:assert/strict");
const { shifts, start, at } = require("./fixtures/pa-01.cjs");
const Payroll = require("../dist/payroll.js");
const { identify, phase, advance } = require("../dist/shift-activity.js");

const hk = "zh-HK", tw = "zh-TW";
const { running, paused, finished, automatic } = shifts();
const tap = (shift, count, seq, stamp) => ({ id: shift.id, count, source: "0123456789abcdef", seq, stamp });

test("PA-10: no historical completions, paid leave, off days or idle activity", () => {
  for (const [state, time] of [[paused, start], [finished, start], [automatic, at(17, 4)], [automatic, at(18, 10)]]) {
    const shift = phase(state, time);
    assert.equal(shift.active, false);
    assert.deepEqual(advance(undefined, shift, hk, tap(shift, "feeds", 1)), { current: null, last: null });
  }
});

test("PA-10: a stable manual identity survives pay edits and reload pauses, a new shift rejects late actions", () => {
  const first = phase(running, start);
  const edit = identify(running, Payroll.changePay(running, start + 10, { ...running.pay, salary: 22000, pauseOnClose: true }), start + 10);
  const rest = identify(edit, Payroll.pauseOnClose(edit, start + 20), start + 20);
  const resume = identify(rest, Payroll.changeStatus(rest, start + 30, "running"), start + 30);
  const end = identify(resume, Payroll.changeStatus(resume, start + 40, "finished"), start + 40);
  for (const state of [edit, rest, resume, end]) assert.equal(phase(state, start + 40).id, first.id);
  const action = tap(first, "feeds", 1);
  const record = advance(undefined, first, hk, action);
  const held = advance(record, phase(rest, start + 25), tw, tap(first, "feeds", 2));
  assert.deepEqual(held, record);
  const closed = advance(held, phase(end, start + 40), tw);
  assert.equal(closed.current, null);
  assert.equal(closed.last.feeds, 1);
  assert.deepEqual(closed.last.cities, [hk]);
  assert.equal(closed.last.completed, true);
  assert.equal("seen" in closed.last, false);
  assert.deepEqual(advance(closed, phase(end, start + 40), hk), closed);
  const next = identify(end, Payroll.changeStatus(end, start + 40, "new"), start + 40);
  const fresh = advance(closed, phase(next, start + 40), tw, action);
  assert.notEqual(fresh.current.id, first.id);
  assert.equal(fresh.current.feeds, 0);
  assert.deepEqual(fresh.last, closed.last);
  assert.equal(advance(fresh, phase(identify(next, Payroll.changeStatus(next, start + 50, "finished"), start + 50), start + 50), hk).last.id, fresh.current.id);
});

test("PA-10: duplicate deliveries across tabs are idempotent, genuine repeated catches count", () => {
  const shift = phase(running, start);
  const meal = tap(shift, "feeds", 1);
  const play = tap(shift, "plays", 2);
  const reel = tap(shift, "reels", 3, hk + ".mouse");
  const second = { ...reel, source: "fedcba9876543210" };
  let state;
  for (const action of [meal, meal, play, reel, second, reel, meal]) state = advance(state, shift, hk, action);
  assert.deepEqual([state.current.feeds, state.current.plays, state.current.reels], [1, 1, 2]);
  assert.deepEqual(state.current.newStamps, [hk + ".mouse"]);
  assert.deepEqual(state.current.cities, [hk]);
  assert.deepEqual(advance(state, shift, tw).current.cities, [hk, tw]);
  assert.equal(JSON.stringify(state).includes("salary"), false);
  assert.equal(Object.keys(state.current.seen).length, 2);
});

test("PA-10: the roster owns the service date across midnight, even after a gap offsite", () => {
  const night = phase(automatic, at(16, 23));
  const after = phase(automatic, at(17, 1));
  assert.equal(night.id, after.id);
  assert.equal(after.active, true);
  const meal = advance(undefined, night, hk, tap(night, "feeds", 1));
  const play = advance(meal, after, tw, tap(after, "plays", 2));
  const closed = advance(play, phase(automatic, at(17, 2)), hk);
  assert.equal(closed.last.id, night.id);
  assert.deepEqual([closed.last.feeds, closed.last.plays, closed.last.cities], [1, 1, [hk, tw]]);
  assert.equal(closed.current, null);
  const next = phase(automatic, at(21, 10));
  const back = advance(play, next, hk);
  assert.deepEqual(back, advance(closed, next, hk));
  assert.notEqual(back.current.id, night.id);
  assert.equal(back.current.plays, 0);
  assert.equal(back.current.feeds, 0);
});

test("PA-10: a settings edit after legacy clock-out is not a new completion", () => {
  const change = Payroll.changePay(finished, start + 60000, { ...finished.pay, salary: 18200 });
  const edited = identify(finished, change, start + 60000);
  assert.deepEqual(advance(undefined, phase(edited, start + 60000), hk), { current: null, last: null });
});

test("PA-10: leaving an active roster keeps its shift on the manual clock, a fresh roster gets a new identity", () => {
  const now = at(17, 1);
  const night = phase(automatic, now);
  const rest = identify(automatic, Payroll.applyRoster(automatic, now, automatic.roster, false), now);
  assert.equal(phase(rest, now).id, night.id);
  assert.equal(phase(rest, now).active, false);
  const resume = identify(rest, Payroll.changeStatus(rest, now, "running"), now);
  assert.equal(phase(resume, now).id, night.id);
  const next = identify(resume, Payroll.applyRoster(resume, now, resume.roster, true), now);
  assert.notEqual(phase(next, now).id, night.id);
  const later = at(17, 4);
  const off = identify(automatic, Payroll.applyRoster(automatic, later, automatic.roster, false), later);
  assert.notEqual(phase(off, later).id, night.id);
});

test("PA-10: a failed stamp can be retried after a later reel, never on the next shift", () => {
  const active = phase(running, start);
  const first = tap(active, "reels", 1);
  const retry = { ...first, stamp: hk + ".mouse" };
  const saved = advance(advance(undefined, active, hk, first), active, hk, tap(active, "reels", 2));
  const fixed = advance(saved, active, hk, retry);
  assert.deepEqual(fixed.current.newStamps, [hk + ".mouse"]);
  assert.equal(fixed.current.reels, 2);
  assert.deepEqual(advance(fixed, active, hk, retry), fixed);
  const next = advance(fixed, { ...active, id: "v1-55" }, hk, retry);
  assert.deepEqual(next.current.newStamps, []);
  assert.equal(next.current.reels, 0);
});
