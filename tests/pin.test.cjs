const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");
const Payroll = require("../dist/payroll.js");

const source = readFileSync(join(__dirname, "../dist/pin.js"), "utf8");

class UIElement extends EventTarget {
  constructor() {
    super();
    this.attributes = {};
    const classes = new Set();
    this.classList = { add: cls => classes.add(cls), remove: cls => classes.delete(cls), contains: cls => classes.has(cls) };
  }
  setAttribute(key, value) { this.attributes[key] = value; }
  removeAttribute(key) { delete this.attributes[key]; }
  children = [];
  get lastChild() { return this.children.at(-1) || this; }
  append(...children) { this.children.push(...children); }
  load() {}
  play() { this.paused = false; return Promise.resolve(); }
  pause() { this.paused = true; }
  focus() {}
  show() { this.open = true; }
  close() { this.open = false; this.dispatchEvent(new Event("close")); }
  showModal() { this.open = true; }
}

function setup(supportsDocumentPiP, region = { code: "zh-HK", symbol: "HK$", t: text => text },
  destination = { code: "zh-HK", poster: "keyboard.jpg", atlas: "typing.jpg", city: "香港", video: "companion-hk.mp4" }, safari = {}) {
  const elements = new Map();
  const document = {
    baseURI: "https://example.test/",
    createElement: () => new UIElement(),
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, new UIElement());
      return elements.get(id);
    },
  };
  const window = new EventTarget();
  const child = new EventTarget();
  const canvas = new UIElement();
  const frames = [];
  const painted = [];
  const context = {
    fillRect() {}, fillText: text => painted.push(text), measureText: text => ({ width: text.length * 10 }),
    drawImage: (img, sx, sy) => frames.push([sx, sy, img.src]),
  };
  canvas.getContext = () => context;
  const capture = { frames: 0, stops: 0, documentRequests: 0 };
  class Canvas {}
  if (safari.stream) {
    const track = { requestFrame() { capture.frames++; }, stop() { capture.stops++; } };
    Canvas.prototype.captureStream = () => ({ getVideoTracks: () => [track], getTracks: () => [track] });
    const visibleCanvas = document.getElementById("pin-canvas");
    visibleCanvas.getContext = () => context;
    visibleCanvas.captureStream = Canvas.prototype.captureStream;
  }
  const video = document.getElementById("pin-preview");
  if (safari.native) {
    video.webkitSupportsPresentationMode = () => true;
    video.webkitSetPresentationMode = mode => {
      video.webkitPresentationMode = mode;
      video.dispatchEvent(new Event("webkitpresentationmodechanged"));
    };
  }
  if (safari.captions) video.addTextTrack = () => (video.track = { addCue(cue) { this.cue = cue; } });
  child.document = {
    documentElement: {}, head: { append() {} }, body: { replaceChildren(...children) { this.children = children; } },
    createElement: type => type === "canvas" ? canvas : new UIElement(),
  };
  let repaint = null;
  child.setInterval = fn => { repaint = fn; return 1; };
  child.clearInterval = () => { repaint = null; };
  child.close = () => child.dispatchEvent(new Event("pagehide"));
  if (supportsDocumentPiP) window.documentPictureInPicture = { requestWindow: async () => { capture.documentRequests++; return child; } };
  class Art { complete = true; naturalWidth = 1728; naturalHeight = 576; }
  let now = 100000;
  const state = Payroll.create(now, { salary: 16000, days: 20, hours: 8, autoStop: true }, false);
  const mount = vm.runInNewContext(readFileSync(join(__dirname, "../dist/pet.js"), "utf8") + "\n" + source + "\nmountPinnedCompanion", {
    window, document, URL, AbortController, Date: { now: () => now }, performance: { now: () => now }, Image: Art, HTMLCanvasElement: Canvas,
    ArcadeLife: require("../dist/life-copy.js"), ArcadeRosterCopy: require("../dist/roster-copy.js"), setTimeout, clearTimeout, setInterval, clearInterval,
    VTTCue: class { constructor(start, end, text) { this.text = text; } },
  });
  const pin = mount(at => ({ ...Payroll.snapshot(state, at), status: state.status, demo: false }), () => true, region, destination);
  return {
    elements, canvas, frames, pin, painted, child, video, capture, dismissFromOS: () => child.close(),
    click: () => document.getElementById("popout-button").dispatchEvent(new Event("click")),
    advance(ms) { now += ms; if (repaint) repaint(); },
    pause() { Object.assign(state, Payroll.changeStatus(state, now, "paused")); },
  };
}

