/* Local cat captions. Only a successful use or landing can supply a memory.
   Never reconstruct one from the inventory, task log or a shift receipt. */
const ArcadeCat = (() => {
  "use strict";
  const calendar = typeof Roster === "undefined" ? require("./roster.js") : Roster;
  const dayOf = now => calendar.key(new Date(now));
  const kinds = ["sip","snack","play","fish","mouse","boot"];
  const quietTime = 90000;
  const talkKey = "payroll-arcade.cat-talk.v1";
  const memoryKey = (code,demo) => "payroll-arcade.cat-memory.v1." + code + (demo ? ".demo" : ".personal");

  function phase(state,view,now) {
    const clock = new Date(now), hour = clock.getHours();
    let night;
    if (state.rosterClock) {
      const slot = calendar.slot(state.roster,view.key);
      if (view.payStatus !== "work") {
        if (view.payStatus === "after" && slot.kind === "work") return "finish";
        // At the end of an overnight shift the live clock already points at today's slot.
        const previous = calendar.add(view.key,-1), last = calendar.slot(state.roster,previous);
        if (last.kind === "work" && last.start + last.minutes >= 1440) {
          const end = calendar.date(previous);
          end.setMinutes(last.start + last.minutes);
          if (now >= end && now - end < 3600000 && state.rosterClock.since < end) return "finish";
        }
        return "rest";
      }
      night = slot.start >= 1080 || slot.start < 360 || slot.start + slot.minutes > 1440;
    } else {
      if (view.due || state.status === "finished") return "finish";
      if (state.status === "paused") return "rest";
      const start = new Date(now - view.elapsed).getHours();
      night = view.elapsed < 86400000 && (start >= 18 || start < 6);
    }
    if (night || hour >= 20 || hour < 6) return "night";
    if (hour >= 14) return "afternoon";
    if (hour >= 12) return "lunch";
    return "start";
  }

  // The second line is an alternative for work states, or yesterday's version for real events.
  const lines = {
    start: ["開工喇，空白鍵交畀我。"],
    monday: ["星期一喇？我都未瞓醒。","星期一，慢慢伸個懶腰先。"],
    lunch: ["夠鐘開飯，我個碗呢？","你諗食咩，我負責聞。"],
    afternoon: ["下晝茶時間，借個杯暖吓爪。","下晝啲字，好似識催眠。"],
    rest: ["抖吓先，鍵盤借我瞓。","你抖吓，我幫你霸住個位。"],
    night: ["夜更有我，貓眼最精神。","月光照住個鍵盤，我陪你。"],
    finish: ["收工喇，聽日先覆封電郵啦。","收工！搵個舒服位攤吓。"],
    sip: ["飲完嗰啖，鬚尾仲有一滴。","琴日你請嗰杯，我仲記得。"],
    snack: ["好味！等我舔埋隻爪先。","琴日你餵嗰啖，諗起都想舔爪。"],
    play: ["玩完一輪，對爪熱晒身。","琴日陪你玩，條尾都玩埋一份。"],
    fish: ["你釣到條魚，我睇實佢！","琴日你釣嗰條魚，我發夢都見到。"],
    mouse: ["釣到滑鼠？識唔識走㗎？","琴日釣嗰隻滑鼠，原來唔食芝士。"],
    boot: ["釣到隻水靴，仲差三隻！","琴日釣嗰隻水靴，啱啱夠放一隻爪。"],
  };
  function quote(region,id,second,original = region.channels[0].quote) {
    if (id === "start" && second) return original;
    const line = region.t(lines[id][Number(second)]);
    return region.code === "en-US" ? "“" + line + "”" : "「" + line + "」";
  }

  function recent(record,today) {
    return kinds.includes(record?.kind) && (record.day === today || record.day === calendar.add(today,-1));
  }
  function readMemory(key) {
    const raw = localStorage.getItem(key);
    if (raw === null) return null;
    const row = JSON.parse(raw);
    if (typeof row?.epoch !== "string" || !/^[0-9a-f]{16}$/.test(row.epoch) ||
        Object.keys(row).length !== 1 &&
        (Object.keys(row).length !== 3 || !kinds.includes(row.kind) || typeof row.day !== "string" ||
          !/^\d{4}-\d\d-\d\d$/.test(row.day) || dayOf(calendar.date(row.day)) !== row.day)) {
      throw new Error("Invalid cat memory");
    }
    return row;
  }
  // Rotating the opt-in token also invalidates actions that were awaiting a bag commit during a clear.
  function emptyMemory() {
    const bytes = crypto.getRandomValues(new Uint8Array(8));
    return { epoch:Array.from(bytes,n => n.toString(16).padStart(2,"0")).join("") };
  }

  function mount(region) {
    const $ = id => document.getElementById(id), t = region.t;
    const open = $("cat-chat"), dialog = $("cat-dialog"), caption = $("meme-quote"), face = $("cat-pose");
    const talk = $("cat-talk"), remember = $("cat-remember"), clear = $("cat-clear"), status = $("cat-status");
    let key, day, minute, previousState, previousStatus, mode, memory, prompt, until = 0;
    let enabled = true, channel = 0, original = "", alternate = false, localTalk = false, unreadable = false;
    const variants = new Map();

    function draw() {
      if (!key) return;
      const silent = $("boss-sheet").open;
      const id = prompt?.kind || mode;
      let line = "", pose = "happy-cat";
      if (!silent) {
        if (!enabled) { line = t("貓咪對白已關閉"); pose = "nap"; }
        else if (channel) line = original;
        else {
          pose = id === "rest" ? "nap" : "cat-" + id;
          const title = id === "start" && calendar.date(day).getDay() === 1 ? "monday" : id;
          line = quote(region,title,prompt ? prompt.yesterday : alternate,original);
        }
      }
      if (caption.textContent !== line) caption.textContent = line;
      if (face.dataset.pixel !== pose) Pixels.draw(face,pose);
      open.dataset.pose = silent || !enabled || channel ? "" : id;
    }

    function controls() {
      for (const [button,on] of [[talk,enabled],[remember,Boolean(memory)]]) {
        button.setAttribute("aria-pressed",String(on));
        button.lastElementChild.textContent = t(on ? "已開啟" : "已關閉");
      }
      clear.setAttribute("aria-disabled",String(!memory?.kind && !unreadable));
    }
    function notice(message = "",failed = false) {
      status.textContent = message ? t(message) : "";
      if (failed) status.dataset.error = "true";
      else delete status.dataset.error;
      controls();
    }
    function fail() { notice("未能儲存或讀取，請再試。",true); }
    function greet(event,now) {
      if (!enabled || channel || $("boss-sheet").open || document.hidden || now < until) return;
      prompt = { kind:event.kind,yesterday:event.day === calendar.add(dayOf(now),-1) };
      until = now + quietTime;
    }
    function sync(now = Date.now(),welcome = false) {
      if (!key) return;
      const prior = memory;
      try {
        if (!localTalk) enabled = localStorage.getItem(talkKey) !== "off";
        memory = readMemory(key);
        unreadable = false;
        if (memory?.kind && !recent(memory,dayOf(now))) {
          const expired = memory;
          memory = { epoch:expired.epoch };
          void change("expire",expired);
        }
        if (!enabled || prior?.epoch !== memory?.epoch) { prompt = null; until = 0; }
        if (memory?.kind && (welcome || !prior?.kind || prior.kind !== memory.kind || prior.day !== memory.day)) {
          greet(memory,now);
        }
        controls();
      } catch {
        memory = prompt = null;
        unreadable = true;
        fail();
      }
      draw();
    }

    function observe(state,view,now) {
      const profile = memoryKey(region.code,state.demo), tick = Math.floor(now/60000);
      const statusCode = view.due ? "due" : view.payStatus || state.status;
      if (key === profile && previousState === state && previousStatus === statusCode && minute === tick &&
          (!prompt || now < until)) return;
      previousState = state;
      previousStatus = statusCode;
      minute = tick;
      const today = dayOf(now), switched = key !== profile, newDay = today !== day;
      const next = phase(state,view,now);
      const overnight = next === "night" && mode === "night";
      if (switched) {
        if (dialog.open) dialog.close();
        key = profile;
        memory = null;
        variants.clear();
        $("cat-profile").textContent = t(state.demo ? "試玩紀錄" : "個人紀錄");
        notice();
      }
      if (switched || newDay || next !== mode) {
        mode = next;
        day = today;
        if (switched || !overnight) {
          alternate = variants.has(mode) ? !variants.get(mode) : false;
          variants.set(mode,alternate);
        }
        prompt = null;
        if (switched) until = 0;
      }
      if (prompt && now >= until) prompt = null;
      if (switched || newDay) sync(now,switched || !overnight);
      else draw();
    }

    // Serialize small local updates separately from the ledger and the inventory.
    async function change(action,event) {
      const target = key;
      function apply() {
        if (target !== key) return;
        let message = "";
        if (action === "off") {
          localStorage.removeItem(key);
          message = "記憶已關閉並清除。";
        } else if (action === "on") {
          if (!readMemory(key)) localStorage.setItem(key,JSON.stringify(emptyMemory()));
        } else if (action === "clear") {
          if (memory && readMemory(key)) localStorage.setItem(key,JSON.stringify(emptyMemory()));
          else localStorage.removeItem(key);
          message = "已清除貓咪記憶。";
        } else {
          const latest = readMemory(key);
          if (!latest || latest.epoch !== event.epoch) return;
          if (action === "expire") {
            if (event.day !== latest.day || event.kind !== latest.kind) return;
            localStorage.setItem(key,JSON.stringify({ epoch:latest.epoch }));
          } else {
            if (!recent(event,dayOf(Date.now())) || latest.day > event.day) return;
            localStorage.setItem(key,JSON.stringify(event));
          }
        }
        notice(message);
        sync();
      }
      try {
        if (window.navigator?.locks) await navigator.locks.request(target,apply);
        else apply();
      } catch { if (target === key) fail(); }
    }

    // Capture consent before the action, then call the closure only after success.
    function prepare(demo,kind) {
      if (key !== memoryKey(region.code,demo) || !kinds.includes(kind)) return;
      const profile = key, epoch = memory?.epoch;
      return () => {
        if (key !== profile || epoch !== memory?.epoch) return;
        const now = Date.now(), event = { day:dayOf(now),kind };
        if (epoch) void change("record",{ epoch,...event });
        else {
          // A one-off reply costs no storage and cannot be recalled on the next visit.
          greet(event,now);
          draw();
        }
      };
    }

    open.addEventListener("click",() => {
      if ($("boss-sheet").open) return;
      sync();
      dialog.showModal();
    });
    talk.addEventListener("click",() => {
      enabled = !enabled;
      prompt = null;
      draw();
      try {
        localStorage.setItem(talkKey,enabled ? "on" : "off");
        localTalk = false;
        notice();
      } catch { localTalk = true; fail(); }
    });
    remember.addEventListener("click",() => change(memory ? "off" : "on"));
    clear.addEventListener("click",() => {
      if (clear.getAttribute("aria-disabled") === "false") void change("clear");
    });
    window.addEventListener("storage",e => {
      if (!e.key || e.key === key || e.key === talkKey) { notice(); sync(); }
    });
    window.addEventListener("pageshow",() => sync());
    document.addEventListener("visibilitychange",() => { if (!document.hidden) sync(); });
    return {
      observe,prepare,
      // Only the active first-channel line belongs to the working cat.
      companion: () => open.dataset.pose ? caption.textContent : "",
      tune(index,line) {
        channel = index;
        original = line;
        draw();
      },
    };
  }
  return { phase,quote,recent,mount };
})();
if (typeof module !== "undefined" && module.exports) module.exports = ArcadeCat;
