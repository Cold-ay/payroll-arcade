/* One stamp per original v1 key. Only the twelve slots below can cross between sites. */
const ArcadePierBook = (() => {
  "use strict";
  // Stable wire order, independent of menu order and display language.
  const ports = Object.freeze(["zh-HK", "zh-MO", "zh-TW", "en-US"]);
  const kinds = Object.freeze(["fish", "mouse", "boot"]);
  const prefix = "payroll-arcade.pier-stamp.v1.";
  const keys = ports.flatMap(port => kinds.map(kind => prefix + port + "." + kind));
  function bit(port, kind) {
    if (!ports.includes(port) || !kinds.includes(kind)) return 0;
    return 1 << (ports.indexOf(port) * 3 + kinds.indexOf(kind));
  }
  const valid = mask => Number.isInteger(mask) && mask >= 0 && mask <= 0xfff;
  const encode = mask => valid(mask) ? mask.toString(16).padStart(3, "0") : null;
  const decode = text => typeof text === "string" && /^[0-9a-f]{3}$/.test(text) ? parseInt(text, 16) : null;

  // Derive the entire collection from committed v1 stamps. A complete row is
  // the postcard itself, including when the row came from the other origin.
  function explore(mask) {
    if (!valid(mask)) return null;
    const cities = ports.map(port => {
      const stamps = kinds.map(kind => Boolean(mask & bit(port,kind)));
      const count = stamps.filter(Boolean).length;
      return { port, stamps, count, card: count === kinds.length };
    });
    return {
      cities,
      total: cities.reduce((n,city) => n + city.count,0),
      visited: cities.filter(city => city.count > 0).length,
      best: Math.max(...cities.map(city => city.count)),
      mouse: ports.some(port => mask & bit(port,"mouse")),
      complete: mask === 0xfff,
    };
  }

  function create(storage = () => localStorage) {
    let pending = 0;
    function read() {
      try {
        const db = storage();
        let mask = 0;
        for (let i = 0; i < keys.length; i++) {
          if (db.getItem(keys[i]) === "1") mask |= 1 << i;
        }
        pending &= ~mask;
        return mask;
      } catch { return null; }
    }
    function merge(mask) {
      if (!valid(mask)) return;
      pending |= mask;
      if (read() === null) return;
      const missing = pending & mask;
      // No shared total to overwrite. Different tabs add independent, idempotent keys.
      for (let i = 0; i < keys.length; i++) {
        if (!(missing & (1 << i))) continue;
        try { storage().setItem(keys[i], "1"); } catch { /* Keep failed stamps for an explicit retry. */ }
      }
      read();
    }
    function land(port, kind) {
      const stamp = bit(port, kind);
      if (!stamp) return;
      if (read() & stamp) return "repeat";
      merge(stamp);
      return pending & stamp ? "unsaved" : "new";
    }
    return { read, merge, land, retry: () => merge(pending), get pending() { return pending; } };
  }

  // Only a fresh, top-level navigation from the other configured site can import.
  // A pasted fragment, an unrelated referrer or a later hashchange cannot issue stamps.
  function receive(book, home) {
    if (!location.hash.startsWith("#pier-book=")) return {};
    const cfg = ArcadePierSettings;
    const match = /^#pier-book=([^&]*)(?:&(pier-import|pier-claim=[a-f0-9]{32}(?:&reissued)?))?$/.exec(location.hash);
    const mask = decode(match?.[1]);
    const sources = home ? [cfg.gameOrigin] : cfg.dashboardOrigins;
    const source = sources.find(origin => document.referrer === origin + "/");
    const target = home ? cfg.dashboardOrigins.includes(location.origin) : location.origin === cfg.gameOrigin;
    const trusted = source && target && window.top === window && (home || !match?.[2]);
    const toy = trusted && match?.[2] ? "#" + match[2] : "";
    try { history.replaceState(history.state, "", location.pathname + location.search + toy); }
    catch { return { failed: true }; }
    if (!trusted) return { failed: true };
    if (mask === null) return { failed: true, source };
    book.merge(mask);
    return { source };
  }

  function mount(root, code, scene, home, update, travel) {
    const book = create();
    let importedFrom = home && location.hash.startsWith("#pier-book=") ? book.read() : null;
    const arrival = receive(book, home);
    const t = ArcadeFishing.copy(code);
    const find = key => root.querySelector("[data-book=" + key + "]");
    const notice = find("notice"), retry = find("retry");
    const album = ArcadeExplore.mount(code, t, { travel, refresh: () => render(null), retry: retryStamps });
    const icons = kinds.map(kind => {
      const canvas = document.createElement("canvas");
      canvas.width = 28; canvas.height = 22;
      canvas.setAttribute("role", "img");
      ArcadePier.stamp(canvas, kind);
      find("icons").append(canvas);
      return canvas;
    });
    retry.textContent = t.stampRetry;
    function render(before = importedFrom) {
      importedFrom = null;
      const mask = book.read(), unknown = mask === null;
      const progress = explore(mask);
      const total = progress?.total ?? "—";
      const marked = kind => Boolean(mask & bit(scene, kind));
      const count = unknown ? "—" : kinds.filter(marked).length;
      find("place").textContent = t.harbors[ports.indexOf(scene)];
      find("count").textContent = count + "/3";
      find("label").textContent = t.stampBook;
      find("total").textContent = total + "/12";
      kinds.forEach((kind, i) => {
        const icon = icons[i], has = marked(kind);
        const label = t.species[i] + " · " + (unknown ? "—" : has ? t.stamped : t.missing);
        icon.title = label;
        icon.setAttribute("aria-label", label);
        icon.classList.toggle("marked", has);
      });
      const warning = unknown || book.pending ? t.stampError : arrival.failed ? t.stampSync : "";
      notice.textContent = warning;
      notice.hidden = !warning;
      retry.hidden = !unknown && !book.pending;
      album.update(progress, scene, warning, !retry.hidden);
      update({ count, total, marked, unknown, warning, mask, before });
      return progress;
    }
    const pendingLands = new Map();
    function land(kind, where, record) {
      if (where !== scene) return;
      const before = book.read();
      const status = book.land(where, kind);
      if (status && record) {
        const retryStamp = record(kind, status), id = bit(where, kind);
        if (retryStamp) pendingLands.set(id, retryStamp);
        else pendingLands.delete(id);
      }
      const after = render(status === "new" ? before : null);
      if (status === "new") return album.newStamp(explore(before),after,where);
      if (status === "repeat") return album.repeat(kind);
    }
    function decorate(anchor, href) {
      const url = new URL(href);
      const stamp = encode(book.read());
      const suffix = url.hash ? "&" + url.hash.slice(1) : "";
      url.hash = "pier-book=" + (stamp ?? "unavailable") + suffix;
      anchor.href = url.href;
      anchor.referrerPolicy = "origin";
    }
    function retryStamps() {
      const before = book.read();
      book.retry();
      const after = book.read();
      for (const [id, retryStamp] of pendingLands) {
        if (!(after & id)) continue;
        pendingLands.delete(id);
        if (before !== null && !(before & id)) retryStamp();
      }
      render(before);
    }
    retry.addEventListener("click", () => {
      retryStamps();
      if (retry.hidden) root.querySelector('[data-pier="main"]:enabled, [data-pier="back"]').focus();
    });
    window.addEventListener("storage", e => {
      if (e.key === null || keys.includes(e.key)) render();
    });
    window.addEventListener("pageshow", render);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) render(); });
    return {
      land, decorate, render,
      show(next) { scene = next; render(); },
      source: arrival.source,
    };
  }
  return { create, bit, encode, decode, explore, ports, kinds, mount };
})();
if (typeof module !== "undefined" && module.exports) module.exports = ArcadePierBook;
