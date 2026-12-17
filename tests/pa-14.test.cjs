const { test } = require("node:test");
const assert = require("node:assert/strict");
const { advance, observeShift, suggest } = require("../dist/daily-tasks.js");
const Payroll = require("../dist/payroll.js");
const Roster = require("../dist/roster.js");
const { at, hourly } = require("./fixtures/pa-01.cjs");

const wed = "2026-12-16", thu = "2026-12-17", fri = "2026-12-18", sat = "2026-12-19";
const visit = (date, id, day = date) => ({ date, visit: { id, day } });
const close = (date, id, onTime) => ({ date, close: { id, onTime } });

test("PA-14: one actionable suggestion with a free alternative, persistent skip and midnight reset", () => {
  const today = advance(undefined,{ date:wed });
  assert.equal(suggest(today,{ morning:true }),"boot");
  assert.equal(suggest(today,{}),"fish");
  const tea = advance(today,{ date:wed,pick:"tea" });
  assert.equal(suggest(tea,{ tea:true }),"tea");
  assert.equal(suggest(tea,{ tea:false }),"fish");
  const skip = advance(tea,{ date:wed,pick:"skip" });
  assert.equal(suggest(skip,{ morning:true,tea:true }),"skip");
  assert.equal(suggest(advance(skip,{ date:thu }),{ morning:true }),"boot");
  assert.deepEqual(today.done,[]);
});

test("PA-14: a genuine catch works off shift, boot is strictly before local noon, retries are idempotent", () => {
  const event = { date:wed, catch:"boot", morning:true };
  const a = advance(undefined,event);
  assert.deepEqual(a.done.sort(),["boot","fish"]);
  assert.deepEqual(advance(a,event),a);
  const b = advance(a,{ ...event,date:thu,morning:false });
  assert.deepEqual(b.done,["fish"]);
  assert.deepEqual(advance(b,event),b);
  const c = advance(b,{date:thu,tea:true});
  assert.deepEqual(c.done,["fish","tea"]);
  assert.deepEqual(advance(c,{date:thu,tea:true}),c);
  assert.deepEqual(c.days,[]);
});

test("PA-14: five distinct days with gaps, repeated shifts and one overnight have a single keepsake", () => {
  let row = advance(undefined,visit(wed,"v1-1"));
  row = advance(row,visit(wed,"v1-2"));
  row = advance(row,visit(thu,"v1-2"));
  assert.deepEqual(row.days,[wed]);
  row = advance(row,visit(fri,"v1-3/"+fri,fri));
  row = advance(row,visit(sat,"v1-3/"+fri,fri));
  assert.deepEqual(row.days,[wed,fri]);
  for (const d of [20,21,22]) row = advance(row,{date:"2026-12-"+d});
  assert.deepEqual(row.days,[wed,fri]);
  for (const d of [23,29,30,31]) row = advance(row,visit("2026-12-"+d,"v1-"+d));
  assert.equal(row.days.length,5);
  assert.deepEqual(row.awards,{ nap:"2026-12-30" });
});

test("PA-14: Friday needs a matching observed shift and confirmed end, never a historical receipt", () => {
  const row = advance(undefined,visit(fri,"v1-1"));
  for (const event of [close(fri,"v1-1",false),close(fri,"v1-2",true)]) {
    assert.deepEqual(advance(row,event).awards,{});
  }
  assert.deepEqual(advance(undefined,close(fri,"v1-1",true)).awards,{});
  const end = close(sat,"v1-1",true);
  const first = advance(row,end);
  assert.deepEqual(first.awards,{ shades:fri });
  assert.deepEqual(advance(first,end),first);
  const nextFri = "2026-12-25";
  const next = advance(advance(first,visit(nextFri,"v1-2")),close(nextFri,"v1-2",true));
  assert.deepEqual(next.awards,first.awards);
});

test("PA-14: Friday overnight uses the roster start date, full and partial leave never contribute", () => {
  const start = at(18,22), end = at(19,2);
  const state = Payroll.create(start,hourly,false);
  const plan = { ...Roster.defaults(hourly), start:1320, minutes:240 };
  const ledger = Payroll.applyRoster(state,start,plan,true);
  const id = "v1-0/"+fri;
  const see = (state,now,record,visible=true) => observeShift(state,Payroll.snapshot(state,now),now,record,visible);
  const before = structuredClone(ledger);
  let row = advance(undefined,see(ledger,start,{current:{id}}));
  row = advance(row,see(ledger,at(19,1),{current:{id}}));
  row = advance(row,see(ledger,end,{last:{id}}));
  assert.deepEqual(row.days,[fri]);
  assert.deepEqual(row.awards,{ shades:fri });
  assert.deepEqual(ledger,before);
  assert.equal(see(ledger,start,{current:{id}},false).visit,undefined);
  for (const kind of ["paid","partial","unpaid","off"]) {
    const exception = { ...plan, days: { [fri]:{ kind, start:1320,minutes:240,percent:50 } } };
    const leave = Payroll.applyRoster(state,start,exception,true);
    assert.equal(see(leave,start,{current:{id}}).visit,undefined);
    assert.equal(see(leave,end,{last:{id}}).close?.onTime ?? false,false);
  }
});

test("PA-14: manual on time is the target minute, early and overtime manual finishes are excluded", () => {
  const start = at(18,9), ledger = { ...Payroll.create(start,{ ...hourly,autoStop:false },false),activityId:"v1-1" };
  for (const [delta,ok] of [[-1,false],[0,true],[59999,true],[60000,false]]) {
    const time = start + 4 * Payroll.HOUR + delta;
    const state = Payroll.changeStatus(ledger,time,"finished");
    const event = observeShift(state,Payroll.snapshot(state,time),time,{last:{id:"v1-1"}},true);
    assert.equal(event.close.onTime,ok);
  }
});

test("PA-14: unknown records cannot be overwritten or converted into awards", () => {
  const fresh = advance(undefined,{date:wed});
  for (const value of [null,{ ...fresh,days:[wed,wed] },{ ...fresh,done:["not-a-task"] },
    { ...fresh,awards:{ nap:wed } },{ ...fresh,day:"" },{ ...fresh,choice:"unknown" }]) {
    assert.throws(() => advance(value,{ date:thu }));
  }
});
