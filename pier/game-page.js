(() => {
  const cfg = ArcadePierSettings, game = ArcadeFishing;
  const pageURL = new URL(location.href);
  const code = document.documentElement.lang;
  const previousRegion = new URLSearchParams(pageURL.hash.slice(1)).get("region");
  // Older openers supplied the display language only in the fragment.
  if (!pageURL.searchParams.has("region") && game.codes.includes(previousRegion) && previousRegion !== code) {
    pageURL.searchParams.set("region", previousRegion);
    location.replace(pageURL.href);
    return;
  }
  const connection = ArcadePierLink.game();
  let won = game.owns();
  if (connection.turn?.importOnly) {
    connection.returnToWork(won);
    return;
  }
  const byId = id => document.getElementById(id);
  const page = byId("pier-page"), home = byId("pier-home");
  const locale = byId("pier-language"), port = byId("pier-port"), detail = byId("pier-catch-detail");
  const cards = Array.from(page.querySelectorAll("[data-specimen]"));
  const places = Array.from(page.querySelectorAll("[data-port-card]"));
  const requested = pageURL.searchParams.get("port");
  let scene = game.codes.includes(requested) ? requested :
    game.codes.includes(connection.turn?.scene) ? connection.turn.scene : code;
  const stamps = new Set(), prefix = "payroll-arcade.pier-stamp.v1.";
  const key = (where, kind) => prefix + where + "." + kind;
  function canSave() {
    try {
      localStorage.setItem("pier-write-check", "1");
      localStorage.removeItem("pier-write-check");
      return true;
    } catch {
      return false;
    }
  }
  function readStamps() {
    try {
      for (const place of game.codes) {
        for (const card of cards) {
          const id = key(place, card.dataset.specimen);
          if (localStorage.getItem(id) === "1") stamps.add(id);
        }
      }
    } catch {}
  }
  function updateNotebook() {
    let total = 0;
    for (const card of cards) {
      const marked = stamps.has(key(scene, card.dataset.specimen));
      const badge = card.querySelector("[data-stamp]");
      badge.hidden = false;
      badge.textContent = marked ? page.dataset.stamped : page.dataset.fresh;
      badge.classList.toggle("marked", marked);
      if (marked) total++;
    }
    byId("port-count").textContent = total + "/3";
    byId("book-count").textContent = stamps.size + "/12";
  }
  function clearCatch() {
    detail.hidden = true;
    delete detail.dataset.kind;
  }
  function land(kind, where) {
    const card = cards.find(item => item.dataset.specimen === kind);
    if (!card || where !== scene) return;
    const id = key(where, kind);
    stamps.add(id);
    try { localStorage.setItem(id, "1"); }
    catch { byId("pier-memory").hidden = false; }
    detail.querySelector("[data-catch-picture]").src = "/art/" + kind + ".png";
    detail.querySelector("[data-catch-name]").textContent = card.querySelector("[data-name]").textContent;
    detail.querySelector("[data-catch-note]").textContent = card.querySelector("[data-note]").textContent;
    detail.dataset.kind = kind;
    detail.hidden = false;
    updateNotebook();
  }
  function showPort() {
    port.value = scene;
    for (const place of places) place.hidden = place.dataset.portCard !== scene;
    updateNotebook();
  }
  function grant() {
    won = true;
    const stored = game.save();
    connection.grant();
    return stored;
  }
  const round = game.mount(page, {
    code, scene, atlas: "/assets/cat-reactions.png",
    motion: matchMedia("(prefers-reduced-motion: reduce)"),
    exit: () => connection.returnToWork(won),
    hasToy: () => won,
    offer: () => PierRewarded.allowed() && canSave(),
    requestAd: PierRewarded.request,
    onReward: grant, onCatch: land, onCast: clearCatch, privacyURL: "/privacy",
  });
  home.href = cfg.home + "/";
  home.addEventListener("click", e => {
    if (connection.turn || won) {
      e.preventDefault();
      connection.returnToWork(won);
    }
  });
  locale.addEventListener("change", () => {
    const url = new URL("/", location.origin);
    url.searchParams.set("region", locale.value);
    url.searchParams.set("port", scene);
    location.assign(url.href);
  });
  port.addEventListener("change", () => {
    if (round.setScene(port.value)) {
      scene = port.value;
      clearCatch();
      const url = new URL(location.href);
      url.searchParams.set("port", scene);
      history.replaceState(null, "", url.href);
    }
    showPort();
  });
  window.addEventListener("storage", e => {
    if (e.key === null || e.key.startsWith(prefix)) {
      if (e.key === null) stamps.clear();
      else if (e.newValue !== "1") stamps.delete(e.key);
      readStamps();
      updateNotebook();
    }
  });
  window.addEventListener("pageshow", e => {
    if (e.persisted) {
      clearCatch();
      round.open();
      readStamps();
      updateNotebook();
    }
  });
  readStamps();
  showPort();
  byId("pier-memory").hidden = canSave();
  if (won) connection.grant();
  round.open();
  byId("live-round").hidden = false;
  byId("pier-poster").hidden = true;
  byId("pier-port-picker").hidden = false;
  byId("pier-counts").hidden = false;
  document.documentElement.classList.add("enhanced");
})();
