(() => {
  const $ = (id) => document.getElementById(id),
    api = window.catSettings;
  const range = $("size-range"),
    number = $("size-value");
  const copy = {
    "zh-HK": ["桌寵設定", "桌寵大小", "拖到螢幕邊收埋", "撳螢幕邊嘅肉球，叫返隻貓出嚟。", "顯示跳動銀碼"],
    "zh-TW": ["貓咪設定", "貓咪大小", "拖到螢幕邊緣時躲起來", "點一下邊緣的肉球，讓貓咪回來。", "顯示即時收入"],
    "en-US": [
      "Cat settings",
      "Cat size",
      "Tuck into screen edges",
      "Tap the paw at the edge to bring your cat back.",
      "Show live earnings",
    ],
  };
  let saved;
  function render(state) {
    if (!state) return;
    saved = state;
    document.documentElement.lang = state.region;
    const labels = copy[state.region] || copy["zh-HK"];
    ["heading", "size-label", "hide-label", "hint", "pay-label"].forEach((id, index) => {
      $(id).textContent = labels[index];
    });
    document.title = labels[0];
    for (const input of [range, number]) {
      input.min = state.minSize;
      input.max = state.maxSize;
      input.value = state.size;
    }
    $("edge-hide").checked = state.edgeHide;
    $("show-pay").checked = state.showPay;
  }
  range.addEventListener("input", () => {
    number.value = range.value;
  });
  range.addEventListener("change", () => api.change("size", range.valueAsNumber));
  number.addEventListener("change", () => {
    if (!saved) return;
    const next = Number.isFinite(number.valueAsNumber)
      ? Math.min(saved.maxSize, Math.max(saved.minSize, Math.round(number.valueAsNumber)))
      : saved.size;
    range.value = number.value = next;
    api.change("size", next);
  });
  $("edge-hide").addEventListener("change", (e) => api.change("edgeHide", e.target.checked));
  $("show-pay").addEventListener("change", (e) => api.change("showPay", e.target.checked));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") window.close();
  });
  api.onState(render);
  api.read().then((state) => {
    if (!saved) render(state);
  });
})();
