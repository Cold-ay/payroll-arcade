function mountTreats(region, readAccount, readTotal, readKey, writeKey, amounts) {
  "use strict";
  const $ = id => document.getElementById(id);
  const copy = ArcadeLife.get(region.code), dialog = $("treat-dialog"), price = $("treat-price");
  const format = new Intl.NumberFormat(region.code, { maximumFractionDigits: 2 });
  const cash = value => region.symbol + format.format(value);
  const choose = (hk, tw, us) => region.code === "en-US" ? us : region.code === "zh-TW" ? tw : hk;
  const set = (id, value) => { if ($(id).textContent !== value) $(id).textContent = value; };
  const nameOf = item => region.goals.find(g => g.id === item)?.item ?? copy.mealName;
  const valid = value => Number.isFinite(value) && value >= .01 && value <= 999999.99 &&
    Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;
  let session = null, receipts = [], readVersion = 0, ready = false, busy = false;
  function clearPrices() {
    price.value = "";
    for (const id of ["treat-earned", "treat-minutes", "treat-portions", "treat-history", "treat-status"]) set(id, "");
  }
  function refreshPrivacy() {
    if (amounts.masked(dialog)) clearPrices();
    else if (dialog.open && session) price.value = session.price;
    update();
  }

  function update() {
    if (!dialog.open || !session) return;
    const current = readAccount();
    if (current.demo !== session.demo) { dialog.close(); return; }
    if (amounts.masked(dialog)) return;
    const value = price.valueAsNumber, isValid = valid(value);
    set("treat-earned", cash(current.earned));
    price.setAttribute("aria-invalid", String(!isValid));
    set("treat-minutes", isValid ? copy.minutes(format.format(Math.max(1, Math.ceil(60 * value / current.hourly)))) : copy.invalidPrice);
    if (isValid && current.earned < value) {
      const part = format.format(Math.floor(current.earned * 100 / value)) + "%";
      set("treat-portions", choose("今更已經儲到呢份心意嘅 ", "這班已經存到這份小獎勵的 ", "This shift has covered ") + part +
        (region.code === "en-US" ? " of this treat." : "。"));
    } else {
      const count = isValid ? format.format(ArcadeRewards.wholePoints(current.earned / value)) : "";
      set("treat-portions", isValid ? (session.goal ? copy.treats(count) : copy.portions(count)) : "");
    }
    const logged = receipts.some(row => row.id === session.id);
    price.disabled = logged || busy;
    $("treat-log").disabled = !isValid || !ready || busy || logged;
    set("treat-log", logged ? choose("呢份心意已記低", "已記下這份獎勵", "Treat recorded")
      : choose("我買咗，記低呢份獎勵", "我買了，記下這份獎勵", "I bought it · record treat"));
    const last = receipts.at(-1);
    $("treat-undo").hidden = !last;
    $("treat-undo").disabled = busy || !ready;
    const history = $("treat-history");
    history.hidden = !last;
    if (last) {
      const total = cash(receipts.reduce((sum, row) => sum + row.cents, 0) / 100);
      const latest = nameOf(last.item) + " · " + cash(last.cents / 100);
      set("treat-history", choose(
        "已請過自己 " + receipts.length + " 次，共 " + total + "。最近一次係" + latest,
        "已犒賞自己 " + receipts.length + " 次，共 " + total + "。最近一筆是" + latest,
        "You’ve treated yourself " + receipts.length + (receipts.length === 1 ? " time" : " times") + " for " + total + " in total. Latest · " + latest));
    }
  }
  async function reload() {
    if (!session || !dialog.open) return;
    const version = ++readVersion;
    try {
      const rows = await ArcadeRewards.loadTreats(region.code, session.demo);
      if (version !== readVersion) return;
      receipts = rows; ready = true;
    } catch {
      if (version !== readVersion) return;
      ready = false;
      set("treat-status", choose("暫時讀唔到本機紀錄，仍然可以試算。", "暫時無法讀取本機紀錄，仍可試算。", "Local records are unavailable. The estimate is still available."));
    }
    update();
  }
  function open(goal = null) {
    if (dialog.open) return;
    const { demo } = readAccount(), item = goal?.id ?? "lunch";
    const key = ["payroll-arcade.treat-price.v1", region.code, demo ? "demo" : "personal", item].join(".");
    const saved = Number(readKey(key));
    session = { demo, goal, item, key, id: globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + "-" + Math.random().toString(36).slice(2) };
    receipts = []; busy = false; ready = false;
    session.price = String(valid(saved) ? saved : goal?.value ?? copy.mealPrice);
    set("treat-title", goal ? copy.treatTitle : copy.mealTitle);
    set("treat-name", goal?.item ?? copy.mealName);
    set("treat-cheer", goal ? copy.treatEncouragement : copy.mealEncouragement);
    set("treat-earned-label", (demo ? region.t("試玩") + " · " : "") + copy.earned);
    set("treat-status", "");
    const kind = goal ? ArcadeLife.action(goal) : "snack";
    const stage = dialog.querySelector(".reaction-visual");
    stage.dataset.action = kind;
    Pixels.draw(stage.querySelector("canvas"), goal?.itemIcon || goal?.icon || copy.mealIcon);
    $("treat-provider").hidden = kind === "play";
    delete dialog.dataset.revealed;
    dialog.showModal();
    refreshPrivacy(); void reload();
  }
  async function change(undo) {
    const active = session, cents = Math.round(price.valueAsNumber * 100);
    if (amounts.masked(dialog) || !active || !ready || busy || (!undo && (!valid(price.valueAsNumber) || receipts.some(row => row.id === active.id)))) return;
    const last = receipts.at(-1);
    if (undo && !last) return;
    busy = true; update();
    const current = () => readTotal(active.demo);
    try {
      const result = undo ? await ArcadeRewards.undoTreat(region.code, active.demo, last.id, current)
        : await ArcadeRewards.recordTreat(region.code, active.demo, { item: active.item, id: active.id, cents }, current);
      if (session !== active) return;
      if (result.status === "profile-changed") { dialog.close(); return; }
      receipts = result.receipts;
      set("treat-status", undo ? choose("已撤回上一筆。", "已撤銷上一筆。", "Last entry removed.") :
        choose("收到！呢份獎勵係你辛苦賺返嚟㗎。", "記好了！這份小確幸是你努力賺來的。", "Recorded. You worked for this treat!"));
    } catch {
      if (session === active) set("treat-status", choose("未能儲存，可再試一次。", "未能儲存，可以重試。", "Couldn’t save this entry. Try again."));
    } finally {
      if (session === active) { busy = false; update(); void reload(); }
    }
  }
  set("lunch-label", copy.mealTitle); set("treat-price-label", copy.budget);
  set("treat-currency", region.symbol); set("treat-price-hint", copy.priceHint);
  set("treat-undo", choose("撤回上一筆", "撤銷上一筆", "Undo last entry"));
  set("treat-provider", copy.browseFood);
  $("treat-provider").href = copy.providerURL;
  $("lunch-button").addEventListener("click", () => open());
  $("treat-reveal").addEventListener("click", () => {
    if (!dialog.open || !amounts.masked(dialog)) return;
    amounts.reveal(dialog);
    refreshPrivacy();
    (price.disabled ? $("treat-undo") : price).focus();
  });
  price.addEventListener("input", () => {
    if (!session || amounts.masked(dialog)) return;
    session.price = price.value;
    if (valid(price.valueAsNumber)) writeKey(session.key, String(price.valueAsNumber));
    update();
  });
  $("treat-log").addEventListener("click", () => void change(false));
  $("treat-undo").addEventListener("click", () => void change(true));
  ArcadeRewards.subscribe(region.code, (demo, receipt) => { if (receipt && session?.demo === demo) void reload(); });
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    session = null; ++readVersion;
    clearPrices();
    if (location.hash === "#lunch") history.replaceState(null, "", location.pathname + location.search);
  });
  window.addEventListener("hashchange", () => { if (location.hash === "#lunch") open(); });
  return { open, update, refreshPrivacy };
}
