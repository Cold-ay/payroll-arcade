(() => {
  "use strict";
  const d = ArcadeFishing,
    region = activeRegion.code,
    scene = activeDestination.code;
  const t = d.copy(region),
    $ = (id) => document.getElementById(id);
  const modal = $("fishing-dialog"),
    link = ArcadePierLink.home(region, scene);
  let round;
  $("privacy-link").textContent = t.privacy;
  $("fishing-title").textContent = t.title;
  const notebook = $("pier-notebook-link");
  const harborURL = new URL("/", ArcadePierSettings.gameOrigin);
  harborURL.search = new URLSearchParams({ region, port: scene });
  notebook.href = harborURL.href;
  notebook.textContent = t.notebook;
  $("fishing-x").setAttribute("aria-label", t.close);
  $("pier-toy-name").textContent = t.toy;
  $("pier-toy-label").textContent = t.saved;
  $("pier-toy-replay").textContent = t.replay;
  function open(replay = false) {
    if (!round)
      round = d.mount(modal, {
        code: region,
        scene,
        atlas: "assets/cat-reactions.png",
        motion: () => localStorageMotion(),
        hasToy: d.owns,
        exit: () => modal.close(),
        privacyURL: "https://payroll-arcade.pages.dev/privacy",
      });
    if (!modal.open) modal.showModal();
    round.open(replay);
  }
  function localStorageMotion() {
    try {
      const pref = localStorage.getItem("payroll-arcade.cat-motion.v1");
      if (pref) return pref === "off";
    } catch {}
    return matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  function bag() {
    $("pier-toy").hidden = !d.owns();
    round?.refresh();
    window.dispatchEvent(new Event("arcade-pier-collection"));
  }
  $("fish-button").addEventListener("click", () => {
    if (d.owns() || !link.launch()) open();
  });
  $("pier-toy-replay").addEventListener("click", () => open(true));
  modal.addEventListener("close", () => {
    round?.close();
    if (location.hash === "#fishing") history.replaceState(null, "", location.pathname + location.search);
  });
  function route() {
    if (location.hash.startsWith("#pier-claim=")) {
      const [id, reissued] = location.hash.slice(12).split("&", 2);
      const received = link.collect(id) || d.owns();
      history.replaceState(null, "", location.pathname + location.search);
      if (received) {
        bag();
        open(true);
      } else if (!reissued && /^[a-f0-9]{32}$/.test(id)) link.launch(true);
    } else if (location.hash === "#pier-import") {
      history.replaceState(null, "", location.pathname + location.search);
      if (d.owns()) open(true);
      else if (!link.launch(true)) open();
    } else if (location.hash === "#fishing") open();
  }
  window.addEventListener("hashchange", route);
  window.addEventListener("storage", (e) => {
    if (e.key === d.key || e.key === null) bag();
  });
  window.addEventListener("arcade-save", (e) => {
    if (e.detail === d.key) bag();
  });
  window.addEventListener("pageshow", (event) => {
    bag();
    if (event.persisted && modal.open) open(d.owns());
  });
  bag();
  route();
})();
