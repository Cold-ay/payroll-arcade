const ArcadeBackupData = (() => {
  "use strict";
  const regions = ["zh-HK", "zh-MO", "zh-TW", "en-US"];
  const base = "payroll-arcade.";
  const config = "cloud-backup-link.v1", undo = "before-cloud-restore.v1", journal = "cloud-restore-journal.v1";
  const shiftKeys = regions.map(code => base + "shift.v1" + (code === "zh-HK" ? "" : "." + code));
  const leaveKeys = shiftKeys.map(key => key.replace(".shift.", ".leave."));
  const prefs = [base + "region.v1", ...regions.map(code => base + "scene.v1." + code)];
  const toggles = [base + "sound.v1", base + "cat-motion.v1"];
  const price = /^payroll-arcade\.treat-price\.v1\.(zh-HK|zh-MO|zh-TW|en-US)\.(demo|personal)\.[a-z][a-z0-9-]{0,63}$/;
  const toy = base + "pier-toy.v1";
  const tracked = key => key === toy || shiftKeys.includes(key) || leaveKeys.includes(key) || prefs.includes(key) || toggles.includes(key) || price.test(key);
  const bagKeys = regions.flatMap(r => ["demo", "personal"].flatMap(m => [[r,m],[r,m,"treats"]]));
  const encoder = new TextEncoder(), decoder = new TextDecoder("utf-8", { fatal: true });
  const fail = () => { throw new Error("invalid"); };

  function checkValue(key, value) {
    if (!tracked(key) || typeof value !== "string") fail();
    if (key === toy && value !== "submarine") fail();
    if (shiftKeys.includes(key)) {
      const shift = JSON.parse(value);
      if (!Payroll.valid(shift)) fail();
      // The transport revision and shift interaction reference are device-local.
      delete shift.deskRevision;
      delete shift.activityId;
      return JSON.stringify(shift);
    }
    if (leaveKeys.includes(key)) {
      const p = JSON.parse(value);
      if (!p || !Number.isFinite(p.duration) || p.duration < 0 || !["hours","days"].includes(p.unit) ||
        !["partial","paid","unpaid"].includes(p.kind) || (p.kind === "partial" &&
        (!Number.isFinite(p.percent) || p.percent < 0 || p.percent > 100))) fail();
    } else if (prefs.includes(key) && !regions.includes(value)) fail();
    else if (toggles.includes(key) && !["on","off"].includes(value)) fail();
    else if (price.test(key) && !(Number(value) >= .01 && Number(value) <= 999999.99)) fail();
    return value;
  }
  function localKeys() {
    return Object.keys(localStorage).filter(tracked).sort();
  }
  function checkBag(key, value) {
    if (key.length === 3) {
      if (!Array.isArray(value) || !value.every(ArcadeRewards.validReceipt)) fail();
    } else ArcadeRewards.view(0, value);
  }
  function validate(data) {
    if (!data || data.format !== 1 || !Array.isArray(data.settings) || !Array.isArray(data.bags)) fail();
    const settings = new Set(), bags = new Set();
    for (const row of data.settings) {
      if (!Array.isArray(row) || row.length !== 2 || settings.has(row[0])) fail();
      checkValue(row[0],row[1]); settings.add(row[0]);
    }
    for (const row of data.bags) {
      if (!Array.isArray(row) || row.length !== 2 || !Number.isInteger(row[0]) || !bagKeys[row[0]] || bags.has(row[0])) fail();
      checkBag(bagKeys[row[0]],row[1]); bags.add(row[0]);
    }
    return data;
  }
  async function transaction(mode, action) {
    const db = await ArcadeRewards.openDatabase();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction("bags", mode), store = tx.objectStore("bags");
        let result, rollback, failure;
        const abort = error => { failure = error; tx.abort(); };
        tx.oncomplete = () => resolve(result);
        tx.onabort = () => {
          try { rollback?.(); } finally { reject(failure || tx.error || new Error("storage")); }
        };
        try { action(store, x => { result = x; }, fn => { rollback = fn; }, abort); }
        catch (error) { abort(error); }
      });
    } finally { db.close(); }
  }
  function readOne(key) {
    return transaction("readonly", (store, done) => {
      const req = store.get(key); req.onsuccess = () => done(req.result ?? null);
    });
  }
  const getLink = () => readOne(config);
  const putLink = link => transaction("readwrite", store => { if (link) store.put(link,config); else store.delete(config); });
  function capture(store, done, abort) {
    const rows = new Array(bagKeys.length);
    let left = rows.length;
    for (const [i, key] of bagKeys.entries()) {
      const read = store.get(key);
      read.onsuccess = () => {
        try {
          if (read.result !== undefined) { checkBag(key,read.result); rows[i] = [i,read.result]; }
          if (!--left) done({ format: 1, settings: localKeys().map(k => [k,checkValue(k,localStorage.getItem(k))]), bags: rows.filter(Boolean) });
        } catch (error) { abort(error); }
      };
    }
  }
  const snapshot = () => transaction("readonly", (store,done,_,abort) => capture(store,done,abort));
  function putLocal(rows) {
    const target = new Map(rows);
    for (const k of localKeys()) if (!target.has(k)) localStorage.removeItem(k);
    for (const [k,v] of target) localStorage.setItem(k,v);
  }
  // If the browser died between a localStorage write and the IndexedDB commit, recover the old pair.
  async function recoverJournal() {
    const old = await readOne(journal);
    if (!old) return false;
    await transaction("readwrite", store => { putLocal(old); store.delete(journal); });
    return true;
  }
  // Keep a local undo snapshot in the same transaction as the bags and the new backup link.
  async function restore(data, link) {
    validate(data);
    await transaction("readwrite", store => {
      store.put(localKeys().map(k => [k,localStorage.getItem(k)]),journal);
    });
    const write = () => transaction("readwrite", (store,done,onRollback,abort) => {
      capture(store, before => {
        try {
          const raw = new Map(localKeys().map(k => [k, localStorage.getItem(k)]));
          const next = new Map(data.settings);
          onRollback(() => putLocal(raw));
          store.delete(journal);
          store.put(before,undo);
          for (const key of bagKeys) store.delete(key);
          for (const [i,value] of data.bags) store.put(value,bagKeys[i]);
          if (link) store.put(link,config); else store.delete(config);
          for (const k of raw.keys()) if (!next.has(k)) localStorage.removeItem(k);
          for (let [k,v] of next) {
            if (shiftKeys.includes(k)) {
              const rev = JSON.parse(raw.get(k) ?? "null")?.deskRevision ?? 0;
              const { activityId, ...shift } = JSON.parse(v);
              v = JSON.stringify({ ...shift, deskRevision: rev + 1 });
            }
            localStorage.setItem(k,v);
          }
          done(true);
        } catch (error) { abort(error); }
      },abort);
    });
    try { return await write(); }
    catch (error) { await recoverJournal(); throw error; }
  }
  function base64(bytes) {
    let str = "";
    for (let i = 0; i < bytes.length; i += 8192) str += String.fromCharCode(...bytes.subarray(i,i + 8192));
    return btoa(str).replaceAll("+","-").replaceAll("/","_").replace(/=+$/, "");
  }
  function unbase64(str) {
    if (typeof str !== "string" || !/^[A-Za-z0-9_-]+$/.test(str)) fail();
    return Uint8Array.from(atob(str.replaceAll("-","+").replaceAll("_","/")), c => c.charCodeAt(0));
  }
  const newCode = () => "PA1." + base64(crypto.getRandomValues(new Uint8Array(32)));
  async function keys(code) {
    code = code.trim();
    if (!/^PA1\.[A-Za-z0-9_-]{43}$/.test(code)) fail();
    const seed = unbase64(code.slice(4));
    if (base64(seed) !== code.slice(4)) fail();
    const root = await crypto.subtle.importKey("raw",seed,"HKDF",false,["deriveBits","deriveKey"]);
    const params = name => ({ name:"HKDF", hash:"SHA-256", salt:encoder.encode("Payroll Arcade backup v1"), info:encoder.encode(name) });
    const key = await crypto.subtle.deriveKey(params("snapshot encryption"),root,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
    const auth = base64(new Uint8Array(await crypto.subtle.deriveBits(params("vault access"),root,256)));
    return { key, auth, head:null, digest:null, savedAt:null };
  }
  const digest = async data => base64(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(JSON.stringify(data)))));
  function cipher(iv,id) { return { name:"AES-GCM", iv, additionalData:encoder.encode("Payroll Arcade v1/" + id) }; }
  async function seal(data,link) {
    const id = crypto.randomUUID(), iv = crypto.getRandomValues(new Uint8Array(12));
    const bytes = encoder.encode(JSON.stringify(data));
    if (bytes.length > 590000) throw new Error("size");
    const encrypted = await crypto.subtle.encrypt(cipher(iv,id),link.key,bytes);
    return { id, parent:link.head, iv:base64(iv), data:base64(new Uint8Array(encrypted)) };
  }
  async function open(item,link) {
    const bytes = await crypto.subtle.decrypt(cipher(unbase64(item.iv),item.id),link.key,unbase64(item.data));
    return validate(JSON.parse(decoder.decode(bytes)));
  }
  return { tracked, regions, shiftKeys, snapshot, validate, restore, recoverJournal, getUndo:() => readOne(undo), getLink, putLink,
    newCode, keys, seal, open, digest };
})();
