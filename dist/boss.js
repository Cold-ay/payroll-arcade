// This workbook only renders fictional examples. It has no access to the payroll model.
function mountOffice(t, enter, leave) {
  "use strict";
  const $ = id => document.getElementById(id);
  const button = $("boss-button"), dialog = $("boss-sheet"), table = $("office-table");
  const tabs = Array.from(document.querySelectorAll(".sheet-tabs button"));
  const sheets = [
    {
      title: "季度工作項目跟進", label: "季度工作項目跟進試算表",
      rows: [
        ["工作項目", "負責組別", "進度", "狀態", "備註"],
        ["供應商資料整合", "營運", "82%", "進行中", "已覆核"],
        ["月度數據整理", "分析", "100%", "已完成", "已歸檔"],
        ["成本預算核對", "財務", "67%", "進行中", "待確認"],
        ["內部流程檢視", "行政", "75%", "進行中", "本週跟進"],
        ["下季人手安排", "營運", "50%", "待覆核", "草擬中"],
      ],
    },
    {
      title: "例會跟進事項", label: "例會跟進事項試算表",
      rows: [
        ["跟進事項", "負責組別", "限期", "狀態", "備註"],
        ["發送會議紀錄", "行政", "週一", "已完成", "已歸檔"],
        ["核對意見清單", "分析", "週二", "待覆核", "已收齊"],
        ["更新值班安排", "營運", "週三", "進行中", "待確認"],
        ["整理培訓教材", "行政", "週四", "進行中", "草擬中"],
        ["確認下次議程", "營運", "週五", "待確認", "本週跟進"],
      ],
    },
    {
      title: "網站改版進度", label: "網站改版進度試算表",
      rows: [
        ["項目階段", "負責組別", "進度", "狀態", "下一步"],
        ["整理頁面清單", "營運", "100%", "已完成", "歸檔"],
        ["設計首頁版面", "設計", "90%", "待覆核", "確認配色"],
        ["更新說明文件", "編輯", "65%", "進行中", "校對文字"],
        ["測試搜尋功能", "技術", "40%", "進行中", "整理結果"],
        ["檢查流動版", "設計", "25%", "進行中", "調整間距"],
      ],
    },
  ];
  let current;
  function select(sheet) {
    if (!table.rows.length) {
      for (let row = 0; row <= 40; row++) {
        const tr = table.insertRow();
        for (let col = 0; col <= 9; col++) {
          const cell = document.createElement(row && col ? "td" : "th");
          if (!row && col) cell.textContent = String.fromCharCode(64 + col);
          if (row && !col) cell.textContent = row;
          if (row === 4 && col >= 2 && col <= 6) cell.className = "sheet-label";
          tr.append(cell);
        }
      }
    }
    table.setAttribute("aria-label", t(sheet.label));
    $("sheet-formula").textContent = table.rows[2].cells[2].textContent = t(sheet.title);
    sheet.rows.forEach((row, r) => row.forEach((value, c) => {
      table.rows[r + 4].cells[c + 2].textContent = t(value);
    }));
    tabs.forEach((tab, index) => tab.setAttribute("aria-pressed", String(sheets[index] === sheet)));
    table.parentElement.scrollTo(0, 0);
    current = sheet;
  }
  tabs.forEach((tab, index) => tab.addEventListener("click", () => select(sheets[index])));

  let origin;
  function open(target) {
    if (dialog.open || document.querySelector("dialog[open]:not(#pin-help)")) return;
    origin = { target: target === document.body ? button : target, x: window.scrollX, y: window.scrollY };
    const choices = sheets.filter(sheet => sheet !== current);
    dialog.showModal();
    select(choices[Math.floor(Math.random() * choices.length)]);
    enter();
  }
  button.addEventListener("click", () => open(button));
  // Native focus returns before the queued close event. Restore in the same frame,
  // before a new scroll or activation can be overwritten by the previous one.
  new MutationObserver(() => {
    if (dialog.open || !origin) return;
    leave();
    const { target, x, y } = origin;
    origin = null;
    target?.focus({ preventScroll: true });
    if (document.activeElement !== target) button.focus({ preventScroll: true });
    window.scrollTo(x, y);
  }).observe(dialog, { attributeFilter: ["open"] });

  const key = "payroll-arcade.boss-shortcut.v1";
  const desktop = matchMedia("(any-pointer: fine)");
  const toggle = $("boss-shortcut"), hint = button.querySelector("kbd");
  function reflect() {
    const enabled = desktop.matches && toggle.checked;
    $("boss-preference").hidden = !desktop.matches;
    hint.hidden = !enabled;
    hint.textContent = enabled ? "B" : "";
    if (enabled) button.setAttribute("aria-keyshortcuts", "B");
    else button.removeAttribute("aria-keyshortcuts");
    button.title = t("老細嚟喇") + (desktop.matches ? " · " + t("在工作表底部設定 B 快捷鍵") : "");
  }
  function sync() {
    try { toggle.checked = localStorage.getItem(key) !== "off"; }
    catch { toggle.checked = false; }
    reflect();
  }
  toggle.addEventListener("change", () => {
    reflect();
    try {
      localStorage.setItem(key, toggle.checked ? "on" : "off");
      $("shortcut-warning").hidden = true;
    } catch { $("shortcut-warning").hidden = false; }
  });
  window.addEventListener("storage", event => {
    if (event.key === key || event.key === null) {
      $("shortcut-warning").hidden = true;
      sync();
    }
  });
  desktop.addEventListener("change", reflect);
  sync();

  let composing = false;
  document.addEventListener("compositionstart", () => { composing = true; }, true);
  document.addEventListener("compositionend", () => { composing = false; }, true);
  window.addEventListener("blur", () => { composing = false; });
  function onKeyDown(event) {
    if (!desktop.matches || !toggle.checked || event.defaultPrevented || event.repeat ||
        event.ctrlKey || event.altKey || event.metaKey || event.shiftKey || event.getModifierState("AltGraph") ||
        composing || event.isComposing || event.keyCode === 229 ||
        (event.key !== "b" && event.key !== "B")) return;
    if (event.composedPath().some(node => node.isContentEditable ||
        node.matches?.('input, textarea, select, [role="textbox"], [role="searchbox"], [role="combobox"], [role="spinbutton"]'))) return;
    open(document.activeElement);
  }
  document.addEventListener("keydown", onKeyDown);
  // Key events in a focused Document PiP window do not bubble to its opener.
  window.documentPictureInPicture?.addEventListener("enter", event => {
    event.window.addEventListener("keydown", onKeyDown);
  });
}
