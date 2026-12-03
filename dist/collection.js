function mountCollection(region, readAccount, readTotal, celebrate, openTreat) {
  "use strict";
  const $ = id => document.getElementById(id);
  const dialog = $("milestones");
  const goals = region.goals, copy = region.collection;
  const life = ArcadeLife.get(region.code);
  const numbers = new Intl.NumberFormat(region.code);
  const tabs = { catalog: $("catalog-tab"), bag: $("bag-tab") };
  const controls = new Map();
  let demo = null, earned = -1, bag, ready = false, readFailed = false;
  let readVersion = 0, pending = null, autoSelectBag = false;
  let selected = null;
  const scenes = new Map();

  function set(node, value) {
    if (node.textContent !== value) node.textContent = value;
  }
  function element(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function art(icon) {
    const holder = element("span", "reward-art");
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.dataset.pixel = icon;
    holder.append(canvas);
    return holder;
  }
  function buildRows() {
    if (controls.size) return;
    for (const goal of goals) {
      const row = element("li", "reward-row");
      row.dataset.item = goal.id;
      const info = element("div", "reward-info");
      const item = element("span", "reward-item");
      const meta = element("small", "reward-meta");
      meta.id = "reward-meta-" + goal.id;
      info.append(element("strong", "reward-name", goal.name), item, meta);
      const button = element("button", "reward-redeem");
      button.type = "button";
      button.setAttribute("aria-label", copy.redeemItem(goal.item));
      button.setAttribute("aria-describedby", meta.id);
      button.addEventListener("click", () => transact(goal));
      row.append(art(goal.itemIcon || goal.icon), info, button);
      $("goal-list").append(row);
      Pixels.draw(row.querySelector("canvas"));
      const slot = element("li", "bag-slot");
      slot.dataset.item = goal.id;
      const quantity = element("small", "bag-quantity");
      const kind = ArcadeLife.action(goal);
      const use = element("button", "reward-redeem", life.actionLabel[kind]);
      use.type = "button";
      use.setAttribute("aria-label", life.actionLabel[kind] + " · " + goal.item);
      use.addEventListener("click", () => transact(goal, true));
      const treat = element("button", "text-button bag-treat", life.tryTreat);
      treat.type = "button";
      treat.setAttribute("aria-label", life.tryTreat + " · " + goal.item);
      treat.addEventListener("click", () => openTreat(goal));
      slot.append(art(goal.itemIcon || goal.icon), element("strong", "bag-name", goal.item), quantity,
        element("small", "bag-use-hint", life.actionHint[kind]), use, treat);
      $("bag-items").append(slot);
      Pixels.draw(slot.querySelector("canvas"));
      controls.set(goal.id, { row, item, meta, button, slot, quantity, use });
    }
    for (const kind of ["snack", "sip", "play"]) {
      const button = element("button", "scene-choice", life.sceneName[kind]);
      button.type = "button";
      button.setAttribute("aria-label", life.replay + " · " + life.sceneName[kind]);
      button.addEventListener("click", () => {
        const tried = ArcadeRewards.view(earned, bag).tried;
        const goal = goals.find(g => tried[g.id] && ArcadeLife.action(g) === kind);
        if (goal) {
          playScene(selected && ArcadeLife.action(selected) === kind ? selected : goal);
          feedback(life.replay + " · " + life.sceneName[kind]);
        }
      });
      $("scene-choices").append(button);
      scenes.set(kind, button);
    }
  }
  function playScene(goal) {
    selected = goal;
    const kind = ArcadeLife.action(goal);
    const visual = $("bag-theater").querySelector(".reaction-visual");
    visual.dataset.action = kind;
    Pixels.draw(visual.querySelector("canvas"), goal.itemIcon || goal.icon);
    set($("theater-scene"), life.sceneName[kind] + " · " + goal.item);
    for (const [action, button] of scenes) button.setAttribute("aria-pressed", String(action === kind));
    const sprite = visual.querySelector(".reaction-sprite");
    for (const animation of sprite.getAnimations?.() ?? []) animation.currentTime = 0;
  }
  const hasPierToy = () => typeof ArcadeFishing !== "undefined" && ArcadeFishing.owns();
  function hasCollection(view) {
    return hasPierToy() || view.quantity > 0 || Object.values(view.tried).some(Boolean);
  }
  function feedback(message, kind = "") {
    const out = $("reward-feedback");
    out.dataset.kind = kind;
    out.classList.toggle("reward-arrival", kind === "success");
    set(out, message);
  }
  function render() {
    const view = ArcadeRewards.view(earned, bag);
    const unlocked = goals.filter(goal => goal.value <= earned).length;
    set($("dashboard-unlocked"), copy.unlockedCount(unlocked, goals.length));
    const totalItems = view.quantity + Number(hasPierToy());
    set($("collection-shortcut-label"), ready && totalItems ? copy.shortcut + " · " + numbers.format(totalItems) : copy.shortcut);
    if (!dialog.open) return;
    set($("collection-unlocked"), numbers.format(unlocked) + " / " + numbers.format(goals.length));
    set($("collection-points"), ready ? numbers.format(view.available) : "—");
    set($("collection-items"), ready ? numbers.format(totalItems) : "—");
    $("collection-account").hidden = !demo;
    $("bag-empty").hidden = !ready || totalItems > 0;
    const played = ready ? goals.filter(goal => view.tried[goal.id]) : [];
    $("bag-theater").hidden = !played.length;
    if (played.length && !played.includes(selected)) playScene(played[0]);
    for (const [kind, button] of scenes) button.hidden = !played.some(g => ArcadeLife.action(g) === kind);
    for (const goal of goals) {
      const { row, item, meta, button, slot, quantity, use } = controls.get(goal.id);
      const unlockedGoal = earned >= goal.value;
      const count = ready ? view.counts[goal.id] || 0 : 0;
      const short = ready && unlockedGoal && view.available < goal.value;
      row.classList.toggle("unlocked", unlockedGoal);
      row.classList.toggle("locked", !unlockedGoal);
      set(item, goal.item + (count ? " · " + copy.owned(count) : ""));
      const price = copy.cost(goal.value);
      const detail = !unlockedGoal ? copy.unlockAt(region.symbol + numbers.format(goal.value)) : short ? copy.need(goal.value - view.available) : "";
      set(meta, price + (detail ? " · " + detail : ""));
      const busy = pending?.goal === goal;
      set(button, !unlockedGoal ? copy.locked : busy ? copy.pending : copy.redeem);
      button.disabled = !unlockedGoal;
      button.setAttribute("aria-disabled", String(!unlockedGoal || !ready || short || Boolean(pending)));
      slot.hidden = !count;
      use.disabled = !count || !ready || Boolean(pending);
      set(quantity, "×" + numbers.format(count));
    }
  }
  async function reload() {
    const version = ++readVersion;
    try {
      const stored = await ArcadeRewards.load(region.code, demo);
      if (version !== readVersion) return;
      bag = stored; ready = true;
      if (readFailed || $("reward-feedback").dataset.kind === "loading") feedback("");
      readFailed = false;
      if (autoSelectBag && dialog.open) select(hasCollection(ArcadeRewards.view(earned, bag)) ? "bag" : "catalog");
    } catch {
      if (version !== readVersion) return;
      ready = false; readFailed = true;
      if (dialog.open) feedback(copy.unavailable, "error");
    }
    render();
  }
  function update(total, activeDemo) {
    const next = ArcadeRewards.wholePoints(total);
    if (demo !== activeDemo) {
      demo = activeDemo; bag = undefined; ready = false; pending = null; readFailed = false; selected = null;
      autoSelectBag = false;
      if (dialog.open) feedback(copy.loading, "loading");
      earned = next;
      void reload();
    } else if (next === earned) return;
    earned = next;
    render();
  }
  async function transact(goal, using = false) {
    if (pending || !ready) return;
    const wallet = ArcadeRewards.view(earned, bag), kind = ArcadeLife.action(goal);
    if (using ? !wallet.counts[goal.id] : earned < goal.value || wallet.available < goal.value) return;
    const request = { goal, demo };
    pending = request;
    feedback(""); render();
    try {
      const current = () => readTotal(request.demo);
      const result = using ? await ArcadeRewards.use(region.code, request.demo, goal, kind, current)
        : await ArcadeRewards.redeem(region.code, request.demo, goal, current);
      if (request !== pending) return;
      if (result.status === "profile-changed") {
        feedback(copy.profileChanged, "error");
      } else {
        bag = result.bag;
        if (result.status === "ok") {
          if (using) {
            const first = !goals.some(g => ArcadeLife.action(g) === kind && wallet.tried[g.id]);
            render(); playScene(goal);
            feedback(life.usedMessage(kind, goal.item) + (first ? " " + life.unlockedScene(life.sceneName[kind]) : ""), "success");
            if (dialog.open) scenes.get(kind)?.focus?.();
          } else feedback(copy.received(goal.item), "success");
          celebrate();
        } else feedback(using ? life.gone : result.status === "locked" ? copy.unlockAt(region.symbol + numbers.format(goal.value)) : copy.insufficient, "error");
      }
    } catch {
      if (request !== pending) return;
      feedback(copy.unavailable, "error");
    } finally {
      if (request === pending) {
        pending = null;
        render();
        // Reconcile with any redemption another tab committed immediately after ours.
        void reload();
      }
    }
  }
  function select(tab) {
    autoSelectBag = false;
    for (const [name, button] of Object.entries(tabs)) {
      button.setAttribute("aria-selected", String(name === tab));
      button.tabIndex = name === tab ? 0 : -1;
      $(name + "-panel").hidden = name !== tab;
    }
  }
  function open(tab) {
    if (dialog.open) return;
    const account = readAccount();
    update(account.total, account.demo);
    buildRows();
    const hasItems = ready && hasCollection(ArcadeRewards.view(earned, bag));
    select(tab === "auto" ? hasItems ? "bag" : "catalog" : tab);
    autoSelectBag = tab === "auto" && !ready;
    feedback(readFailed ? copy.unavailable : ready ? "" : copy.loading, readFailed ? "error" : ready ? "" : "loading");
    dialog.showModal();
    render();
    void reload();
  }
  set($("collection-title"), copy.title);
  set($("collection-account"), copy.demo);
  set($("collection-rule"), life.rewardRule);
  set($("unlocked-label"), copy.unlocked);
  set($("points-label"), copy.balance);
  set($("items-label"), copy.collected);
  set($("bag-empty"), life.bagEmpty);
  set($("theater-title"), life.theater);
  set($("theater-treat"), life.tryTreat);
  $("theater-treat").addEventListener("click", () => { if (selected) openTreat(selected); });
  set(tabs.catalog, copy.book);
  set(tabs.bag, copy.bag);
  for (const [name, button] of Object.entries(tabs)) {
    button.addEventListener("click", () => select(name));
    button.addEventListener("keydown", event => {
      const next = { ArrowLeft: name === "catalog" ? "bag" : "catalog", ArrowRight: name === "catalog" ? "bag" : "catalog", Home: "catalog", End: "bag" }[event.key];
      if (!next) return;
      event.preventDefault();
      select(next); tabs[next].focus();
    });
  }
  $("milestones-button").addEventListener("click", () => open("catalog"));
  $("collection-shortcut").addEventListener("click", () => open("auto"));
  dialog.addEventListener("close", () => {
    if (location.hash !== "#collection") return;
    try { history.replaceState(null, "", location.pathname + location.search); }
    catch { /* A standalone file can still close its dialog. */ }
  });
  window.addEventListener("hashchange", () => { if (location.hash === "#collection") open("catalog"); });
  window.addEventListener("pageshow", () => { if (demo !== null) void reload(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && demo !== null) void reload(); });
  ArcadeRewards.subscribe(region.code, (changedDemo, receipt) => { if (!receipt && demo === changedDemo) void reload(); });
  window.addEventListener("arcade-pier-collection", render);
  return { update, open };
}
