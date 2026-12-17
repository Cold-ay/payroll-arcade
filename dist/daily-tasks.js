/* Optional local goals. Only the clock, bag and fishing game produce events.
   This module cannot start/stop a shift, spend points or issue inventory. */
const ArcadeDaily = (() => {
  "use strict";
  const calendar = typeof Roster === "undefined" ? require("./roster.js") : Roster;
  const tasks = ["fish","boot","tea","friday","five"];
  const dateKey = time => calendar.key(new Date(time));
  const friday = day => calendar.date(day).getDay() === 5;
  const validDay = day => typeof day === "string" && /^\d{4}-\d\d-\d\d$/.test(day) && dateKey(calendar.date(day)) === day;
  const unique = (a, test) => Array.isArray(a) && a.every(test) && a.length === new Set(a).size;
  function valid(row) {
    return row && validDay(row.day) && (row.choice === null || row.choice === "skip" || tasks.includes(row.choice)) &&
      unique(row.done, id => tasks.includes(id)) && unique(row.days, validDay) && row.days.length <= 5 &&
      (row.watch === null || typeof row.watch?.id === "string" && validDay(row.watch.day)) &&
      row.awards && typeof row.awards === "object" && !Array.isArray(row.awards) &&
      Object.entries(row.awards).every(([id,day]) => ["shades","nap"].includes(id) && validDay(day)) &&
      Boolean(row.awards.nap) === (row.days.length === 5) &&
      (!row.done.includes("friday") || row.awards.shades) && (!row.done.includes("five") || row.awards.nap);
  }

  // Only PA-10's confirmed current and last shift IDs can open or settle a visit.
  function observeShift(state, view, now, data, visible) {
    const date = dateKey(now), event = { date };
    const active = state.rosterClock ? view.payStatus === "work" : state.status === "running" && !view.due;
    if (visible && active && data?.current) {
      event.visit = { id:data.current.id, day:state.rosterClock ? view.key : date };
    }
    const id = data?.last?.id;
    if (!id) return event;
    if (state.rosterClock && id.includes("/")) {
      const slot = calendar.day(state.roster,state.pay,id.split("/")[1]);
      event.close = { id, onTime:slot.kind === "work" && slot.duration > 0 && now >= slot.endTime };
    } else if (!state.rosterClock && state.status === "finished" && id === state.activityId) {
      // The existing clock caps automatic shifts at the target, even after sleeping.
      const over = view.elapsed - Math.round(state.pay.hours * 3600000);
      event.close = { id, onTime:over >= 0 && over < 60000 };
    }
    return event;
  }

  function advance(saved, event) {
    if (saved !== undefined && !valid(saved)) throw new Error("Unrecognized daily task record");
    const { date, close, visit } = event;
    const row = saved ? { ...saved, done:[...saved.done], days:[...saved.days], awards:{...saved.awards} }
      : { day:date, choice:null, done:[], days:[], watch:null, awards:{} };
    // A late callback from yesterday must not reset a newer day's choices.
    if (date < row.day) return row;
    if (date !== row.day) {
      row.day = date;
      row.choice = null;
      row.done = [];
    }
    function complete(id) {
      if (!row.done.includes(id)) row.done.push(id);
    }
    function award(key, day, task) {
      if (row.awards[key]) return;
      row.awards[key] = day;
      complete(task);
    }
    if (close && row.watch?.id === close.id) {
      if (close.onTime && friday(row.watch.day)) award("shades",row.watch.day,"friday");
      row.watch = null;
    }
    if (visit) {
      // Keep one anchor across pause/resume, midnight and multiple dashboard tabs.
      if (row.watch?.id !== visit.id) row.watch = visit;
      const day = row.watch.day;
      if (row.days.length < 5 && !row.days.includes(day)) {
        row.days.push(day);
        if (row.days.length === 5) award("nap",day,"five");
      }
    }
    if (event.catch) {
      if (event.catch === "boot" && event.morning) complete("boot");
      complete("fish");
    }
    if (event.tea) complete("tea");
    if ("pick" in event) row.choice = event.pick;
    return row;
  }

  function available(id, row, options) {
    if (row.done.includes(id)) return true;
    switch (id) {
      case "tea": return options.tea;
      case "boot": return options.morning;
      case "friday": return !row.awards.shades && options.active && row.watch && friday(row.watch.day);
      case "five": return !row.awards.nap;
      default: return true;
    }
  }
  function suggest(row, options) {
    if (row.choice && available(row.choice,row,options)) return row.choice;
    if (row.done.length) return row.done[0];
    if (available("friday",row,options)) return "friday";
    return options.morning ? "boot" : "fish";
  }

  // One read-modify-write transaction per event. The out-of-band key is excluded
  // from backup-data's inventory allowlist. It never shares a payment transaction.
  async function update(key, events) {
    const db = await ArcadeRewards.openDatabase();
    try {
      return await new Promise((resolve,reject) => {
        const tx = db.transaction("bags","readwrite"), store = tx.objectStore("bags");
        const get = store.get(key);
        let result, changed;
        get.onsuccess = () => {
          try {
            result = events.reduce(advance,get.result);
            changed = JSON.stringify(result) !== JSON.stringify(get.result);
            if (changed) store.put(result,key);
          } catch { tx.abort(); }
        };
        tx.oncomplete = () => resolve({ row:result, changed });
        tx.onabort = () => reject(tx.error);
      });
    } finally { db.close(); }
  }

  function mount(region, onAwards) {
    const $ = id => document.getElementById(id), t = region.t;
    const dialog = $("daily-dialog"), open = $("daily-open"), go = $("daily-go"), skip = $("daily-skip");
    const itemId = { "zh-HK":"milk-tea", "zh-MO":"egg-tart", "zh-TW":"bubble-tea", "en-US":"deli-coffee" }[region.code];
    const treat = region.goals.find(goal => goal.id === itemId);
    const dateFormat = new Intl.DateTimeFormat(region.code,{ month:"short", day:"numeric" });
    const labels = {
      fish:["fish","釣起一件漁獲","免費玩，重複漁獲都計。"],
      boot:["boot","午飯前釣到水靴","中午 12 點前喺出糧台釣到水靴。"],
      tea:[treat.itemIcon || treat.icon,region.code === "zh-MO" ? "請貓食葡撻" : "請貓飲奶茶","餵貓一次，免費重播唔計。"],
      friday:["shades","星期五準時收工","按更表或計滿工時後一分鐘內收工，得墨鏡。"],
      five:["nap","累積陪工五日","集滿得新睡姿，唔使連續。夜更計開工嗰日。"],
      skip:["happy-cat","今日抖吓","聽日再嚟，進度照留。"],
      error:["disk","任務進度未能儲存","請喺呢個分頁重試，唔使再餵貓。"],
    };
    let owner, observation, date, morning, active, selected, viaTask, channel;
    const rows = new Map();
    function options() { return { morning, active, tea:owner.tea }; }
    function title(id) {
      return t(labels[id][1]) + (id === "five" ? " · " + owner.row.days.length + "/5" : "");
    }
    function details(id) {
      if (owner.row?.done.includes(id)) return "✓ " + t("今日完成");
      if (id === "boot" && !morning) return t("今日已過中午，聽日再試。");
      if (id === "tea" && !owner.tea) return t("有道具先揀，亦可以免費釣魚。");
      return t(labels[id][2]);
    }
    function buildOptions() {
      if (rows.size) return;
      for (const id of tasks) {
        const button = document.createElement("button"), icon = document.createElement("canvas");
        const name = document.createElement("strong"), note = document.createElement("small");
        button.type = "button";
        button.dataset.task = id;
        icon.setAttribute("aria-hidden","true");
        button.append(icon,name,note);
        $("daily-options").append(button);
        Pixels.draw(icon,labels[id][0]);
        rows.set(id,{ button,name,note });
        button.addEventListener("click",async () => {
          await pick(id);
          if (dialog.open) dialog.close();
        });
      }
    }
    function renderOptions() {
      if (!dialog.open) return;
      const { row, failed } = owner;
      $("daily-error").hidden = !failed;
      $("daily-error").textContent = failed ? t(labels.error[1]) : "";
      for (const [id,{ button,name,note }] of rows) {
        name.textContent = title(id);
        const earned = id === "friday" && row.awards.shades || id === "five" && row.awards.nap;
        note.textContent = earned ? "✓ " + t("已取得") : details(id);
        button.setAttribute("aria-pressed",String(id === selected));
        button.disabled = failed || !available(id,row,options());
        button.classList.toggle("completed",Boolean(earned || row.done.includes(id)));
      }
      for (const [key,label] of [["shades","墨鏡"],["nap","新睡姿"]]) {
        $("daily-" + key).textContent = t(label) + " · " + t(row.awards[key] ? "已取得" : "未取得");
      }
    }
    function paint() {
      const { row, failed } = owner;
      if (!row && !failed) return;
      selected = failed ? "error" : suggest(row,options());
      const done = row?.done.includes(selected), skipped = selected === "skip";
      const reward = selected === "friday" ? "墨鏡" : selected === "five" ? "新睡姿" : null;
      $("daily-date").dateTime = date;
      $("daily-date").textContent = dateFormat.format(calendar.date(date));
      $("daily-name").textContent = title(selected);
      $("daily-note").textContent = done && reward ? "✓ " + t("已取得") + " · " + t(reward) : details(selected);
      $("daily-panel").dataset.task = selected;
      $("daily-panel").classList.toggle("completed",Boolean(done));
      Pixels.draw($("daily-icon"),labels[selected][0]);
      open.disabled = failed;
      skip.hidden = failed;
      skip.textContent = t(skipped ? "再顯示" : "今日略過");
      go.hidden = Boolean(done) || !["boot","fish","tea","error"].includes(selected);
      go.textContent = t(failed ? "重試儲存" : selected === "tea" ? "揀好道具" : "去釣魚");
      renderOptions();
    }

    // Queue only the few distinct, uncommitted daily outcomes while the tab stays open.
    // Always merge against the last committed row, not another tab's cached view.
    function submit(input) {
      const session = owner;
      async function commit() {
        const event = await input;
        if (session !== owner) return false;
        const batch = [...session.retry,event];
        try {
          const { row, changed } = await update(session.key,batch);
          if (changed) channel?.postMessage(session.demo);
          if (session !== owner) return false;
          session.retry = [];
          session.failed = false;
          const first = !session.row, previous = session.row;
          session.row = row;
          onAwards?.(session.demo,row.awards);
          paint();
          if (!first && changed && !document.hidden && !$("boss-sheet").open && !document.body.classList.contains("companion")) {
            const fresh = row.done.find(id => previous.day !== row.day || !previous.done.includes(id));
            if (fresh && row.choice !== "skip") $("daily-status").textContent = t("今日完成") + " · " + title(fresh);
          }
          return true;
        } catch {
          if (session !== owner) return false;
          session.failed = true;
          if ("pick" in event) {
            session.retry = session.retry.filter(e => !("pick" in e));
            session.retry.push(event);
          } else if (event.tea || event.catch || event.close || event.visit) {
            const key = e => [e.date,e.catch,e.tea,e.morning,e.visit?.id,e.close?.id].join("/");
            if (!session.retry.some(e => key(e) === key(event))) session.retry.push(event);
          }
          paint();
          return false;
        }
      }
      return session.queue = session.queue.then(commit);
    }
    function observe(state, view, now, pending) {
      const today = dateKey(now), beforeNoon = new Date(now).getHours() < 12;
      if (owner?.demo !== state.demo) {
        owner = { demo:state.demo, key:[region.code,state.demo ? "demo" : "personal","cat-tasks.v1"],
          row:null, tea:false, failed:false, retry:[], queue:Promise.resolve() };
        if (dialog.open) dialog.close();
        open.disabled = go.hidden = skip.hidden = true;
        $("daily-name").textContent = $("daily-note").textContent = $("daily-status").textContent = "";
        observation = null;
      }
      if (date === today && morning === beforeNoon && observation === pending) return;
      const visible = !document.hidden;
      if (date !== today) $("daily-status").textContent = "";
      date = today;
      morning = beforeNoon;
      observation = pending;
      active = state.rosterClock ? view.payStatus === "work" : state.status === "running" && !view.due;
      void submit(pending.then(data => observeShift(state,view,now,data,visible)));
    }
    function inventory(demo, view, hidden) {
      if (owner?.demo !== demo) return;
      const canUse = Boolean(view && (view.counts[itemId] || !hidden && view.available >= treat.value));
      if (owner.tea !== canUse) { owner.tea = canUse; paint(); }
    }
    function used(demo, id) {
      if (owner?.demo === demo && id === itemId) void submit({ date:dateKey(Date.now()), tea:true });
    }
    function land(kind) {
      const now = new Date();
      void submit({ date:calendar.key(now), catch:kind, morning:now.getHours() < 12 });
    }
    function pick(id) {
      return submit({ date:dateKey(Date.now()), pick:id });
    }
    try {
      channel = new BroadcastChannel("payroll-arcade.cat-tasks.v1." + region.code);
      channel.onmessage = e => {
        if (owner?.demo === e.data) void submit({ date:dateKey(Date.now()) });
      };
    } catch { /* A returning tab also reads the committed row. */ }
    window.addEventListener("pageshow",e => {
      if (owner && e.persisted) void submit({ date:dateKey(Date.now()) });
    });
    document.addEventListener("visibilitychange",() => {
      if (owner && !channel && !document.hidden) void submit({ date:dateKey(Date.now()) });
    });
    open.addEventListener("click",() => {
      buildOptions();
      dialog.showModal();
      renderOptions();
      dialog.scrollTop = 0;
    });
    dialog.addEventListener("close",() => {
      if (!document.querySelector("dialog[open]")) (open.disabled ? go : open).focus({ preventScroll:true });
    });
    skip.addEventListener("click",() => { void pick(selected === "skip" ? null : "skip"); });
    go.addEventListener("click",() => {
      if (owner.failed) { void submit({ date:dateKey(Date.now()) }); return; }
      if (selected === "tea") {
        const picker = $("feed-item");
        if (picker.disabled) return;
        picker.value = itemId;
        picker.dispatchEvent(new Event("change"));
        picker.focus();
        picker.scrollIntoView({ block:"center" });
      } else {
        $("fish-button").click();
        viaTask = $("fishing-dialog").open;
      }
    });
    $("fishing-dialog").addEventListener("close",() => {
      if (viaTask && !document.querySelector("dialog[open]")) open.focus({ preventScroll:true });
      viaTask = false;
    });
    return { observe, inventory, used, land };
  }

  return { advance, observeShift, suggest, mount };
})();
if (typeof module !== "undefined" && module.exports) module.exports = ArcadeDaily;
