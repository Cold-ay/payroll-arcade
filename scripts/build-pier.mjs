import { readFile, writeFile, mkdir, copyFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { createHash } from "node:crypto";

const root = fileURLToPath(new URL("../", import.meta.url)),
  site = path.join(root, "pier"),
  app = path.join(root, "dist"),
  out = path.join(site, "public");
await mkdir(path.join(out, "assets"), { recursive: true });
const shared = [
  "pier-settings.js",
  "pier-game.js",
  "pier-art.js",
  "pier-link.js",
  "pier.css",
  "privacy.html",
  "assets/cat-reactions.png",
  "assets/coin.png",
];
for (const file of shared) await copyFile(path.join(app, file), path.join(out, file));
for (const file of ["game-page.js", "rewarded.js", "page.css"])
  await copyFile(path.join(site, file), path.join(out, file));
const dashboard = await readFile(path.join(app, "index.html"), "utf8");
const fragment = dashboard.match(/<!-- pier-round -->([\s\S]*?)<!-- \/pier-round -->/);
if (!fragment) throw Error("Fishing controls are missing from the dashboard");
let page = (await readFile(path.join(site, "index.html"), "utf8")).replace(
  "<!-- shared fishing round -->",
  fragment[1],
);
for (const name of [...shared, "game-page.js", "rewarded.js", "page.css"].filter((f) =>
  /\.(js|css)$/.test(f),
)) {
  const hash = createHash("sha256")
    .update(await readFile(path.join(out, name)))
    .digest("hex")
    .slice(0, 10);
  page = page.replace('"/' + name + '"', '"/' + name + "?v=" + hash + '"');
}
await writeFile(path.join(out, "index.html"), page);
await writeFile(
  path.join(out, "404.html"),
  '<!doctype html><html lang="zh-HK"><meta charset="utf-8"><title>404 · Payroll Arcade</title><h1>404</h1><a href="/">返碼頭 · Back to the pier</a></html>',
);
await writeFile(
  path.join(out, "_headers"),
  "/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  X-Frame-Options: DENY\n",
);
console.log("Built isolated fishing site in pier/public");
