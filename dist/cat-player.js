// The poster stays mounted under one silent player, including while a new channel loads.
function mountCatPlayer(image, video, refresh) {
  "use strict";
  const supported = Boolean(video.canPlayType?.('video/mp4; codecs="avc1.42E01E"'));
  const clips = new Map();
  let selected, loaded, playing = false, blocked = false, generation = 0;

  // At most the four short clips visited on this page. Reuse pending requests too,
  // so a quick round of channel changes never starts a second download of a clip.
  function source(path) {
    if (location.protocol === "file:") return path;
    if (!clips.has(path)) {
      const ready = fetch(path, { priority: "low" }).then(response => {
        if (!response.ok) throw Error("Clip unavailable");
        return response.blob();
      }).then(blob => URL.createObjectURL(blob)).catch(error => {
        clips.delete(path);
        throw error;
      });
      clips.set(path, ready);
    }
    return clips.get(path);
  }

  function fallback() {
    if (!playing) return;
    blocked = true;
    refresh();
  }
  video.addEventListener("error", () => {
    if (!loaded || !video.error) return;
    // A successful HTTP response can still contain an undecodable file.
    const failed = loaded;
    loaded = null;
    clips.delete(failed.video);
    if (video.src.startsWith("blob:")) URL.revokeObjectURL(video.src);
    if (failed === selected) fallback();
  });

  async function show(art, moving) {
    const changed = selected !== art;
    if (changed) {
      selected = art;
      blocked = false;
      if (image.getAttribute("src") !== art.poster) image.src = art.poster;
    }
    const wanted = supported && moving && !blocked;
    if (!changed && wanted === playing) return;
    const ticket = ++generation;
    if (playing) video.pause();
    video.hidden = true;
    playing = wanted;
    if (!wanted) return;
    try {
      if (loaded !== art) {
        const url = await source(art.video);
        if (ticket !== generation) return;
        video.muted = true;
        video.src = url;
        loaded = art;
      }
      await video.play();
      if (ticket === generation) video.hidden = false;
    } catch {
      // A visibility change or another channel may have cancelled this particular play().
      if (ticket === generation) fallback();
    }
  }
  return { show, supported, get blocked() { return blocked; }, retry() { blocked = false; refresh(); } };
}
