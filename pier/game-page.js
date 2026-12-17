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
  const byId = id => document.getElementById(id);
  const page = byId("pier-page"), home = byId("pier-home");
  const locale = byId("pier-language"), port = byId("pier-port"), detail = byId("pier-catch-detail");
  const cards = Array.from(page.querySelectorAll("[data-specimen]"));
  const places = Array.from(page.querySelectorAll("[data-port-card]"));
  const requested = pageURL.searchParams.get("port");
  let scene = game.codes.includes(requested) ? requested :
    game.codes.includes(connection.turn?.scene) ? connection.turn.scene : code;
  const book = ArcadePierBook.mount(page, code, scene, false, updateNotebook, next => {
    if (next !== scene) changePort(next);
    page.querySelector('[data-pier="main"]:enabled, [data-pier="back"]')?.focus();
  });

  // Keep the starting dashboard and its pay region through a pier reload, harbor
  // switch or a visit to the script-free sketchbook. Never keep an arbitrary URL.
  function dashboard() {
    const key = "payroll-arcade.pier-origin.v1";
    const start = connection.turn || (book.source && {
      index: cfg.dashboardOrigins.indexOf(book.source), code, scene,
    });
    let route;
    try {
      if (start) sessionStorage.setItem(key, JSON.stringify({ index: start.index, code: start.code, scene: start.scene }));
      else route = JSON.parse(sessionStorage.getItem(key));
    } catch { /* The current visit can still return without session storage. */ }
    route = start || route;
    if (!Number.isInteger(route?.index) || !cfg.dashboardOrigins[route.index] ||
        !game.codes.includes(route.code) || !game.codes.includes(route.scene)) return new URL("/", cfg.home);
    const url = new URL("/", cfg.dashboardOrigins[route.index]);
    url.search = new URLSearchParams({ region: route.code, scene: route.scene });
    return url;
  }
  const destination = dashboard();
  function leave() {
    connection.returnToWork(won, hash => {
      const anchor = document.createElement("a");
      const url = new URL(destination);
      url.hash = hash;
      book.decorate(anchor, url);
      anchor.click();
    });
  }
  // Returning an old toy may make a second trip. Carry the same notebook
  // and dashboard route so an unsaved stamp can still be retried on arrival.
  if (connection.turn?.importOnly) {
    leave();
    return;
  }
  function canSave() {
    try {
      localStorage.setItem("pier-write-check", "1");
      localStorage.removeItem("pier-write-check");
      return true;
    } catch {
      return false;
    }
  }
  function updateNotebook({ count, total, marked, unknown, warning }) {
    for (const card of cards) {
      const has = marked(card.dataset.specimen);
      const badge = card.querySelector("[data-stamp]");
      badge.hidden = false;
      badge.textContent = unknown ? "—" : has ? page.dataset.stamped : page.dataset.fresh;
      badge.classList.toggle("marked", has);
    }
    byId("port-count").textContent = count + "/3";
    byId("book-count").textContent = total + "/12";
    byId("pier-memory").hidden = !warning;
    byId("pier-memory").textContent = warning;
    book.decorate(home, destination);
  }
  function clearCatch() {
    detail.hidden = true;
    delete detail.dataset.kind;
  }
  function land(kind, where) {
    const card = cards.find(item => item.dataset.specimen === kind);
    if (!card || where !== scene) return;
    detail.querySelector("[data-catch-picture]").src = "/art/" + kind + ".png";
    detail.querySelector("[data-catch-name]").textContent = card.querySelector("[data-name]").textContent;
    detail.querySelector("[data-catch-note]").textContent = card.querySelector("[data-note]").textContent;
    detail.dataset.kind = kind;
    detail.hidden = false;
    return book.land(kind, where);
  }
  function showPort() {
    port.value = scene;
    for (const place of places) place.hidden = place.dataset.portCard !== scene;
    book.show(scene);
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
    exit: leave,
    hasToy: () => won,
    offer: () => PierRewarded.allowed() && canSave(),
    requestAd: PierRewarded.request,
    onReward: grant, onCatch: land, onCast: clearCatch, privacyURL: "/privacy",
  });
  home.addEventListener("click", e => {
    if (connection.turn || won) {
      e.preventDefault();
      leave();
    } else book.render();
  });
  locale.addEventListener("change", () => {
    const url = new URL("/", location.origin);
    url.searchParams.set("region", locale.value);
    url.searchParams.set("port", scene);
    location.assign(url.href);
  });
  function changePort(next) {
    if (round.setScene(next)) {
      scene = next;
      clearCatch();
      const url = new URL(location.href);
      url.searchParams.set("port", scene);
      history.replaceState(null, "", url.href);
    }
    showPort();
  }
  port.addEventListener("change", () => changePort(port.value));
  window.addEventListener("pageshow", e => {
    if (e.persisted) {
      clearCatch();
      round.open();
    }
  });
  showPort();
  if (won) connection.grant();
  round.open();
  byId("live-round").hidden = false;
  byId("pier-poster").hidden = true;
  byId("pier-port-picker").hidden = false;
  byId("pier-counts").hidden = false;
  document.documentElement.classList.add("enhanced");
})();
