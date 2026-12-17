/* One café card per local Monday and profile. A third distinct date IS the sticker.
   No reward balances, claim counter or historical payroll records to reconcile. */
const ArcadeWeekly = (() => {
  "use strict";
  const calendar = typeof Roster === "undefined" ? require("./roster.js") : Roster;
  const payroll = typeof Payroll === "undefined" ? require("./payroll.js") : Payroll;
  const dayOf = now => calendar.key(new Date(now));
  const validDate = day => typeof day === "string" && /^\d{4}-\d\d-\d\d$/.test(day) && dayOf(calendar.date(day)) === day;
  const monday = day => calendar.add(day,-((calendar.date(day).getDay()+6)%7));
  const count = 3;
  const storage = "weekly-cafe.v1";

  function validate(album) {
    if (!album || Object.prototype.toString.call(album) !== "[object Object]" ||
        !Object.entries(album).every(([week,days]) => validDate(week) && monday(week) === week &&
          Array.isArray(days) && days.length > 0 && days.length <= count &&
          Array.from(days).every((day,i) => validDate(day) && monday(day) === week && (!i || day > days[i-1])))) {
      throw new Error("Unrecognized weekly collection");
    }
  }

  // A late completion belongs to its real week, even if the dashboard has already rolled over.
  function advance(saved = {}, dates = []) {
    validate(saved);
    const album = { ...saved }, unlocked = [];
    let changed = false;
    for (const day of dates) {
      if (!validDate(day)) throw new Error("Invalid stamp date");
      const week = monday(day), prior = album[week] || [];
      if (prior.length === count || prior.includes(day)) continue;
      album[week] = [...prior,day].sort();
      changed = true;
      if (album[week].length === count) unlocked.push(week);
    }
    return { album,unlocked,changed };
  }

  // Manual transitions are observed at the ledger write, not on opening a finished save.
  function manualDay(before,after,now) {
    if (before.rosterClock || after.rosterClock || before.demo !== after.demo ||
        before.status === "finished" || after.status !== "finished") return null;
    const view = payroll.snapshot(before,now);
    const end = view.due ? before.started + view.elapsed - before.elapsed : now;
    return dayOf(end);
  }
  function rosterDay(state,now,result) {
    if (!state.rosterClock || !result?.closed || !result.last?.completed) return null;
    const day = result.last.id.split("/")[1];
    if (!validDate(day)) return null;
    const slot = calendar.day(state.roster,state.pay,day);
    return slot.kind === "work" && slot.duration > 0 && now >= slot.endTime ? dayOf(slot.endTime) : null;
  }

  // All regions share a non-spendable album. Demo and personal albums never mix.
  // Use the existing database but keep this key outside the backup inventory allowlist.
  async function update(demo,dates) {
    const key = ["all",demo ? "demo" : "personal",storage];
    const db = await ArcadeRewards.openDatabase();
    try {
      return await new Promise((resolve,reject) => {
        const tx = db.transaction("bags",dates.length ? "readwrite" : "readonly");
        const store = tx.objectStore("bags"), get = store.get(key);
        let next;
        get.onsuccess = () => {
          try {
            next = advance(get.result,dates);
            if (next.changed) store.put(next.album,key);
          } catch { tx.abort(); }
        };
        tx.oncomplete = () => resolve(next);
        tx.onabort = () => reject(tx.error);
      });
    } finally { db.close(); }
  }

  // Use the Monday's civil date so the design is stable across time zones and New Year.
  const motifs = ["tea","fish","waffles","tart"];
  function motif(week) {
    const d = calendar.date(week);
    const weeks = Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()) / 604800000);
    return motifs[(weeks%4+4)%4];
  }

  function sticker(canvas,week) {
    paintSticker(canvas,motif(week));
  }
  function paintSticker(canvas,icon) {
    if (canvas.dataset.motif === icon) return;
    canvas.dataset.motif = icon;
    canvas.width = canvas.height = 48;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const trim = { tea:"#50c7a5",fish:"#77bde8",waffles:"#fa8879",tart:"#bf92ee" }[icon];
    const paper = "#fff3c9", ink = "#332337", fur = "#ffa549", stripe = "#bc592f";
    const box = (x,y,w,h,c) => { ctx.fillStyle = c; ctx.fillRect(x,y,w,h); };
    for (const [x,y] of [[1,17],[39,4],[2,33]]) {
      box(x,y+2,7,3,paper); box(x+2,y,3,7,paper); box(x+2,y+2,3,3,"#ffbd40");
    }
    // Cut-out border, a striped café cap and two paws around this week's special.
    box(8,6,32,29,paper); box(6,12,36,22,paper); box(4,25,40,17,paper);
    box(7,39,34,6,paper); box(11,42,26,5,paper); box(15,1,18,11,paper);
    box(8,14,32,16,ink); box(10,8,28,26,ink); box(10,16,28,15,fur);
    box(12,10,24,20,fur); box(16,6,16,8,ink); box(17,3,14,6,ink);
    box(18,5,12,5,trim); box(16,9,16,3,"#e9fff0"); box(15,12,18,2,ink);
    for (const x of [19,23,27]) box(x,5,2,4,paper);
    for (const x of [12,33]) box(x,11,3,4,"#fa7575");
    for (const x of [19,23,27]) box(x,14,2,x===23?4:2,stripe);
    box(13,24,22,6,paper); box(21,23,6,4,paper); box(23,24,2,2,ink);
    for (const x of [14,28]) {
      box(x,20,6,2,ink); box(x+1,19,4,2,ink); box(x,23,5,2,"#ef7474");
    }
    box(7,29,34,11,ink); box(9,31,30,7,trim); box(9,38,30,5,ink);
    box(11,37,26,4,trim); box(14,41,20,4,paper);
    Pixels.paint(icon,(x,y,w,h,c) => box(12+x,22+y,w,h,c),paper);
    for (const x of [7,31]) {
      box(x,31,10,9,ink); box(x+1,32,8,6,fur); box(x+2,34,6,4,paper);
      box(x+4,36,2,2,"#f6b669");
    }
  }

  function mount(region, onStickers) {
    const $ = id => document.getElementById(id), t = region.t;
    const panel = $("weekly-panel"), browse = $("weekly-history"), list = $("weekly-list");
    const zoom = $("weekly-zoom"), retry = $("weekly-retry"), heading = $("weekly-range");
    const names = { tea:"奶茶店長",fish:"鮮魚店長",waffles:"雞蛋仔店長",tart:"蛋撻店長" };
    let owner, today, current, past, channel, observation;
    const dates = new Intl.DateTimeFormat(region.code,{ month:"numeric",day:"numeric" });
    function range(week) {
      const end = calendar.add(week,6);
      const until = week.slice(0,4) === end.slice(0,4) ? end.slice(5) : end;
      return (week+" – "+until).replaceAll("-",".");
    }

    function history() {
      const weeks = Object.keys(owner.album).filter(week => week < current).sort().reverse();
      const buttons = weeks.map(week => {
        const days = owner.album[week], done = days.length === count;
        const row = document.createElement("button"), art = document.createElement("canvas");
        const info = document.createElement("span"), detail = document.createElement("small");
        const total = document.createElement("b");
        row.type = "button";
        row.dataset.week = week;
        art.setAttribute("aria-hidden","true");
        info.textContent = range(week);
        detail.textContent = t(done ? names[motif(week)] : "未集齊");
        info.append(detail);
        total.textContent = days.length + "/3";
        row.append(art,info,total);
        if (done) sticker(art,week);
        else Pixels.draw(art,"receipt");
        row.addEventListener("click",() => navigate(week));
        return row;
      });
      const focused = document.activeElement?.dataset.week;
      list.replaceChildren(...buttons);
      if (!weeks.length) list.textContent = t("有集過印嘅週卡，下星期開始可以喺度睇返。");
      if (focused) buttons.find(button => button.dataset.week === focused)?.focus({preventScroll:true});
    }

    function render() {
      const { album,failed } = owner;
      const progress = album ? (album[current]?.length || 0) + "/3" : "…";
      $("weekly-count").textContent = failed ? "!" : progress;
      $("weekly-open").classList.toggle("complete",progress === "3/3");
      if (panel.hidden || !$("milestones").open) return;
      $("weekly-error").hidden = !failed;
      $("weekly-loading").hidden = Boolean(album) || failed;
      $("weekly-body").hidden = !album;
      if (!album) return;
      const archive = past === "history";
      const week = archive ? current : past || current;
      heading.textContent = archive ? t("往週紀錄") : range(week);
      browse.textContent = t(archive ? "返回本週" : "往週紀錄");
      list.hidden = !archive;
      $("weekly-card").hidden = archive;
      if (archive) { history(); return; }

      const days = album[week] || [], done = days.length === count;
      $("weekly-title").textContent = t(past ? "茶餐廳集印卡" : "本週茶餐廳");
      $("weekly-progress").textContent = days.length + "/3";
      $("weekly-current").hidden = !past;
      $("weekly-how").hidden = Boolean(past);
      $("weekly-hint").textContent = t(done ? "已集齊，貼紙永久保留。" : past ? "未集齊，已收集嘅印會保留。" :
        days.includes(today) ? "今日已集印。" : "集齊三日，解鎖店長貼紙。");
      for (const [i,tile] of Array.from($("weekly-stamps").children).entries()) {
        tile.classList.toggle("earned",Boolean(days[i]));
        tile.lastElementChild.textContent = days[i] ? "✓ " + dates.format(calendar.date(days[i])) : t("待收集");
      }
      $("weekly-reward").classList.toggle("earned",done);
      $("weekly-reward-name").textContent = t(names[motif(week)]);
      $("weekly-reward-state").textContent = t(done ? "已收藏貼紙" : "貼紙未解鎖");
      sticker($("weekly-art"),week);
      zoom.hidden = !done;
      zoom.textContent = t(zoom.getAttribute("aria-expanded") === "true" ? "縮小貼紙" : "放大貼紙");
    }
    function navigate(target) {
      past = target;
      zoom.setAttribute("aria-expanded","false");
      render();
      panel.scrollTop = 0;
      heading.focus({preventScroll:true});
    }

    // Serialize this tab's writes. Other tabs merge their dates in the same IDB transaction.
    // A failed batch stays local to its original profile until a successful retry.
    function submit(day = null) {
      const session = owner;
      async function commit() {
        if (day) session.pending.add(day);
        try {
          const result = await update(session.demo,[...session.pending]);
          session.pending.clear();
          session.failed = false;
          session.album = result.album;
          if (result.changed) channel?.postMessage(session.demo);
          if (session !== owner) return;
          onStickers?.(session.demo,Object.keys(result.album).filter(week => result.album[week].length === count).map(motif));
          if (result.unlocked.length && !document.hidden && !$("boss-sheet").open && !document.body.classList.contains("companion")) {
            $("weekly-status").textContent = t("已收藏貼紙") + " · " + t(names[motif(result.unlocked[0])]);
          }
        } catch { session.failed = true; }
        if (owner === session) render();
      }
      session.queue = session.queue.then(commit);
    }
    function clock(now) {
      const day = dayOf(now);
      if (today === day) return;
      today = day;
      const week = monday(day);
      if (week !== current) {
        current = week;
        $("weekly-status").textContent = "";
        zoom.setAttribute("aria-expanded","false");
      }
      render();
    }
    function observe(state,now,pending) {
      if (owner?.demo !== state.demo) {
        owner = { demo:state.demo,album:null,pending:new Set(),queue:Promise.resolve() };
        today = past = observation = null;
        $("weekly-status").textContent = "";
        submit();
      }
      clock(now);
      if (state.rosterClock && observation !== pending) {
        observation = pending;
        const session = owner;
        pending.then(result => {
          const day = rosterDay(state,now,result);
          if (day && owner === session) submit(day);
        });
      }
    }
    function stamp(demo,now = Date.now()) {
      if (demo !== owner?.demo) return;
      clock(now);
      submit(dayOf(now));
    }
    function manual(before,after,now) {
      const day = manualDay(before,after,now);
      if (day && before.demo === owner?.demo) submit(day);
    }

    try {
      channel = new BroadcastChannel("payroll-arcade." + storage);
      channel.onmessage = e => { if (owner && e.data === owner.demo) submit(); };
    } catch { /* Opening the album also refreshes the committed dates. */ }
    window.addEventListener("pageshow",e => { if (owner && e.persisted) submit(); });
    document.addEventListener("visibilitychange",() => {
      if (owner && !document.hidden) { clock(Date.now()); if (!channel) submit(); }
    });
    browse.addEventListener("click",() => navigate(past === "history" ? null : "history"));
    $("weekly-current").addEventListener("click",() => navigate(null));
    retry.addEventListener("click",() => { submit(); $("weekly-tab").focus(); });
    zoom.addEventListener("click",() => {
      zoom.setAttribute("aria-expanded",String(zoom.getAttribute("aria-expanded") !== "true"));
      render();
      $("weekly-reward").scrollIntoView({block:"nearest"});
    });
    function show() {
      past = null;
      zoom.setAttribute("aria-expanded","false");
      panel.scrollTop = 0;
      clock(Date.now());
      render();
      if (!owner.failed) submit();
    }
    return { observe,stamp,manual,show };
  }
  return { monday,advance,manualDay,rosterDay,motif,paintSticker,mount };
})();
if (typeof module !== "undefined" && module.exports) module.exports = ArcadeWeekly;
