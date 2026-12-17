const ArcadeLife = (() => {
  "use strict";

  const drinks = new Set(["milk-tea", "bubble-tea", "deli-coffee"]);
  const food = new Set([
    "egg-waffle", "two-dish-rice", "egg-tart", "pork-chop-bun", "portuguese-chicken",
    "egg-crepe", "fried-chicken", "beef-noodles", "pizza-slice", "everything-bagel",
    "ballpark-pretzel", "diner-burger",
  ]);

  function action(goal) {
    if (drinks.has(goal.id)) return "sip";
    // The Taiwan hot-pot reward is a fish cake. Hong Kong's is a miniature cooking pot.
    if (food.has(goal.id) || (goal.id === "hot-pot" && goal.itemIcon === "paw-cake")) return "snack";
    return "play";
  }

  const cantonese = {
    mealTitle: "準備食飯",
    treatTitle: "請自己歎吓",
    mealName: "叉燒滑蛋兩餸飯",
    mealIcon: "meal",
    mealPrice: 55,
    provider: "foodpanda",
    providerURL: "https://www.foodpanda.hk/",
    browseFood: "去 foodpanda 睇餐牌 ↗",
    budget: "預計店舖價錢",
    earned: "今更已賺",
    minutes: n => "約等於 " + n + " 分鐘人工",
    portions: n => "今更人工相當於 " + n + " 份午餐",
    treats: n => "用呢個價計，今更人工相當於 " + n + " 件",
    priceHint: "見到舖頭今日嘅價錢，可以改嚟計。",
    invalidPrice: "填一個大過零嘅價錢，再睇吓相當於幾多工時。",
    mealEncouragement: "貓幫你睇住個鍵盤。今日想食邊兩個餸？",
    treatEncouragement: "儲落嘅人工，都可以有一份係用嚟氹自己開心嘅。",
    tryTreat: "我都想歎吓",
    actionLabel: { snack: "畀貓食", sip: "畀貓飲", play: "畀貓玩" },
    actionHint: { snack: "每次食一份", sip: "每次飲一杯", play: "手信可以成日玩" },
    sceneName: { snack: "喵喵開餐", sip: "貓貓茶記", play: "貓爪驗貨" },
    unlockedScene: name => "新動畫「" + name + "」可以重播喇！",
    replay: "重播",
    feed: {
      choose: "揀道具畀貓", balance: points => "可用 " + points,
      buy: { sip: "請貓飲茶", snack: "請貓食嘢", play: "換畀貓玩" },
      use: { sip: "用袋內 1 杯", snack: "用袋內 1 份", play: "玩袋內玩具" },
      quote: { sip: "「啜一啖，醒晒！」", snack: "「好味到舔爪！」", play: "「再玩多次！」" },
      free: "免費重播", goals: "睇成就", retry: "再試一次", changed: "道具袋已更新，請再揀。",
    },
    theater: "已解鎖貓動畫",
    catWaiting: "用一次道具，就可以喺呢度重睇隻貓嘅反應。",
    usedMessage(kind, item) {
      if (kind === "snack") return "隻貓食咗一份「" + item + "」，舔舔嘴先繼續開工。";
      if (kind === "sip") return "隻貓飲咗一杯「" + item + "」，留低個貓爪杯印。";
      return "隻貓拍咗幾下「" + item + "」，收返入袋，下次再玩。";
    },
    gone: "呢件道具用晒喇，去成就簿可以再換。",
    bagEmpty: "個袋騰空咗。去成就簿換件道具畀貓啦！",
    pinCat: "只睇打字貓",
    pinNative: "將打字貓置頂",
    pinLive: "將貓同實時銀碼置頂",
    pinIntro: "揀貓同銀碼一齊置頂，或者播下面嘅打字貓短片。Safari 亦可以喺影片控制列揀「畫中畫」。",
    pinLimited: "小窗會循環播打字貓短片，實時銀碼喺出糧台。",
    pinRetry: "實時小窗今次開唔到。可以試下將下面嘅打字貓影片置頂。",
    pinOn: "小窗已經置頂，可以切去其他 app。只見到螢幕邊嘅箭嘴？撳一下就會展開。",
    pinUnavailable: "可以喺呢度睇打字貓。想置頂，撳一下影片睇吓控制列有冇「畫中畫」。",
    pinClosed: "瀏覽器收起咗小窗。可以喺下面再開打字貓影片。",
    previewCat: "打字貓陪工短片",
    rewardRule: "每賺 HK$1 就有 1 點，可以換道具畀貓。想請埋自己，揀「我都想歎吓」填店舖價。",
  };

  const taiwan = {
    mealTitle: "準備吃飯",
    treatTitle: "犒賞自己",
    mealName: "排骨便當",
    mealIcon: "meal",
    mealPrice: 100,
    provider: "foodpanda",
    providerURL: "https://www.foodpanda.com.tw/",
    browseFood: "去 foodpanda 看菜單 ↗",
    budget: "預估店家售價",
    earned: "這班已賺",
    minutes: n => "約等於 " + n + " 分鐘的薪水",
    portions: n => "這班的收入相當於 " + n + " 份午餐",
    treats: n => "照這個價格算，這班的收入相當於 " + n + " 件",
    priceHint: "可以填入店家今天的售價重新試算。",
    invalidPrice: "請填入大於零的價格，再看看相當於多久的工時。",
    mealEncouragement: "鍵盤有貓顧。今天的便當想配哪三樣菜？",
    treatEncouragement: "辛苦賺來的薪水，也可以留一點給喜歡的東西。",
    tryTreat: "我也想犒賞自己",
    actionLabel: { snack: "餵貓吃一份", sip: "請貓喝一杯", play: "拿給貓玩" },
    actionHint: { snack: "每次吃掉一份", sip: "每次喝掉一杯", play: "紀念品可以重複玩" },
    sceneName: { snack: "橘貓開飯", sip: "貓咪飲料店", play: "貓掌開箱" },
    unlockedScene: name => "解鎖了「" + name + "」，以後都能重播！",
    replay: "重播",
    feed: {
      choose: "選擇貓咪道具", balance: points => "可用 " + points,
      buy: { sip: "請貓喝珍奶", snack: "請貓吃一份", play: "換給貓玩" },
      use: { sip: "用袋內 1 杯", snack: "用袋內 1 份", play: "玩袋內玩具" },
      quote: { sip: "「喝一口，醒了！」", snack: "「好吃到舔爪！」", play: "「再玩一次！」" },
      free: "免費重播", goals: "看成就", retry: "再試一次", changed: "道具袋已更新，請重新選擇。",
    },
    theater: "已解鎖的貓咪動畫",
    catWaiting: "第一次使用道具後，就能在這裡重看貓咪的反應。",
    usedMessage(kind, item) {
      if (kind === "snack") return "貓咪吃了一份「" + item + "」，舔舔嘴準備上工。";
      if (kind === "sip") return "貓咪喝了一杯「" + item + "」，杯子上還有貓掌印。";
      return "貓咪撥了撥「" + item + "」，玩完放回袋裡了。";
    },
    gone: "這件道具用完了，可以到成就簿再換。",
    bagEmpty: "袋子空出來了，到成就簿換件道具給貓咪吧！",
    pinCat: "只看打字貓",
    pinNative: "將打字貓置頂",
    pinLive: "將貓咪和即時收入置頂",
    pinIntro: "可以把貓咪和即時收入一起置頂，也可以播放下方的打字貓影片。Safari 也能從影片控制列選擇「子母畫面」。",
    pinLimited: "小視窗會循環播放打字貓影片，即時收入可以在薪資面板查看。",
    pinRetry: "這次沒能開啟即時小視窗，可以試試將下方的打字貓影片置頂。",
    pinOn: "小窗已置頂，可以切換到其他 App。若只看到螢幕邊緣的箭頭，點一下就會展開。",
    pinUnavailable: "可以直接在這裡看打字貓。想要置頂，請點一下影片，查看控制列是否有「子母畫面」。",
    pinClosed: "瀏覽器收起了小視窗，可以從下方重新開啟打字貓影片。",
    previewCat: "打字貓陪班影片",
    rewardRule: "每賺 NT$1 就有 1 點，可以換道具給貓咪。點「我也想犒賞自己」，還能用店家的價格試算。",
  };

  const english = {
    mealTitle: "Lunch break",
    treatTitle: "Treat yourself",
    mealName: "Deli bagel sandwich",
    mealIcon: "bagel",
    mealPrice: 12,
    provider: "DoorDash",
    providerURL: "https://www.doordash.com/",
    browseFood: "Browse DoorDash ↗",
    budget: "Estimated shop price",
    earned: "Earned this shift",
    minutes: n => "About " + n + " " + (Number(n) === 1 ? "minute" : "minutes") + " of pay",
    portions: n => "This shift covers " + n + (Number(n) === 1 ? " lunch" : " lunches") + " at this price.",
    treats: n => "This shift covers " + n + (Number(n) === 1 ? " treat" : " treats") + " at this price.",
    priceHint: "Use the price on the menu or shelf for a closer estimate.",
    invalidPrice: "Enter a price above zero to see its equivalent in work time.",
    mealEncouragement: "The cat has keyboard duty. What sounds good for lunch?",
    treatEncouragement: "It’s your paycheck. A little of it can go toward something you love.",
    tryTreat: "Price it for myself",
    actionLabel: { snack: "Feed the cat", sip: "Give a drink", play: "Play together" },
    actionHint: { snack: "Uses one serving", sip: "Uses one drink", play: "Play with it anytime" },
    sceneName: { snack: "Snack attack", sip: "Coffee paws", play: "Paw inspection" },
    unlockedScene: name => "Unlocked “" + name + "”. Replay it anytime!",
    replay: "Replay",
    feed: {
      choose: "Choose a cat item", balance: points => points + " available",
      buy: { sip: "Give coffee", snack: "Feed the cat", play: "Get toy & play" },
      use: { sip: "Use 1 drink from bag", snack: "Use 1 serving from bag", play: "Play with toy" },
      quote: { sip: "“Wide awake!”", snack: "“Paw-licking good!”", play: "“Again!”" },
      free: "Free replay", goals: "See goals", retry: "Try again", changed: "Your bag changed. Choose again.",
    },
    theater: "Unlocked cat animations",
    catWaiting: "Use an item with the cat to save its reaction here.",
    usedMessage(kind, item) {
      if (kind === "snack") return "Today’s snack was “" + item + "”. The cat licked the plate clean.";
      if (kind === "sip") return "The cat finished “" + item + "” and left a paw print on the cup.";
      return "“" + item + "” passed the paw inspection. It’s back in your bag for next time.";
    },
    gone: "All used up. You can get another in Achievements.",
    bagEmpty: "Room for a treat or two. Open Achievements to redeem an item for the cat.",
    pinCat: "Watch the typing cat",
    pinNative: "Pin the cat video",
    pinLive: "Pin cat and live pay",
    pinIntro: "Pin the cat with your live pay or play the typing-cat video below. In Safari you can also choose Picture in Picture from the video controls.",
    pinLimited: "The floating video loops the typing cat. Live pay is on your dashboard.",
    pinRetry: "The live window didn’t open. Try pinning the cat video below.",
    pinOn: "Your cat is pinned. Switch to another app. If the window is tucked away, click the arrow at the edge of the screen.",
    pinUnavailable: "Watch the cat here. Click the video to check its controls for Picture in Picture.",
    pinClosed: "The browser closed the floating window. You can open the cat video below.",
    previewCat: "Looping video of the office cat typing",
    rewardRule: "Every $1 earned gives you 1 game point for virtual cat items. Choose “Price it for myself” to try the real shop price.",
  };

  const regions = {
    "zh-HK": cantonese,
    "zh-MO": {
      ...cantonese,
      mealName: "氹仔豬扒包",
      mealIcon: "chop-bun",
      mealPrice: 35,
      provider: "mFood",
      providerURL: "https://www.mfood.mo/index_mo.html",
      browseFood: "開啟 mFood 官網 ↗",
      mealEncouragement: "隻貓幫你敲多兩行。熱辣辣嘅豬扒包，趁熱食啦。",
      rewardRule: "每賺 MOP$1 就有 1 點，可以換道具畀貓。想請埋自己，揀「我都想歎吓」填店舖價。",
    },
    "zh-TW": taiwan,
    "en-US": english,
  };

  return { get: code => Object.hasOwn(regions, code) ? regions[code] : cantonese, action };
})();

if (typeof module !== "undefined" && module.exports) module.exports = ArcadeLife;
