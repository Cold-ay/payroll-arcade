/* A local PNG from a public receipt summary. No screenshot, ledger, profile or page URL. */
const ArcadeCard = (() => {
  "use strict";
  const filename = "payroll-arcade-card.png";
  const labels = ["餵貓", "玩玩具", "成功提竿", "新漁獲印"];

  // Use a fixed, fictional waterfront for every card, independent of the places visited.
  function waterfront(rect) {
    const bands = ["#171332", "#211941", "#2a2054", "#372765", "#48327b",
      "#604091", "#7b50a2", "#995baa", "#be68a2", "#e5849a", "#ffab8b", "#ffcf91"];
    bands.forEach((color, i) => rect(0, i * 12, 180, 12, color));
    for (let i = 0; i < 80; i++) {
      const x = (13 + i * 53) % 180, y = (7 + i * 37) % 102;
      if (x < 10 || x > 169 || y < 29 || y > 76) rect(x, y, 1, 1, i % 3 ? "#ad91da" : "#ffebab");
    }
    for (const [x,y,w] of [[-4,83,37],[116,94,30],[147,76,42],[21,104,42],[140,115,60]]) {
      rect(x, y, w, 1, "#ffc0c3"); rect(x+5, y-2, w-12, 2, "#df97c5");
      rect(x+10, y-3, 8, 1, "#df97c5"); rect(x-6, y+3, 13, 1, "#efa3be");
    }
    // Staggered silhouettes, rooftop beacons and lit windows.
    for (let i = 0; i < 27; i++) {
      const y = 119 + i * 17 % 13;
      rect(i*7, y, 8, 26, "#975395");
    }
    for (let i = 0; i < 14; i++) {
      const x = i*14-5, y = 99 + (i*13+7)%32, h = 145-y;
      rect(x, y, 13, h, "#352354"); rect(x, y, 3, h, "#583976");
      rect(x+3, y-3, 7, 3, "#352354"); rect(x+4, y-3, 5, 1, "#ffb09f");
      if (i%2 === 0) {
        rect(x+7, y-11, 1, 9, "#422857"); rect(x+7, y-12, 1, 2, "#fff5ae");
      }
      for (let j = 0; j < h-4; j+=4) {
        for (const k of [2,6,10]) rect(x+k, y+j+2, 2, 2,
          ["#986eb6","#ffce8f","#674b8a","#e588af","#836cb3"][(i+j+k)%5]);
      }
    }
    rect(0,144,180,26,"#433567"); rect(0,144,180,1,"#ffcec1");
    for (let i = 0; i < 90; i++) {
      rect(i*41%180, 146+i*13%22, 2+i%7, 1, ["#9173be","#fca7b2","#7662ab","#cf89b5"][i%4]);
    }
    rect(0,170,180,150,"#1b142f");
    rect(0,170,180,19,"#ac5669"); rect(0,170,180,2,"#ffca98");
    for (let i = -2; i < 182; i+=18) {
      rect(i,172,16,16,"#de806d"); rect(i,173,16,1,"#ffac80"); rect(i+3,183,10,1,"#bd6367");
    }
    rect(0,188,180,3,"#693554"); rect(0,191,180,4,"#342148");
    for (const [x,w,y] of [[45,90,172],[33,114,175],[41,98,178],[57,66,181]]) rect(x,y,w,3,"#723655");
    for (let y=198; y<320; y+=6) for (let x=2; x<180; x+=6) rect(x,y,1,1,"#36274f");
  }

  function draw(ctx, atlas, card, t, outfit) {
    // Six output pixels per pixel of artwork. Text is typeset at the full export resolution.
    const rect = (x,y,w,h,color) => {
      ctx.fillStyle = color;
      ctx.fillRect(x*6, y*6, w*6, h*6);
    };
    const icon = (name,x,y,size) => Pixels.paint(name,
      (dx,dy,w,h,color) => rect(x+dx*size, y+dy*size, w*size, h*size, color));
    const star = (x,y,color) => {
      rect(x-2,y,5,1,color); rect(x,y-3,1,7,color); rect(x,y,1,1,"#fff");
    };
    const sans = '"PingFang HK", "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif';
    function label(value, x, y, size, width, color, face = sans, shadow = false) {
      ctx.font = "800 " + size + "px " + face;
      const scale = Math.min(1, width*6 / ctx.measureText(value).width);
      ctx.font = "800 " + Math.floor(size*scale) + "px " + face;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (shadow) {
        ctx.fillStyle = "#362042";
        ctx.fillText(value,x*6,y*6+10);
      }
      ctx.fillStyle = color;
      ctx.fillText(value,x*6,y*6);
    }
    waterfront(rect);
    for (const [x,y] of [[16,23],[152,15],[171,42],[10,68],[46,88],[142,105],[29,123],[157,132]]) {
      star(x,y,"#fff5b3");
    }
    for (const x of [74,86,98]) {
      rect(x+1,16,3,1,"#ff759e"); rect(x+5,16,3,1,"#ff759e"); rect(x,17,9,3,"#ff759e");
      for (let i=1; i<=4; i++) rect(x+i,19+i,9-i*2,1,"#ff759e");
      rect(x+1,17,2,1,"#fff0e5"); rect(x+1,18,1,1,"#fff0e5");
    }
    for (const x of [36,126]) rect(x,34,18,1,"#9667bf");
    label(t("今日稱號"),90,34,46,64,"#f0dcff");
    // Only translated, fixed ranks enter the card. Break longer English titles between words.
    const words = card.rank.split(" ");
    if (words.length > 1 && card.rank.length > 17) {
      const mid = Math.ceil(words.length/2);
      label(words.slice(0,mid).join(" "),90,53,81,154,"#ffda78",sans,true);
      label(words.slice(mid).join(" "),90,68,81,154,"#ffda78",sans,true);
    } else label(card.rank,90,59,100,154,"#ffda78",sans,true);

    const [sx,sy] = card.pose === "sip" ? [80,56] : card.pose === "snack" ? [160,0] : [240,112];
    ctx.imageSmoothingEnabled = false;
    if (outfit) ctx.drawImage(outfit,0,78*6,180*6,117*6);
    else ctx.drawImage(atlas, sx, sy, 80, 56, 10*6, 74*6, 160*6, 112*6);

    // A punched arcade ticket with three activity counters and a stamp total.
    const ticket = (inset,color) => {
      rect(12+inset,200+inset,156-2*inset,78-2*inset,color);
      rect(9+inset,203+inset,162-2*inset,72-2*inset,color);
    };
    ticket(0,"#9466c1"); ticket(1,"#2a2045");
    const counts = [card.feeds, card.plays, card.reels];
    [38,90,142].forEach((x,i) => {
      if (i) rect(x-26,211,1,32,"#55416c");
      icon([card.pose === "sip" ? "tea" : "meal","gamepad","fish"][i],x-8,203,2/3);
      label(t(labels[i]),x,223,44,46,"#f5eaff");
      label(String(counts[i]),x,239,84,45,"#81f2d6",'"Arcade Meter", monospace');
    });
    for (let x=18; x<165; x+=6) rect(x,251,3,1,"#805b9f");
    for (const x of [8,166]) {
      rect(x,249,6,6,"#1b142f"); rect(x+1,248,4,8,"#1b142f");
    }
    star(27,264,"#ffda78"); star(153,264,"#ffda78");
    label(t(labels[3]) + "  ×  " + card.stamps,90,264,51,110,"#ffda78");
    label("P A Y R O L L   A R C A D E",90,294,39,119,"#dfc3ff","monospace");
    for (const x of [21,149]) {
      rect(x,293,10,1,"#956cc5"); rect(x+3,296,4,1,"#956cc5");
    }
  }

  async function render(card, t, outfit) {
    const atlas = new Image();
    if (!outfit) atlas.src = "assets/cat-reactions.png";
    await Promise.all([outfit ? null : atlas.decode(), document.fonts.load('84px "Arcade Meter"', "0123456789").catch(() => [])]);
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1920;
    draw(canvas.getContext("2d"), atlas, card, t, outfit);
    return new Promise((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("PNG unavailable")), "image/png");
    });
  }

  function shareable(blob) {
    if (!navigator.canShare || !navigator.share || typeof File === "undefined") return null;
    try {
      const file = new File([blob], filename, { type: "image/png", lastModified: 0 });
      const payload = { files: [file] };
      return navigator.canShare(payload) ? payload : null;
    } catch { return null; }
  }

  function mount(t) {
    const $ = name => document.getElementById("share-" + name);
    const dialog = $("preview"), image = $("image"), save = $("download"), send = $("native");
    const caption = $("caption"), status = $("status"), loading = $("loading");
    const message = "收工喇！隻貓封我做「{rank}」。 #出糧街機";
    let current;
    const active = session => session && session === current && dialog.open;

    function clear() {
      if (current?.url) URL.revokeObjectURL(current.url);
      current = null;
      image.removeAttribute("src");
      image.alt = "";
      save.removeAttribute("href");
      image.hidden = save.hidden = send.hidden = true;
      send.removeAttribute("aria-disabled");
      loading.hidden = false;
      caption.textContent = status.textContent = "";
      loading.textContent = t("製作緊收工卡…");
    }
    async function open(card, look) {
      if (dialog.open) return;
      clear();
      const session = { text: t(message).replace("{rank}", card.rank) };
      current = session;
      caption.textContent = session.text;
      dialog.showModal();
      dialog.scrollTop = 0;
      try {
        let outfit;
        if (look) {
          try { outfit = window.ArcadeOutfit.share(look,card.pose); }
          catch { /* The original card is still available if a look fails. */ }
        }
        const blob = await render(card, t, outfit);
        if (!active(session)) return;
        session.url = URL.createObjectURL(blob);
        image.src = session.url;
        image.alt = [card.rank, t(outfit ? "貓咪造型" : "戴黑超嘅橘貓陪你收工"),
          ...[card.feeds, card.plays, card.reels, card.stamps].map((n,i) => t(labels[i]) + " " + n)].join(" · ");
        await image.decode();
        if (!active(session)) return;
        loading.hidden = true;
        image.hidden = false;
        save.download = filename;
        save.href = session.url;
        save.hidden = false;
        session.payload = shareable(blob);
        send.hidden = !session.payload;
      } catch {
        if (active(session)) loading.textContent = t("未能製作圖片，可以複製短句或重開預覽。");
      }
    }
    $("copy").addEventListener("click", async () => {
      const session = current;
      if (!active(session)) return;
      try {
        await navigator.clipboard.writeText(session.text);
        if (active(session)) status.textContent = t("已複製短句。");
      } catch {
        if (!active(session)) return;
        caption.focus();
        window.getSelection()?.selectAllChildren(caption);
        status.textContent = t("請長按或手動複製短句。");
      }
    });
    send.addEventListener("click", async () => {
      const session = current;
      if (!active(session) || !session.payload || send.hasAttribute("aria-disabled")) return;
      // Keep keyboard focus while the system sheet is open.
      send.setAttribute("aria-disabled", "true");
      status.textContent = "";
      try {
        // The file is ready before this click, preserving transient user activation.
        await navigator.share(session.payload);
      } catch (error) {
        if (active(session)) status.textContent = t(error?.name === "AbortError"
          ? "已取消分享。" : "未能分享，可以先儲存 PNG。");
      } finally {
        if (active(session)) send.removeAttribute("aria-disabled");
      }
    });
    dialog.addEventListener("close", () => {
      if (dialog.open) return;
      clear();
      if (document.getElementById("receipt").open) document.getElementById("receipt-share").focus({ preventScroll: true });
    });
    return { open, close() { if (dialog.open) dialog.close(); } };
  }
  return { mount };
})();
