/* Local summaries. Payroll owns the clock, the inventory owns item use, and the notebook owns stamps. */
const ArcadeShiftActivity = (() => {
  "use strict";
  const payroll = typeof Payroll === "undefined" ? require("./payroll.js") : Payroll;
  const cities = ["zh-HK", "zh-MO", "zh-TW", "en-US"];
  const counts = ["feeds", "plays", "reels"];
  const token = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), n => n.toString(16).padStart(2, "0")).join("");
  const validId = id => typeof id === "string" && /^(?:[a-f0-9]{16}|v1-\d+)(?:\/\d{4}-\d\d-\d\d)?$/.test(id);
  // A v1 ledger stays byte-for-byte intact until the next real clock change.
  const root = state => validId(state.activityId) ? state.activityId : "v1-" + (state.deskRevision || 0);

  function phase(state, now) {
    const view = payroll.snapshot(state, now);
    if (state.rosterClock) {
      return { id: root(state) + "/" + view.key, day: view.key, active: view.payStatus === "work",
        ended: view.payStatus === "after" };
    }
    return { id: root(state), active: state.status === "running" && !view.due,
      ended: state.status === "finished" && validId(state.activityId) };
  }

  function identify(before, next, now) {
    // Editing pay on an already finished legacy shift is not a clock-out.
    if (before?.status === "finished" && next.status === "finished") return next;
    const fresh = !before || before.demo !== next.demo || (!before.rosterClock && next.rosterClock) ||
      (before.status === "finished" && next.status === "running");
    // Switching off the roster carries the current shift into the paused manual clock.
    let activityId = fresh ? token() : root(before);
    if (before?.rosterClock && !next.rosterClock) {
      const prior = phase(before, now);
      activityId = prior.active ? prior.id : token();
    }
    return { ...next, activityId };
  }

  const empty = id => ({ id, completed: false, feeds: 0, plays: 0, reels: 0, cities: [], newStamps: [], seen: {} });
  const stamp = value => typeof value === "string" && /^(zh-HK|zh-MO|zh-TW|en-US)\.(fish|mouse|boot)$/.test(value);
  const counter = n => Number.isSafeInteger(n) && n >= 0;
  function valid(row, completed) {
    return row === null || Boolean(row && validId(row.id) && row.completed === completed &&
      (row.hadDrink === undefined || typeof row.hadDrink === "boolean") &&
      counts.every(k => counter(row[k])) && Array.isArray(row.cities) && row.cities.every(c => cities.includes(c)) &&
      Array.isArray(row.newStamps) && row.newStamps.every(stamp) &&
      (completed || row.seen && typeof row.seen === "object" &&
        Object.entries(row.seen).every(([source, n]) => /^[a-f0-9]{16}$/.test(source) && counter(n))));
  }
  function summary(row) {
    if (!row) return null;
    const { id, completed, feeds, plays, reels, cities, newStamps } = row;
    const data = { id, completed, feeds, plays, reels, cities, newStamps };
    // Old summaries only tell us that the cat ate or drank. Never infer the drink from inventory.
    if (row.hadDrink) data.hadDrink = true;
    return data;
  }
  // The PA-10 last row proves one completion. Only a bounded total is needed after that.
  const completions = saved => saved?.completedShifts ?? (saved?.last ? 1 : 0);
  function advance(saved, shift, city, action) {
    let { current, last } = saved ?? { current: null, last: null };
    function finish(row) { last = { ...summary(row), completed: true }; current = null; }
    // The civil start date comes from Roster.live, including the hours after midnight.
    // Only close a shift actually observed by this clock, never reconstruct missed days.
    if (current && shift.day && current.id.includes("/") && current.id.split("/")[0] === shift.id.split("/")[0] &&
        (current.id < shift.id || current.id === shift.id && shift.ended)) finish(current);
    if (current && current.id !== shift.id) current = null;
    if (!shift.day && shift.ended && last?.id !== shift.id) finish(current || empty(shift.id));
    if (shift.active && last?.id !== shift.id) {
      current = current ? { ...current } : empty(shift.id);
      if (cities.includes(city) && !current.cities.includes(city)) current.cities = [...current.cities, city];
      if (action && action.id === shift.id) {
        // One ordered producer per tab and input path. Keep a sequence number, never a click log.
        const { source, seq, count } = action;
        if (counts.includes(count) && seq > (current.seen[source] || 0)) {
          current.seen = { ...current.seen, [source]: seq };
          current[count]++;
          if (count === "feeds" && action.drink) current.hadDrink = true;
        }
        if (count === "reels" && stamp(action.stamp) && !current.newStamps.includes(action.stamp)) {
          current.newStamps = [...current.newStamps, action.stamp];
        }
      }
    }
    const next = { current, last };
    const total = completions(saved) + Number(last !== null && last.id !== saved?.last?.id);
    if (total > 1) next.completedShifts = Math.min(8, total);
    return next;
  }

  function create(region, city, readShift) {
    const key = demo => [region, demo ? "demo" : "personal", "shift-activity.v1"];
    const items = token(), fishing = token();
    let serial = 0;
    function ticket(count, source) {
      const state = readShift();
      if (!state) return null;
      const shift = phase(state, Date.now());
      return shift.active ? { id: shift.id, demo: state.demo, count, source, seq: ++serial } : null;
    }

    // A dedicated key in the existing store can join the bag transaction without a
    // schema upgrade. The explicit backup allowlist only includes bags and meals.
    function access(store, demo, visit, action, done) {
      const index = key(demo), get = store.get(index);
      get.onsuccess = () => {
        const saved = get.result, state = readShift();
        if (!state || state.demo !== demo || saved !== undefined &&
            (!valid(saved?.current, false) || !valid(saved?.last, true) ||
              saved.completedShifts !== undefined && (!saved.last || !counter(saved.completedShifts) ||
                saved.completedShifts < 2 || saved.completedShifts > 8))) return;
        const shift = phase(state, Date.now());
        if (store.transaction.mode === "readonly") {
          done({ current: saved?.current?.id === shift.id ? summary(saved.current) : null, last: summary(saved?.last) });
          return;
        }
        if (action && (!shift.active || shift.id !== action.id || action.demo !== demo)) return;
        const next = advance(saved, shift, visit ? city : null, action);
        if ((saved || next.current || next.last) && JSON.stringify(saved) !== JSON.stringify(next)) {
          try { store.put(next, index); }
          catch { store.transaction.abort(); return; }
        }
        // A new completion still matters to the café after the badge counter reaches eight.
        done?.({ current: summary(next.current), last: next.last,
          closed: Boolean(next.last && next.last.id !== saved?.last?.id),
          shifts: completions(next), increased: completions(next) > completions(saved) });
      };
    }

    async function sync(visit, action) {
      let db;
      try {
        const state = readShift();
        if (!state) return null;
        db = await ArcadeRewards.openDatabase();
        return await new Promise((resolve, reject) => {
          const tx = db.transaction("bags", visit === undefined ? "readonly" : "readwrite");
          let result = null;
          tx.oncomplete = () => resolve(result);
          tx.onabort = () => reject(tx.error);
          access(tx.objectStore("bags"), state.demo, visit, action, value => { result = value; });
        });
      } catch { return null; } finally { db?.close(); }
    }
    function use(kind) {
      const action = ticket(kind === "play" ? "plays" : "feeds", items);
      if (action && kind === "sip") action.drink = true;
      return action ? store => access(store, action.demo, true, action) : undefined;
    }
    function land(kind, status) {
      const action = ticket("reels", fishing);
      if (!action) return;
      const marked = { ...action, stamp: city + "." + kind };
      void sync(true, status === "new" ? marked : action);
      // Retry of a failed stamp can add its identity, never a second reel.
      if (status === "unsaved") return () => sync(true, marked);
    }
    return { observe: visible => sync(visible), read: () => sync(), use, land };
  }
  return { identify, phase, advance, completions, create };
})();
if (typeof module !== "undefined" && module.exports) module.exports = ArcadeShiftActivity;
