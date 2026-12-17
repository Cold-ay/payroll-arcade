const { test } = require("node:test");
const assert = require("node:assert/strict");
const { create, bit, explore } = require("../dist/pier-book.js");
const { harbor } = require("../dist/participation.js");
const ports = ["zh-HK","zh-MO","zh-TW","en-US"];
const species = ["fish","mouse","boot"];
const prefix = "payroll-arcade.pier-stamp.v1.";

test("PA-17: all 4,096 notebook combinations agree with PA-13, including every city and species", () => {
  for (let mask=0; mask<4096; mask++) {
    const book = explore(mask);
    const counts = ports.map((_,i) => (mask >> (3*i) & 7).toString(2).split("1").length - 1);
    assert.deepEqual(book.cities.map(row => row.port),ports);
    assert.deepEqual(book.cities.map(row => row.count),counts);
    assert.equal(book.total,counts.reduce((n,m) => n+m,0));
    assert.equal(book.visited,counts.filter(Boolean).length);
    assert.equal(book.best,harbor(mask));
    assert.equal(book.mouse,Boolean(mask & 0x492));
    assert.equal(book.complete,mask === 4095);
    book.cities.forEach((city,i) => {
      assert.equal(city.card,counts[i] === 3);
      assert.deepEqual(city.stamps,species.map(kind => Boolean(mask & bit(city.port,kind))));
    });
  }
});

test("PA-17: four first stamps and a local set are independent, one mouse solves the optional riddle", () => {
  const onePerPort = ports.reduce((n,p) => n | bit(p,"fish"),0);
  const tour = explore(onePerPort);
  assert.equal(tour.visited,4);
  assert.equal(tour.best,1);
  assert.equal(tour.mouse,false);
  assert.ok(tour.cities.every(city => !city.card));
  for (const [i,port] of ports.entries()) {
    const mouse = bit(port,"mouse");
    assert.equal(explore(mouse).mouse,true);
    const oneCity = explore(mouse | bit(port,"fish") | bit(port,"boot"));
    assert.equal(oneCity.visited,1);
    assert.equal(oneCity.best,3);
    assert.equal(oneCity.cities[i].card,true);
  }
});

test("PA-17: the existing v1 stamps are the awards, including reload, repeat catches and re-import", () => {
  const data = new Map(species.map(kind => [prefix+"zh-TW."+kind,"1"]));
  let writes = 0;
  const storage = () => ({
    getItem:key => data.get(key),
    setItem(key,value) { writes++; data.set(key,value); },
  });
  const first = create(storage), before = explore(first.read());
  assert.equal(before.cities[2].card,true);
  for (const kind of species) assert.equal(first.land("zh-TW",kind),"repeat");
  const reload = create(storage);
  reload.merge(first.read());
  assert.deepEqual(explore(reload.read()),before);
  assert.equal(writes,0);
  assert.equal(reload.land("zh-HK","fish"),"new");
  first.merge(reload.read());
  assert.equal(explore(first.read()).visited,2);
  assert.equal(writes,1);
  assert.equal(data.size,4);
});

test("PA-17: no false badges for unknown storage, empty notebooks or a failed last stamp", () => {
  for (const bad of [null,undefined,-1,1.5,4096,NaN,"fff",false,{}]) assert.equal(explore(bad),null);
  const empty = explore(0);
  assert.equal(empty.total,0);
  assert.equal(empty.visited,0);
  assert.equal(empty.mouse,false);
  assert.equal(empty.best,0);
  const db = new Map(), book = create(() => ({getItem:k=>db.get(k),setItem(k,v) {
    if (k.endsWith(".boot")) throw new Error("full");
    db.set(k,v);
  }}));
  book.merge(7);
  assert.equal(explore(book.read()).cities[0].card,false);
  assert.equal(explore(book.read()).total,2);
});
