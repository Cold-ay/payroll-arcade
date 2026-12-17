const { test } = require("node:test");
const assert = require("node:assert/strict");
const { monday, advance, manualDay, rosterDay, motif } = require("../dist/weekly.js");
const Payroll = require("../dist/payroll.js");
const Roster = require("../dist/roster.js");
const { at, hourly, shifts } = require("./fixtures/pa-01.cjs");

const mon = "2026-12-14", tue = "2026-12-15", wed = "2026-12-16", sun = "2026-12-20";
const next = "2026-12-21", last = "2026-12-28";

test("PA-16: Monday keys follow civil weeks through leap day, short and long weeks and New Year", () => {
  for (const [date,week] of [
    ["2024-02-29","2024-02-26"],["2026-03-08","2026-03-02"],["2026-03-09","2026-03-09"],
    ["2026-11-01","2026-10-26"],["2026-11-02","2026-11-02"],[mon,mon],[sun,mon],[next,next],
    ["2026-12-31",last],["2027-01-01",last],["2027-01-03",last],["2027-01-04","2027-01-04"],
  ]) assert.equal(monday(date),week);
});

test("PA-16: repeats on any one date are inert, the third distinct day unlocks once, and later dates never replace it", () => {
  const first = advance(undefined,[mon,mon,mon]);
  assert.deepEqual(first,{album:{[mon]:[mon]},unlocked:[],changed:true});
  const done = advance(first.album,[wed,tue,wed,sun]);
  assert.deepEqual(done,{album:{[mon]:[mon,tue,wed]},unlocked:[mon],changed:true});
  assert.deepEqual(first.album,{[mon]:[mon]});
  assert.deepEqual(advance(done.album,[sun,sun,mon]),{album:done.album,unlocked:[],changed:false});
});

test("PA-16: rollover preserves partial cards and stickers without writing blank weeks or projecting progress", () => {
  const saved = {[mon]:[mon,tue,wed],[next]:[next]};
  const opened = advance(saved);
  assert.deepEqual(opened,{album:saved,unlocked:[],changed:false});
  const later = advance(saved,["2027-01-04"]);
  assert.deepEqual(later.album,{...saved,"2027-01-04":["2027-01-04"]});
  assert.equal(later.album[last],undefined);
  assert.deepEqual(later.unlocked,[]);
});

test("PA-16: delayed writes are credited to their respective weeks, including two awards retried together", () => {
  const saved = {[mon]:[mon,tue],[last]:[last,"2027-01-01"]};
  const dates = ["2027-01-03",sun,sun,next];
  const result = advance(saved,dates);
  assert.deepEqual(result.unlocked,[last,mon]);
  assert.deepEqual(result.album,{[mon]:[mon,tue,sun],[next]:[next],[last]:[last,"2027-01-01","2027-01-03"]});
  assert.deepEqual(advance(result.album,dates).unlocked,[]);
});

test("PA-16: cards with invalid, sparse, repeated or foreign dates fail closed without rewriting old rows", () => {
  for (const saved of [null,0,[],{future:1},{[tue]:[tue]},{[mon]:[]},{[mon]:new Array(2)},
    {[mon]:[mon,mon]},{[mon]:[tue,mon]},{[mon]:[mon,tue,wed,sun]},{[mon]:[next]},
    {[last]:["2026-12-32"]},{[mon]:["2026-12-15T00:00Z"]}]) {
    const copy = structuredClone(saved);
    assert.throws(() => advance(saved,[mon]),/Unrecognized/);
    assert.deepEqual(saved,copy);
  }
  assert.throws(() => advance(undefined,["2026-02-29"]),/Invalid/);
});

test("PA-16: each sticker is derived from its Monday, with four distinct designs spanning New Year", () => {
  const weeks = [mon,next,last,"2027-01-04"];
  assert.deepEqual(weeks.map(motif).sort(),["fish","tart","tea","waffles"]);
  assert.equal(motif(mon),motif("2027-01-11"));
  assert.equal(motif(monday("2027-01-03")),motif(last));
});

test("PA-16: only the actual manual finish transition earns a date, including a late auto-stop after a pause", () => {
  const state = Payroll.create(at(20,16),hourly,false);
  const paused = Payroll.changeStatus(state,at(20,18),"paused");
  const resumed = Payroll.changeStatus(paused,at(20,21),"running");
  const auto = Payroll.settleIfDue(resumed,at(21,10));
  assert.equal(manualDay(resumed,auto,at(21,10)),sun);
  assert.equal(manualDay(paused,Payroll.changeStatus(paused,at(21,10),"finished"),at(21,10)),next);
  assert.equal(manualDay(state,paused,at(20,18)),null);
  assert.equal(manualDay(paused,resumed,at(20,21)),null);
  assert.equal(manualDay(auto,auto,at(22,9)),null);
  assert.equal(manualDay(shifts().demo,auto,at(21,10)),null);
  assert.equal(manualDay(shifts().automatic,auto,at(21,10)),null);
});

test("PA-16: roster completion uses the real end of an observed night shift, independent of capped achievements", () => {
  const { automatic } = shifts();
  const result = {closed:true,increased:false,shifts:8,last:{id:"v1-9/"+wed,completed:true}};
  assert.equal(rosterDay(automatic,at(17,1),result),null);
  assert.equal(rosterDay(automatic,at(17,2),result),"2026-12-17");
  assert.equal(rosterDay(automatic,at(21,10),result),"2026-12-17");
  assert.equal(rosterDay(automatic,at(21,10),{...result,closed:false}),null);
  assert.equal(rosterDay(automatic,at(21,10),null),null);
  assert.equal(rosterDay(automatic,at(21,10),{closed:true,last:{id:"v1-9",completed:true}}),null);
});

test("PA-16: roster income and rest days alone never stamp a card", () => {
  for (const kind of ["off","paid","partial","unpaid"]) {
    const days = {[wed]:{kind,start:540,minutes:240,percent:50}};
    const state = Payroll.applyRoster(Payroll.create(at(16,8),hourly,false),at(16,8),{...Roster.defaults(hourly),days},true);
    assert.equal(rosterDay(state,at(16,18),{closed:true,last:{id:"v1-9/"+wed,completed:true}}),null);
  }
});
