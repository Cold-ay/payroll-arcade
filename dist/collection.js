function mountCollection(region, readAccount, readTotal, celebrate, openTreat, amounts, react, prepareUse, features) {
  "use strict";
  const { participation, daily, cat, weekly } = features || {};
  const $ = id => document.getElementById(id);
  const dialog = $("milestones");
  const goals = region.goals, copy = region.collection;
  const life = ArcadeLife.get(region.code);
  const numbers = new Intl.NumberFormat(region.code);
  const tabs = { catalog: $("catalog-tab"), bag: $("bag-tab"), weekly: $("weekly-tab") };
  const controls = new Map();
  let demo = null, earned = -1, bag, ready = false, readFailed = false;
  let readVersion = 0, pending = null, autoSelectBag = false;
  let selected = null;
  const scenes = new Map();
  const masked = () => amounts?.masked(dialog);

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
      use.addEventListener("click", () => transact(goal, "use"));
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
    if (masked() && kind === "error") message = copy.unavailable;
    const out = $("reward-feedback");
    out.dataset.kind = kind;
    out.classList.toggle("reward-arrival", kind === "success");
    set(out, message);
  }
  const picker = $("feed-item"), feed = $("feed-button"), replay = $("feed-replay");
  const labels = life.feed;
  const food = goals.filter(goal => ArcadeLife.action(goal) !== "play");
  const options = new Map();
  let choice = null, offer, pressed, lastTap = null;
  picker.setAttribute("aria-label", labels.choose);
  replay.setAttribute("aria-label", labels.free);
  set(replay, labels.free);
  for (const goal of [...food, ...goals.filter(goal => !food.includes(goal))]) {
    const option = document.createElement("option");
    option.value = goal.id;
    picker.append(option);
    options.set(goal, option);
  }
  function feedMessage(message, error = false) {
    const out = $("feed-message");
    out.classList.toggle("error", error);
    set(out, message);
  }
  function renderFeed(view) {
    const hidden = amounts?.hidden;
    const goal = choice || food.find(g => view.counts[g.id]) || food[0];
    const owned = ready && view.counts[goal.id] > 0;
    const tried = ready && view.tried[goal.id];
    const kind = ArcadeLife.action(goal);
    for (const [item, option] of options) {
      const count = ready && view.counts[item.id];
      const detail = count ? hidden ? copy.bag : copy.owned(count) : copy.cost(item.value);
      set(option, item.item + " · " + detail + (ready && view.tried[item.id] ? " · " + labels.free : ""));
    }
    if (picker.value !== goal.id) picker.value = goal.id;
    picker.disabled = !ready || Boolean(pending);
    if (offer?.goal !== goal) Pixels.draw($("feed-art"), goal.itemIcon || goal.icon);
    set($("feed-name"), goal.item);
    set($("feed-balance"), hidden || !ready ? "" : labels.balance(copy.points(view.available)));

    // A private dashboard never distinguishes affordable from unaffordable purchases.
    let mode, label;
    if (!ready) {
      mode = "retry"; label = readFailed ? labels.retry : copy.loading;
    } else if (owned) {
      mode = "use"; label = labels.use[kind];
    } else if (hidden || view.available < goal.value) {
      mode = "catalog";
      label = hidden ? copy.shortcut : copy.need(goal.value - view.available) + " · " + labels.goals;
    } else {
      mode = "buy"; label = labels.buy[kind] + " · " + copy.cost(goal.value);
    }
    offer = { goal, mode, demo, line: bag?.[goal.id] };
    set(feed, pending?.home ? copy.pending : label);
    feed.dataset.mode = mode;
    feed.setAttribute("aria-disabled", String(Boolean(pending) || (!ready && !readFailed)));
    const focused = document.activeElement;
    feed.hidden = Boolean(tried && mode === "catalog");
    replay.hidden = !tried;
    if (feed.hidden && focused === feed) replay.focus();
    if (replay.hidden && focused === replay) feed.focus();
  }
  function respond(goal, repeat) {
    const kind = ArcadeLife.action(goal);
    feedMessage(repeat ? labels.free + " · " + goal.item : life.usedMessage(kind, goal.item));
    react(goal, kind, labels.quote[kind]);
  }
  picker.addEventListener("change", () => {
    choice = goals.find(g => g.id === picker.value);
    lastTap = null;
    feedMessage("");
    react();
    render();
  });
  replay.addEventListener("click", () => {
    if (ready && !pending && !replay.hidden && demo === readAccount().demo) respond(offer.goal, true);
  });
  feed.addEventListener("pointerdown", () => { pressed = offer; });
  feed.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      if (event.repeat) event.preventDefault();
      else pressed = offer;
    }
  });
  feed.addEventListener("click", event => {
    const start = pressed || offer;
    pressed = null;
    if (feed.hidden || pending) return;
    // Touch browsers can send two separate clicks even when the first write has finished.
    if (lastTap !== null && (event.detail > 1 || event.timeStamp - lastTap < 600)) return;
    if (start.goal !== offer.goal || start.demo !== demo || start.mode !== offer.mode) {
      feedMessage(labels.changed, true);
      return;
    }
    if (readFailed) { void reload(); return; }
    if (!ready) return;
    if (offer.mode === "catalog") { open("catalog"); return; }
    void transact(offer.goal, "feed", start.line, event.timeStamp);
  });
  function render() {
    const view = ArcadeRewards.view(earned, bag);
    participation?.inventory(demo, ready ? view : null, amounts?.hidden);
    daily?.inventory(demo, ready ? view : null, amounts?.hidden);
    renderFeed(view);
    const unlocked = goals.filter(goal => goal.value <= earned).length;
    set($("dashboard-unlocked"), amounts?.hidden ? "" : copy.unlockedCount(unlocked, goals.length));
    const totalItems = view.quantity + Number(hasPierToy());
    set($("collection-shortcut-label"), !amounts?.hidden && ready && totalItems ? copy.shortcut + " · " + numbers.format(totalItems) : copy.shortcut);
    // With an empty bag the shortcut already opens the achievements tab.
    $("milestones-button").tabIndex = ready && hasCollection(view) ? 0 : -1;
    const privateView = masked();
    if (!dialog.open && !(privateView && controls.size)) return;
    set($("collection-unlocked"), privateView ? "" : numbers.format(unlocked) + " / " + numbers.format(goals.length));
    set($("collection-points"), privateView ? "" : ready ? numbers.format(view.available) : "—");
    set($("collection-items"), privateView ? "" : ready ? numbers.format(totalItems) : "—");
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
      row.classList.toggle("unlocked", !privateView && unlockedGoal);
      row.classList.toggle("locked", !privateView && !unlockedGoal);
      set(item, goal.item + (!privateView && count ? " · " + copy.owned(count) : ""));
      const price = copy.cost(goal.value);
      const detail = !unlockedGoal ? copy.unlockAt(region.symbol + numbers.format(goal.value)) : short ? copy.need(goal.value - view.available) : "";
      set(meta, price + (!privateView && detail ? " · " + detail : ""));
      const busy = pending?.goal === goal;
      button.hidden = Boolean(privateView);
      set(button, privateView ? "" : !unlockedGoal ? copy.locked : busy ? copy.pending : copy.redeem);
      button.disabled = privateView || !unlockedGoal;
      button.setAttribute("aria-disabled", String(privateView || !unlockedGoal || !ready || short || Boolean(pending)));
      slot.hidden = !count;
      use.disabled = !count || !ready || Boolean(pending);
      set(quantity, privateView ? "" : "×" + numbers.format(count));
    }
  }
  async function reload() {
    const version = ++readVersion;
    try {
      const stored = await ArcadeRewards.load(region.code, demo);
      if (version !== readVersion) return;
      bag = stored; ready = true;
      if (readFailed) feedMessage("");
      if (readFailed || $("reward-feedback").dataset.kind === "loading") feedback("");
      readFailed = false;
      if (autoSelectBag && dialog.open) select(hasCollection(ArcadeRewards.view(earned, bag)) ? "bag" : "catalog");
    } catch {
      if (version !== readVersion) return;
      ready = false; readFailed = true;
      feedMessage(copy.unavailable, true);
      if (dialog.open) feedback(copy.unavailable, "error");
    }
    render();
  }
  function update(total, activeDemo) {
    const next = ArcadeRewards.wholePoints(total);
    if (demo !== activeDemo) {
      if (demo !== null) react();
      choice = null; lastTap = null;
      feedMessage("");
      demo = activeDemo; bag = undefined; ready = false; pending = null; readFailed = false; selected = null;
      autoSelectBag = false;
      if (dialog.open) feedback(copy.loading, "loading");
      earned = next;
      void reload();
    } else if (next === earned) return;
    earned = next;
    render();
  }
  async function transact(goal, operation = "redeem", displayed, tapTime) {
    const home = operation === "feed", using = operation === "use";
    if (pending || !ready) return;
    const wallet = ArcadeRewards.view(earned, bag), kind = ArcadeLife.action(goal);
    const owned = wallet.counts[goal.id] > 0;
    const buying = operation === "redeem" || (home && !owned);
    if (using && !owned) return;
    if (buying && (wallet.available < goal.value || (home ? amounts?.hidden : masked()))) return;
    const request = { goal, demo, home };
    pending = request;
    if (home) feedMessage("");
    feedback(""); render();
    try {
      const current = () => request === pending ? readTotal(request.demo) : null;
      const logUse = home || using ? prepareUse?.(kind) : undefined;
      const rememberUse = home || using ? cat?.prepare(request.demo,kind) : undefined;
      const result = home ? await ArcadeRewards.feed(region.code, request.demo, goal, kind, displayed, current, logUse)
        : using ? await ArcadeRewards.use(region.code, request.demo, goal, kind, current, undefined, logUse)
        : await ArcadeRewards.redeem(region.code, request.demo, goal, current);
      if (request !== pending) return;
      if (result.status === "profile-changed" || home && !Number.isFinite(current())) {
        if (home) feedMessage(copy.profileChanged, true);
        else feedback(copy.profileChanged, "error");
      } else {
        bag = result.bag;
        if (result.status === "ok") {
          if (home) {
            lastTap = tapTime;
            choice = goal;
            respond(goal, false);
          } else if (using) {
            const first = !goals.some(g => ArcadeLife.action(g) === kind && wallet.tried[g.id]);
            render(); playScene(goal);
            feedback(life.usedMessage(kind, goal.item) + (first ? " " + life.unlockedScene(life.sceneName[kind]) : ""), "success");
            if (dialog.open) scenes.get(kind)?.focus?.();
          } else feedback(copy.received(goal.item), "success");
          if (result.firstUse) participation?.cheer(kind === "play" ? "toy" : "feed");
          if (home || using) daily?.used(demo, goal.id);
          if ((home || using) && kind !== "play") weekly?.stamp(demo);
          rememberUse?.();
          celebrate();
        } else if (home) feedMessage(labels.changed, true);
        else feedback(using ? life.gone : result.status === "locked" ? copy.unlockAt(region.symbol + numbers.format(goal.value)) : copy.insufficient, "error");
      }
    } catch {
      if (request !== pending) return;
      if (home) feedMessage(copy.unavailable, true);
      else feedback(copy.unavailable, "error");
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
    if (tab === "weekly" && dialog.open) weekly.show();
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
    if (amounts?.hidden) delete dialog.dataset.revealed;
    dialog.showModal();
    if (tab === "weekly") weekly.show();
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
  const order = Object.keys(tabs);
  for (const [name, button] of Object.entries(tabs)) {
    button.addEventListener("click", () => select(name));
    button.addEventListener("keydown", event => {
      const i = order.indexOf(name);
      const next = { ArrowLeft: order[(i+order.length-1)%order.length], ArrowRight: order[(i+1)%order.length],
        Home: order[0], End: order.at(-1) }[event.key];
      if (!next) return;
      event.preventDefault();
      select(next); tabs[next].focus();
    });
  }
  $("milestones-button").addEventListener("click", () => {
    open("catalog");
    $("play-details").open = true;
    $("catalog-panel").scrollTop = 0;
  });
  $("collection-shortcut").addEventListener("click", () => open("auto"));
  $("weekly-open").addEventListener("click", () => open("weekly"));
  $("collection-reveal").addEventListener("click", () => {
    if (!dialog.open || !masked()) return;
    amounts.reveal(dialog);
    render();
    dialog.querySelector('[aria-selected="true"]').focus();
  });
  function refreshPrivacy() {
    if (masked()) feedback("");
    render();
  }
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    if (masked()) refreshPrivacy();
    if (location.hash !== "#collection") return;
    try { history.replaceState(null, "", location.pathname + location.search); }
    catch { /* A standalone file can still close its dialog. */ }
  });
  window.addEventListener("hashchange", () => { if (location.hash === "#collection") open("catalog"); });
  window.addEventListener("pageshow", () => { if (demo !== null) void reload(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && demo !== null) void reload(); });
  ArcadeRewards.subscribe(region.code, (changedDemo, receipt) => { if (!receipt && demo === changedDemo) void reload(); });
  window.addEventListener("arcade-pier-collection", render);
  return { update, open, refreshPrivacy };
}
