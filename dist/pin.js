/* A document window or native video can carry the live ledger. A local movie also works without canvas capture. */
function mountPinnedCompanion(readShift, motionEnabled, region, destination, hidden, companion) {
  "use strict";
  const button = document.getElementById("popout-button");
  const label = document.getElementById("pin-label");
  const help = document.getElementById("pin-help");
  const retry = document.getElementById("retry-pin-video");
  const t = source => region.t(source);
  const money = new Intl.NumberFormat(region.code, { maximumFractionDigits: 0 });
  const poster = new Image(), atlas = new Image();
  const showCity = destination.code !== "zh-HK";
  const width = 800, height = 300, artWidth = showCity ? 310 : 272;
  const sans = '"PingFang HK", "PingFang TC", system-ui, sans-serif';
  const mono = 'ui-monospace, Menlo, Consolas, monospace';
  const copy = ArcadeLife.get(region.code);
  const petCopy = ArcadeRosterCopy.get(region.code);
  const hasPet = Boolean(destination.petVideo);
  const video = document.getElementById("pin-preview");
  const liveCanvas = document.getElementById("pin-canvas");
  const alternate = document.getElementById("pin-cat");
  const status = document.getElementById("pin-state");
  const inlineButton = document.getElementById("cat-pin-button");
  const dismiss = document.getElementById("pin-dismiss");
  const docPip = window.documentPictureInPicture;
  const canPresent = Boolean(document.pictureInPictureEnabled && typeof video.requestPictureInPicture === "function" ||
    typeof video.webkitSetPresentationMode === "function");
  const canStream = typeof HTMLCanvasElement.prototype.captureStream === "function";
  const nativeCaptions = typeof video.webkitSetPresentationMode === "function" &&
    typeof video.addTextTrack === "function" && typeof VTTCue === "function" && Boolean(destination.video);
  const canLive = nativeCaptions || (!hasPet && canStream);
  const pad = document.getElementById("pet-pad");
  const reply = document.getElementById("pet-reply");
  const portrait = document.getElementById("pin-portrait");
  const speak = ArcadePet.dialogue(reply, petCopy, companion);
  const setPetControls = hasPet ? ArcadePet.controls(document, pad, petCopy, act) : null;
  let floating = null, stage = null, opening = false, generation = 0;
  let payTrack, payCue;
  let artRequested = false;
  function petMovie() { return hasPet && stage && !stage.stream && !stage.legacy; }
  function act(id) {
    if (!petMovie() || !ArcadePet.choose(video, id, motionEnabled())) return;
    speak(id, true);
    updatePet(); refreshCaption();
  }
  function updatePet() {
    if (!hasPet) return;
    const enabled = petMovie();
    pad.hidden = !enabled;
    if (!enabled) { speak(null); portrait.hidden = true; return; }
    const id = ArcadePet.actionAt(video.currentTime);
    speak(id);
    // Keep the platform's video controls and captions unobstructed.
    if (reply.textContent) companion?.paint(portrait);
    else portrait.hidden = true;
    setPetControls(id, video.readyState >= 1);
  }
  function payLabel(shift) {
    if (hidden && !shift.payLabel && shift.status === "running") return t("計薪中");
    if (shift.payLabel) return (shift.demo ? t("試玩") : "") + shift.payLabel;
    return shift.status === "running" ? (shift.demo ? t("試玩").trim().replace(/\s*·$/, "") : t("今更已賺")) :
      t(shift.status === "finished" ? "已收工" : "已暫停");
  }
  function formatPay(shift) {
    if (hidden) return "";
    const [major, fraction] = shift.earned.toFixed(6).split(".");
    return region.symbol + money.format(Number(major)) + "." + fraction;
  }

  function loadArt() {
    if (artRequested) return;
    artRequested = true;
    poster.src = destination.poster;
    atlas.src = destination.atlas;
  }
  function canvasIn(doc) {
    const canvas = doc.createElement("canvas");
    canvas.width = width; canvas.height = height;
    return canvas;
  }
  function draw(canvas) {
    loadArt();
    const ctx = canvas.getContext("2d", { alpha: false });
    const now = Date.now(), shift = readShift(now);
    const moving = motionEnabled() && shift.status === "running";
    const cell = moving ? Math.floor(now / 125) % 32 : 5;
    const useAtlas = atlas.complete && atlas.naturalWidth > 0;
    const art = useAtlas ? atlas : poster;
    ctx.fillStyle = "#151d14";
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#4b2672";
    ctx.fillRect(0, 0, artWidth, height);
    if (art.complete && art.naturalWidth) {
      const w = art.naturalWidth / (useAtlas ? 8 : 1);
      const h = art.naturalHeight / (useAtlas ? 4 : 1);
      // Show the whole regional postcard so both the cat and landmark survive a narrow window.
      const crop = showCity ? w : h * artWidth / height;
      const imageHeight = showCity ? artWidth * h / w : height;
      const x = (useAtlas ? cell % 8 * w : 0) + (w - crop) * .52;
      const y = useAtlas ? Math.floor(cell / 8) * h : 0;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(art, x, y, crop, h, 0, 0, artWidth, imageHeight);
      if (showCity) {
        ctx.fillStyle = "#251b32";
        ctx.fillRect(0, imageHeight, artWidth, height - imageHeight);
        ctx.fillStyle = "#f1e8ff";
        ctx.font = "700 34px " + sans;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(destination.city, artWidth / 2, (height + imageHeight) / 2, artWidth - 16);
        ctx.textBaseline = "alphabetic";
        ctx.textAlign = "left";
      }
    }
    ctx.fillStyle = "#a482bf";
    ctx.fillRect(artWidth, 0, 3, height);
    const x = artWidth + 25, room = width - x - 21;
    ctx.fillStyle = "#e1ead8";
    ctx.font = "700 32px " + sans;
    if (hidden) {
      const label = payLabel(shift) + " · " + t("銀碼已隱藏");
      ctx.fillText(label, x, 160, room);
      return label;
    }
    ctx.fillText(t("今更已賺"), x, 57, room - 100);
    ctx.font = "600 25px " + mono;
    ctx.fillStyle = "#afbea4";
    ctx.textAlign = "right";
    ctx.fillText(region.symbol, width - 21, 56);
    ctx.textAlign = "left";
    const [integer, fraction] = shift.earned.toFixed(6).split(".");
    const major = money.format(Number(integer)) + "." + fraction.slice(0, 2);
    const minor = fraction.slice(2);
    ctx.font = "800 90px " + mono;
    const majorWidth = ctx.measureText(major).width;
    ctx.font = "700 40px " + mono;
    const scale = Math.min(1, room / (majorWidth + ctx.measureText(minor).width + 4));
    ctx.font = "800 " + (90 * scale) + "px " + mono;
    ctx.fillStyle = "#c4fb63";
    ctx.fillText(major, x, 169);
    ctx.font = "700 " + (40 * scale) + "px " + mono;
    ctx.fillStyle = "#a4d06c";
    ctx.fillText(minor, x + majorWidth * scale + 4, 169);
    ctx.fillStyle = "#3d4b37";
    ctx.fillRect(x, 207, room, 2);
    const live = shift.status === "running";
    const status = (shift.demo ? t("試玩") : "") + t(live ? "計薪中" : shift.status === "finished" ? "已收工" : "已暫停");
    ctx.fillStyle = live ? "#b8eb75" : "#bbc2b3";
    ctx.fillRect(x, 244, 12, 12);
    ctx.font = "650 25px " + sans;
    ctx.fillText(status, x + 23, 260, room - 166);
    const secs = Math.floor(shift.elapsed / 1000);
    const clock = [Math.floor(secs / 3600), Math.floor(secs / 60) % 60, secs % 60].map(n => String(n).padStart(2, "0")).join(":");
    ctx.font = "650 27px " + mono;
    ctx.fillStyle = "#d2dec8";
    ctx.textAlign = "right";
    ctx.fillText(clock, width - 21, 260);
    ctx.textAlign = "left";
    return status + " · " + t("今更已賺") + " " + region.symbol + shift.earned.toFixed(2);
  }
  function prime() { loadArt(); }
  function reflect() {
    const on = Boolean(floating);
    const name = hasPet && !on ? petCopy.petPin : t(on ? "收起置頂窗" : "置頂小窗");
    label.textContent = name;
    document.getElementById("cat-pin-label").textContent = name;
    for (const control of [button, inlineButton]) {
      control.setAttribute("aria-pressed", String(on));
      control.disabled = opening;
    }
    dismiss.setAttribute("aria-label", on ? name : t("關閉小窗說明"));
    updatePet();
    if (!stage) return;
    const live = stage.kind === "live";
    retry.textContent = floating?.video ? t("收起置頂窗") : live ? (hasPet ? petCopy.petLive : copy.pinLive) : (petMovie() ? petCopy.petPin : copy.pinNative);
    retry.hidden = !canPresent;
    retry.disabled = opening || (!floating && !(video.readyState >= 1 && video.videoWidth > 0));
    alternate.hidden = hidden || !live && (!canLive || stage.failedLive) || on;
    alternate.textContent = live ? (hasPet ? petCopy.petCatOnly : copy.pinCat) : copy.pinLive;
  }
  function nativeActive() {
    return document.pictureInPictureElement === video || video.webkitPresentationMode === "picture-in-picture";
  }
  function stopMedia() {
    if (!stage) return;
    const old = stage;
    stage = null;
    clearInterval(old.frames); clearTimeout(old.timeout);
    old.release?.();
    if (payTrack) payTrack.mode = "disabled";
    if (payCue) payCue.text = " ";
    video.pause();
    if (old.stream) {
      old.stream.getTracks().forEach(track => track.stop());
      video.srcObject = null;
    }
    video.removeAttribute("src");
    video.load();
    liveCanvas.hidden = true;
  }
  function refreshCaption() {
    if (hidden || !stage?.captions || !payCue) return;
    const shift = readShift(Date.now());
    const name = petMovie() ? petCopy.petNames[ArcadePet.actionAt(video.currentTime)] + " · " : "";
    const caption = name + payLabel(shift) + " · " + formatPay(shift);
    if (payCue.text !== caption) payCue.text = caption;
    applyMotion(shift);
  }
  function applyMotion(shift) {
    const hold = !motionEnabled() || (!petMovie() && shift.status !== "running");
    if (hold !== stage.hold) {
      stage.hold = hold;
      if (hold) video.pause();
      else void video.play().catch(() => {});
    }
  }
  function enableCaptions() {
    // Native video and captions continue through Safari's media pipeline when page paints are throttled.
    if (!payTrack) payTrack = video.addTextTrack("captions", t("今更已賺"), region.code);
    if (!payCue) {
      const cue = new VTTCue(0, 86400, " ");
      payTrack.addCue(cue);
      payCue = cue;
    }
    payTrack.mode = "showing";
  }
  function selectMode(kind, failedLive = false, legacy = false) {
    stopMedia();
    const next = { kind, failedLive, legacy };
    stage = next;
    video.setAttribute("aria-label", hasPet && !legacy ? petCopy.petTitle : kind === "clip" ? copy.previewCat : copy.pinLive);
    video.muted = true; video.playsInline = true; video.controls = true;
    video.poster = destination.poster;
    if (kind === "live" && nativeCaptions) {
      try { enableCaptions(); next.captions = true; }
      catch { if (payTrack) payTrack.mode = "disabled"; }
    }
    video.loop = kind === "clip" || Boolean(next.captions);
    if (kind === "live" && !next.captions) {
      try {
        liveCanvas.hidden = false;
        draw(liveCanvas);
        next.stream = liveCanvas.captureStream(16);
        video.srcObject = next.stream;
        const track = next.stream.getVideoTracks()[0];
        // Explicitly deliver repainted frames, including when Safari suspends its page repaint timer.
        const frame = () => { draw(liveCanvas); track.requestFrame?.(); };
        next.frames = setInterval(frame, 80);
        frame();
        next.timeout = setTimeout(() => {
          if (stage === next && !floating && !(video.readyState >= 1 && video.videoWidth > 0)) {
            offer("clip", copy.pinRetry, true);
          }
        }, 2500);
      } catch {
        offer("clip", copy.pinRetry, true); return;
      }
    } else {
      if (petMovie() && typeof video.webkitSetPresentationMode !== "function") {
        next.release = ArcadePet.loadMovie(video, destination.petVideo, motionEnabled);
      } else {
        // Safari needs a native video source for live captions and system playback.
        video.src = !legacy && destination.petVideo || destination.video;
        video.load();
      }
      if (next.captions || hasPet) {
        const tick = () => { if (next.captions) refreshCaption(); else applyMotion(readShift(Date.now())); updatePet(); };
        tick(); next.frames = setInterval(tick, 160);
      }
    }
    if (!next.hold) void video.play().catch(() => {});
    stageNote();
    reflect();
  }
  function stageNote() {
    if (!stage) return;
    if (hidden) { status.textContent = t("銀碼已隱藏，小窗只會顯示陪工貓。"); return; }
    status.textContent = floating?.video ? copy.pinOn : !canPresent ? copy.pinUnavailable : stage.kind === "clip" ? (hasPet ? petCopy.petVideoOnly : copy.pinLimited) : petMovie() ? "" : copy.pinIntro;
  }
  function offer(kind, message, failedLive = false, legacy = false) {
    document.getElementById("pin-help-message").textContent = [message,
      hasPet && !failedLive ? (typeof video.webkitSetPresentationMode === "function" ? petCopy.petNativeHelp : petCopy.petDocumentHelp) : "",
      hasPet ? petCopy.petScope : ""].filter(Boolean).join(" ");
    // A modeless player stays rendered while the user works with the dashboard or another app.
    const first = !help.open;
    if (first) help.show();
    selectMode(hidden ? "clip" : kind, failedLive, legacy);
    // Measure after the actions, caption and fallback controls have taken their space.
    if (first || failedLive) help.scrollIntoView?.({ block: "center" });
  }
  function closedImmediately(session) {
    return !session.closing && performance.now() - session.openedAt < 700;
  }
  async function openDocument(ticket) {
    // Request the OS window directly inside the user's gesture.
    const win = await docPip.requestWindow(hasPet ? { width: 390, height: 210 } : { width: 340, height: 136 });
    if (ticket !== generation) { win.close(); return; }
    try {
      const doc = win.document;
      doc.documentElement.lang = region.code; doc.title = t("出糧街機 · 置頂陪工");
      let cleanup, repaint;
      if (hasPet) {
        const pet = ArcadePet.floating(win, destination, petCopy, readShift, motionEnabled, formatPay, payLabel, companion, t("顯示銀碼"));
        cleanup = pet.close;
        repaint = pet.paint;
      } else {
        const style = doc.createElement("style");
        style.textContent = "html,body{margin:0;overflow:hidden;background:#151d14;color-scheme:dark}canvas{display:block;position:fixed;inset:0;width:100vw;height:100dvh;object-fit:contain}";
        doc.head.append(style);
        const canvas = canvasIn(doc);
        canvas.setAttribute("role", "img");
        doc.body.replaceChildren(canvas);
        let lastLabel = 0;
        const paint = (force = false) => {
          const description = draw(canvas);
          if (force || Date.now() - lastLabel >= 1000) {
            canvas.setAttribute("aria-label", description);
            lastLabel = Date.now();
          }
        };
        paint();
        repaint = () => paint(true);
        // The timer belongs to the visible PiP document even when the main tab is in the background.
        const timer = win.setInterval(paint, 80);
        cleanup = () => win.clearInterval(timer);
      }
      const session = { win, repaint, openedAt: performance.now(), closing: false };
      floating = session;
      win.addEventListener("pagehide", () => {
        cleanup();
        if (floating !== session) return;
        floating = null;
        reflect();
        if (closedImmediately(session)) {
          offer(canLive && canPresent ? "live" : "clip", copy.pinClosed);
        }
      }, { once: true });
    } catch (error) { win.close(); throw error; }
  }
  function entered() {
    // A native request can finish after the player and its captions were discarded.
    if (!stage || floating?.win) { void exitVideo(); return; }
    if (!floating) floating = { video, openedAt: performance.now(), closing: false };
    stageNote(); reflect();
  }
  function left() {
    const old = floating;
    if (!old?.video) return;
    floating = null;
    if (!help.open) stopMedia();
    else if (closedImmediately(old) && stage?.kind === "live") offer("clip", copy.pinClosed);
    stageNote(); reflect();
  }
  video.addEventListener("enterpictureinpicture", entered);
  for (const event of ["timeupdate", "seeked"]) video.addEventListener(event, () => { updatePet(); refreshCaption(); });
  video.addEventListener("leavepictureinpicture", left);
  video.addEventListener("webkitpresentationmodechanged", () => {
    if (video.webkitPresentationMode === "picture-in-picture") entered();
    else left();
  });
  for (const event of ["loadedmetadata", "loadeddata", "canplay", "playing", "resize"]) video.addEventListener(event, reflect);
  video.addEventListener("error", () => {
    if (stage && !floating && hasPet && !stage.legacy && !stage.stream && video.error) {
      offer(stage.kind, copy.pinRetry, true, true);
    } else if (stage?.kind === "live" && !floating) offer("clip", copy.pinRetry, true, stage.legacy);
    else if (stage && video.error) status.textContent = copy.pinUnavailable;
  });
  async function present() {
    if (opening || !stage) return;
    if (floating) { await close(); return; }
    const active = stage, ticket = ++generation;
    opening = true; reflect();
    try {
      // Both native requests run on this click, after the player has already loaded metadata.
      if (active.captions) { payTrack.mode = "showing"; refreshCaption(); }
      if (!active.hold) void video.play().catch(() => {});
      if (typeof video.webkitSetPresentationMode === "function" &&
          (!video.webkitSupportsPresentationMode || video.webkitSupportsPresentationMode("picture-in-picture"))) {
        video.webkitSetPresentationMode("picture-in-picture");
        if (!nativeActive()) await new Promise(resolve => setTimeout(resolve, 850));
      } else if (document.pictureInPictureEnabled && typeof video.requestPictureInPicture === "function") {
        await video.requestPictureInPicture();
      }
      if (ticket !== generation || stage !== active) return;
      if (!nativeActive() && !floating?.video) throw Error("No native presentation");
      entered();
    } catch {
      if (ticket !== generation || stage !== active) return;
      if (active.kind === "live") offer("clip", copy.pinRetry, true);
      else status.textContent = copy.pinUnavailable;
    } finally { if (ticket === generation) { opening = false; reflect(); } }
  }
  async function exitVideo() {
    try {
      if (video.webkitPresentationMode === "picture-in-picture") video.webkitSetPresentationMode("inline");
      else if (document.pictureInPictureElement === video) await document.exitPictureInPicture();
    } catch { /* The OS may have already dismissed the player. */ }
  }
  function close() {
    ++generation; opening = false;
    const old = floating;
    if (old) old.closing = true;
    old?.win?.close();
    const exiting = exitVideo();
    if (floating === old) floating = null;
    if (help.open) help.close();
    stopMedia(); reflect();
    return exiting;
  }
  async function toggle() {
    if (opening) return;
    if (floating) { await close(); return; }
    // Safari's native player exposes the system PiP control even on versions where
    // requesting a document window leaves the opener waiting without a visible window.
    if (typeof video.webkitSetPresentationMode === "function" || !docPip?.requestWindow) {
      offer(canLive && canPresent ? "live" : "clip"); return;
    }
    const ticket = ++generation;
    opening = true; reflect();
    const timeout = setTimeout(() => {
      if (generation !== ticket || floating) return;
      ++generation; opening = false;
      offer(canLive && canPresent ? "live" : "clip", copy.pinRetry);
      reflect();
    }, 2200);
    try { await openDocument(ticket); }
    catch { if (ticket === generation) offer(canLive && canPresent ? "live" : "clip", copy.pinRetry); }
    finally { clearTimeout(timeout); if (ticket === generation) { opening = false; reflect(); } }
  }
  function setPrivacy(next) {
    hidden = next;
    // Document PiP can repaint synchronously, including its accessible description.
    try { floating?.repaint?.(); } catch { void close(); }
    if (hidden && stage?.kind === "live") {
      // A native player may retain its last frame. Remove the source and all captions.
      if (stage.stream) draw(liveCanvas);
      if (floating?.video || opening || nativeActive()) {
        void close();
        stopMedia();
      } else offer("clip");
    }
    stageNote();
    reflect();
  }
  button.addEventListener("click", () => void toggle());
  inlineButton.addEventListener("click", () => void toggle());
  retry.addEventListener("click", () => void present());
  dismiss.addEventListener("click", () => void close());
  help.addEventListener("keydown", event => {
    if (event.key === "Escape") { event.preventDefault(); void close(); }
  });
  alternate.addEventListener("click", () => { if (!floating && !opening) offer(stage?.kind === "live" ? "clip" : "live"); });
  help.addEventListener("close", () => {
    if (help.open) return;
    if (floating?.video) { void close(); return; }
    ++generation; opening = false; stopMedia(); reflect();
  });
  // PiP can stay above the workbook even when it belongs to another dashboard tab.
  let channel;
  window.addEventListener("pageshow", () => {
    if (channel || !window.BroadcastChannel) return;
    try {
      channel = new BroadcastChannel("payroll-arcade.pip");
      channel.onmessage = event => {
        if (event.data !== "close") return;
        if (opening || floating || nativeActive() || help.open) void close();
        if (window.name?.startsWith("payroll-arcade-companion-")) window.close();
      };
    } catch { /* Cross-tab communication may be unavailable. */ }
  });
  window.addEventListener("pagehide", () => {
    channel?.close();
    channel = null;
    void close();
  });
  function closeForOffice() {
    void close();
    channel?.postMessage("close");
  }
  if (hasPet) { document.getElementById("pin-help-title").lastChild.textContent = petCopy.petTitle; reflect(); }
  return { prime, close, closeForOffice, setPrivacy, inline() { offer(canLive && canPresent ? "live" : "clip"); } };
}
