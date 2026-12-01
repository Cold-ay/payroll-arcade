import { packager } from "@electron/packager";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const platform = process.argv[2] || process.platform,
  arch = process.argv[3] || process.arch;
if (!["darwin", "win32"].includes(platform) || !["arm64", "x64"].includes(arch))
  throw Error("Use darwin or win32, and arm64 or x64.");
const out = path.join(root, "desktop-out"),
  stage = await mkdtemp(path.join(tmpdir(), "payroll-pet-package-"));
const manifest = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));
try {
  const files = [
    ...[
      "main.cjs",
      "bridge.cjs",
      "preload.cjs",
      "pet.html",
      "pet.css",
      "pet.mjs",
      "model.mjs",
      "relay.html",
      "relay.js",
      "tray.png",
    ].map((f) => "desktop/" + f),
    ...["payroll.js", "pay-rates.js", "roster.js", "locales.js"].map((f) => "dist/" + f),
    "node_modules/three/build/three.module.js",
    "node_modules/three/build/three.core.js",
    "node_modules/three/LICENSE",
  ];
  for (const name of files) {
    const dest = path.join(stage, name);
    await mkdir(path.dirname(dest), { recursive: true });
    await cp(path.join(root, name), dest);
  }
  await writeFile(
    path.join(stage, "package.json"),
    JSON.stringify({
      name: manifest.name,
      productName: manifest.productName,
      main: manifest.main,
      version: manifest.version,
    }),
  );
  const [dir] = await packager({
    dir: stage,
    out,
    platform,
    arch,
    name: manifest.productName,
    appVersion: manifest.version,
    electronVersion: manifest.devDependencies.electron,
    appBundleId: "dev.payrollarcade.deskpet",
    appCategoryType: "public.app-category.productivity",
    icon: path.join(root, "desktop", platform === "darwin" ? "cat.icns" : "cat.ico"),
    win32metadata: { CompanyName: "Payroll Arcade" },
    prune: false,
    asar: true,
    overwrite: true,
  });
  const zip = path.join(
    out,
    "Payroll-Arcade-Pet-" + (platform === "darwin" ? "mac" : "win") + "-" + arch + ".zip",
  );
  if (platform === "darwin") {
    const bundle = path.join(dir, manifest.productName + ".app");
    execFileSync("codesign", ["--force", "--deep", "--sign", "-", bundle], { stdio: "inherit" });
    execFileSync("codesign", ["--verify", "--deep", "--strict", bundle], { stdio: "inherit" });
    execFileSync("ditto", ["-c", "-k", "--keepParent", bundle, zip], { stdio: "inherit" });
  } else {
    execFileSync("tar", ["-a", "-cf", zip, "-C", dir, "."], { stdio: "inherit" });
  }
  console.log(zip);
} finally {
  await rm(stage, { recursive: true, force: true });
}
