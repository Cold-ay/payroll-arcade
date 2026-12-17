/* A launch token can unlock one cosmetic on this browser. It cannot read or change a shift. */
const ArcadePierLink = (() => {
  const prefix = "payroll-arcade.pier-pass.v1.",
    ttl = 2 * 60 * 60 * 1000;
  const valid = (id) => typeof id === "string" && /^[a-f0-9]{32}$/.test(id);
  function collect(id) {
    if (!valid(id)) return false;
    try {
      const ends = Number(localStorage.getItem(prefix + id));
      if (!Number.isFinite(ends) || ends <= Date.now() || ends > Date.now() + ttl) return false;
      if (!ArcadeFishing.save()) return false;
      localStorage.removeItem(prefix + id);
      return true;
    } catch {
      return false;
    }
  }
  function home(code, scene) {
    const cfg = ArcadePierSettings,
      pending = new Map();
    window.addEventListener("message", (e) => {
      const data = e.data;
      if (
        e.origin !== cfg.gameOrigin ||
        !data ||
        data.kind !== "pier-port" ||
        !valid(data.id) ||
        !e.ports[0] ||
        !pending.has(data.id) ||
        pending.get(data.id) !== e.source
      )
        return;
      const port = e.ports[0];
      pending.delete(data.id);
      port.onmessage = (event) => {
        if (event.data === "submarine") {
          const ok = collect(data.id);
          port.postMessage(ok ? "collected" : "return");
          port.close();
        }
      };
      port.start();
    });
    function launch(importOnly = false) {
      if (
        (!importOnly && !cfg.validUnit(cfg.adUnitPath)) ||
        !cfg.dashboardOrigins.includes(location.origin) ||
        !navigator.onLine ||
        window.top !== self
      )
        return false;
      const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
        n.toString(16).padStart(2, "0"),
      ).join("");
      try {
        const old = Object.keys(localStorage)
          .filter((k) => k.startsWith(prefix))
          .sort((a, b) => Number(localStorage.getItem(a)) - Number(localStorage.getItem(b)));
        for (const k of old)
          if (Number(localStorage.getItem(k)) <= Date.now() || old.indexOf(k) < old.length - 7) {
            localStorage.removeItem(k);
            pending.delete(k.slice(prefix.length));
          }
        localStorage.setItem(prefix + id, String(Date.now() + ttl));
      } catch {
        return false;
      }
      const url = new URL("/", cfg.gameOrigin);
      url.searchParams.set("region", code);
      url.hash = new URLSearchParams({
        id,
        from: String(cfg.dashboardOrigins.indexOf(location.origin)),
        region: code,
        scene,
      }).toString();
      if (importOnly) {
        url.hash += "&import=1";
        location.replace(url.href);
        return true;
      }
      // The first-party game immediately severs opener and passes back only a one-use MessagePort.
      let tab;
      try {
        tab = window.open(url.href, "_blank");
      } catch {}
      if (!tab) {
        localStorage.removeItem(prefix + id);
        return false;
      }
      pending.set(id, tab);
      return true;
    }
    return { launch, collect };
  }
  function game() {
    const cfg = ArcadePierSettings,
      session = "payroll-arcade.pier-return.v1";
    let parent = null,
      port = null,
      turn = null;
    try {
      parent = window.opener;
      window.opener = null;
    } catch {}
    const params = new URLSearchParams(location.hash.slice(1));
    function info(p) {
      const id = p.get("id"),
        index = p.get("from"),
        code = p.get("region"),
        scene = p.get("scene");
      if (!valid(id) || !/^\d$/.test(index) || !cfg.dashboardOrigins[Number(index)]) return null;
      return {
        id,
        index: Number(index),
        importOnly: p.get("import") === "1",
        code: ArcadeFishing.codes.includes(code) ? code : "zh-HK",
        scene: ArcadeFishing.codes.includes(scene) ? scene : code,
      };
    }
    if (params.has("id")) {
      turn = info(params);
      try {
        if (turn) sessionStorage.setItem(session, params.toString());
        else sessionStorage.removeItem(session);
      } catch {}
      history.replaceState(null, "", location.pathname + location.search);
    } else {
      try {
        turn = info(new URLSearchParams(sessionStorage.getItem(session) || ""));
      } catch {}
    }
    if (turn && parent) {
      try {
        const ch = new MessageChannel();
        port = ch.port1;
        parent.postMessage({ kind: "pier-port", id: turn.id }, cfg.dashboardOrigins[turn.index], [ch.port2]);
        port.start();
      } catch {
        port = null;
      }
    }
    parent = null;
    function grant() {
      try {
        port?.postMessage("submarine");
      } catch {}
    }
    function returnToWork(owns, navigate) {
      const base = turn ? cfg.dashboardOrigins[turn.index] : cfg.home;
      // The return path also works if the dashboard was closed or the browser isolated its opener.
      let hash = "";
      if (owns) {
        hash = turn ? "#pier-claim=" + turn.id : "#pier-import";
        if (turn?.importOnly) hash += "&reissued";
      }
      try {
        sessionStorage.removeItem(session);
      } catch {}
      if (navigate) navigate(hash);
      else location.assign(base + "/" + hash);
    }
    return { turn, grant, returnToWork };
  }
  return { home, game };
})();
