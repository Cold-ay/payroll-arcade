import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { getCurrentFuseWire, FuseState, FuseV1Options } from "@electron/fuses";

// This checks the packaged executable, separately from the interactive source smoke test.
const root = fileURLToPath(new URL("../", import.meta.url));
const { productName } = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));
const platform = process.argv[2] || process.platform,
  arch = process.argv[3] || process.arch;
if (!["darwin", "win32"].includes(platform) || !["arm64", "x64"].includes(arch))
  throw Error("Unsupported target");
const folder = path.join(root, "desktop-out", productName + "-" + platform + "-" + arch);
const app = path.join(folder, productName + (platform === "darwin" ? ".app" : ".exe"));
const fuses = await getCurrentFuseWire(app);
for (const flag of ["RunAsNode", "EnableNodeOptionsEnvironmentVariable", "EnableNodeCliInspectArguments"])
  assert.equal(fuses[FuseV1Options[flag]], FuseState.DISABLE, flag);
for (const flag of ["OnlyLoadAppFromAsar", "EnableEmbeddedAsarIntegrityValidation"])
  assert.equal(fuses[FuseV1Options[flag]], FuseState.ENABLE, flag);
console.log("Verified five security fuses:", platform, arch);
if (platform === process.platform && (arch === process.arch || process.argv[4] === "--launch")) {
  const testProfile = await mkdtemp(path.join(tmpdir(), "arcade-package-check-"));
  const exe = platform === "darwin" ? path.join(app, "Contents", "MacOS", productName) : app;
  const child = spawn(exe, ["--user-data-dir=" + testProfile], { stdio: "inherit" });
  const stopped = once(child, "exit");
  try {
    let ready = false;
    const deadline = Date.now() + 90_000;
    while (Date.now() < deadline) {
      if (child.exitCode !== null || child.signalCode !== null)
        throw Error("The packaged app exited during startup");
      try {
        const prefs = JSON.parse(await readFile(path.join(testProfile, "desk-pet.json"), "utf8"));
        assert.ok(Number.isInteger(prefs.port) && prefs.port >= 1024 && prefs.port <= 65535);
        const res = await fetch("http://127.0.0.1:" + prefs.port + "/link", {
          signal: AbortSignal.timeout(1000),
        });
        if (res.ok && (await res.text()).includes("Desktop link")) {
          ready = true;
          break;
        }
      } catch {
        /* The first launch creates the profile and loopback listener. */
      }
      await delay(150);
    }
    assert.ok(ready, "the packaged cat renderer requested its paycheck and the local bridge responded");
    await delay(350);
    assert.ok(child.exitCode === null && child.signalCode === null, "packaged cat stayed open");
    console.log("Launched the packaged renderer and bridge with an isolated profile:", platform, arch);
  } finally {
    child.kill();
    const force = setTimeout(() => child.kill("SIGKILL"), 3000);
    try {
      await stopped;
    } finally {
      clearTimeout(force);
    }
    await rm(testProfile, { recursive: true, force: true, maxRetries: 8, retryDelay: 200 });
  }
}
