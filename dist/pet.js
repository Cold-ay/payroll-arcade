const ArcadePet = (() => {
  "use strict";
  // The four regional movies share these ten-second chapters, including Safari's native skip interval.
  const actions = ["type", "mine", "play", "pat"];
  function actionAt(seconds) {
    const position = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
    return actions[Math.min(3, Math.floor(position / 10))];
  }
  function choose(movie, action, moving) {
    const index = actions.indexOf(action);
    if (index < 0 || movie.readyState < 1) return false;
    // When motion is off show the action in mid-pose.
    movie.currentTime = index * 10 + (moving ? 0.05 : 1.5);
    if (moving) void movie.play().catch(() => {});
    else movie.pause();
    return true;
  }
  function controls(doc, pad, copy, send) {
    const buttons = actions.map(id => {
      const el = doc.createElement("button");
      el.type = "button"; el.textContent = copy.petActions[id];
      el.addEventListener("click", () => send(id)); pad.append(el);
      return el;
    });
    let previous;
    return (id, ready) => {
      const state = id + ready;
      if (previous === state) return;
      previous = state;
      buttons.forEach((el, i) => { el.disabled = !ready; el.setAttribute("aria-pressed", String(actions[i] === id)); });
    };
  }
  function floating(win, destination, copy, readShift, motionEnabled, formatPay, labelShift) {
    const doc = win.document, make = tag => doc.createElement(tag);
    const css = make("style");
    css.textContent = [
      "*{box-sizing:border-box}html,body{margin:0;height:100%;background:#15191a;color:#eef2e9;color-scheme:dark;font:600 13px system-ui,sans-serif}body{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,.96fr);gap:8px;padding:7px;overflow:auto}",
      "button{cursor:pointer;color:inherit;font:inherit}button:focus-visible{outline:2px solid #71dbca;outline-offset:-2px}.scene{border:1px solid #4f4a58;border-radius:6px;overflow:hidden;padding:0;min-width:0;background:#241e31}video{display:block;width:100%;height:100%;object-fit:contain;image-rendering:pixelated}",
      "section{display:flex;min-width:0;flex-direction:column;justify-content:center;gap:4px}.meta,.name{margin:0;color:#d4ded0;font-size:clamp(9px,3.2vw,13px);line-height:1.15}.money{color:#c4fb63;overflow-wrap:anywhere;font:700 clamp(13px,5.1vw,31px)/1.13 ui-monospace,monospace;letter-spacing:-.06em}.name{color:#cbaaea}",
      ".pad{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3px}.pad button{min-width:0;border:1px solid #484d49;border-radius:4px;background:#2a302b;padding:3px 1px;line-height:1.15;font-size:clamp(9px,3vw,13px)}.pad button[aria-pressed=true]{border-color:#93bd65;color:#c4fb63}.reply{margin:0;font-size:clamp(9px,2.7vw,12px);color:#ced4cb}.reply:empty{display:none}@media(max-height:135px){.reply{display:none}body{padding:3px;gap:4px}section{gap:2px}}"
    ].join("");
    doc.head.append(css);
    const scene = make("button"), movie = make("video"), info = make("section"), meta = make("p"), amount = make("strong");
    const name = make("p"), pad = make("div"), reply = make("p");
    scene.type = "button"; scene.className = "scene"; scene.setAttribute("aria-label", copy.petGesture); scene.title = copy.petGesture;
    movie.muted = true; movie.loop = true; movie.playsInline = true;
    movie.preload = "auto"; movie.setAttribute("aria-hidden", "true");
    // The URL belongs to the opener even when the PiP document has an about:blank URL.
    const source = new URL(destination.petVideo, document.baseURI);
    const controller = new AbortController();
    let objectUrl, disposed = false;
    async function loadMovie() {
      // Blob playback permits accurate chapter seeks even on hosts without byte-range responses.
      if (/^https?:$/.test(source.protocol) && typeof fetch === "function") {
        try {
          const response = await fetch(source, { signal: controller.signal });
          if (!response.ok) throw new Error("Movie unavailable");
          const file = await response.blob();
          if (disposed) return;
          objectUrl = URL.createObjectURL(file);
        } catch { if (disposed) return; }
      }
      movie.src = objectUrl || source.href;
      movie.autoplay = motionEnabled();
    }
    meta.className = "meta"; amount.className = "money"; name.className = "name"; pad.className = "pad"; reply.className = "reply";
    reply.setAttribute("role", "status"); pad.setAttribute("role", "group"); pad.setAttribute("aria-label", copy.petTitle);
    scene.append(movie); info.append(meta, amount, name, pad, reply); doc.body.replaceChildren(scene, info);
    let hold, lastAction, requested;
    const paintControls = controls(doc, pad, copy, act);
    function act(id) {
      if (choose(movie, id, motionEnabled())) {
        requested = id; reply.textContent = copy.petReplies[id]; paint();
      }
    }
    scene.addEventListener("click", () => act("pat"));
    function paint() {
      const now = Date.now(), shift = readShift(now), id = actionAt(movie.currentTime);
      const pay = formatPay(shift), label = labelShift(shift);
      if (meta.textContent !== label) meta.textContent = label;
      if (amount.textContent !== pay) amount.textContent = pay;
      if (lastAction !== id) { lastAction = id; name.textContent = copy.petNames[id]; if (id !== requested) reply.textContent = ""; }
      paintControls(id, movie.readyState >= 1);
      const shouldHold = !motionEnabled();
      if (shouldHold !== hold) { hold = shouldHold; if (hold) movie.pause(); else void movie.play().catch(() => {}); }
    }
    movie.addEventListener("loadedmetadata", () => { hold = undefined; paint(); });
    movie.addEventListener("seeked", paint);
    void loadMovie();
    paint(); const timer = win.setInterval(paint, 100);
    return () => {
      disposed = true; controller.abort(); win.clearInterval(timer);
      movie.pause(); movie.removeAttribute("src"); movie.load();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }
  return { actionAt, choose, controls, floating };
})();
if (typeof module !== "undefined" && module.exports) module.exports = ArcadePet;