test("the floating window paints elapsed pay and typing frames independently of opener timers", async () => {
  const ui = setup(true);
  ui.pin.prime();
  ui.click();
  await new Promise(setImmediate);
  const button = ui.elements.get("popout-button");
  assert.equal(button.attributes["aria-pressed"], "true");
  assert.match(ui.canvas.attributes["aria-label"], /今更已賺 HK\$0\.00$/);
  const firstFrame = ui.frames.at(-1);
  ui.advance(3600125);
  assert.match(ui.canvas.attributes["aria-label"], /計薪中 · 今更已賺 HK\$100\.00$/);
  assert.notDeepEqual(ui.frames.at(-1), firstFrame);
  ui.pause();
  ui.advance(2000);
  const pausedFrame = ui.frames.at(-1);
  ui.advance(2200);
  assert.deepEqual(ui.frames.at(-1), pausedFrame);
  assert.match(ui.canvas.attributes["aria-label"], /已暫停 · 今更已賺 HK\$100\.00$/);
  await ui.pin.close();
  assert.equal(button.attributes["aria-pressed"], "false");
  assert.equal(Boolean(ui.elements.get("pin-help").open), false);
  const count = ui.frames.length;
  ui.advance(3600000);
  assert.equal(ui.frames.length, count);
});

test("an embedded browser that immediately dismisses its PiP window gives the user an explanation", async () => {
  const ui = setup(true);
  ui.click();
  await new Promise(setImmediate);
  ui.dismissFromOS();
  assert.equal(ui.elements.get("pin-help").open, true);
  assert.match(ui.elements.get("pin-help-message").textContent, /收起咗小窗/);
  assert.equal(ui.elements.get("popout-button").attributes["aria-pressed"], "false");
});

test("PA-06: closing while document PiP is opening discards the late window without a fallback", async () => {
  const ui = setup(true);
  let closed = 0;
  ui.child.addEventListener("pagehide", () => closed++);
  ui.click();
  await ui.pin.close();
  await new Promise(setImmediate);
  assert.equal(closed, 1);
  assert.equal(Boolean(ui.elements.get("pin-help").open), false);
  assert.equal(ui.elements.get("popout-button").attributes["aria-pressed"], "false");
});

test("PA-06: a late native PiP entry after closing must go back inline with no captions", async () => {
  const ui = setup(false, undefined, undefined, { native: true, captions: true });
  ui.click();
  await ui.pin.close();
  ui.video.webkitSetPresentationMode("picture-in-picture");
  assert.equal(ui.video.webkitPresentationMode, "inline");
  assert.equal(ui.video.track.mode, "disabled");
  assert.equal(ui.video.track.cue.text.trim(), "");
  assert.equal(ui.elements.get("pin-help").open, false);
});

test("a browser without a native PiP API offers a choice and leaves the shift running", () => {
  const ui = setup(false);
  ui.click();
  assert.equal(ui.elements.get("pin-help").open, true);
  assert.equal(ui.elements.get("retry-pin-video").hidden, true);
  assert.equal(ui.elements.get("popout-button").attributes["aria-pressed"], "false");
});

test("Safari uses a prepared, visible player and requests native PiP synchronously on the second click", async () => {
  const ui = setup(true, undefined, undefined, { native: true, stream: true });
  ui.click();
  const primary = ui.elements.get("retry-pin-video");
  assert.equal(ui.capture.documentRequests, 0);
  assert.equal(ui.elements.get("pin-help").open, true);
  assert.equal(ui.elements.get("pin-canvas").hidden, false);
  assert.equal(primary.disabled, true);
  assert.ok(ui.capture.frames > 0);
  ui.video.readyState = 2; ui.video.videoWidth = 800;
  ui.video.dispatchEvent(new Event("loadedmetadata"));
  assert.equal(primary.disabled, false);
  primary.dispatchEvent(new Event("click"));
  assert.equal(ui.video.webkitPresentationMode, "picture-in-picture");
  assert.equal(ui.elements.get("cat-pin-button").attributes["aria-pressed"], "true");
  const helper = ui.elements.get("pin-help");
  assert.equal(helper.open, true);
  assert.equal(ui.capture.stops, 0);
  ui.elements.get("pin-dismiss").dispatchEvent(new Event("click"));
  await new Promise(setImmediate);
  assert.equal(ui.capture.stops, 1);
  assert.equal(helper.open, false);
});

