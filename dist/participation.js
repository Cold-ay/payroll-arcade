/* Participation is a projection of the bag, shared fishing notebook and confirmed shifts.
   It neither prices items nor changes the points ledger. */
const ArcadeParticipation = (() => {
  "use strict";
  const rules = [
    ["stamp", "首個漁獲印", "釣起第一件漁獲", "fish", 1],
    ["feed", "第一次餵貓", "用一份食物或飲品", "tea", 1],
    ["toy", "第一次逗貓", "用一次袋內玩具", "gamepad", 1],
    ["port", "同城集齊三印", "同一碼頭集齊三款漁獲", "postcard", 3],
    ["three", "陪貓收工三更", "累計完成三更", "flag", 3],
    ["eight", "陪貓收工八更", "累計完成八更", "trophy", 8],
  ].map(([id, name, hint, icon, target]) => ({ id, name, hint, icon, target }));

  // Each group of three bits in the PA-09 notebook belongs to one port.
  function countAt(mask, port) {
    const bits = mask >> (port * 3);
    return (bits & 1) + (bits >> 1 & 1) + (bits >> 2 & 1);
  }
  function harbor(mask) {
    if (!Number.isInteger(mask) || mask < 0 || mask > 0xfff) return null;
    return Math.max(...[0,1,2,3].map(port => countAt(mask, port)));
  }
  function evaluate({ stamps, shifts, food, toy, canFeed, canPlay }) {
    const progress = { stamp: stamps, feed: food, toy, port: stamps, three: shifts, eight: shifts };
    const rows = rules.map(rule => {
      const value = progress[rule.id];
      const count = value == null ? null : Math.min(rule.target, Number(value));
      const available = rule.id === "feed" ? canFeed : rule.id === "toy" ? canPlay : true;
      return { ...rule, count, available: Boolean(available), done: count === rule.target };
    });
    // Prefer actions currently possible. Equal distances favour progress, then the free first stamp.
    const remaining = rows.filter(row => row.count !== null && !row.done);
    remaining.sort((a,b) => Number(b.available) - Number(a.available) ||
      (a.target - a.count) - (b.target - b.count) || b.count/b.target - a.count/a.target);
    return { rows, done: rows.filter(row => row.done).length, next: remaining[0] };
  }

  function mount(region) {
    const $ = id => document.getElementById(id), t = region.t;
    const details = $("play-details"), cheerBox = $("goal-cheer");
    const state = { stamps: null, shifts: null, food: null, toy: null };
    let profile, pending, timer, board, signature;
    const entries = new Map();
    const fraction = row => (row.count ?? "—") + "/" + row.target;
    function switchTo(demo) {
      if (demo === profile) return;
      profile = demo;
      state.shifts = state.food = state.toy = null;
      state.canFeed = state.canPlay = false;
      quiet();
    }
    function build() {
      if (entries.size) return;
      for (const row of rules) {
        const item = document.createElement("li"), art = document.createElement("canvas");
        const title = document.createElement("strong"), hint = document.createElement("small");
        const score = document.createElement("span");
        item.dataset.badge = row.id;
        art.setAttribute("aria-hidden", "true");
        title.textContent = t(row.name);
        hint.textContent = t(row.hint);
        item.append(art, title, score, hint);
        $("play-list").append(item);
        Pixels.draw(art, row.icon);
        entries.set(row.id, { item, score, hint });
      }
    }
    function renderList() {
      if (!details.open || !board) return;
      build();
      for (const row of board.rows) {
        const { item, score, hint } = entries.get(row.id);
        if (row.id === "port") hint.textContent = [t(row.hint), state.ports].filter(Boolean).join(" · ");
        item.classList.toggle("earned", row.done);
        if (row === board.next) item.setAttribute("aria-current", "step");
        else item.removeAttribute("aria-current");
        score.textContent = (row.done ? "✓ " : "") + fraction(row);
        score.setAttribute("aria-label", (row.done ? t("已達成") + " " : "") + fraction(row));
      }
    }
    function paint() {
      const nextSignature = JSON.stringify(state);
      if (signature === nextSignature) return;
      signature = nextSignature;
      board = evaluate(state);
      const { done, next } = board;
      const all = done === rules.length;
      const count = done + "/" + rules.length;
      $("play-total").textContent = count;
      $("play-label").textContent = t(all ? "陪貓成就" : "陪貓目標");
      $("play-name").textContent = t(next?.name ?? (all ? "全部達成！" : "暫未有進度"));
      $("play-count").textContent = next ? fraction(next) : count;
      Pixels.draw($("play-art"), next?.icon ?? (all ? "trophy" : "bag"));
      renderList();
    }
    details.addEventListener("toggle", renderList);

    function quiet() {
      if (!timer) return;
      clearTimeout(timer);
      timer = null;
      cheerBox.hidden = true;
      $("cheer-name").textContent = "";
    }
    // Keep the short response in the active panel's flow. No overlay, sound or focus change.
    function show(name, income = false) {
      if (document.hidden || $("boss-sheet").open || document.body.classList.contains("companion")) return;
      const modal = document.querySelector("dialog[open]");
      let slot = $("play-slot");
      if (modal) {
        if (income || $("share-preview").open) return;
        if ($("finish").open || $("receipt").open) slot = $("receipt-cheer");
        else if ($("fishing-dialog").open) slot = $("pier-cheer");
        else if ($("milestones").open) slot = $("bag-cheer");
        else return;
      }
      clearTimeout(timer);
      slot.append(cheerBox);
      $("cheer-name").textContent = name;
      cheerBox.hidden = false;
      timer = setTimeout(quiet, 3200);
    }
    for (const id of ["milestones", "receipt", "fishing-dialog"]) {
      $(id).addEventListener("close", () => { if ($(id).contains(cheerBox)) quiet(); });
    }
    document.addEventListener("visibilitychange", () => { if (document.hidden) quiet(); });
    function cheer(id) {
      show(t(rules.find(rule => rule.id === id).name));
    }
    function inventory(demo, view, hidden) {
      switchTo(demo);
      state.food = state.toy = view ? false : null;
      state.canFeed = state.canPlay = false;
      if (view) for (const goal of region.goals) {
        const play = ArcadeLife.action(goal) === "play";
        if (view.tried[goal.id]) state[play ? "toy" : "food"] = true;
        // A suggestion in privacy mode must not depend on affordability.
        if (view.counts[goal.id] || !hidden && view.available >= goal.value) {
          state[play ? "canPlay" : "canFeed"] = true;
        }
      }
      paint();
    }
    function stamps(mask, before) {
      state.stamps = harbor(mask);
      // The closest set may belong to a different city than the one currently on screen.
      state.ports = state.stamps ? ArcadeFishing.copy(region.code).harbors
        .filter((_, index) => countAt(mask, index) === state.stamps).join(" · ") : "";
      paint();
      const prior = harbor(before);
      if (prior === null || state.stamps === null) return;
      if (prior < 3 && state.stamps === 3) cheer("port");
      else if (prior === 0 && state.stamps > 0) cheer("stamp");
    }
    function follow(demo, observation) {
      switchTo(demo);
      pending = observation;
      observation.then(data => {
        if (observation !== pending || demo !== profile) return;
        state.shifts = data?.shifts ?? null;
        paint();
        if (data?.increased && (data.shifts === 3 || data.shifts === 8)) cheer(data.shifts === 3 ? "three" : "eight");
      });
    }
    return { inventory, stamps, follow, cheer, quiet, income: name => show(name, true) };
  }
  return { evaluate, harbor, mount };
})();
if (typeof module !== "undefined" && module.exports) module.exports = ArcadeParticipation;
