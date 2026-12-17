const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");
const source = readFileSync(join(__dirname, "../dist/pet.js"), "utf8") + "\nArcadePet";
const copy = require("../dist/roster-copy.js").get("zh-HK");

test("PA-20 a tap interrupts only the current chapter and resumes the latest allowed line", () => {
  let at = 200, line = "first";
  const { dialogue } = runInNewContext(source, { performance:{ now:() => at } });
  const reply = {}, speak = dialogue(reply,copy,{ line:() => line });
  speak("type");
  assert.equal(reply.textContent, "first");
  speak("type",true);
  line = "updated";
  at += 4100;
  speak("type");
  assert.equal(reply.textContent,copy.petReplies.type);
  at += 100;
  speak("type");
  assert.equal(reply.textContent,"updated");
  speak("mine",true);
  assert.equal(reply.textContent,copy.petReplies.mine);
  speak("play");
  assert.equal(reply.textContent,"");
  speak("mine");
  assert.equal(reply.textContent,"");
  line = "";
  speak("type");
  assert.equal(reply.textContent,"");
  speak("pat",true);
  assert.equal(reply.textContent,copy.petReplies.pat);
  speak(null);
  assert.equal(reply.textContent,"");
});

function loader(fetch) {
  const released = [];
  class ObjectURL extends URL {
    static createObjectURL(file) { return "blob:" + file; }
    static revokeObjectURL(url) { released.push(url); }
  }
  const { loadMovie } = runInNewContext(source, {
    document:{ baseURI:"https://payroll-arcade.test/" }, AbortController, URL:ObjectURL, fetch
  });
  return { loadMovie, released };
}
const turn = () => new Promise(resolve => setImmediate(resolve));

test("PA-20 closing an unfinished video load cannot replace another chapter or leak a blob URL", async () => {
  let finish, pending;
  const { loadMovie, released } = loader((url, { signal }) => {
    if (url.pathname === "/first") {
      pending = signal;
      return new Promise(resolve => { finish = resolve; });
    }
    return Promise.resolve({ ok:true, blob:async () => "second" });
  });
  const player = {};
  loadMovie(player,"first",() => true)();
  assert.ok(pending.aborted);
  const release = loadMovie(player,"second",() => false);
  await turn();
  assert.equal(player.src,"blob:second");
  assert.equal(player.autoplay,false);
  finish({ ok:true, blob:async () => "first" });
  await turn();
  assert.equal(player.src,"blob:second");
  release();
  assert.deepEqual(released,["blob:second"]);
});

test("PA-20 a denied blob fetch leaves the browser's ordinary media URL available", async () => {
  const { loadMovie, released } = loader(async () => { throw Error("blocked"); });
  const player = {};
  const release = loadMovie(player,"assets/pet-hk.mp4",() => true);
  await turn();
  assert.equal(player.src,"https://payroll-arcade.test/assets/pet-hk.mp4");
  assert.equal(player.autoplay,true);
  release();
  assert.equal(player.autoplay,false);
  assert.deepEqual(released,[]);
});
