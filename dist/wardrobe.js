/* The wardrobe persists only a selection. The existing notebook, tasks and
   weekly album remain the sole owners of the rewards. */
const ArcadeWardrobe = (() => {
  "use strict";
  const notebook = typeof ArcadePierBook === "undefined" ? require("./pier-book.js") : ArcadePierBook;
  const outfits = ["original","cafe","shades","nap"];
  const stamps = { ot:"mouse", beach:"fish", japan:"boot" };
  const themes = Object.keys(stamps);
  const stickers = ["tea","fish","waffles","tart"];
  const original = Object.freeze({ cafe:false,shades:false,nap:false,sticker:"",card:"" });
  const flags = outfits.slice(1);
  const key = (code,demo) => "payroll-arcade.wardrobe.v1."+code+"."+(demo ? "demo" : "personal");
  const plain = look => !look.theme && Object.keys(original).every(k => !look[k]);
  function decode(raw) {
    if (raw === null) return original;
    const row = JSON.parse(raw);
    // The extra field exists only while wearing a new theme. PA-18 outfits
    // round-trip unchanged, including after switching back to the café.
    const extra = row && Object.hasOwn(row,"theme");
    if (!row || Object.keys(row).length !== Object.keys(original).length + Number(extra) ||
        (extra && (!themes.includes(row.theme) || row.cafe)) ||
        !flags.every(k => typeof row[k] === "boolean") ||
        !(row.sticker === "" || stickers.includes(row.sticker)) ||
        !(row.card === "" || notebook.ports.includes(row.card))) throw Error("Unknown wardrobe format");
    return row;
  }
  function select(look,id) {
    if (id === "original") return original;
    if (id === "cafe" || themes.includes(id)) {
      const { theme,...rest } = look;
      if (id === "cafe") return { ...rest,cafe:!look.cafe };
      return theme === id ? rest : { ...rest,cafe:false,theme:id };
    }
    if (flags.includes(id)) return { ...look,[id]:!look[id] };
    const slot = stickers.includes(id) ? "sticker" : notebook.ports.includes(id) ? "card" : null;
    return slot ? { ...look,[slot]:look[slot] === id ? "" : id } : look;
  }
  function unlocks(mask,awards,icons) {
    const owned = new Set(["original",...icons]);
    for (const id of ["shades","nap"]) if (awards[id]) owned.add(id);
    for (const city of notebook.explore(mask)?.cities || []) {
      if (city.port === "zh-HK" && city.count) owned.add("cafe");
      for (const id of themes) if (city.stamps[notebook.kinds.indexOf(stamps[id])]) owned.add(id);
      if (city.card) owned.add(city.port);
    }
    return owned;
  }
  const used = look => [look.theme,...flags.filter(k => look[k]),look.sticker,look.card].filter(Boolean);
  const allowed = (look,owned) => used(look).every(id => owned.has(id));
  function publicLook({ cafe,shades,nap,sticker,theme }) {
    // A share never includes a city, a stamp date or a profile identifier.
    if (themes.includes(theme)) return { cafe:false,shades,nap,sticker,theme };
    return cafe || shades || nap || sticker ? { cafe,shades,nap,sticker } : null;
  }
  function pose(channel,reaction,nap) {
    if (reaction) return reaction === "sip" ? "sip" : null;
    if (channel === 2) return "sip";
    return channel === 0 ? nap ? "nap" : "work" : null;
  }

  function mount(region, destination, refresh, motionEnabled) {
    const t = region.t, $ = id => document.getElementById(id);
    const dialog = $("wardrobe"), notice = $("wardrobe-status"), preview = $("wardrobe-preview");
    const poster = $("wardrobe-original");
    const stage = $("outfit-stage"), receipt = $("outfit-receipt"), apply = $("wardrobe-apply");
    const names = { original:"原裝", cafe:"港式冰室", shades:"墨鏡", nap:"新睡姿",
      ot:"OT 地獄", beach:"財富自由", japan:"日本旅行",
      tea:"奶茶店長", fish:"鮮魚店長", waffles:"雞蛋仔店長", tart:"蛋撻店長" };
    const groups = [outfits,stickers,notebook.ports,["cafe",...themes]];
    const ports = ArcadeFishing.copy(region.code).harbors;
    const name = id => names[id] ? t(names[id]) : ports[notebook.ports.indexOf(id)];
    let demo, mask = null, awards = {}, motifs = [], owned = unlocks(null,{},[]);
    let saved = original, worn = original, draft = original, raw = null, unreadable = false;
    const loading = new Set(), failed = new Set();
    const tryAction = $("wardrobe-action");
    const actions = { ot:"試食公仔麵", beach:"試飲椰青", japan:"試歎熱茶" };
    const scenes = { ot:"深夜辦公室，黑眼圈貓食公仔麵", beach:"夏威夷恤貓喺沙灘飲椰青", japan:"和服貓喺溫泉旅館賞櫻歎茶" };
    let group = 0, focusItem, renderer, trying = false, previewTimer, feedback = "";
    let timer, animation, frame = 0;
    const selected = (look,id) => id === "original" ? plain(look) : used(look).includes(id);
    const describe = look => used(look).map(name).join(" · ") || name("original");

    function read() {
      const next = localStorage.getItem(key(region.code,demo));
      const look = decode(next);
      raw = next;
      saved = look;
      unreadable = false;
    }
    function load() {
      try { read(); }
      catch { unreadable = true; }
    }
    function profile(next) {
      if (demo === next) return;
      if (dialog.open) dialog.close();
      demo = next;
      awards = {}; motifs = [];
      saved = draft = original;
      load();
      reconcile();
    }
    function reconcile() {
      owned = unlocks(mask,awards,motifs);
      const next = used(saved).filter(id=>owned.has(id)).reduce(select,original);
      if (JSON.stringify(worn) !== JSON.stringify(next)) {
        worn = next;
        ensureArt(worn);
        refresh();
        showReceipt();
      }
      if (dialog.open) paint();
    }
    function sync() {
      if (demo === undefined) return;
      const before = raw;
      load();
      if (dialog.open && before !== raw) {
        draft = saved;
        trying = false;
        focusItem = groups[group].find(id=>selected(draft,id));
        ensureArt(draft);
        feedback = t("另一個分頁已換裝，已同步穿搭。");
      }
      reconcile();
    }
    window.addEventListener("storage",e => {
      if (e.key === null || e.key === key(region.code,demo)) sync();
    });
    window.addEventListener("pageshow",e => { if (e.persisted) sync(); });

    // Load the shared cat first, then only the currently worn or previewed
    // theme. A late response can populate the cache but never set the outfit.
    function ready(look) {
      return renderer && (!look.theme || renderer.themes[look.theme]);
    }
    function ensureArt(look) {
      if (plain(look) || ready(look)) return;
      const id = renderer ? look.theme : "art";
      if (loading.has(id) || failed.has(id)) return;
      loading.add(id);
      const script = document.createElement("script");
      script.onload = script.onerror = () => {
        script.remove();
        loading.delete(id);
        if (id === "art") renderer = window.ArcadeOutfit;
        if (!renderer || (id !== "art" && !renderer.themes[id])) failed.add(id);
        if (id === "art" && renderer) {
          ensureArt(worn);
          if (dialog.open) ensureArt(draft);
        }
        refresh();
        showReceipt();
        if (dialog.open) paint();
      };
      script.src = dialog.dataset[id];
      document.head.append(script);
    }
    function draw(canvas,look,action,step=0) {
      if (!plain(look) && ready(look) && action) {
        try {
          renderer.paint(canvas,look,action,destination.code,step);
          canvas.dataset.pose = action;
          canvas.dataset.theme = look.theme || (look.cafe ? "cafe" : "");
          canvas.hidden = false;
          return true;
        } catch {
          if (look.theme) delete renderer.themes[look.theme];
          else renderer = null;
          failed.add(look.theme || "art");
        }
      }
      canvas.hidden = true;
      return false;
    }
    // The small windows follow the applied outfit, never the fitting-room draft.
    // Remember each canvas separately so a still cat only repaints on change or resize.
    const portraits = new WeakMap();
    function companion(canvas, step = 0) {
      const box = canvas.parentElement;
      const width = box.clientWidth, height = box.clientHeight;
      const last = portraits.get(canvas);
      if (!canvas.hidden && last?.look === worn && last.step === step &&
          last.width === width && last.height === height) return;
      if (draw(canvas,worn,worn.nap ? "nap" : "work",step)) {
        portraits.set(canvas,{ look:worn, step, width, height });
      }
    }
    function showReceipt() {
      if (!$("receipt").open) return;
      const action = $("receipt-cat").dataset.pose === "sip" ? "sip" : worn.nap ? "nap" : "work";
      const custom = draw(receipt,worn,action);
      receipt.parentElement.setAttribute("aria-label",custom ? t("貓咪造型")+" · "+describe(worn) : t("戴黑超嘅橘貓陪你收工"));
    }
    function show(channel,reaction,moving) {
      if (timer !== undefined) clearTimeout(timer);
      if (dialog.open) paintPreview();
      const action = pose(channel,reaction,worn.nap);
      const own = draw(stage,worn,action);
      $("feed-reaction").classList.toggle("in-costume",Boolean(own && reaction));
      animation = own && moving ? action : null;
      if (animation) timer = setTimeout(tick,180);
      return own ? t("貓咪造型")+" · "+describe(worn) : "";
    }
    function tick() {
      if (!animation || document.hidden || $("boss-sheet").open) return;
      frame = (frame+1)%24;
      if (draw(stage,worn,animation,frame)) timer = setTimeout(tick,180);
      else refresh();
    }
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(() => {
        if (!plain(worn)) { refresh(); showReceipt(); }
        if (dialog.open) paintPreview();
      });
      observer.observe(stage.parentElement);
      observer.observe(receipt.parentElement);
      observer.observe(preview.parentElement);
    }

    function hint(id) {
      if (!id || id === "original") return t("揀選款式試穿，套用先會儲存。");
      if (id === "cafe") return t("香港碼頭集一印，取得圍裙、菠蘿油同冰室背景。");
      if (id === "ot") return t("任何碼頭釣到滑鼠就有，唔使加班。");
      if (id === "beach") return t("任何碼頭釣到魚就有，人工幾多都得。");
      if (id === "japan") return t("任何碼頭釣到水靴就有，計薪地區照舊。");
      if (id === "shades") return t("星期五開工並準時收工，取得金邊墨鏡。");
      if (id === "nap") return t("陪貓開工五日，唔使連續。飲茶時會醒返。");
      if (stickers.includes(id)) return t("喺對應嘅茶餐廳週卡集齊三印。款式每四週重複一次。");
      return t("喺呢個碼頭集齊三印。明信片唔會放上分享卡。");
    }
    function tile(id) {
      const button = document.createElement("button");
      const art = document.createElement("canvas"), title = document.createElement("strong"), state = document.createElement("small");
      button.type = "button";
      button.dataset.item = id;
      art.setAttribute("aria-hidden","true");
      if (stickers.includes(id)) ArcadeWeekly.paintSticker(art,id);
      else if (notebook.ports.includes(id)) {
        art.width = 60; art.height = 42;
        art.getContext("2d")?.drawImage(ArcadePier.background(id),178,0,178,124,0,0,60,42);
      } else Pixels.draw(art,({ original:"happy-cat",cafe:"apron",ot:"noodles",beach:"coconut",japan:"sakura" })[id] || id);
      title.textContent = name(id);
      button.append(art,title,state);
      button.addEventListener("click",() => {
        draft = select(draft,id);
        trying = false;
        focusItem = id;
        feedback = "";
        ensureArt(draft);
        paint();
      });
      return button;
    }
    const filters = Array.from($("wardrobe-filters").children);
    function chooseGroup(next) {
      group = next;
      filters.forEach((button,i) => button.setAttribute("aria-pressed",String(i===group)));
      $("wardrobe-list").replaceChildren(...groups[group].map(tile));
      focusItem = groups[group].find(id=>selected(draft,id)) || groups[group][0];
      paint();
    }
    filters.forEach((button,i) => button.addEventListener("click",()=>chooseGroup(i)));
    function paintPreview(step=0) {
      if (previewTimer !== undefined) clearTimeout(previewTimer);
      if (!dialog.open) return;
      const action = trying ? "special" : draft.nap ? "nap" : "work";
      const visible = draw(preview,draft,action,step);
      poster.hidden = visible;
      if (!step || !visible) {
        const label = trying && visible ? t(scenes[draft.theme]) : describe(visible ? draft : original);
        $("wardrobe-stage").setAttribute("aria-label",t("預覽")+" · "+label);
      }
      if (visible && draft.theme && motionEnabled() && !document.hidden && !$("boss-sheet").open) {
        previewTimer = setTimeout(()=>paintPreview((step+1)%24),180);
      }
    }
    tryAction.addEventListener("click",()=>{
      trying = !trying;
      paint();
    });
    dialog.addEventListener("close",()=>{
      if (dialog.open) return;
      clearTimeout(previewTimer);
      trying = false;
    });
    function paint() {
      paintPreview();
      $("wardrobe-current").textContent = t("穿緊")+" · "+describe(worn);
      tryAction.hidden = !draft.theme || !ready(draft);
      tryAction.textContent = draft.theme ? t(trying ? "睇返造型" : actions[draft.theme]) : "";
      tryAction.setAttribute("aria-pressed",String(trying));
      for (const item of $("wardrobe-list").children) {
        const id = item.dataset.item;
        item.setAttribute("aria-pressed",String(selected(draft,id)));
        item.classList.toggle("locked",!owned.has(id));
        item.lastElementChild.textContent = t(selected(worn,id) ? "穿緊" : owned.has(id) ? "已取得" : "未取得");
      }
      const missing = used(draft).filter(id => !owned.has(id));
      const target = missing.includes(focusItem) ? focusItem : missing[0] || focusItem;
      $("wardrobe-hint").textContent = (missing.length ? name(target)+" · " : "") + hint(target);
      const unavailable = failed.has("art") || failed.has(draft.theme);
      $("wardrobe-retry").hidden = !(unavailable || unreadable);
      if (unreadable) notice.textContent = t("讀唔到穿搭紀錄，原有資料會保留。");
      else if (unavailable) notice.textContent = t("造型載入失敗，暫用原裝。");
      else if (!plain(draft) && !ready(draft)) notice.textContent = t("載入造型中…");
      else notice.textContent = feedback;
      apply.disabled = unreadable || missing.length > 0 || !plain(draft) && !ready(draft);
      apply.textContent = t(missing.length ? "只供預覽" : "套用");
      $("wardrobe-reset").disabled = unreadable || plain(saved) && plain(draft);
    }
    poster.addEventListener("error",() => {
      if (poster.src.endsWith("-still.jpg")) poster.src = poster.src.replace("-still.jpg",".jpg");
    });
    function open() {
      sync();
      draft = worn;
      feedback = "";
      trying = false;
      poster.src = destination.poster;
      dialog.showModal();
      chooseGroup(draft.theme ? groups.length-1 : 0);
      dialog.scrollTop = dialog.querySelector(".wardrobe-content").scrollTop = 0;
    }
    function save(next) {
      if (unreadable || !allowed(next,owned) || (!plain(next) && !ready(next))) return;
      const storageKey = key(region.code,demo);
      try {
        if (localStorage.getItem(storageKey) !== raw) { sync(); return; }
        const value = JSON.stringify(next);
        localStorage.setItem(storageKey,value);
        if (localStorage.getItem(storageKey) !== value) throw Error("Write not committed");
        raw = value;
        saved = next;
      } catch {
        feedback = t("未能儲存。穿搭未變，請再試。");
        notice.textContent = feedback;
        return;
      }
      dialog.close();
      reconcile();
    }
    $("wardrobe-open").addEventListener("click",open);
    $("wardrobe-catalog").addEventListener("click",open);
    $("wardrobe-reset").addEventListener("click",()=>save(original));
    apply.addEventListener("click",()=>save(draft));
    $("wardrobe-retry").addEventListener("click",()=>{
      feedback = "";
      failed.delete("art");
      failed.delete(draft.theme);
      sync();
      ensureArt(draft);
      ensureArt(worn);
      $("wardrobe-close").focus();
    });
    return {
      profile, show, showReceipt, companion, share: () => ready(worn) ? publicLook(worn) : null,
      stamps(next) { if (mask !== next) { mask = next; reconcile(); } },
      daily(owner,next) { if (demo === owner) { awards = next; reconcile(); } },
      weekly(owner,next) { if (demo === owner) { motifs = next; reconcile(); } },
    };
  }
  return { original, select, unlocks, allowed, publicLook, decode, key, pose, mount };
})();
if (typeof module !== "undefined" && module.exports) module.exports = ArcadeWardrobe;
