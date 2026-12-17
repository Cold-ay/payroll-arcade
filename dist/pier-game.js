const ArcadeFishing = (() => {
  const labels = {
    title: ["帶薪摸魚", "帶薪摸魚", "Fishing break"],
    notebook: ["去碼頭收集漁獲印", "到碼頭收集漁獲印章", "Collect stamps at the pier"],
    bringBack: [
      "喺碼頭撳「返去開工」，就可以帶新印返嚟。",
      "在碼頭按「回去上班」，就能帶回新印章。",
      "Choose “Back to work” at the pier to bring new stamps back.",
    ],
    harbors: [
      ["香港", "澳門", "台北", "紐約"],
      ["香港", "澳門", "台北", "紐約"],
      ["Hong Kong", "Macao", "Taipei", "New York"],
    ],
    species: [["魚", "滑鼠", "水靴"], ["魚", "滑鼠", "雨靴"], ["Fish", "Mouse", "Boot"]],
    stamped: ["已蓋印", "已蓋章", "Stamped"],
    missing: ["未蓋印", "未蓋章", "Not yet caught"],
    stampBook: ["圖鑑", "圖鑑", "Notebook"],
    stampNew: ["新印入手！已儲入圖鑑。", "新印章！已存入圖鑑。", "New stamp saved to your notebook!"],
    stampRepeat: ["重複印，呢個碼頭已經有喇。", "重複印章，這座碼頭已經收集過了。", "Repeat catch. You already have this stamp here."],
    stampRetry: ["重試儲存", "重試儲存", "Retry saving"],
    stampError: [
      "圖鑑暫時讀寫唔到，未儲到嘅印離開後會消失。可免費再玩。",
      "暫時無法讀寫圖鑑，未儲存的印章會在離開後消失。仍可免費玩。",
      "Storage unavailable. Unsaved stamps are lost on leaving. You can still fish for free.",
    ],
    stampSync: [
      "未能合併兩站圖鑑。請用站內連結再試，仍可免費摸魚。",
      "無法合併兩站的圖鑑。請從站內連結重試，仍可免費釣魚。",
      "Couldn’t merge notebooks. Retry using the site links. Fishing is still free.",
    ],
    dock: ["貓留咗支魚竿畀你。", "貓咪幫你留了一支釣竿。", "The cat saved you a fishing rod."],
    hint: [
      "等浮標一沉，撳一下提竿。",
      "等浮標沉下去，點一下收竿。",
      "Cast your line. Reel in when the float dips.",
    ],
    cast: ["拋竿摸魚", "拋竿釣魚", "Cast a line"],
    waiting: ["等緊魚上釣…", "等魚上鉤中…", "Waiting for a bite…"],
    bite: ["有嘢咬鈎！", "有魚上鉤了！", "Something’s biting!"],
    reel: ["提竿！", "收竿！", "Reel it in!"],
    fish: [
      "釣到一條魚！貓決定親自保管。",
      "釣到一條魚！貓咪決定親自保管。",
      "A fish! The cat volunteers to look after it.",
    ],
    mouse: [
      "釣到隻電腦滑鼠。貓話都算係餸。",
      "釣到一隻電腦滑鼠。貓說這樣也算獵物。",
      "A computer mouse. Technically, the cat says, that counts.",
    ],
    boot: [
      "釣到隻水靴！貓話差一隻就可以開工。",
      "釣到一隻雨靴！再來一隻貓咪就能上工了。",
      "One rain boot! The cat needs three more.",
    ],
    result: [
      "放低支竿返工，或者再摸一局。",
      "收竿回去上班，或是再釣一回。",
      "Head back to work or try another cast.",
    ],
    again: ["再摸一局", "再釣一回", "Cast again"],
    back: ["返去開工", "回去上班", "Back to work"],
    close: ["收竿返工", "收竿回去上班", "Put the rod away"],
    toy: ["紙箱潛艇", "紙箱潛艇", "Cardboard submarine"],
    sail: ["貓艇長，出發！", "貓艇長，出航！", "Captain Cat is off!"],
    sailHint: [
      "紙箱潛艇已經解鎖，想睇就拎出嚟玩。",
      "紙箱潛艇已解鎖，隨時都能重播。",
      "The submarine is yours to replay whenever you like.",
    ],
    replay: ["玩紙箱潛艇", "玩紙箱潛艇", "Launch the submarine"],
    saved: ["已收藏 · 摸魚玩具", "已收藏 · 摸魚玩具", "Collected · fishing toy"],
    offer: ["睇廣告解鎖紙箱潛艇", "看廣告解鎖紙箱潛艇", "Watch an ad to unlock the submarine"],
    consent: [
      "解鎖「紙箱潛艇」貓動畫",
      "解鎖「紙箱潛艇」貓咪動畫",
      "Unlock the cardboard submarine animation",
    ],
    disclosure: [
      "自選睇一則 Google 廣告，達到廣告要求就可以收藏同重播動畫。廣告可能有聲。Google 會收到 IP 等連線資料，亦可能用裝置儲存偵測無效流量。",
      "自選觀看一則 Google 廣告，達到廣告要求即可收藏並重播動畫。廣告可能有聲音。Google 會收到 IP 等連線資料，也可能使用裝置儲存空間偵測無效流量。",
      "Choose to view one Google ad to unlock this replayable animation in your collection. The ad may play sound. Google receives connection data such as your IP address and may use device storage for fraud detection.",
    ],
    prepare: ["同意並準備廣告", "同意並準備廣告", "Agree and load ad"],
    ready: ["播放廣告，解鎖紙箱潛艇", "播放廣告，解鎖紙箱潛艇", "Show ad and unlock submarine"],
    skip: ["繼續摸魚", "繼續釣魚", "Keep fishing"],
    loading: ["搵緊可播放嘅廣告…", "正在尋找可以播放的廣告…", "Looking for an available ad…"],
    nofill: [
      "今次冇廣告，貓照樣陪你釣魚。",
      "這次沒有可播放的廣告，貓咪照樣陪你釣魚。",
      "No ad available this time. You can keep fishing with the cat.",
    ],
    early: [
      "已收起廣告，想返工或者再摸魚都得。",
      "已關閉廣告，可以回去上班或繼續釣魚。",
      "Ad closed. Head back to work or cast again.",
    ],
    playing: ["廣告播放中", "廣告播放中", "Ad in progress"],
    privacy: ["私隱與廣告", "隱私與廣告", "Privacy and ads"],
    bagSave: ["返出糧台，收起玩具", "回薪水街機，收藏玩具", "Take the toy back to Payroll Arcade"],
    memory: [
      "動畫已解鎖。呢個瀏覽器暫時儲唔到，請返出糧台收起玩具。",
      "動畫已解鎖。目前瀏覽器無法儲存，請回薪水街機收藏玩具。",
      "Animation unlocked. Browser storage is unavailable. Return to Payroll Arcade to collect it.",
    ],
  };
  const codes = ["zh-HK", "zh-MO", "zh-TW", "en-US"];
  const key = "payroll-arcade.pier-toy.v1";
  const copy = (code) =>
    Object.fromEntries(
      Object.entries(labels).map(([k, v]) => [k, v[code === "en-US" ? 2 : code === "zh-TW" ? 1 : 0]]),
    );
  function owns() {
    try {
      return localStorage.getItem(key) === "submarine";
    } catch {
      return false;
    }
  }
  function save() {
    try {
      localStorage.setItem(key, "submarine");
      window.dispatchEvent(new CustomEvent("arcade-save", { detail: key }));
      return true;
    } catch {
      return false;
    }
  }
  function mount(root, { code, scene, atlas, motion, exit, hasToy, offer, requestAd, onReward, onCatch, onCast, privacyURL }) {
    const t = copy(code),
      find = (id) => root.querySelector('[data-pier="' + id + '"]');
    const art = ArcadePier.mount(find("view"), atlas, motion);
    const title = find("title"),
      note = find("note"),
      main = find("main"),
      extra = find("extra"),
      back = find("back"),
      policy = find("privacy");
    const nextAction = {
      dock: "cast",
      cast: "waiting",
      bite: "reel",
      caught: "again",
      sail: "again",
      consent: "prepare",
      loading: "loading",
      ready: "ready",
    };
    let phase = "closed",
      caught = "fish",
      stampNote,
      timer,
      attempt,
      generation = 0,
      granted = false,
      saved = true,
      message = "",
      offered = false;
    policy.textContent = t.privacy;
    policy.href = privacyURL;
    policy.hidden = true;
    function paint(focus = false) {
      if (phase === "closed") return;
      const highlighted =
        phase === "caught"
          ? caught
          : phase === "consent"
            ? "consent"
            : phase === "ready"
              ? "consent"
              : phase === "cast"
                ? "waiting"
                : phase === "loading"
                  ? "loading"
                  : phase;
      title.textContent = t[highlighted] || t.title;
      note.textContent =
        t[message] ||
        {
          dock: t.hint,
          cast: t.hint,
          bite: t.hint,
          caught: stampNote || t.result,
          sail: t.sailHint,
          consent: t.disclosure,
          ready: t.disclosure,
        }[phase] ||
        "";
      const watching = ["consent", "loading", "ready", "playing"].includes(phase);
      main.hidden = phase === "playing";
      main.disabled = phase === "cast" || phase === "loading";
      main.textContent = t[nextAction[phase]] || "";
      extra.hidden = true;
      if (phase === "caught" && (granted || hasToy() || offered)) {
        extra.textContent = granted || hasToy() ? t.replay : t.offer;
        extra.hidden = false;
      }
      back.textContent = watching ? t.skip : phase === "sail" && onReward ? t.bagSave : t.back;
      back.hidden = phase === "playing";
      policy.hidden = !watching;
      art.show(watching ? "caught" : phase, scene, caught);
      if (focus) (main.disabled || main.hidden ? back : main).focus({ preventScroll: true });
    }
    function change(next, notice = "", focus = false) {
      phase = next;
      message = notice;
      paint(focus);
    }
    function clearAttempt() {
      generation++;
      attempt?.cancel();
      attempt = null;
    }
    function close() {
      clearTimeout(timer);
      clearAttempt();
      phase = "closed";
      art.show("closed", scene, caught);
    }
    function award() {
      if (granted) return;
      granted = true;
      saved = onReward?.() !== false;
    }
    function prepare() {
      clearAttempt();
      const gen = generation;
      change("loading");
      const current = () => generation === gen && phase !== "closed";
      attempt = requestAd({
        ready() {
          if (current()) change("ready", "", true);
        },
        granted() {
          if (current()) award();
        },
        end(reason) {
          if (!current()) return;
          attempt = null;
          offered = false;
          if (granted) change("sail", saved ? "" : "memory", true);
          else change("caught", reason === "closed" ? "early" : "nofill", true);
        },
      });
    }
    main.addEventListener("click", () => {
      if (phase === "dock" || phase === "caught" || phase === "sail") {
        clearTimeout(timer);
        offered = false;
        onCast?.();
        change("cast");
        timer = setTimeout(
          () => {
            if (phase === "cast") change("bite");
          },
          900 + Math.random() * 850,
        );
      } else if (phase === "bite") {
        caught = ["fish", "mouse", "boot"][Math.floor(Math.random() * 3)];
        stampNote = onCatch?.(caught, scene);
        offered = Boolean(offer?.() && !hasToy() && !granted);
        change("caught", "", true);
      } else if (phase === "consent") {
        prepare();
      } else if (phase === "ready") {
        change("playing");
        if (!attempt?.show() && phase === "playing") {
          clearAttempt();
          offered = false;
          change("caught", "nofill", true);
        }
      }
    });
    extra.addEventListener("click", () => {
      if (phase !== "caught") return;
      if (granted || hasToy()) change("sail", "", true);
      else if (offered) change("consent", "", true);
    });
    back.addEventListener("click", () => {
      if (["consent", "loading", "ready"].includes(phase)) {
        clearAttempt();
        offered = false;
        change("caught", "", true);
      } else {
        close();
        exit();
      }
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && ["loading", "ready"].includes(phase)) {
        clearAttempt();
        offered = false;
        change("caught", "nofill");
      }
    });
    window.addEventListener("pagehide", close);
    return {
      setScene(next) {
        if (!codes.includes(next) || phase === "playing") return false;
        close();
        scene = next;
        change("dock");
        return true;
      },
      open(replay = false) {
        close();
        change(replay && (granted || hasToy()) ? "sail" : "dock");
      },
      close,
      refresh() {
        if (phase !== "closed") paint();
      },
      destroy() {
        close();
        art.destroy();
      },
    };
  }
  return { codes, key, copy, owns, save, mount };
})();
