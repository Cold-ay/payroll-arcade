import { editions, gameHref, guideHref } from "./editions.mjs";
import { fieldNotes } from "./field-notes.mjs";

const wording = {
  "zh-HK": {
    game: "帶薪摸魚", book: "碼頭速寫簿", studio: "出糧街機", home: "返出糧街機",
    method: "點樣睇浮標", catches: "漁獲圖鑑", port: "揀個碼頭", current: "今次釣到",
    stamps: "已蓋印", fresh: "未蓋印", collection: "已收集", perPort: "呢個碼頭",
    caption: "每個碼頭都有三樣嘢可以釣。提竿就會喺呢部機嘅圖鑑蓋印。同一個碼頭釣到相同漁獲，會沿用原本嗰個印。",
    noSave: "瀏覽器暫時儲唔到印。今次嘅印會留到你重新載入或者離開呢頁。", sketch: "睇呢幅畫嘅手記",
    spot: "喺畫面搵一搵", playPort: "去呢個碼頭拋竿", play: "返碼頭釣魚", guideNav: "跳至碼頭",
    privacy: "私隱與廣告", credits: "製作及原始碼", locale: "語言", apply: "套用",
    noScript: "開啟 JavaScript 就可以拋竿。下面嘅圖鑑同四個碼頭嘅手記都可以直接睇。",
  },
  "zh-TW": {
    game: "帶薪摸魚", book: "碼頭速寫簿", studio: "薪水街機", home: "回薪水街機",
    method: "怎麼看浮標", catches: "漁獲圖鑑", port: "選擇碼頭", current: "這一竿的漁獲",
    stamps: "已蓋章", fresh: "未蓋章", collection: "已收集", perPort: "這座碼頭",
    caption: "每座碼頭都有三種漁獲。收竿就會在這台裝置的圖鑑裡蓋章。在同一座碼頭釣起相同東西，會保留原來那枚印章。",
    noSave: "瀏覽器目前無法儲存印章。這次的印章會保留到你重新整理或離開這頁。", sketch: "閱讀這幅畫的手記",
    spot: "在畫面裡找找看", playPort: "到這座碼頭拋竿", play: "回碼頭釣魚", guideNav: "跳到碼頭",
    privacy: "隱私與廣告", credits: "製作與原始碼", locale: "語言", apply: "套用",
    noScript: "開啟 JavaScript 就能拋竿。下方的圖鑑和四座碼頭的手記都可以直接閱讀。",
  },
  "en-US": {
    game: "Fishing break", book: "Harbor sketchbook", studio: "Payroll Arcade", home: "Back to Payroll Arcade",
    method: "Reading the float", catches: "Catch notebook", port: "Choose a harbor", current: "On the line",
    stamps: "Stamped", fresh: "Not yet caught", collection: "Collected", perPort: "At this harbor",
    caption: "Each harbor has three catches. Landing one stamps this device’s notebook. A repeat at the same pier keeps the stamp you already have.",
    noSave: "Browser storage is unavailable. These stamps last until you reload or leave this page.", sketch: "Read the sketch notes",
    spot: "Spot it in the picture", playPort: "Cast at this harbor", play: "Back to fishing", guideNav: "Jump to a harbor",
    privacy: "Privacy and ads", credits: "Credits and source", locale: "Language", apply: "Apply",
    noScript: "Enable JavaScript to cast a line. You can read the catch notebook and all four illustrated harbor notes below without it.",
  },
};

const kinds = ["fish", "mouse", "boot"];
const codes = Object.keys(editions);
const escape = value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const image = (name, width, height, alt = "", lazy = false) =>
  `<img src="/art/${name}.png" width="${width}" height="${height}" alt="${escape(alt)}"${lazy ? ' loading="lazy"' : ""}>`;

function localeControl(code, copy, guide) {
  if (guide) return `<details class="language-menu"><summary>${editions[code].label}</summary>
    <nav aria-label="${copy.locale}">${codes.map(lang =>
      `<a href="${guideHref(lang)}" hreflang="${lang}" lang="${lang}"${lang === code ? ' aria-current="page"' : ""}>${editions[lang].label}</a>`).join("")}</nav></details>`;
  return `<form class="language-form" method="get" action="/">
    <label class="sr-only" for="pier-language">${copy.locale}</label>
    <select id="pier-language" name="region">${codes.map(lang =>
      `<option lang="${lang}" value="${lang}"${lang === code ? " selected" : ""}>${editions[lang].label}</option>`).join("")}</select>
    <button class="apply-language" type="submit">${copy.apply}</button></form>`;
}

function footer(code, copy, guide) {
  return `<div><a href="https://github.com/Cold-ay/payroll-arcade" rel="noreferrer">${copy.studio} · ${copy.credits}</a>
    <nav><a id="pier-home" href="${guide ? escape(gameHref(code)) : "https://payroll-arcade.pages.dev/"}">${guide ? copy.play : copy.home}</a>
    <a id="pier-privacy" href="/privacy">${copy.privacy}</a></nav></div>`;
}

