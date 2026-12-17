const { test } = require("node:test");
const assert = require("node:assert/strict");
const { evaluate, harbor } = require("../dist/participation.js");
const { advance, completions } = require("../dist/shift-activity.js");

test("PA-13: sum distinct stamps within one port, never across ports", () => {
  assert.equal(harbor(null), null);
  assert.equal(harbor(0), 0);
  assert.equal(harbor(1 | 8 | 64 | 512), 1);
  assert.equal(harbor(1 | (6 << 3) | 512), 2);
  for (const start of [0,3,6,9]) assert.equal(harbor(7 << start), 3);
});

test("PA-13: fewest remaining actions, then most progress, with a free path and safe unknown state", () => {
  const board = (stamps, shifts, food = false, toy = false) => evaluate({ stamps, shifts, food, toy });
  assert.equal(board(0,0).next.id, "stamp");
  assert.equal(board(1,0).next.id, "port");
  assert.equal(board(1,2).next.id, "three");
  assert.equal(board(2,0,true,true).next.id, "port");
  assert.equal(board(3,3,true,true).next.id, "eight");
  assert.equal(board(3,8,true,true).done, 6);
  assert.equal(board(3,8,true,true).next, undefined);
  assert.equal(board(null,null,null,null).done, 0);
  assert.equal(board(null,null,null,null).next, undefined);
  assert.equal(evaluate({ stamps: 2, shifts: 1, food: false, toy: false, canFeed: true }).next.id, "port");
  assert.equal(evaluate({ stamps: 1, shifts: 1, food: false, toy: false, canFeed: true }).next.id, "feed");
});

test("PA-13: count confirmed shifts once, including legacy last, without an ID history", () => {
  let value;
  for (let i=1; i<=10; i++) {
    const id = "v1-" + i;
    value = advance(value, { id, active: true }, "zh-HK");
    assert.equal(completions(value), Math.min(i-1,8));
    const end = { id, ended: true };
    value = advance(value, end);
    if (i === 1) value = { current: null, last: value.last };
    assert.equal(completions(value), Math.min(i,8));
    assert.deepEqual(advance(value, end), value);
  }
  assert.deepEqual(Object.keys(value).sort(), ["completedShifts","current","last"]);
  assert.equal(value.last.id, "v1-10");
  assert.equal(completions(undefined), 0);
});

test("PA-13: an observed night shift counts once, unobserved days and leave do not count", () => {
  const day = (day, active, ended) => ({ id: "v1-1/" + day, day, active, ended });
  const night = advance(undefined, day("2026-12-16",true,false), "zh-HK");
  const off = advance(night, day("2026-12-18",false,false));
  assert.equal(completions(off), 1);
  const next = advance(off, day("2026-12-21",true,false), "zh-HK");
  assert.equal(completions(next), 1);
  assert.equal(completions(advance(next, day("2026-12-21",false,true))), 2);
});
