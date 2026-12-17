/* The last committed shift is the receipt. Opening or closing it never writes to storage. */
const ArcadeReceipt = (() => {
  "use strict";

  // Keep the cat's highlights independent of the clock, profile and financial details.
  function highlights(row, t) {
    const { feeds, plays, reels, newStamps, hadDrink } = row;
    let rank = plays ? "貓咪最佳玩伴" : "鍵盤守護員";
    if (feeds && reels) rank = hadDrink ? "飲茶摸魚兩項全能" : "開餐摸魚兩項全能";
    else if (feeds) rank = hadDrink ? "凍奶茶首席品評員" : "貓咪開餐專員";
    else if (reels) rank = "碼頭提竿高手";
    return { rank: t(rank), feeds, plays, reels, newStamps: [...new Set(newStamps)] };
  }

  const pose = row => row.hadDrink ? "sip" : row.feeds ? "snack" : "play";

  // The renderer gets no ledger, DOM content, location or stamp identifiers.
  function shareCard(row, t) {
    const { rank, feeds, plays, reels, newStamps } = highlights(row, t);
    return { rank, pose: pose(row), feeds, plays, reels, stamps: newStamps.length };
  }

  function suggestion(row) {
    if (!row.reels) return ["fish", "帶貓去碼頭釣魚"];
    if (!row.feeds) return ["meal", "請貓歎個茶點"];
    if (!row.plays) return ["plush-fish", "揀件玩具陪貓玩"];
    return ["location", "換個碼頭試手氣"];
  }

  function mount(region, amounts, ledger, cash, clock, nextGoal, wardrobe) {
    const $ = id => document.getElementById(id);
    const dialog = $("receipt"), opener = $("receipt-open"), t = region.t;
    const preview = ArcadeCard.mount(t);
    const write = (name, value) => { $("receipt-" + name).textContent = value; };
    let owner, last, pending;

    function clearDetails() {
      $("receipt-personal").hidden = true;
      write("income", "");
      write("hours", "");
      write("next", "");
      $("receipt-target-art").removeAttribute("data-pixel");
    }
    function details() {
      clearDetails();
      if (!dialog.open || !last) return;
      const state = ledger(), now = Date.now();
      const shift = ArcadeShiftActivity.phase(state, now);
      const matching = shift.ended && shift.id === last.id;
      write("heading", t(matching ? "收工紙" : "上更收工紙"));
      const [icon, prompt] = suggestion(last);
      let goal;
      if (!amounts.hidden) {
        const view = Payroll.snapshot(state, now);
        // A later shift (including the date after a night shift) cannot stand in for this one.
        if (matching) {
          write("income", cash(view.earned));
          write("hours", clock(view.elapsed));
          $("receipt-personal").hidden = false;
        }
        goal = nextGoal(view.total);
      }
      write("next", goal ? goal.name : t(prompt));
      Pixels.draw($("receipt-target-art"), goal ? goal.icon : icon);
    }

    function showStamps(stamps) {
      const labels = ArcadeFishing.copy(region.code), list = $("receipt-stamps");
      list.replaceChildren();
      $("receipt-no-stamps").hidden = stamps.length !== 0;
      list.hidden = !stamps.length;
      for (const stamp of stamps) {
        const [city, kind] = stamp.split(".");
        const port = labels.harbors[ArcadeFishing.codes.indexOf(city)];
        const species = labels.species[["fish", "mouse", "boot"].indexOf(kind)];
        const item = document.createElement("li"), icon = document.createElement("canvas");
        icon.width = 28; icon.height = 22;
        icon.setAttribute("aria-hidden", "true");
        ArcadePier.stamp(icon, kind);
        item.append(icon, port + " · " + species);
        list.append(item);
      }
    }
    function open() {
      if (!last || ledger().demo !== owner || document.hidden || document.querySelector("dialog[open]")) return;
      const card = highlights(last, t);
      $("receipt-demo").hidden = !owner;
      $("receipt-sky").replaceChildren(ArcadePier.background(last.cities.at(-1) || region.code));
      $("receipt-cat").dataset.pose = pose(last);
      write("rank", card.rank);
      for (const count of ["feeds", "plays", "reels"]) write(count, String(card[count]));
      showStamps(card.newStamps);
      dialog.showModal();
      wardrobe.showReceipt();
      details();
      dialog.querySelector(".receipt-body").scrollTop = 0;
    }
    $("receipt-share").addEventListener("click", () => {
      if (dialog.open && last && owner === ledger().demo) preview.open(shareCard(last,t),wardrobe.share());
    });
    dialog.addEventListener("close", () => {
      if (dialog.open) return;
      preview.close();
      clearDetails();
      if (!document.querySelector("dialog[open]")) (opener.hidden ? $("clock-button") : opener).focus({ preventScroll: true });
    });

    function follow(demo, observation) {
      if (owner !== demo) {
        owner = demo;
        last = null;
        opener.hidden = true;
        if (dialog.open) dialog.close();
      }
      pending = observation;
      observation.then(data => {
        if (observation !== pending) return;
        const next = data?.last;
        if (dialog.open && last?.id !== next?.id) dialog.close();
        last = next;
        opener.hidden = !last;
        if (dialog.open) details();
      });
    }
    function present(id) {
      if (!last || last.id !== id || owner !== ledger().demo) return false;
      open();
      return true;
    }
    return { follow, open, present, refreshPrivacy: details };
  }
  return { highlights, shareCard, suggestion, mount };
})();
if (typeof module !== "undefined" && module.exports) module.exports = ArcadeReceipt;
