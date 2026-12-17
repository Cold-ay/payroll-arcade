const { test } = require("node:test");
const assert = require("node:assert/strict");
const { original, select, unlocks, allowed, publicLook, decode, key, pose } = require("../dist/wardrobe.js");
const { explore } = require("../dist/pier-book.js");
const { motif } = require("../dist/weekly.js");

test("PA-18: all 4,096 existing stamp combinations grant a café outfit at the first HK stamp and one card per complete city", () => {
  for (let mask=0; mask<4096; mask++) {
    const cities = explore(mask).cities, owned = unlocks(mask,{},[]);
    assert.equal(owned.has("cafe"),cities[0].count>0);
    for (const { port,card } of cities) assert.equal(owned.has(port),card);
    assert.ok(owned.has("original"));
    assert.ok(!owned.has("shades") && !owned.has("nap"));
  }
});

test("PA-18: only earned day awards and finished weekly motifs can be equipped, locked drafts remain previewable", () => {
  const awards = {shades:"2026-12-18"}, icon = motif("2026-12-14");
  const unlocked = unlocks(1,awards,[icon,icon]);
  const draft = ["cafe","shades",icon].reduce(select,original);
  assert.ok(allowed(draft,unlocked));
  assert.ok(!allowed(select(draft,"nap"),unlocked));
  assert.ok(!allowed(select(draft,"zh-HK"),unlocked));
  assert.deepEqual(select(draft,"original"),original);
  assert.deepEqual(select(select(draft,"nap"),"nap"),draft);
  assert.ok(!allowed(draft,unlocks(1,awards,[])));
  assert.equal(original.cafe,false);
});

test("PA-18: wardrobe slots mix independently, swapping a sticker or a postcard replaces only that slot", () => {
  const outfit = ["cafe","shades","nap","tea","zh-TW"].reduce(select,original);
  assert.deepEqual(select(outfit,"fish"),{...outfit,sticker:"fish"});
  assert.deepEqual(select(outfit,"zh-HK"),{...outfit,card:"zh-HK"});
  assert.deepEqual(select(outfit,"tea"),{...outfit,sticker:""});
  assert.deepEqual(select(outfit,"cafe"),{...outfit,cafe:false});
  assert.deepEqual(select(outfit,"zh-TW"),{...outfit,card:""});
  assert.deepEqual(select(outfit,"unknown"),outfit);
});

test("PA-18: old saves default to the original, unknown values and excess fields are never adopted", () => {
  assert.deepEqual(decode(null),original);
  for (const s of ["","null","[]","{}",'{"foo":2}',"{",JSON.stringify({...original,shades:1}),
    JSON.stringify({...original,card:"xy"}),JSON.stringify({...original,sticker:"<x>"}),
    JSON.stringify({...original,salary:500})]) assert.throws(() => decode(s));
  assert.deepEqual(decode(JSON.stringify(select(original,"nap"))),{...original,nap:true});
  const keys = ["zh-HK","zh-TW","zh-MO","en-US"].flatMap(code=>[true,false].map(demo=>key(code,demo)));
  assert.equal(new Set(keys).size,8);
});

test("PA-18: export is limited to public cosmetics, independent of all city, pay and inventory details", () => {
  const base = {cafe:true,shades:true,nap:false,sticker:"waffles"};
  for (const card of ["zh-HK","en-US",""]) {
    assert.deepEqual(publicLook({...base,card,days:3,salary:2500,profile:"demo"}),base);
  }
  assert.equal(publicLook(select(original,"zh-MO")),null);
  assert.equal(publicLook(original),null);
});

test("PA-18: a napping cat wakes for tea, unsupported channels and reactions keep their original visuals", () => {
  assert.equal(pose(0,null,false),"work");
  assert.equal(pose(0,null,true),"nap");
  assert.equal(pose(2,null,true),"sip");
  assert.equal(pose(0,"sip",true),"sip");
  assert.equal(pose(3,"sip",false),"sip");
  for (const channel of [1,3]) assert.equal(pose(channel,null,true),null);
  for (const action of ["play","snack"]) assert.equal(pose(0,action,true),null);
});
