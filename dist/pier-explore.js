/* A read-only album shared by the dashboard and the standalone fishing game. */
const ArcadeExplore = (() => {
  "use strict";
  function copy(code) {
    const text = (hk,tw,en) => code === "en-US" ? en : code === "zh-TW" ? tw : hk;
    return {
      title: text("四城探索","四城探索","City explorer"),
      close: text("關閉圖鑑","關閉圖鑑","Close album"),
      port: text("揀碼頭","選碼頭","Pick a pier"),
      intro: text("每城集齊三印，收一張明信片。","每座城市集滿三枚章，就能收到明信片。","Collect three stamps at a pier for its postcard."),
      next: name => text("下一站試吓" + name + "，揀碼頭睇吓仲欠咩印。","下一站試試" + name + "，選碼頭查看缺少的章。","Try " + name + " next. Pick a pier to see what’s missing."),
      end: text("十二印齊晒！揀個碼頭，重溫四城明信片。","十二枚章集滿了！選個碼頭，重溫四城明信片。","All 12 stamps! Pick a pier to revisit its postcard."),
      missing: items => text("仲欠","還差","Missing ") + items.join(code === "en-US" ? ", " : "、"),
      go: name => text("去" + name + "釣魚","去" + name + "釣魚","Fish in " + name),
      resume: text("繼續釣魚","繼續釣魚","Keep fishing"),
      card: text("明信片","明信片","Postcard"),
      unlocked: text("收到明信片喇！","收到明信片了！","Postcard unlocked!"),
      earned: name => text("解鎖「" + name + "」！","解鎖「" + name + "」！","Unlocked “" + name + "”!"),
      tour: text("四城打卡","四城打卡","Four piers"),
      tourHint: text("四個碼頭各蓋一印。","四座碼頭各收集一枚章。","Get a stamp at each pier."),
      tourDone: text("四個碼頭都留低咗貓腳印。","四座碼頭都有貓腳印了。","Paw prints on all four piers."),
      set: text("同城三印","同城三印","Pier set"),
      setHint: text("喺同一個碼頭釣齊三款。","在同一座碼頭釣齊三種漁獲。","Catch all three kinds at one pier."),
      setDone: text("揀滿三印嘅碼頭睇明信片。","選集滿三枚章的碼頭看明信片。","Pick a full row to view its postcard."),
      secret: text("隱藏成就","隱藏成就","Secret"),
      clue: text("唔使落餌，釣件有線又有滾輪嘅嘢。","釣起一件有線又有滾輪的東西。","Reel in something with a cord and a scroll wheel."),
      mouse: text("滑鼠都係餸","滑鼠也算菜","Mouse on the menu"),
      punchline: text("貓話落少少豉油，記得拔線先。","貓說要加點醬油，記得先拔線。","The cat suggests soy sauce. Unplug it first."),
      messages: [
        text("維港啲燈著晒，貓仲等緊尾班小輪。","維港亮起燈，貓還在等末班渡輪。","Harbour lights on. One cat waiting for the last ferry."),
        text("大三巴畫好喇，葡撻就畀貓食咗。","大三巴畫好了，葡式蛋塔卻被貓吃了。","A sketch of St. Paul’s. Only crumbs left of the tart."),
        text("數到 101 層，杯珍奶淨返啲冰。","數到 101 層，珍奶只剩冰塊了。","By floor 101, only the ice was left in our bubble tea."),
        text("自由女神舉火炬，貓舉起支魚竿。","自由女神舉起火炬，貓舉起釣竿。","Lady Liberty raises a torch. The cat raises a rod."),
      ],
      repeats: {
        fish: [
          text("呢條留聽日煎。","這條留到明天煎。","Saving this one for breakfast."),
          text("貓話要加多碗飯。","貓咪說要再添一碗飯。","The cat orders extra rice."),
        ],
        mouse: [
          text("今次個滾輪仲郁得！","這次的滾輪還能動！","This one still scrolls!"),
          text("又有滑鼠，鍵盤幾時上釣？","又是滑鼠，什麼時候釣到鍵盤？","Any sign of a keyboard down there?"),
        ],
        boot: [
          text("貓話又係左腳。","貓說又是左腳。","Another left boot, says the cat."),
          text("留嚟種貓草啱啱好。","拿來種貓草剛剛好。","Just the right size for cat grass."),
        ],
      },
    };
  }

  function mount(code, t, { travel, refresh, retry }) {
    const ui = copy(code), ports = ArcadePierBook.ports;
    const launch = document.querySelector("[data-book=explore]");
    const shortcut = document.getElementById("city-open");
    const dialog = document.createElement("dialog");
    dialog.id = "city-album";
    dialog.setAttribute("aria-labelledby","city-title");
    document.body.append(dialog);
    const find = selector => dialog.querySelector(selector);
    const rows = [], replies = new Map();
    let progress, scene, selected, warning, canRetry, fromRound;
    function build() {
      dialog.innerHTML = `
        <header><h2 id="city-title"></h2><b id="city-total"></b>
          <button id="city-close" type="button" autofocus>×</button>
        </header>
        <div class="city-body">
          <p id="city-intro" role="status"></p>
          <button id="city-retry" type="button" hidden></button>
          <div id="city-grid" role="group" aria-labelledby="city-label">
            <div class="city-columns"><span id="city-label"></span><span></span><span></span><span></span></div>
          </div>
          <div aria-live="polite" aria-atomic="true">
            <p id="city-missing"></p>
            <figure id="city-card" hidden>
              <div class="city-sky"><canvas aria-hidden="true"></canvas><span aria-hidden="true"></span></div>
              <figcaption><strong></strong><span></span></figcaption>
            </figure>
          </div>
          <button id="city-go" type="button"></button>
          <ul id="city-badges">
            <li data-award="tour"><strong></strong><b></b><small></small></li>
            <li data-award="set"><strong></strong><b></b><small></small></li>
            <li data-award="mouse"><strong></strong><b></b><small></small></li>
          </ul>
        </div>`;
      find("#city-title").textContent = ui.title;
      find("#city-close").setAttribute("aria-label",ui.close);
      find("#city-close").addEventListener("click",() => dialog.close());
      find("#city-retry").textContent = t.stampRetry;
      find("#city-retry").addEventListener("click",() => {
        retry();
        if (!canRetry) rows[ports.indexOf(selected)].row.focus();
      });
      find("#city-go").addEventListener("click",() => {
        dialog.close();
        travel(selected);
      });
      const labels = [ui.port,...t.species];
      Array.from(find(".city-columns").children).forEach((el,i) => el.textContent = labels[i]);
      ports.forEach((port,i) => {
        const row = document.createElement("button");
        row.type = "button";
        row.dataset.city = port;
        const name = document.createElement("span"), count = document.createElement("b");
        name.textContent = t.harbors[i];
        name.append(count);
        row.append(name);
        const icons = ArcadePierBook.kinds.map(kind => {
          const icon = document.createElement("canvas");
          icon.width = 28; icon.height = 22;
          icon.setAttribute("aria-hidden","true");
          ArcadePier.stamp(icon,kind);
          const cell = document.createElement("span");
          cell.append(icon);
          row.append(cell);
          return cell;
        });
        row.addEventListener("click",() => { selected = port; paint(); });
        find("#city-grid").append(row);
        rows.push({row,count,icons});
      });
    }

    function postcard(i) {
      const card = find("#city-card");
      if (card.dataset.port === selected) return;
      card.dataset.port = selected;
      const sky = ArcadePier.background(selected);
      sky.setAttribute("aria-hidden","true");
      card.querySelector("canvas").replaceWith(sky);
      card.querySelector(".city-sky span").textContent = ["HKG","MFM","TPE","NYC"][i];
      card.querySelector("strong").textContent = t.harbors[i] + " · " + ui.card;
      card.querySelector("figcaption span").textContent = ui.messages[i];
    }
    function badge(id, name, hint, count, target) {
      const row = find("[data-award="+id+"]"), done = count === target;
      row.classList.toggle("earned",done);
      row.querySelector("strong").textContent = name;
      row.querySelector("b").textContent = (done ? "✓ " : "") + (count ?? "—") + "/" + target;
      row.querySelector("small").textContent = hint;
    }
    function guidance(city) {
      if (warning) return warning;
      if (progress.complete) return ui.end;
      if (!city.card) return ui.intro;
      const next = progress.cities.reduce((best,row) =>
        !row.card && (!best || row.count > best.count) ? row : best,null);
      return ui.next(t.harbors[ports.indexOf(next.port)]);
    }
    function paint() {
      const index = ports.indexOf(selected), city = progress?.cities[index];
      find("#city-total").textContent = (progress?.total ?? "—") + "/12";
      find("#city-intro").textContent = guidance(city);
      find("#city-retry").hidden = !canRetry;
      rows.forEach(({row,count,icons},i) => {
        const city = progress?.cities[i];
        row.setAttribute("aria-pressed",String(ports[i] === selected));
        count.textContent = (city?.count ?? "—") + "/3";
        const status = icons.map((cell,j) => {
          const has = city?.stamps[j];
          cell.classList.toggle("marked",Boolean(has));
          cell.title = t.species[j] + " · " + (!city ? "—" : has ? t.stamped : t.missing);
          return cell.title;
        });
        row.setAttribute("aria-label",[t.harbors[i],count.textContent,...status].join(", "));
      });
      const missing = find("#city-missing");
      missing.hidden = !city || city.card;
      missing.textContent = !city || city.card ? "" : t.harbors[index] + " · " +
        ui.missing(t.species.filter((_,i) => !city.stamps[i]));
      find("#city-card").hidden = !city?.card;
      if (city?.card) postcard(index);
      find("#city-go").textContent = fromRound && scene === selected ? ui.resume : ui.go(t.harbors[index]);
      badge("tour",ui.tour,progress?.visited === 4 ? ui.tourDone : ui.tourHint,progress?.visited,4);
      badge("set",ui.set,progress?.best === 3 ? ui.setDone : ui.setHint,progress?.best,3);
      const found = progress?.mouse;
      badge("mouse",found ? ui.mouse : ui.secret,found ? ui.punchline : ui.clue,progress ? Number(found) : null,1);
    }
    function open(event) {
      refresh();
      if (!rows.length) build();
      fromRound = event.currentTarget === launch;
      selected = scene;
      paint();
      dialog.showModal();
      dialog.scrollTop = 0;
    }
    launch.addEventListener("click",open);
    launch.title = ui.title;
    if (shortcut) {
      shortcut.querySelector("span").textContent = ui.title;
      shortcut.addEventListener("click",open);
      shortcut.hidden = false;
    }
    function update(next,port,message,retryAvailable) {
      progress = next;
      scene = port;
      warning = message;
      canRetry = retryAvailable;
      const score = (progress?.total ?? "—") + "/12";
      if (shortcut) shortcut.querySelector("b").textContent = score;
      if (dialog.open) paint();
    }
    // Only a newly saved catch gets a one-line response. Reopening an
    // existing collection simply shows its cards, without re-awarding them.
    function newStamp(before,after,port) {
      if (!before || !after) return t.stampNew;
      const i = ports.indexOf(port);
      const lines = [t.stampNew];
      if (!before.mouse && after.mouse) lines.push(ui.earned(ui.mouse));
      if (before.visited < 4 && after.visited === 4) lines.push(ui.earned(ui.tour));
      if (!before.cities[i].card && after.cities[i].card) lines.push(ui.unlocked);
      return lines.join(" ");
    }
    function repeat(kind) {
      const options = ui.repeats[kind], index = replies.get(kind) || 0;
      replies.set(kind,(index+1)%options.length);
      return t.stampRepeat + " " + options[index];
    }
    return { update,newStamp,repeat };
  }
  return { mount };
})();