function gamePage(code, copy, notes, round) {
  const sideNotes = codes.map(port => {
    const info = notes.ports[port], place = editions[port].slug;
    return `<div data-port-card="${port}"${port === code ? "" : " hidden"}>
      <h2>${escape(info.name)}</h2><p>${escape(info.brief)}</p>
      <a href="${guideHref(code)}#${place}">${copy.sketch}</a></div>`;
  }).join("");
  const catchCards = kinds.map(kind => {
    const info = notes.catches[kind];
    return `<article class="specimen" id="specimen-${kind}" data-specimen="${kind}">
      <div class="specimen-top">${image(kind, 80, 64, "", true)}<span class="stamp" data-stamp hidden></span></div>
      <h3 data-name>${escape(info.name)}</h3><p>${escape(info.identify)}</p><p data-note>${escape(info.note)}</p>
      </article>`;
  }).join("");
  const fallback = notes.ports[code];
  return `<main id="pier-page" class="page-wrap pier-surface" data-stamped="${copy.stamps}" data-fresh="${copy.fresh}">
    <header class="page-intro"><h1 id="pier-title">${copy.game}</h1><p>${escape(notes.introduction)}</p></header>
    <div class="play-layout">
      <section class="game-panel" aria-labelledby="pier-title">
        <div id="pier-poster">${image(editions[code].slug, 384, 144, fallback.name)}<noscript><p>${copy.noScript}</p></noscript></div>
        <div id="live-round" hidden>${round}</div>
        <article id="pier-catch-detail" class="catch-detail" aria-live="polite" hidden>
          <img data-catch-picture width="80" height="64" alt=""><div><span class="caption">${copy.current}</span>
          <h3 data-catch-name></h3><p data-catch-note></p></div>
        </article>
      </section>
      <aside class="port-panel"><div id="pier-scene-notes">${sideNotes}</div>
        <div id="pier-port-picker" hidden><label for="pier-port">${copy.port}</label>
        <select id="pier-port">${codes.map(port => `<option value="${port}"${port === code ? " selected" : ""}>${escape(notes.ports[port].name)}</option>`).join("")}</select></div>
      </aside>
    </div>
    <section class="method" aria-labelledby="method-heading"><h2 id="method-heading">${copy.method}</h2>
       <ol>${notes.steps.map(step => `<li><h3>${escape(step.title)}</h3><p>${escape(step.body)}</p></li>`).join("")}</ol></section>
    <section id="catch-notebook" class="notebook" aria-labelledby="catch-heading">
      <header><h2 id="catch-heading">${copy.catches}</h2><span id="pier-counts" hidden>
        ${copy.perPort} <strong id="port-count"></strong> · ${copy.collection} <strong id="book-count"></strong></span></header>
      <p>${escape(copy.caption)}</p><p id="pier-memory" hidden>${copy.noSave}</p>
      <div class="specimen-grid">${catchCards}</div>
    </section>
    </main>`;
}

function guidePage(code, copy, notes) {
  return `<main class="page-wrap sketchbook"><header class="page-intro"><h1>${copy.book}</h1>
    <p>${escape(notes.guideIntroduction)}</p></header>
    <nav class="harbor-index" aria-label="${copy.guideNav}">${codes.map(port =>
      `<a href="#${editions[port].slug}">${escape(notes.ports[port].name)}</a>`).join("")}</nav>
    ${codes.map((port, i) => {
      const entry = notes.ports[port], slug = editions[port].slug;
      return `<article id="${slug}" class="sketch">
        <figure>${image(slug, 384, 144, entry.brief, i > 0)}</figure>
        <div><h2>${escape(entry.name)}</h2><p>${escape(entry.sketch)}</p>
        <h3>${copy.spot}</h3><p>${escape(entry.look)}</p>
        <a class="text-link" href="${escape(gameHref(code, port))}">${copy.playPort}</a></div></article>`;
    }).join("")}</main>`;
}

export function renderPage({ template, round, code, guide = false, gameOrigin }) {
  const copy = wording[code === "zh-MO" ? "zh-HK" : code], notes = fieldNotes(code);
  const title = guide ? copy.book : copy.game;
  const nav = `<div><a class="wordmark" href="${escape(gameHref(code))}"><img src="/assets/coin.png" width="25" height="25" alt="">${copy.studio}</a>
    <nav>${guide ? `<a href="${escape(gameHref(code))}">${copy.game}</a>` : `<a href="${guideHref(code)}">${copy.book}</a>`}
    ${localeControl(code, copy, guide)}</nav></div>`;
  const scripts = ["pier-settings.js", "pier-art.js", "pier-game.js", "pier-link.js", "rewarded.js", "game-page.js"];
  const head = guide
    ? `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'">`
    : scripts.map(src => `<script defer src="/${src}"></script>`).join("\n  ");
  const canonical = guide ? guideHref(code) : code === "zh-HK" ? "/" : gameHref(code);
  const slots = { code, title, head, description: escape(guide ? notes.guideIntroduction : notes.introduction),
    canonical: escape(gameOrigin + canonical), navigation: nav, footer: footer(code, copy, guide),
    main: guide ? guidePage(code, copy, notes) : gamePage(code, copy, notes, round) };
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!Object.hasOwn(slots, key)) throw Error("Unknown page field: " + key);
    return slots[key];
  });
}
