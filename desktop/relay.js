(() => {
  // A top-level loopback tab also works in browsers that block a site's direct local fetch.
  const parent = window.opener;
  const params = new URLSearchParams(location.hash.slice(1));
  const site = params.get("site");
  const en = params.get("lang") === "en-US",
    tw = params.get("lang") === "zh-TW";
  const copy = (hk, taiwan, english) => (en ? english : tw ? taiwan : hk);
  document.documentElement.lang = en ? "en-US" : tw ? "zh-TW" : "zh-HK";
  document.getElementById("title").textContent = copy(
    "桌寵本機連線",
    "桌面貓咪本機連線",
    "Desktop cat connection",
  );
  const status = document.getElementById("status");
  if (!parent || !desktopSites.includes(site)) {
    status.textContent = copy(
      "請由出糧街機開啟呢頁。",
      "請從出糧街機開啟此頁。",
      "Open this tab from Payroll Arcade.",
    );
    return;
  }
  function ready() {
    if (parent.closed) {
      window.close();
      return;
    }
    parent.postMessage({ kind: "arcade-pet-ready" }, site === "null" ? "*" : site);
  }
  window.addEventListener("message", async (event) => {
    if (event.source !== parent || event.origin !== site || event.data?.kind !== "arcade-pet-sync") return;
    const { packet, request } = event.data;
    let code = 503;
    try {
      const response = await fetch("/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Arcade-Origin": event.origin },
        body: JSON.stringify(packet),
      });
      code = response.status;
    } catch {
      /* The app may have quit. */
    }
    parent.postMessage({ kind: "arcade-pet-result", request, code }, site === "null" ? "*" : site);
    status.textContent =
      code === 204 || code === 202
        ? copy(
            "已連接。可以返去做嘢，保留呢個分頁就會同步之後嘅改動。",
            "已連線。保留此分頁即可同步接下來的變更。",
            "Connected. Keep this tab open to sync future changes. You can switch back to work.",
          )
        : copy("請喺桌寵選單重新連接。", "請從桌面貓咪選單重新連線。", "Reconnect from the desktop cat menu.");
  });
  ready();
  setInterval(ready, 5000);
})();
