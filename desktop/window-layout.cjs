const minSize = 96,
  maxSize = 360,
  defaultSize = 144;
const legacySizes = { small: 175, medium: 235, large: 300 };
const edges = ["left", "right", "top", "bottom"];
const clamp = (value, low, high) => Math.max(low, Math.min(value, high));

function petSize(value) {
  if (Number.isFinite(value)) return clamp(Math.round(value), minSize, maxSize);
  return Object.hasOwn(legacySizes, value) ? legacySizes[value] : defaultSize;
}
function anchoredBounds(bounds, area, edge) {
  const { width, height } = bounds;
  const right = area.x + area.width - width,
    bottom = area.y + area.height - height;
  return {
    width,
    height,
    x: edge === "left" ? area.x : edge === "right" ? right : clamp(Math.round(bounds.x), area.x, right),
    y: edge === "top" ? area.y : edge === "bottom" ? bottom : clamp(Math.round(bounds.y), area.y, bottom),
  };
}
function sizedBounds(size, old, area, edge) {
  const width = Math.min(petSize(size), area.width, Math.max(1, Math.floor(area.height / 0.91)));
  const height = Math.round(width * 0.91);
  return anchoredBounds(
    {
      width,
      height,
      x: old ? old.x + old.width - width : area.x + area.width - width - 16,
      y: old ? old.y + old.height - height : area.y + area.height - height - 14,
    },
    area,
    edge,
  );
}
function tabBounds(full, area, edge) {
  const side = edge === "left" || edge === "right";
  const width = side ? 32 : 46,
    height = side ? 46 : 32;
  return anchoredBounds(
    { width, height, x: full.x + (full.width - width) / 2, y: full.y + (full.height - height) / 2 },
    area,
    edge,
  );
}
function dropEdge(point, display, displays) {
  const a = display.workArea,
    b = display.bounds;
  const distances = [point.x - a.x, a.x + a.width - 1 - point.x, point.y - a.y, a.y + a.height - 1 - point.y];
  const outside = [
    { x: b.x - 1, y: point.y },
    { x: b.x + b.width, y: point.y },
    { x: point.x, y: b.y - 1 },
    { x: point.x, y: b.y + b.height },
  ];
  // A shared monitor boundary is a passage to the other display. Only exposed edges can tuck the cat.
  const candidates = edges
    .map((edge, i) => ({ edge, distance: distances[i], point: outside[i] }))
    .filter(
      (c) =>
        c.distance <= 26 &&
        !displays.some((d) => {
          const r = d.bounds,
            p = c.point;
          return d.id !== display.id && p.x >= r.x && p.y >= r.y && p.x < r.x + r.width && p.y < r.y + r.height;
        }),
    );
  return candidates.sort((a, b) => a.distance - b.distance)[0]?.edge ?? null;
}
module.exports = {
  minSize,
  maxSize,
  defaultSize,
  edges,
  petSize,
  sizedBounds,
  anchoredBounds,
  tabBounds,
  dropEdge,
};
