const { test } = require("node:test");
const assert = require("node:assert/strict");
const { at,monthly,hourly } = require("./fixtures/pa-01.cjs");
const Payroll = require("../dist/payroll.js");
const Roster = require("../dist/roster.js");
const Cat = require("../dist/cat-memory.js");
const Pixels = require("../dist/icons.js");
const { get } = require("../dist/locales.js");
const phase = (state,now) => Cat.phase(state,Payroll.snapshot(state,now),now);

test("PA-15: manual clock, break, end and overtime follow the real state, not a presumed 9-to-5", () => {
  const start = at(16,9), state = Payroll.create(start,monthly,false);
  const saved = structuredClone(state);
  for (const [hour,id] of [[9,"start"],[11,"start"],[12,"lunch"],[13,"lunch"],[14,"afternoon"],[17,"finish"]]) {
    assert.equal(phase(state,at(16,hour)),id);
  }
  const paused = Payroll.changeStatus(state,at(16,10),"paused");
  assert.equal(phase(paused,at(16,12)),"rest");
  assert.equal(phase(Payroll.changeStatus(paused,at(16,13),"finished"),at(16,14)),"finish");
  assert.equal(phase({...state,pay:{...monthly,autoStop:false}},at(16,19)),"afternoon");
  assert.deepEqual(state,saved);
});

test("PA-15: manual and scheduled night work never turn into morning or lunch reminders", () => {
  const night = at(16,22), pay = {...hourly,hours:16};
  const manual = Payroll.create(night,pay,false);
  const scheduled = Payroll.applyRoster(manual,night,{...Roster.defaults(pay),start:1320},true);
  for (const state of [manual,scheduled]) {
    for (const time of [night,at(17,0),at(17,9),at(17,12)]) assert.equal(phase(state,time),"night");
    assert.equal(phase(state,at(17,14)),"finish");
  }
  assert.equal(phase(scheduled,at(17,15)),"rest");
});

test("PA-15: an overnight roster uses its starting day across the year, even with the next day off", () => {
  const start = at(31,22);
  const plan = {...Roster.defaults(hourly),week:[4],start:1320};
  const state = Payroll.applyRoster(Payroll.create(start,hourly,false),start,plan,true);
  assert.equal(phase(state,at(31,21)),"rest");
  assert.equal(phase(state,+new Date(2027,0,1,1,59)),"night");
  assert.equal(phase(state,+new Date(2027,0,1,2)),"finish");
  assert.equal(phase(state,+new Date(2027,0,1,10)),"rest");
});

test("PA-15: leave is rest even if the clock is earning pay or the leave slot has ended", () => {
  const start = at(16,7);
  for (const kind of ["off","paid","partial","unpaid"]) {
    const day = {kind,start:540,minutes:240,percent:50};
    const plan = {...Roster.defaults(hourly),days:{"2026-12-16":day}};
    const state = Payroll.applyRoster(Payroll.create(start,hourly,false),start,plan,true);
    for (const hour of [7,10,12,14]) assert.equal(phase(state,at(16,hour)),"rest");
  }
});

test("PA-15: only a known, real interaction from today or yesterday qualifies", () => {
  for (const [today,yesterday] of [["2027-01-01","2026-12-31"],["2028-03-01","2028-02-29"],["2026-11-02","2026-11-01"]]) {
    for (const kind of ["sip","snack","play","fish","mouse","boot"]) {
      assert.equal(Cat.recent({kind,day:yesterday},today),true);
      assert.equal(Cat.recent({kind,day:today},today),true);
      assert.equal(Cat.recent({kind,day:today},yesterday),false);
      assert.equal(Cat.recent({kind,day:Roster.add(yesterday,-1)},today),false);
    }
    for (const kind of ["replay","redeem","stamp","income","toString",null]) {
      assert.equal(Cat.recent({kind,day:today},today),false);
    }
    assert.equal(Cat.recent(null,today),false);
  }
});

const states = ["start","monday","lunch","afternoon","night","rest","finish"];
const events = ["sip","snack","play","fish","mouse","boot"];
test("PA-15: four editions have distinct, localized lines and refer to yesterday only with evidence", () => {
  for (const code of ["zh-HK","zh-MO","zh-TW","en-US"]) {
    const region = get(code), lines = new Set();
    for (const id of [...states,...events]) {
      for (const second of [false,true]) {
        const line = Cat.quote(region,id,second);
        assert.ok(line && !lines.has(line),line);
        lines.add(line);
        assert.equal(/琴日|昨天|yesterday/i.test(line),events.includes(id) && second,line);
        if (code === "en-US") assert.doesNotMatch(line,/[\u3400-\u9fff]/u);
        if (code === "zh-TW") assert.doesNotMatch(line,/喇|咗|喺|嗰|琴日|抖吓|畀|撳|嘅/);
        if (id === "night") assert.doesNotMatch(line,/午飯|lunch|下班|收工|clock out/i);
      }
    }
  }
  assert.notEqual(Cat.quote(get("zh-MO"),"start",false),Cat.quote(get("zh-HK"),"start",false));
});

test("PA-15: each context draws a different static pixel pose without new media", () => {
  const poses = new Set();
  for (const name of ["nap",...[...states,...events].filter(id => !["monday","rest"].includes(id)).map(id => "cat-"+id)]) {
    const output = Array(24*24).fill(null);
    Pixels.paint(name,(x,y,w,h,ink) => {
      assert.ok(x>=0 && y>=0 && x+w<=24 && y+h<=24,name);
      for (let r=y;r<y+h;r++) for (let i=x;i<x+w;i++) output[r*24+i] = ink;
    });
    assert.ok(output.filter(Boolean).length>100,name);
    const image = JSON.stringify(output);
    assert.ok(!poses.has(image),name);
    poses.add(image);
  }
});