test("Safari can pin the local cat movie without a canvas stream", async () => {
  const ui = setup(false, undefined, undefined, { native: true });
  ui.click();
  assert.equal(ui.video.src, "companion-hk.mp4");
  assert.equal(ui.video.loop, true);
  const primary = ui.elements.get("retry-pin-video");
  assert.equal(primary.disabled, true);
  ui.video.readyState = 2; ui.video.videoWidth = 600;
  ui.video.dispatchEvent(new Event("loadeddata"));
  primary.dispatchEvent(new Event("click"));
  assert.equal(ui.video.webkitPresentationMode, "picture-in-picture");
  await ui.pin.close();
  assert.equal(ui.elements.get("pin-help").open, false);
});

test("Safari movie captions advance with the real payroll clock and switch off in cat-only mode", async () => {
  const ui = setup(true, undefined, undefined, { native: true, captions: true });
  ui.click();
  assert.equal(ui.capture.documentRequests, 0);
  assert.equal(ui.video.src, "companion-hk.mp4");
  assert.equal(ui.video.track.mode, "showing");
  assert.match(ui.video.track.cue.text, /HK\$0\.000000/);
  ui.advance(3600000);
  ui.video.dispatchEvent(new Event("timeupdate"));
  assert.match(ui.video.track.cue.text, /HK\$100\.000000/);
  ui.pause();
  ui.advance(60000); ui.video.dispatchEvent(new Event("timeupdate"));
  assert.match(ui.video.track.cue.text, /已暫停 · HK\$100\.000000/);
  ui.elements.get("pin-cat").dispatchEvent(new Event("click"));
  assert.equal(ui.video.track.mode, "disabled");
  await ui.pin.close();
});

test("a US paycheck can accompany the cat in Taipei without changing its currency", async () => {
  const translations = { "今更已賺": "Earned this shift", "計薪中": "Clocked in", "出糧街機 · 置頂陪工": "Payroll Arcade · Companion" };
  const region = { code: "en-US", symbol: "$", t: key => translations[key] ?? key };
  const destination = { code: "zh-TW", poster: "taipei.jpg", atlas: "taipei-typing.jpg", city: "台北" };
  const ui = setup(true, region, destination);
  ui.pin.prime();
  ui.click();
  await new Promise(setImmediate);
  assert.equal(ui.child.document.documentElement.lang, "en-US");
  assert.equal(ui.child.document.title, "Payroll Arcade · Companion");
  assert.equal(ui.frames.at(-1)[2], destination.atlas);
  assert.ok(ui.painted.includes("台北"));
  assert.equal(ui.canvas.attributes["aria-label"], "Clocked in · Earned this shift $0.00");
  await ui.pin.close();
});

const petScene = {code: "zh-MO", city: "澳門", petVideo: "assets/pet-mo.mp4", video: "assets/companion-mo.mp4"};
test("Safari pet seeks switch the visible action in-place without disturbing the native window or pay", async () => {
  const ui = setup(true, undefined, petScene, {native:true, captions:true});
  ui.click();
  ui.video.readyState = 2; ui.video.videoWidth = 576; ui.video.dispatchEvent(new Event("loadedmetadata"));
  ui.elements.get("retry-pin-video").dispatchEvent(new Event("click"));
  const pad = ui.elements.get("pet-pad");
  pad.children[1].dispatchEvent(new Event("click"));
  assert.equal(ui.video.currentTime, 10.05);
  assert.match(ui.video.track.cue.text, /掘緊礦/);
  ui.advance(1800000);
  ui.video.currentTime += 10; ui.video.dispatchEvent(new Event("seeked"));
  assert.match(ui.video.track.cue.text, /玩緊波.*HK\$50\.000000/);
  ui.pause(); ui.video.dispatchEvent(new Event("timeupdate"));
  pad.children[3].dispatchEvent(new Event("click"));
  assert.equal(ui.video.src, petScene.petVideo); assert.equal(ui.video.paused, false);
  assert.match(ui.video.track.cue.text, /享受摸頭.*已暫停.*50\.000000/);
  assert.equal(ui.video.webkitPresentationMode,"picture-in-picture");
  await ui.pin.close();
});
test("document PiP provides direct petting and action buttons alongside the independently updating wage", async () => {
  const ui = setup(true, undefined, petScene); ui.click(); await new Promise(setImmediate);
  const [scene, info] = ui.child.document.body.children, movie = scene.children[0];
  movie.readyState = 2; movie.dispatchEvent(new Event("loadedmetadata"));
  scene.dispatchEvent(new Event("click")); assert.equal(movie.currentTime,30.05);
  const [meta, amount, name, pad, reply] = info.children;
  assert.match(name.textContent,/摸頭/); assert.match(reply.textContent,/呼嚕/);
  pad.children[1].dispatchEvent(new Event("click")); assert.equal(movie.currentTime,10.05);
  assert.match(name.textContent,/礦/); assert.equal(movie.src,"https://example.test/assets/pet-mo.mp4");
  ui.advance(3600000); assert.match(amount.textContent,/HK\$100\.000000/);
  ui.pause(); ui.advance(5000); assert.match(meta.textContent,/已暫停/); assert.equal(movie.paused,false);
  await ui.pin.close(); assert.equal(movie.paused,true);
});

