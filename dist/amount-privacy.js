// Shared by dashboard tabs, including ordinary companion windows. Never written to a shift.
function mountAmountPrivacy(t, repaint, notify) {
  "use strict";
  const key = "payroll-arcade.hide-amounts.v1";
  const $ = id => document.getElementById(id);
  const button = $("amount-toggle"), confirm = $("amount-confirm");
  const dialogs = [$("settings"), $("milestones"), $("treat-dialog")];
  const mask = "••••";
  // A failed preference write must not disable writes to the payroll ledger.
  let localOnly = false;
  try { localOnly = sessionStorage.getItem(key) === "on"; } catch { /* Unavailable. */ }
  function read() {
    try { return localStorage.getItem(key) === "on"; }
    catch { return true; }
  }
  let hidden = localOnly || read();
  function reflect() {
    // The HTML starts covered. Only reveal the dashboard after reading the preference.
    document.body.classList.toggle("amounts-hidden", hidden);
    for (const node of document.querySelectorAll("main [data-private]")) node.hidden = hidden;
    const action = t(hidden ? "顯示銀碼" : "隱藏銀碼");
    $("amount-action").textContent = button.title = action;
    button.setAttribute("aria-label", action);
    button.setAttribute("aria-pressed", String(hidden));
    Pixels.draw(button.querySelector("canvas"), hidden ? "eye-off" : "eye");
  }
  function dismiss() {
    if (confirm.open) confirm.close();
    for (const dialog of dialogs) {
      if (dialog.open && dialog.dataset.revealed) dialog.close();
      delete dialog.dataset.revealed;
    }
  }
  function set(next) {
    if (hidden === next) return;
    hidden = next;
    reflect();
    dismiss();
    if (hidden && $("settings").open) $("settings").close();
    repaint();
  }
  function sync() { if (!localOnly) set(read()); }
  function fallback(needed) {
    localOnly = needed;
    try {
      if (needed && hidden) sessionStorage.setItem(key, "on");
      else sessionStorage.removeItem(key);
    } catch { /* Keep the current tab protected even if both stores are unavailable. */ }
  }
  button.addEventListener("click", () => {
    set(!hidden);
    try { localStorage.setItem(key, hidden ? "on" : "off"); fallback(false); }
    catch {
      fallback(true);
      notify(t("未能同步隱藏設定，請逐個分頁檢查。"));
    }
  });
  window.addEventListener("storage", event => {
    if (event.key === key || event.key === null) {
      fallback(false);
      sync();
    }
  });
  window.addEventListener("pageshow", sync);
  window.addEventListener("pagehide", dismiss);
  window.addEventListener("hashchange", dismiss);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) dismiss();
    sync();
  });
  for (const dialog of dialogs) dialog.addEventListener("close", () => {
    if (!dialog.open) delete dialog.dataset.revealed;
  });
  reflect();
  return {
    get hidden() { return hidden; },
    mask,
    masked: dialog => hidden && !(dialog.open && dialog.dataset.revealed),
    reveal(dialog) { if (hidden) dialog.dataset.revealed = "true"; },
  };
}
