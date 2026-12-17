(() => {
  "use strict";
  const d = ArcadeBackupData, copy = backupCopy(activeRegion.code);
  const $ = name => document.getElementById("backup-" + name);
  const dialog = $("dialog"), message = $("message"), signal = "payroll-arcade.cloud-signal.v1";
  const lock = fn => navigator.locks.request("payroll-arcade.cloud.v1", fn);
  const api = location.hostname === "payroll-arcade-hk.spicy-dog-4235.chatgpt.site"
    ? "https://payroll-arcade.pages.dev/api/backup" : "/api/backup";
  // The assets-only Worker and its preview URLs have no Pages Functions or D1.
  const staticWorker = /^(?:[a-z0-9-]+-)?payroll-arcade\.[a-z0-9-]+\.workers\.dev$/.test(location.hostname);
  const available = !staticWorker && location.protocol !== "file:" && window.isSecureContext && Boolean(crypto.subtle && navigator.locks && window.indexedDB);
  const date = new Intl.DateTimeFormat(activeRegion.code, { dateStyle:"medium", timeStyle:"medium" });
  let link, previous, screen = "home", candidate, versions = [], confirmAction, note = "", state = "", timer, retryDelay = 2000;
  let busy = false, syncing = false, dirty = false, closingForRestore = false, epoch = 0;
  const stamp = value => date.format(new Date(value));
  function broadcast(type) {
    try { localStorage.setItem(signal, JSON.stringify({type,id:crypto.randomUUID()})); } catch {}
  }
  function paint() {
    const enabled = Boolean(link);
    $("open").textContent = copy.title;
    $("state").textContent = enabled ? copy.on : copy.off;
    $("time").textContent = enabled ? (link.savedAt ? copy.latest + " · " + stamp(link.savedAt) : copy.never) : "";
    if (state !== "localError") document.getElementById("privacy").lastElementChild.textContent = enabled ? copy.privacyOn : copy.privacyOff;
    for (const name of ["home","enter","list","create","confirm","unavailable"]) $(name).hidden = name !== screen;
    for (const name of ["setup","import"]) $(name).hidden = enabled;
    for (const name of ["history","retry","stop","remove"]) $(name).hidden = !enabled;
    $("undo").hidden = !previous;
    $("local").hidden = !link || (link.head === versions[0]?.id && !link.conflict);
    $("back").hidden = ["home","unavailable"].includes(screen);
    $("enable").disabled = !$("kept").checked;
    message.textContent = (note && copy[note]) || (enabled && copy[link.conflict || state]) || "";
    if (busy) dialog.setAttribute("aria-busy","true"); else dialog.removeAttribute("aria-busy");
  }
  function go(next) { screen = next; note = ""; paint(); }
  function resetForm() {
    epoch++; candidate = null; versions = []; confirmAction = null;
    $("typed").value = ""; $("new-code").value = ""; $("kept").checked = false;
    go(available ? "home" : "unavailable");
  }
  async function reloadLink() {
    link = await d.getLink(); previous = Boolean(await d.getUndo()); paint();
  }
  async function request(active, method = "GET", extra = {}) {
    const headers = { Authorization:"Bearer " + active.auth };
    const options = { method, headers, cache:"no-store", credentials:"omit", referrerPolicy:"no-referrer", redirect:"error", signal:AbortSignal.timeout(18000) };
    if (extra.item) { headers["Content-Type"] = "application/json"; options.body = JSON.stringify(extra.item); }
    if (method === "DELETE") headers["If-Match"] = '"' + extra.head + '"';
    let response;
    try { response = await fetch(api + (extra.version ? "?version=" + encodeURIComponent(extra.version) : ""), options); }
    catch { throw new Error("offline"); }
    if (!response.ok) throw new Error(({404:"missing",409:"conflict",410:"gone",429:"retryLater"})[response.status] || "error");
    return response.status === 204 ? null : response.json();
  }

  function schedule(delay = 950) {
    if (!link || link.conflict || closingForRestore) return;
    clearTimeout(timer);
    timer = setTimeout(sync, delay);
  }
  function changed() {
    if (!link || closingForRestore) return;
    dirty = true; state = "queued"; paint(); schedule();
  }
  async function sync() {
    if (!available || closingForRestore || syncing) return;
    syncing = true; dirty = false;
    let retry = false;
    try {
      await lock(async () => {
        link = await d.getLink();
        if (!link || link.conflict) { paint(); return; }
        // Persist an exact encrypted request before sending. A lost response can safely be retried.
        let pending = link.outbox;
        if (!pending) {
          const data = await d.snapshot(), digest = await d.digest(data);
          if (digest === link.digest) { state = "synced"; return; }
          pending = { item:await d.seal(data,link), digest };
          link.outbox = pending;
          await d.putLink(link);
        }
        if (!navigator.onLine) { state = "offline"; return; }
        state = "saving"; paint();
        try {
          const ack = await request(link,"POST",{item:pending.item});
          if (ack.id !== pending.item.id || !Number.isFinite(ack.created)) throw new Error("error");
          link.head = ack.id; link.savedAt = ack.created; link.digest = pending.digest;
          delete link.outbox; await d.putLink(link);
          broadcast("saved"); state = "synced"; retryDelay = 2000;
          // A previously queued update can be older than the current browser state.
          dirty = true;
        } catch (error) {
          if (["conflict","gone"].includes(error.message)) {
            link.conflict = error.message; await d.putLink(link); broadcast("saved");
          } else {
            state = error.message === "offline" ? "offline" : "error";
            if (error.message === "retryLater") retryDelay = 3600000;
            retry = true;
          }
        }
      });
    } catch (error) { state = error.message === "size" ? "full" : "localError"; }
    finally {
      syncing = false; paint();
      if (retry) { schedule(retryDelay); retryDelay = Math.min(60000,retryDelay * 2); }
      else if (dirty) schedule();
    }
  }
  async function showList(active) {
    const id = epoch;
    const result = await request(active);
    if (epoch !== id || !dialog.open) return;
    if (!Array.isArray(result.versions) || !result.versions.length) throw new Error("missing");
    candidate = active; versions = result.versions;
    $("versions").replaceChildren(...versions.map((v,i) => {
      const o = document.createElement("option");
      o.value = v.id; o.textContent = stamp(v.created) + (i === 0 ? " · " + copy.current : ""); return o;
    }));
    $("typed").value = "";
    go("list");
  }
  function ask(key,button,fn) {
    $("confirm-msg").textContent = copy[key]; $("yes").textContent = copy[button]; confirmAction = fn; go("confirm");
    $("yes").focus();
  }
  function ledgerLocks(fn, i = 0) {
    return i === d.shiftKeys.length ? fn() : navigator.locks.request(d.shiftKeys[i], () => ledgerLocks(fn,i+1));
  }
  function refreshPage() {
    window.arcadeRestoring = true; closingForRestore = true; clearTimeout(timer);
    const url = new URL(location.href);
    url.searchParams.delete("region"); url.searchParams.delete("scene"); url.hash = "backup";
    history.replaceState(null,"",url); location.reload();
  }
  async function restoreChoice() {
    const active = candidate, chosen = $("versions").value, head = versions[0].id;
    if (!chosen || !active) throw new Error("invalid");
    const item = await request(active,"GET",{version:chosen});
    if (item.id !== chosen) throw new Error("invalid");
    let data;
    try { data = await d.open(item,active); } catch { throw new Error("invalid"); }
    const digest = await d.digest(data);
    await lock(async () => {
      const listed = await request(active);
      if (listed.versions[0].id !== head) throw new Error("conflict");
      const old = await d.getLink();
      if ((old?.auth ?? null) !== (link?.auth ?? null)) throw new Error("conflict");
      const next = { key:active.key,auth:active.auth,head,digest:chosen === head ? digest : null,savedAt:item.created };
      await ledgerLocks(() => d.restore(data,next));
      broadcast("restore"); refreshPage();
    });
  }
  function action(name, fn) {
    $(name).addEventListener("click", async () => {
      if (busy) return;
      busy = true; note = ""; paint();
      try { await fn(); }
      catch (e) {
        note = ["invalid","offline","missing","conflict","gone","error","localError"].includes(e.message) ? e.message : "error";
        if (screen === "confirm") screen = "home";
      }
      finally { busy = false; paint(); }
    });
  }
  for (const e of dialog.querySelectorAll("[data-bcopy]")) e.textContent = copy[e.dataset.bcopy];
  if (staticWorker) {
    dialog.querySelector('[data-bcopy="intro"]').hidden = true;
    $("unavailable").querySelector("p").textContent = copy.staticSite;
    $("unavailable").querySelector("a").textContent = copy.openMain;
  }
  $("close").setAttribute("aria-label",copy.close);
  function openDialog() {
    if (!dialog.open) { resetForm(); dialog.showModal(); }
    if (available) reloadLink().catch(() => { state = note = "localError"; paint(); });
  }
  $("open").addEventListener("click",openDialog);
  $("settings-open").textContent = copy.title;
  $("settings-open").addEventListener("click",openDialog);
  dialog.addEventListener("close", () => {
    resetForm();
    if (location.hash === "#backup") history.replaceState(null,"",location.pathname + location.search);
  });
  window.addEventListener("hashchange", () => { if (location.hash === "#backup") openDialog(); });
  action("setup", () => { $("new-code").value = d.newCode(); go("create"); });
  $("kept").addEventListener("change",paint);
  action("copy", async () => {
    try { await navigator.clipboard.writeText($("new-code").value); note = "copied"; }
    catch { $("new-code").focus(); $("new-code").select(); note = "copyFail"; }
  });
  action("enable", async () => {
    if (!$("kept").checked) return;
    const active = await d.keys($("new-code").value);
    await lock(async () => {
      if (await d.getLink()) throw new Error("conflict");
      await d.putLink(active); link = active; broadcast("saved");
    });
    resetForm(); changed(); await sync();
  });
  action("import", () => { go("enter"); $("typed").focus(); });
  action("find", async () => {
    let active;
    try { active = await d.keys($("typed").value); } catch { throw new Error("invalid"); }
    await showList(active);
  });
  action("history", () => showList(link));
  action("apply", () => ask("replace","approved",restoreChoice));
  action("yes", async () => { if (confirmAction) await confirmAction(); });
  action("local", () => ask("localConfirm","local", async () => {
    await lock(async () => {
      const actual = await d.getLink();
      if (!actual || actual.auth !== candidate.auth) throw new Error("conflict");
      actual.head = versions[0].id; actual.digest = null; delete actual.outbox; delete actual.conflict;
      await d.putLink(actual); link = actual;
    });
    resetForm(); await sync();
  }));
  action("back", resetForm);
  action("retry", async () => { retryDelay = 2000; if (link?.conflict) { await showList(link); } else await sync(); });
  action("stop", async () => {
    await lock(async () => { await d.putLink(null); link = null; });
    clearTimeout(timer); broadcast("saved"); resetForm(); note = "disconnected";
  });
  action("remove", async () => {
    const active = link, remote = await request(active), head = remote.versions[0].id;
    ask("deleteConfirm","yesDelete",async () => {
      await lock(async () => {
        const actual = await d.getLink();
        if (!actual || active.auth !== actual.auth) throw new Error("conflict");
        await request(active,"DELETE",{head}); await d.putLink(null); link = null;
      });
      broadcast("saved"); resetForm();
    });
  });
  action("undo", () => ask("undoConfirm","approved",async () => {
    await lock(async () => {
      const before = await d.getUndo(); if (!before) throw new Error("missing");
      await ledgerLocks(() => d.restore(before,null)); broadcast("restore"); refreshPage();
    });
  }));
  if (available) {
    for (const region of d.regions) ArcadeRewards.subscribe(region,changed);
    window.addEventListener("arcade-save", e => { if (d.tracked(e.detail)) changed(); });
    window.addEventListener("storage", e => {
      if (e.key === signal) {
        let type; try { type = JSON.parse(e.newValue).type; } catch { return; }
        if (type === "restore") { refreshPage(); return; }
        reloadLink().then(() => schedule()).catch(() => {});
      } else if (d.tracked(e.key)) changed();
    });
    window.addEventListener("online", () => schedule(0));
    window.addEventListener("offline", () => { if (link) { state = "offline"; paint(); } });
    window.addEventListener("pageshow", () => schedule());
    document.addEventListener("visibilitychange", () => { if (!document.hidden) schedule(); else if (dirty && link) void sync(); });
    lock(async () => {
      if (await ledgerLocks(() => d.recoverJournal())) { broadcast("restore"); refreshPage(); return; }
      await reloadLink(); schedule(0);
    }).catch(() => { state = note = "localError"; paint(); });
  }
  resetForm();
  if (location.hash === "#backup") openDialog();
})();
