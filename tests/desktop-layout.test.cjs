const test = require("node:test");
const assert = require("node:assert/strict");
const { petSize, sizedBounds, anchoredBounds, tabBounds, dropEdge } = require("../desktop/window-layout.cjs");
const primary = {
  id: 1,
  bounds: { x: 0, y: 0, width: 1000, height: 800 },
  workArea: { x: 0, y: 24, width: 1000, height: 736 },
};
const left = {
  id: 2,
  bounds: { x: -900, y: 100, width: 900, height: 600 },
  workArea: { x: -900, y: 100, width: 900, height: 600 },
};
const displays = [primary, left];

test("a compact new cat accepts exact sizes and preserves previous size selections", () => {
  assert.equal(petSize(undefined), 144);
  assert.deepEqual(["small", "medium", "large"].map(petSize), [175, 235, 300]);
  assert.equal(petSize(119), 119);
  assert.equal(petSize(-20), 96);
  assert.equal(petSize(909), 360);
  const bounds = sizedBounds(144, null, primary.workArea);
  assert.deepEqual(bounds, { x: 840, y: 615, width: 144, height: 131 });
  assert.equal(sizedBounds(119, bounds, primary.workArea).x + 119, bounds.x + bounds.width);
});
test("release at an outside edge docks, while crossing into an adjacent monitor stays a drag", () => {
  assert.equal(dropEdge({ x: 1, y: 350 }, primary, displays), null);
  assert.equal(dropEdge({ x: -1, y: 350 }, left, displays), null);
  assert.equal(dropEdge({ x: 1, y: 65 }, primary, displays), "left");
  assert.equal(dropEdge({ x: 998, y: 350 }, primary, displays), "right");
  assert.equal(dropEdge({ x: 450, y: 8 }, primary, displays), "top");
  assert.equal(dropEdge({ x: 450, y: 778 }, primary, displays), "bottom");
  assert.equal(dropEdge({ x: 300, y: 420 }, primary, displays), null);
});
test("a tucked cat leaves only a small clickable tab inside the work area on all four edges", () => {
  const area = left.workArea;
  for (const edge of ["left", "right", "top", "bottom"]) {
    const full = anchoredBounds({ x: -38, y: 664, width: 144, height: 131 }, area, edge);
    const tab = tabBounds(full, area, edge);
    assert.ok(tab.width <= 48 && tab.height <= 48 && tab.width >= 28 && tab.height >= 28);
    assert.ok(tab.x >= area.x && tab.x + tab.width <= area.x + area.width);
    assert.ok(tab.y >= area.y && tab.y + tab.height <= area.y + area.height);
    if (edge === "left") assert.equal(tab.x, area.x);
    if (edge === "right") assert.equal(tab.x + tab.width, area.x + area.width);
    if (edge === "top") assert.equal(tab.y, area.y);
    if (edge === "bottom") assert.equal(tab.y + tab.height, area.y + area.height);
    assert.deepEqual(anchoredBounds(full, area, edge), full);
  }
});
