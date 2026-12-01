const test = require("node:test");
const assert = require("node:assert/strict");
const R = require("../dist/roster.js");
const P = require("../dist/payroll.js");
const at = (day, h = 0, m = 0) => +new Date(2026, 11, day, h, m);
const pay = { salary: 23000, days: 22, hours: 8, autoStop: true };
const plan = R.defaults(pay);
const edit = (kind, percent = 100, start = 540, minutes = 480) => ({ kind, start, minutes, percent });
const close = (x, y) => assert.ok(Math.abs(x-y) < 0.00001, x + " vs " + y);
test("real month length, paid leave and partial leave", () => {
  close(R.month(plan, pay.salary, "2026-12-01", at(2)).forecast, 23000);
  const p = {...plan, days:{"2026-12-01":edit("paid"),"2026-12-02":edit("partial",50),"2026-12-03":edit("unpaid"),"2026-12-04":edit("off")}};
  const v = R.month(p,pay.salary,"2026-12-01",at(2,13));
  close(v.forecast,20500); close(v.accrued,1250); close(v.workHours,19*8);
  close(R.month(plan, pay.salary, "2027-02-01", at(1)).hourly, 23000/160);
});
test("overnight credit uses originating shift's month and actual boundaries", () => {
  const p = {...plan,start:1320};
  const active = P.applyRoster(P.create(at(31,21),pay,false),at(31,21),p,true);
  const mid = P.snapshot(active, +new Date(2027,0,1,2));
  close(mid.earned,500); close(mid.total,500); assert.equal(mid.key,"2026-12-31");
  close(P.snapshot(active,+new Date(2027,0,1,6)).total,1000);
  assert.equal(R.overlap({...p,days:{"2027-01-01":edit("work",100,180,360)}}),true);
});
test("enabling, reopening offline, prospective edits and manual resume never duplicate pay", () => {
  const start = P.create(at(1,9),pay,false);
  const active = P.applyRoster(start,at(1,10),plan,true);
  const carried = P.snapshot(start,at(1,10)).total;
  close(P.snapshot(active,at(1,10)).total,carried);
  close(P.snapshot(active,at(1,11)).earned,125);
  const next = P.applyRoster(active,at(1,11),{...plan,days:{"2026-12-01":edit("partial",50)}},true);
  close(P.snapshot(next,at(1,13)).earned,250);
  const raised = P.changePay(next,at(1,13),{...pay,salary:46000});
  close(P.snapshot(raised,at(1,15)).earned,500);
  const offline = JSON.parse(JSON.stringify(raised));
  assert.ok(P.valid(offline));
  close(P.snapshot(offline,at(3,10)).total,carried+750+2000+250);
  const manual = P.applyRoster(offline,at(3,10),offline.roster,false);
  assert.equal(manual.status,"paused"); close(P.snapshot(manual,at(3,11)).total,P.snapshot(offline,at(3,10)).total);
  const resumed = P.changeStatus(manual,at(3,11),"running");
  close(P.snapshot(resumed,at(3,12)).total,P.snapshot(manual,at(3,10)).total+P.perHour(resumed.pay));
});
test("calendar validation and legacy manual shifts", () => {
  assert.equal(R.valid({...plan,week:[]}),false);
  assert.equal(R.valid({...plan,days:{"2026-02-30":edit("work")}}),false);
  assert.equal(R.valid({...plan,days:{"2026-12-04":edit("partial",105)}}),false);
  const manual=P.applyRoster(P.create(at(1),pay,false),at(1),plan,false);
  assert.equal(P.changeStatus(P.changeStatus(manual,at(1,1),"finished"),at(1,2),"new").roster,plan);
  assert.equal(P.valid({...manual,rosterClock:{since:-1}}),false);
});
test("DST overnight shifts pay their nominal hours over the real local duration", () => {
  const original=process.env.TZ;
  try {
    process.env.TZ="America/New_York";
    const p={...plan,week:[6],start:22*60};
    for (const [k,millis] of [["2026-03-07",7*P.HOUR],["2026-10-31",9*P.HOUR]]) {
      const s=R.day(p,23000,k); assert.equal(s.duration,millis);
      const state=P.applyRoster(P.create(s.startTime,pay,false),s.startTime,p,true);
      close(P.snapshot(state,s.startTime+millis/2).earned,s.amount/2);
      close(P.snapshot(state,s.endTime).total,s.amount);
    }
  } finally { if (original === undefined) delete process.env.TZ; else process.env.TZ=original; }
});
test("automatic wages stop outside the scheduled period, support short extra shifts and keep demo funds separate", () => {
  const p={...plan,days:{"2026-12-05":edit("work",100,660,120)}};
  const demo=P.applyRoster(P.create(at(1,8),pay,true),at(1,8),p,true);
  const personal=P.changePay(demo,at(1,8),pay);
  assert.equal(personal.demo,false); close(P.snapshot(personal,at(1,8)).total,0);
  assert.equal(P.snapshot(personal,at(1,8)).payStatus,"before");
  assert.equal(P.snapshot(personal,at(1,18)).payStatus,"after");
  assert.equal(P.snapshot(personal,at(6,12)).payStatus,"off");
  close(R.month(p,pay.salary,"2026-12-01",at(1)).forecast,23250);
  close(P.snapshot(personal,at(6,12)).total,4250);
});
