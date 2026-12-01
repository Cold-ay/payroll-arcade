const DesktopPetLink = (() => {
  "use strict";
  const storageKey = "payroll-arcade.desktop-link.v1";
  function parse(value) {
    const match = /^(v2\.)?(\d{1,5})\.([a-f0-9]{16})\.([A-Za-z0-9_-]{43})$/.exec(value || "");
    return match && +match[2] >= 1024 && +match[2] <= 65535
      ? { oneTime: Boolean(match[1]), port: +match[2], id: match[3], key: match[4] }
      : null;
  }
  function base64(bytes) {
    let str = "";
    for (let i = 0; i < bytes.length; i += 8192) str += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(str);
  }
  function newSessionKey() {
    return base64(crypto.getRandomValues(new Uint8Array(32)))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  }
  async function importKey(value) {
    if (typeof value !== "string") return value;
    const raw = Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
    return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt"]);
  }
  async function seal(link, region, state, sessionKey) {
    return encrypt(link, { version: 1, region, state, sessionKey });
  }
  function closeTicket(link, region, revision) {
    return encrypt(link, { version: 1, action: "pause-on-close", region, revision });
  }
  async function encrypt(link, payload) {
    const key = await importKey(link.key);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const bytes = new TextEncoder().encode(JSON.stringify(payload));
    const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, bytes);
    return { id: link.id, iv: base64(iv), data: base64(new Uint8Array(cipher)) };
  }
  // Structured cloning keeps the WebCrypto key non-exportable, including after a browser restart.
  function browserSubscription(mode, operation) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open("payroll-arcade.desktop-keys", 1);
      open.onupgradeneeded = () => open.result.createObjectStore("links");
      open.onerror = () => reject(open.error);
      open.onblocked = () => reject(Error("Desktop key storage is busy"));
      open.onsuccess = () => {
        const db = open.result;
        try {
          const tx = db.transaction("links", mode);
          const request = operation(tx.objectStore("links"));
          tx.oncomplete = () => {
            db.close();
            resolve(request.result);
          };
          tx.onabort = () => {
            db.close();
            reject(tx.error);
          };
        } catch (error) {
          db.close();
          reject(error);
        }
      };
    });
  }
  function mount(region, ledger) {
    const $ = (id) => document.getElementById(id);
    const choose = (hk, tw, en) => (region.code === "en-US" ? en : region.code === "zh-TW" ? tw : hk);
    const ui = {
      title: choose("3D 桌寵", "3D 桌面貓咪", "3D desktop cat"),
      about: choose(
        "下載並打開 Payroll Arcade Pet，再喺貓嘅選單揀「連接出糧街機」。",
        "下載並開啟 Payroll Arcade Pet，再從貓咪選單選擇「連接出糧街機」。",
        "Download and open Payroll Arcade Pet, then choose “Connect to Payroll Arcade” in the cat’s menu.",
      ),
      downloaded: choose("版本詳情同安裝方法", "版本說明與安裝方式", "Release notes and installation"),
      confirm: choose("連接呢份紀錄", "連接這份紀錄", "Connect this shift"),
      explain: choose(
        "將呢個地區嘅薪金同更表同步到呢部電腦嘅桌寵。",
        "將這個地區的薪資與班表同步至這台電腦的桌面貓咪。",
        "Share this region’s pay and schedule with the cat on this computer.",
      ),
      saved: choose(
        "已同步。可以切去其他 app 繼續做嘢。",
        "已同步。可以切換到其他應用程式繼續工作。",
        "Synced. Your cat can keep working while you switch apps.",
      ),
      temporary: choose(
        "已同步。安全儲存暫時未能使用；重新開啟時可能要再配對。",
        "已同步。安全儲存暫時無法使用，重新開啟時可能需要再次配對。",
        "Synced for this session. You may need to pair again after restarting.",
      ),
      locked: choose(
        "系統安全儲存已鎖定。解鎖後再試。",
        "系統安全儲存已鎖定。解鎖後請重試。",
        "Your system’s secure storage is locked. Unlock it and retry.",
      ),
      retry: choose("再試直連", "重試直接連線", "Retry direct connection"),
      relay: choose("開本機連線分頁", "開啟本機連線分頁", "Open local connection tab"),
      waiting: choose("同步緊⋯", "同步中⋯", "Syncing…"),
      offline: choose(
        "未連到桌寵。確認 app 已開，或者用本機連線分頁。",
        "尚未連到貓咪。確認應用程式已開啟，或使用本機連線分頁。",
        "Couldn’t reach the cat. Open the app, or use the local connection tab.",
      ),
      expired: choose(
        "請喺桌寵選單再揀「連接出糧街機」。",
        "請從貓咪選單再次選擇「連接出糧街機」。",
        "Choose “Connect to Payroll Arcade” again in the cat’s menu.",
      ),
      stop: choose("停止同步", "停止同步", "Stop syncing"),
      paste: choose(
        "或者貼上桌寵選單複製嘅配對碼",
        "或貼上從貓咪選單複製的配對碼",
        "Or paste a pairing code from the cat’s menu",
      ),
      invalid: choose("配對碼格式唔啱。", "配對碼格式有誤。", "Check the pairing code."),
      popup: choose(
        "請允許呢個網站開啟本機連線分頁。",
        "請允許這個網站開啟本機連線分頁。",
        "Allow this site to open the local connection tab.",
      ),
    };
    const dialog = $("desktop-dialog"),
      status = $("desktop-status"),
      connect = $("desktop-connect"),
      relayButton = $("desktop-relay");
    const codeField = $("desktop-code");
    $("desktop-label").textContent = $("desktop-title").textContent = ui.title;
    $("desktop-download").textContent = ui.downloaded;
    $("desktop-paste-label").textContent = ui.paste;
    $("desktop-forget").textContent = ui.stop;
    relayButton.textContent = ui.relay;
    let link = null,
      invite = null,
      enrollment = null,
      consent = false,
      relay = null,
      inflight,
      ticket = 0;
    let readVersion = 0,
      browserTemporary = false,
      sent = "",
      lastStatus = "",
      busy = false,
      queued = false;
    const closeKey = storageKey + ".close." + region.code;
    let prepared;
    let hub, peer, watched, sharedWith;
    function detach() {
      if (peer) {
        peer.postMessage({ kind: "arcade-pet-detach" });
        peer.close();
        peer = null;
      }
      if (hub) {
        hub.postMessage({ kind: "leave" });
        hub.close();
        hub = null;
      }
      watched = sharedWith = null;
    }
    function watch() {
      if (watched === link?.id) return;
      detach();
      if (!link || location.protocol === "file:" || !window.SharedWorker) return;
      try {
        hub = new SharedWorker("desktop-relay-worker.js").port;
        watched = link.id;
        hub.onmessage = (event) => {
          const port = event.ports[0];
          if (!port || event.data?.id !== link?.id) {
            port?.close();
            return;
          }
          if (peer) {
            peer.postMessage({ kind: "arcade-pet-detach" });
            peer.close();
          }
          peer = port;
          port.onmessage = ({ data }) => {
            if (peer !== port) return;
            if (data?.kind === "arcade-pet-result" && data.request === inflight?.request)
              inflight.finish(data.code);
            if (data?.kind === "arcade-pet-disconnected") {
              port.close();
              peer = null;
            }
          };
          if (!sent && !relay) void flush(true);
        };
        hub.postMessage({ kind: "watch", id: watched });
      } catch {
        detach();
      }
    }
    function shareRelay(instance) {
      if (!hub || !relay || !instance || sharedWith === instance) return;
      const channel = new MessageChannel();
      relay.postMessage({ kind: "arcade-pet-share" }, origin(), [channel.port1]);
      hub.postMessage({ kind: "host", id: link.id }, [channel.port2]);
      sharedWith = instance;
    }
    const origin = () => "http://127.0.0.1:" + link.port;
    function marker() {
      try {
        return localStorage.getItem(storageKey);
      } catch {
        return null;
      }
    }
    function signal(value) {
      try {
        localStorage.setItem(
          storageKey,
          JSON.stringify({ id: value?.id || null, changed: crypto.randomUUID() }),
        );
      } catch {
        /* IndexedDB is authoritative. */
      }
    }
    async function restoreLink() {
      const version = ++readVersion,
        original = marker();
      let saved;
      try {
        saved = await browserSubscription("readonly", (store) => store.get("active"));
      } catch {
        /* Storage may be disabled. */
      }
      let legacy;
      try {
        legacy = JSON.parse(original);
      } catch {
        /* Invalid legacy record. */
      }
      if (legacy && Object.hasOwn(legacy, "id") && (!legacy.id || legacy.id !== saved?.id)) saved = null;
      if (version !== readVersion || consent) return;
      if (legacy?.code && marker() === original) {
        const old = parse(legacy.code);
        if (!saved && old) {
          saved = { port: old.port, id: old.id, key: await importKey(old.key), region: legacy.region };
          if (version !== readVersion || marker() !== original) return;
          try {
            await browserSubscription("readwrite", (store) => store.put(saved, "active"));
          } catch {
            browserTemporary = true;
          }
        }
        if (marker() === original) signal(saved);
      }
      if (version !== readVersion || consent) return;
      link = saved?.region === region.code ? saved : null;
      watch();
      refresh();
      void flush();
    }
    function refresh() {
      $("desktop-intro").textContent =
        invite || link ? region.label + " · " + region.currency + " — " + ui.explain : ui.about;
      connect.hidden = !invite && !link && !codeField.value.trim();
      connect.textContent = invite || codeField.value.trim() ? ui.confirm : ui.retry;
      relayButton.hidden = !link;
      $("desktop-forget").hidden = !link;
      status.textContent = lastStatus;
    }
    function message(value) {
      lastStatus = value;
      refresh();
    }
    function open() {
      refresh();
      if (!dialog.open) dialog.showModal();
    }
    function fromHash() {
      if (location.hash === "#desktop-pet") {
        open();
        return;
      }
      if (!location.hash.startsWith("#deskpet=")) return;
      invite = parse(location.hash.slice(9));
      history.replaceState(null, "", location.pathname + location.search + "#desktop-pet");
      lastStatus = invite ? "" : ui.invalid;
      open();
    }
    async function sendViaRelay(packet) {
      const request = ++ticket;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          inflight = null;
          reject(new Error("timeout"));
        }, 4500);
        inflight = {
          request,
          finish(code) {
            clearTimeout(timer);
            inflight = null;
            resolve(code);
          },
        };
        const message = { kind: "arcade-pet-sync", packet, request };
        if (relay && !relay.closed) relay.postMessage(message, origin());
        else peer.postMessage(message);
      });
    }
    async function send(packet, keepalive = false) {
      if ((relay && !relay.closed) || peer) return sendViaRelay(packet);
      const response = await fetch(origin() + "/sync", {
        method: "POST",
        mode: "cors",
        credentials: "omit",
        redirect: "error",
        keepalive,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(packet),
        signal: AbortSignal.timeout(4500),
      });
      return response.status;
    }
    // Prepare the single-revision permission while the page is alive. Page teardown cannot await WebCrypto.
    async function prepareClose(current, state) {
      if (!state.pay.pauseOnClose || state.rosterClock || state.status !== "running") return;
      const revision = state.deskRevision ?? 0;
      const packet = await closeTicket(current, region.code, revision);
      if (link !== current) return;
      prepared = { id: current.id, port: current.port, revision, packet };
      try {
        localStorage.setItem(closeKey, JSON.stringify(prepared));
      } catch {}
    }
    function closing(state, at, paused) {
      const revision = state.deskRevision ?? 0;
      let saved = prepared;
      try {
        const shared = JSON.parse(localStorage.getItem(closeKey));
        if (shared?.revision === revision) saved = shared;
      } catch {}
      const activeId =
        link?.id ||
        (() => {
          try {
            return JSON.parse(marker())?.id;
          } catch {
            return null;
          }
        })();
      if (
        !saved ||
        saved.id !== activeId ||
        saved.revision !== revision ||
        !Number.isInteger(saved.port) ||
        saved.port < 1024 ||
        saved.port > 65535
      ) {
        if (link)
          void seal(link, region.code, paused)
            .then((packet) => send(packet, true))
            .catch(() => {});
        return;
      }
      const local = "http://127.0.0.1:" + saved.port,
        body = { packet: saved.packet, at };
      if (relay && !relay.closed) relay.postMessage({ kind: "arcade-pet-close", ...body }, local);
      if (peer) peer.postMessage({ kind: "arcade-pet-close", ...body });
      void fetch(local + "/pause-on-close", {
        method: "POST",
        mode: "cors",
        credentials: "omit",
        redirect: "error",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify(body),
        keepalive: true,
      }).catch(() => {});
    }
    async function flush(force = false) {
      if (!link) return;
      if (busy) {
        queued = true;
        return;
      }
      const current = link,
        state = ledger(),
        signature = current.id + "/" + (state.deskRevision ?? 0);
      if (!force && signature === sent) return;
      busy = true;
      try {
        await prepareClose(current, state);
        const packet = enrollment
          ? await seal(enrollment, region.code, state, current.key)
          : await seal(current, region.code, state);
        if (link !== current) return;
        let code = await send(packet);
        // A successful enrollment can lose its response. Prove the new session key on retry.
        if (code === 403 && enrollment && link === current)
          code = await send(await seal(current, region.code, state));
        if (link !== current) return;
        if (code === 204 || code === 202) {
          sent = signature;
          if (consent) {
            const saved = {
              id: current.id,
              port: current.port,
              region: region.code,
              key: await importKey(current.key),
            };
            if (link !== current) return;
            try {
              await browserSubscription("readwrite", (store) => store.put(saved, "active"));
              browserTemporary = false;
            } catch {
              browserTemporary = true;
            }
            if (link !== current) return;
            signal(saved);
            link = saved;
            enrollment = null;
            consent = false;
          }
          message(code === 202 || browserTemporary ? ui.temporary : ui.saved);
        } else message(code === 423 ? ui.locked : code === 403 || code === 409 ? ui.expired : ui.offline);
      } catch {
        if (link === current) message(ui.offline);
      } finally {
        busy = false;
        if (queued) {
          queued = false;
          void flush();
        }
      }
    }
    connect.addEventListener("click", () => {
      if (codeField.value.trim()) {
        invite = parse(codeField.value.trim());
        if (!invite) {
          message(ui.invalid);
          return;
        }
        codeField.value = "";
      }
      if (invite) {
        ++readVersion;
        enrollment = invite.oneTime ? invite : null;
        link = enrollment ? { port: invite.port, id: invite.id, key: newSessionKey() } : invite;
        invite = null;
        consent = true;
        relay = null;
        watch();
        sent = "";
      }
      if (link) {
        message(ui.waiting);
        void flush(true);
      }
    });
    relayButton.addEventListener("click", () => {
      const params = new URLSearchParams({ site: location.origin, lang: region.code });
      sent = "";
      message(ui.waiting);
      sharedWith = null;
      relay = window.open(origin() + "/link#" + params, "payroll-cat-" + link.id, "popup,width=380,height=230");
      if (!relay) message(ui.popup);
    });
    window.addEventListener("message", (event) => {
      if (
        !link ||
        event.origin !== origin() ||
        !event.source ||
        (relay && !relay.closed && event.source !== relay)
      )
        return;
      if (event.data?.kind === "arcade-pet-ready") {
        const first =
          relay !== event.source || !sent || (lastStatus !== ui.saved && lastStatus !== ui.temporary);
        relay = event.source;
        shareRelay(event.data.instance);
        if (first) void flush(true);
      } else if (
        event.source === relay &&
        event.data?.kind === "arcade-pet-result" &&
        inflight &&
        event.data.request === inflight.request
      ) {
        inflight.finish(event.data.code);
      }
    });
    $("desktop-forget").addEventListener("click", async () => {
      ++readVersion;
      if (relay && !relay.closed) relay.close();
      link = invite = enrollment = relay = null;
      detach();
      prepared = null;
      try {
        localStorage.removeItem(closeKey);
      } catch {}
      sent = "";
      consent = false;
      try {
        await browserSubscription("readwrite", (store) => store.delete("active"));
      } catch {
        /* No durable subscription in a storage-disabled browser. */
      }
      signal(null);
      message("");
    });
    // A new pairing in another tab replaces the previous browser subscription.
    window.addEventListener("storage", (event) => {
      if (event.key !== storageKey && event.key !== null) return;
      link = enrollment = null;
      detach();
      relay = null;
      sent = "";
      consent = false;
      lastStatus = "";
      refresh();
      void restoreLink();
    });
    window.addEventListener("hashchange", fromHash);
    window.addEventListener("pageshow", watch);
    codeField.addEventListener("input", refresh);
    $("desktop-pet").addEventListener("click", open);
    fromHash();
    refresh();
    void restoreLink();
    // On wake or reopening the app, an unsent edit is retried without ticking across the network.
    setInterval(() => {
      if (!sent || (link && sent !== link.id + "/" + (ledger().deskRevision ?? 0))) void flush();
    }, 15000);
    return {
      closing,
      detach,
      changed() {
        void flush();
      },
    };
  }
  return { mount, parse, seal, closeTicket, newSessionKey };
})();
if (typeof module !== "undefined" && module.exports) module.exports = DesktopPetLink;
