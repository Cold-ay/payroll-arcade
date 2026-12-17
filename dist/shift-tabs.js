// Each main page owns one marker. A tab in the background still has its marker.
function mountShiftTabs(store, read, write, closing) {
  const prefix = store + ".open.",
    reloadKey = store + ".closed";
  const own = prefix + Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(36)).join("-");
  let live = false,
    release,
    generation = 0,
    timer;
  function entries() {
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(prefix) && key !== own) keys.push([key, localStorage.getItem(key)]);
    }
    return keys;
  }
  async function prune() {
    try {
      if (!navigator.locks?.query) return;
      const others = entries();
      if (!others.length) return;
      const locks = await navigator.locks.query();
      const names = new Set([...locks.held, ...locks.pending].map((lock) => lock.name));
      for (const [key, value] of others) {
        if (names.has(key) || value !== localStorage.getItem(key)) continue;
        // Protect a new page between writing its marker and requesting its lifetime lock.
        if (value === "held" || Number(value) < Date.now() - 120000) localStorage.removeItem(key);
      }
    } catch {
      /* Storage or Web Locks may be unavailable in this browser. */
    }
  }
  function enter() {
    if (live) return;
    live = true;
    const epoch = ++generation;
    try {
      localStorage.setItem(own, String(Date.now()));
      if (navigator.locks) {
        void navigator.locks
          .request(own, () => {
            if (!live || generation !== epoch) return;
            localStorage.setItem(own, "held");
            return new Promise((done) => {
              release = done;
            });
          })
          .catch(() => {});
        void prune();
        timer = setInterval(prune, 45000);
      }
    } catch {
      /* A storage-disabled page still has its own in-memory shift. */
    }
  }
  function leave() {
    if (!live) return;
    live = false;
    clearInterval(timer);
    release?.();
    release = undefined;
    try {
      localStorage.removeItem(own);
      if (entries().length) return;
    } catch {
      /* Only this page's in-memory shift is available. */
    }
    if (window.arcadeRestoring) return;
    const before = read(),
      at = Date.now(),
      paused = Payroll.pauseOnClose(before, at);
    if (paused === before) return;
    write(paused, before, at);
    try {
      sessionStorage.setItem(reloadKey, JSON.stringify({ at, revision: paused.deskRevision }));
    } catch {}
    closing(before, at, paused);
  }
  enter();
  try {
    const marker = JSON.parse(sessionStorage.getItem(reloadKey));
    sessionStorage.removeItem(reloadKey);
    if (
      marker &&
      performance.getEntriesByType("navigation")[0]?.type === "reload" &&
      Date.now() - marker.at < 60000
    ) {
      const current = read();
      if (
        current.status === "paused" &&
        current.pay.pauseOnClose &&
        !current.rosterClock &&
        current.deskRevision === marker.revision
      ) {
        write({
          ...Payroll.changeStatus(current, marker.at, "running"),
          deskRevision: current.deskRevision + 1,
        }, current, marker.at);
      }
    }
  } catch {
    /* Session storage is optional. */
  }
  window.addEventListener("pageshow", enter);
  window.addEventListener("pagehide", leave);
}