test("PA-05: document PiP clears pet earnings immediately and keeps the cat and controls active", async () => {
  const ui = setup(true, undefined, petScene);
  ui.click(); await new Promise(setImmediate);
  const [scene, info] = ui.child.document.body.children;
  const [status, amount, , pad] = info.children;
  ui.advance(3600000);
  assert.match(amount.textContent, /HK\$100/);
  ui.pin.setPrivacy(true);
  assert.equal(amount.textContent, "");
  assert.equal(status.textContent, "計薪中");
  scene.children[0].readyState = 2;
  pad.children[1].dispatchEvent(new Event("click"));
  assert.equal(scene.children[0].currentTime, 10.05);
  ui.advance(1800000);
  assert.equal(amount.textContent, "");
  ui.pin.setPrivacy(false);
  assert.match(amount.textContent, /HK\$150/);
  await ui.pin.close();
});

test("PA-05: a pending canvas window opens masked and repaints its accessible name immediately", async () => {
  const ui = setup(true);
  ui.click();
  ui.pin.setPrivacy(true);
  await new Promise(setImmediate);
  ui.advance(3600000);
  assert.match(ui.canvas.attributes["aria-label"], /銀碼已隱藏/);
  assert.doesNotMatch(ui.painted.join(" "), /\$|100\.00/);
  ui.pin.setPrivacy(false);
  assert.match(ui.canvas.attributes["aria-label"], /HK\$100/);
  ui.pin.setPrivacy(true);
  assert.doesNotMatch(ui.canvas.attributes["aria-label"], /\$|100/);
  await ui.pin.close();
});

test("PA-05: hiding during Safari playback cancels live captions and only allows cat video", async () => {
  const ui = setup(true, undefined, petScene, { native: true, captions: true });
  ui.click();
  ui.video.readyState = 2; ui.video.videoWidth = 576;
  ui.video.dispatchEvent(new Event("loadedmetadata"));
  ui.elements.get("retry-pin-video").dispatchEvent(new Event("click"));
  assert.match(ui.video.track.cue.text, /HK\$/);
  ui.pin.setPrivacy(true);
  assert.equal(ui.video.webkitPresentationMode, "inline");
  assert.equal(ui.video.track.cue.text.trim(), "");
  assert.equal(ui.video.track.mode, "disabled");
  ui.click();
  ui.advance(3600000);
  ui.video.dispatchEvent(new Event("timeupdate"));
  assert.equal(ui.elements.get("pin-cat").hidden, true);
  assert.equal(ui.video.track.mode, "disabled");
  assert.equal(ui.video.track.cue.text.trim(), "");
  await ui.pin.close();
});

test("PA-05: a live canvas stream stops and falls back to the local cat clip", async () => {
  const ui = setup(false, undefined, undefined, { native: true, stream: true });
  ui.click();
  assert.ok(ui.capture.frames > 0);
  ui.pin.setPrivacy(true);
  assert.equal(ui.capture.stops, 1);
  assert.equal(ui.video.srcObject, null);
  assert.equal(ui.video.src, "companion-hk.mp4");
  assert.equal(ui.elements.get("pin-cat").hidden, true);
  assert.match(ui.painted.at(-1), /銀碼已隱藏/);
  await ui.pin.close();
});
