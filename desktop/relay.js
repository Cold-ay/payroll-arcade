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
  const clients = new Set(),
    instance = crypto.randomUUID();
  let host;
  function ready() {
    if (parent.closed) {
      if (!clients.size) window.close();
      return;
    }
    parent.postMessage({ kind: "arcade-pet-ready", instance }, site === "null" ? "*" : site);
  }
  async function receive(data, respond) {
    const closing = data?.kind === "arcade-pet-close";
    if (!closing && data?.kind !== "arcade-pet-sync") return;
    const { packet, request } = data;
    let code = 503;
    try {
      const response = await fetch(closing ? "/pause-on-close" : "/sync", {
        method: "POST",
        keepalive: closing,
        headers: { "Content-Type": closing ? "text/plain" : "application/json", "X-Arcade-Origin": site },
        body: JSON.stringify(closing ? { packet, at: data.at } : packet),
      });
      code = response.status;
    } catch {
      /* The app may have quit. */
    }
    if (closing) return;
    respond({ kind: "arcade-pet-result", request, code });
    status.textContent =
      code === 204 || code === 202
        ? copy(
            "已連接。可以返去做嘢，保留呢個分頁就會同步之後嘅改動。",
            "已連線。保留此分頁即可同步接下來的變更。",
            "Connected. Keep this tab open to sync future changes. You can switch back to work.",
          )
        : copy("請喺桌寵選單重新連接。", "請從桌面貓咪選單重新連線。", "Reconnect from the desktop cat menu.");
  }
  window.addEventListener("message", (event) => {
    if (event.source !== parent || event.origin !== site) return;
    if (event.data?.kind === "arcade-pet-share" && event.ports.length === 1) {
      host?.close();
      host = event.ports[0];
      host.onmessage = ({ ports }) => {
        const port = ports[0];
        if (!port) return;
        clients.add(port);
        port.onmessage = ({ data }) => {
          if (data?.kind === "arcade-pet-detach") {
            clients.delete(port);
            port.close();
            return;
          }
          void receive(data, (result) => port.postMessage(result));
        };
      };
      return;
    }
    void receive(event.data, (result) => parent.postMessage(result, site === "null" ? "*" : site));
  });
  window.addEventListener("pagehide", () => {
    host?.postMessage("closed");
    for (const peer of clients) {
      peer.postMessage({ kind: "arcade-pet-disconnected" });
      peer.close();
    }
    clients.clear();
  });
  ready();
  setInterval(ready, 5000);
})();
