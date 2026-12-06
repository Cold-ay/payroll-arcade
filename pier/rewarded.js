/* One user-requested Google Publisher Tag slot on the isolated, top-level game only. */
const PierRewarded = (() => {
  const sdk = "https://pagead2.googlesyndication.com/tag/js/gpt.js";
  let live = null,
    script = null,
    services = false;
  function allowed() {
    const c = ArcadePierSettings;
    return (
      window.top === window &&
      location.origin === c.gameOrigin &&
      location.pathname === "/" &&
      !document.hidden &&
      navigator.onLine &&
      navigator.globalPrivacyControl !== true &&
      c.validUnit(c.adUnitPath) &&
      document.documentElement.dataset.ads === "eligible" &&
      Boolean(document.querySelector("#pier-catch-detail[data-kind]:not([hidden])"))
    );
  }
  function request(events) {
    let slot,
      pub,
      readyEvent,
      timeout,
      active = true,
      shown = false,
      earned = false;
    const listeners = [];
    const result = { show, cancel: () => stop() };
    function stop(reason) {
      if (!active) return;
      active = false;
      clearTimeout(timeout);
      for (const [key, fn] of listeners) {
        try {
          pub.removeEventListener(key, fn);
        } catch {}
      }
      if (slot) {
        try {
          window.googletag.destroySlots([slot]);
        } catch {}
      }
      if (live === result) live = null;
      if (reason) events.end(reason);
    }
    function show() {
      if (!active || shown || !readyEvent || !allowed()) {
        stop("unavailable");
        return false;
      }
      shown = true;
      try {
        if (readyEvent.makeRewardedVisible()) return true;
      } catch {}
      stop("unavailable");
      return false;
    }
    function listen(name, handler) {
      const wrapped = (e) => {
        if (active && slot && e.slot === slot) handler(e);
      };
      listeners.push([name, wrapped]);
      pub.addEventListener(name, wrapped);
    }
    function load() {
      if (!active) return;
      if (!allowed()) {
        stop("unavailable");
        return;
      }
      try {
        const g = window.googletag;
        pub = g.pubads();
        pub.setPrivacySettings({ limitedAds: true, restrictDataProcessing: true });
        pub.setForceSafeFrame?.(true);
        slot = g.defineOutOfPageSlot(ArcadePierSettings.adUnitPath, g.enums.OutOfPageFormat.REWARDED);
        if (!slot) {
          stop("unavailable");
          return;
        }
        slot.addService(pub);
        listen("rewardedSlotReady", (e) => {
          if (readyEvent || shown) return;
          clearTimeout(timeout);
          readyEvent = e;
          events.ready();
        });
        listen("rewardedSlotGranted", () => {
          if (shown && !earned) {
            earned = true;
            events.granted();
          }
        });
        listen("rewardedSlotClosed", () => stop("closed"));
        listen("slotRenderEnded", (e) => {
          if (e.isEmpty) stop("empty");
        });
        if (!services) {
          g.enableServices();
          services = true;
        }
        g.display(slot);
      } catch {
        stop("unavailable");
      }
    }
    if (live || !allowed()) {
      queueMicrotask(() => stop("unavailable"));
      return result;
    }
    live = result;
    timeout = setTimeout(() => stop("unavailable"), 8500);
    const g = (window.googletag = window.googletag || { cmd: [] });
    g.cmd.push(load);
    if (!script && !g.apiReady) {
      script = document.createElement("script");
      script.src = sdk;
      script.async = true;
      script.crossOrigin = "anonymous";
      const nonce = document.querySelector("script[nonce]")?.nonce;
      if (nonce) script.nonce = nonce;
      script.onerror = () => {
        script?.remove();
        script = null;
        live?.fail();
      };
      document.head.append(script);
    }
    result.fail = () => stop("unavailable");
    return result;
  }
  return { allowed, request };
})();
