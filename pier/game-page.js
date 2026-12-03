(() => {
  const cfg = ArcadePierSettings,
    d = ArcadeFishing,
    connection = ArcadePierLink.game();
  const query = new URLSearchParams(location.search);
  const preferred = query.get("region") || connection.turn?.code || navigator.language;
  const code = d.codes.includes(preferred) ? preferred : /^en\b/i.test(preferred) ? "en-US" : "zh-HK";
  const scene = d.codes.includes(connection.turn?.scene) ? connection.turn.scene : code;
  const t = d.copy(code),
    me = document.getElementById("pier-page");
  document.documentElement.lang = code;
  document.title = t.title + " · Payroll Arcade";
  document.getElementById("pier-title").textContent = t.title;
  const label = document.getElementById("pier-privacy");
  label.textContent = t.privacy;
  const home = document.getElementById("pier-home");
  home.textContent = t.back;
  home.href = cfg.home + "/";
  const picker = document.getElementById("pier-language");
  picker.value = code;
  picker.addEventListener("change", () => {
    const u = new URL(location.href);
    u.searchParams.set("region", picker.value);
    location.replace(u.href);
  });
  let won = d.owns();
  if (connection.turn?.importOnly) {
    connection.returnToWork(won);
    return;
  }
  function canSave() {
    try {
      localStorage.setItem("pier-write-check", "1");
      localStorage.removeItem("pier-write-check");
      return true;
    } catch {
      return false;
    }
  }
  function grant() {
    won = true;
    const stored = d.save();
    connection.grant();
    return stored;
  }
  const round = d.mount(me, {
    code,
    scene,
    atlas: "/assets/cat-reactions.png",
    motion: matchMedia("(prefers-reduced-motion: reduce)"),
    exit: () => connection.returnToWork(won),
    hasToy: () => won,
    offer: () => PierRewarded.allowed() && canSave(),
    requestAd: PierRewarded.request,
    onReward: grant,
    privacyURL: "/privacy",
  });
  home.addEventListener("click", (e) => {
    if (connection.turn) {
      e.preventDefault();
      connection.returnToWork(won);
    }
  });
  if (won) connection.grant();
  round.open();
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) round.open();
  });
})();
