/* Game points use the lifetime earnings counter. Only the virtual inventory is writable here. */
const ArcadeRewards = (() => {
  "use strict";
  const dbName = "payroll-arcade.rewards";
  const storeName = "bags";
  const changeKey = "payroll-arcade.rewards.changed";
  const listeners = new Set();
  let listening = false, channel = null;

  function wholePoints(total) {
    if (!Number.isFinite(total) || total <= 0) return 0;
    // Tolerate floating point noise where a completed hour or shift lands on a whole unit.
    const tolerance = Math.min(1e-7, Math.max(1, total) * Number.EPSILON * 4);
    return Math.min(Number.MAX_SAFE_INTEGER, Math.floor(total + tolerance));
  }

  const validId = id => typeof id === "string" && /^[a-z][a-z0-9-]{0,63}$/.test(id);
  function itemId(goal) {
    if (!goal || !Number.isSafeInteger(goal.value) || goal.value < 1) throw new Error("Invalid item cost");
    const id = goal.id ?? "tier-" + goal.value;
    if (!validId(id)) throw new Error("Invalid item ID");
    return id;
  }

  function view(total, bag = {}) {
    if (Object.prototype.toString.call(bag) !== "[object Object]") throw new Error("Invalid reward inventory");
    let spent = 0, quantity = 0;
    const counts = Object.create(null), tried = Object.create(null);
    for (const [id, line] of Object.entries(bag)) {
      if (!validId(id) || !line || !Number.isSafeInteger(line.count) || line.count < 1 ||
          !Number.isSafeInteger(line.spent) || line.spent < line.count) throw new Error("Invalid inventory item");
      const used = line.used ?? 0;
      if (!Number.isSafeInteger(used) || used < 0 || used > line.count ||
          (line.played !== undefined && typeof line.played !== "boolean")) throw new Error("Invalid item use");
      counts[id] = line.count - used;
      tried[id] = used > 0 || line.played === true;
      spent += line.spent;
      quantity += counts[id];
    }
    if (!Number.isSafeInteger(spent)) throw new Error("Inventory total out of range");
    const earned = wholePoints(total);
    return { earned, spent, available: Math.max(0, earned - spent), quantity, counts, tried };
  }

  function openDatabase() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === "undefined") throw new Error("Inventory storage unavailable");
      const request = indexedDB.open(dbName, 1);
      let blocked = false;
      request.onupgradeneeded = () => request.result.createObjectStore(storeName);
      request.onblocked = () => { blocked = true; reject(new Error("Inventory storage busy")); };
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        if (blocked) request.result.close();
        else resolve(request.result);
      };
    });
  }

  async function access(regionCode, demo, update, receipts = false) {
    if (typeof regionCode !== "string" || !/^[a-z]{2}-[A-Z]{2}$/.test(regionCode) || typeof demo !== "boolean") {
      throw new Error("Invalid reward profile");
    }
    const key = [regionCode, demo ? "demo" : "personal"];
    if (receipts) key.push("treats");
    const db = await openDatabase();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, update ? "readwrite" : "readonly");
        const store = tx.objectStore(storeName);
        let result, failure;
        tx.oncomplete = () => resolve(result);
        tx.onabort = () => reject(failure || tx.error || new Error("Inventory transaction aborted"));
        const request = store.get(key);
        request.onsuccess = () => {
          try {
            const saved = request.result === undefined ? (receipts ? [] : {}) : request.result;
            if (receipts) {
              if (!Array.isArray(saved) || !saved.every(validReceipt)) throw new Error("Invalid receipts");
            } else view(0, saved);
            if (update) {
              // No awaits between get and put: another tab cannot take the same points.
              result = update(saved, store);
              if (result.status === "ok") store.put(receipts ? result.receipts : result.bag, key);
            } else result = saved;
          } catch (error) {
            failure = error;
            tx.abort();
          }
        };
      });
    } finally { db.close(); }
  }

  const load = (regionCode, demo) => access(regionCode, demo);

  function addOne(prior = { count: 0, spent: 0 }, cost) {
    return { ...prior, count: prior.count + 1, spent: prior.spent + cost };
  }

  async function redeem(regionCode, demo, goal, readTotal) {
    const id = itemId(goal);
    const cost = goal.value;
    const result = await access(regionCode, demo, bag => {
      const total = readTotal();
      if (!Number.isFinite(total) || total < 0) return { status: "profile-changed", bag };
      const wallet = view(total, bag);
      if (wallet.earned < cost) return { status: "locked", bag };
      if (wallet.available < cost) return { status: "insufficient", bag };
      const line = addOne(Object.hasOwn(bag, id) ? bag[id] : undefined, cost);
      return { status: "ok", bag: { ...bag, [id]: line } };
    });
    if (result.status === "ok") publish({ regionCode, demo });
    return result;
  }

  // The offer describes the item the player actually saw. Compare it inside the
  // write transaction, even if there are enough points left for a second order.
  function feed(regionCode, demo, goal, action, displayed, readTotal, logUse) {
    return use(regionCode, demo, goal, action, readTotal, { displayed }, logUse);
  }

  async function use(regionCode, demo, goal, action, readTotal, offer, logUse) {
    const id = itemId(goal);
    if (!["sip", "snack", "play"].includes(action)) throw new Error("Unknown item action");
    const result = await access(regionCode, demo, (bag, store) => {
      const total = readTotal();
      if (!Number.isFinite(total) || total < 0) return { status: "profile-changed", bag };
      let line = Object.hasOwn(bag, id) ? bag[id] : undefined;
      if (offer && ["count", "spent", "used", "played"].some(key => line?.[key] !== offer.displayed?.[key])) {
        return { status: "changed", bag };
      }
      if (!line || line.count <= (line.used ?? 0)) {
        if (!offer) return { status: "empty", bag };
        if (view(total, bag).available < goal.value) return { status: "insufficient", bag };
        line = addOne(line, goal.value);
      }
      // count and spent always describe the original redemptions, including old saves.
      const next = action === "play" ? { ...line, played: true } : { ...line, used: (line.used ?? 0) + 1 };
      // The pre-use bag inside this transaction also settles simultaneous first uses across tabs.
      const firstUse = !Object.values(bag).some(item => action === "play" ? item.played : item.used > 0);
      // Commit the interaction in the very same transaction as consuming or using the item.
      logUse?.(store);
      return { status: "ok", bag: { ...bag, [id]: next }, firstUse };
    });
    if (result.status === "ok") publish({ regionCode, demo });
    return result;
  }

  function validReceipt(entry) {
    return entry && typeof entry.id === "string" && /^[a-z0-9-]{1,64}$/.test(entry.id) &&
      validId(entry.item) && Number.isSafeInteger(entry.cents) && entry.cents > 0 && entry.cents <= 99999999;
  }
  const loadTreats = (regionCode, demo) => access(regionCode, demo, null, true);
  async function recordTreat(regionCode, demo, entry, readTotal) {
    if (!validReceipt(entry)) throw new Error("Invalid treat");
    const result = await access(regionCode, demo, receipts => {
      if (!Number.isFinite(readTotal())) return { status: "profile-changed", receipts };
      if (receipts.some(row => row.id === entry.id)) return { status: "recorded", receipts };
      return { status: "ok", receipts: [...receipts, entry] };
    }, true);
    if (result.status === "ok") publish({ regionCode, demo, receipts: true });
    return result;
  }
  async function undoTreat(regionCode, demo, id, readTotal) {
    const result = await access(regionCode, demo, receipts => Number.isFinite(readTotal())
      ? { status: "ok", receipts: receipts.filter(row => row.id !== id) }
      : { status: "profile-changed", receipts }, true);
    if (result.status === "ok") publish({ regionCode, demo, receipts: true });
    return result;
  }

  function notify(change) {
    if (!change || typeof change.demo !== "boolean") return;
    for (const { regionCode, callback } of listeners) {
      if (regionCode === change.regionCode) {
        try { callback(change.demo, change.receipts === true); } catch (error) { console.error(error); }
      }
    }
  }
  function startListening() {
    if (listening || typeof window === "undefined") return;
    listening = true;
    try {
      channel = new window.BroadcastChannel(changeKey);
      channel.onmessage = event => notify(event.data);
    } catch { /* Storage events can also carry an invalidation signal. */ }
    window.addEventListener("storage", event => {
      if (event.key !== changeKey || !event.newValue) return;
      try { notify(JSON.parse(event.newValue)); } catch { /* Ignore unrelated or old messages. */ }
    });
  }
  function publish(change) {
    notify(change);
    if (typeof window === "undefined") return;
    startListening();
    try {
      if (channel) { channel.postMessage(change); return; }
      window.localStorage.setItem(changeKey, JSON.stringify({ ...change, nonce: Math.random() }));
    } catch { /* The committed inventory remains readable when the shop next opens. */ }
  }
  function subscribe(regionCode, callback) {
    startListening();
    const listener = { regionCode, callback };
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  return { openDatabase, validReceipt, wholePoints, itemId, view, load, redeem, use, feed, loadTreats, recordTreat, undoTreat, subscribe };
})();
if (typeof module !== "undefined" && module.exports) module.exports = ArcadeRewards;
