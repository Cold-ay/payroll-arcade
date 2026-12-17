import { readFile, writeFile, mkdir, copyFile, cp } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { createHash } from "node:crypto";
import settings from "../dist/pier-settings.js";
import { editions } from "../pier/editions.mjs";
import { renderPage } from "../pier/render-book.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const site = path.join(root, "pier"), app = path.join(root, "dist"), out = path.join(site, "public");
await mkdir(path.join(out, "assets"), { recursive: true });
const shared = [
  "pier-settings.js", "pier-game.js", "pier-book.js", "pier-explore.js", "pier-art.js", "pier-link.js", "pier.css",
  "privacy.html", "assets/cat-reactions.png", "assets/coin.png",
];
const local = ["game-page.js", "rewarded.js", "page.css"];
for (const file of shared) await copyFile(path.join(app, file), path.join(out, file));
for (const file of local) await copyFile(path.join(site, file), path.join(out, file));
await cp(path.join(site, "art"), path.join(out, "art"), { recursive: true });

const dashboard = await readFile(path.join(app, "index.html"), "utf8");
const controls = dashboard.match(/<!-- pier-round -->([\s\S]*?)<!-- \/pier-round -->/);
if (!controls) throw Error("Fishing controls are missing from the dashboard");
const template = await readFile(path.join(site, "index.html"), "utf8");
const resources = new Map();
for (const name of [...shared, ...local].filter(f => /\.(js|css)$/.test(f))) {
  const hash = createHash("sha256").update(await readFile(path.join(out, name))).digest("hex").slice(0, 10);
  resources.set('"/' + name + '"', '"/' + name + "?v=" + hash + '"');
}
async function writeEdition(code, guide, directory) {
  let html = renderPage({ template, round: controls[1], code, guide, gameOrigin: settings.gameOrigin });
  for (const [from, to] of resources) html = html.replaceAll(from, to);
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, "index.html"), html);
}
for (const [code, { slug }] of Object.entries(editions)) {
  await writeEdition(code, false, code === "zh-HK" ? out : path.join(out, "editions", slug));
  await writeEdition(code, true, path.join(out, "guide", slug));
}
await writeFile(
  path.join(out, "404.html"),
  '<!doctype html><html lang="zh-HK"><meta charset="utf-8"><title>404 · Payroll Arcade</title><h1>404</h1><a href="/">返碼頭 · Back to the pier</a></html>',
);
await writeFile(path.join(out, "_headers"),
  "/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  X-Frame-Options: DENY\n");
console.log("Built the fishing game and illustrated guide in four regional editions.");
