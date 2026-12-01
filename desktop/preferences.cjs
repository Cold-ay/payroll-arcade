const fs = require("node:fs");
const { randomUUID } = require("node:crypto");
const Payroll = require("../dist/payroll.js");

function publicSettings(value) {
  const { size, passThrough, bounds, port, edgeHide, dock, showPay } = value;
  return { size, passThrough, bounds, port, edgeHide, dock, showPay };
}

function validSnapshot(value) {
  return ["zh-HK", "zh-MO", "zh-TW", "en-US"].includes(value?.region) && Payroll.valid(value.state);
}

async function openPreferences(file, vault) {
  let previous = {},
    unreadable = false;
  try {
    previous = JSON.parse(fs.readFileSync(file, "utf8")) || {};
  } catch (error) {
    if (error instanceof SyntaxError) unreadable = true;
    else if (error.code !== "ENOENT") throw error;
  }
  let layout = publicSettings(previous);
  let sealed = previous.protectedPair;
  // A 1.0.0 invitation was also its session key. Keep the paycheck, retire that credential.
  let legacy = validSnapshot(previous.pair)
    ? { region: previous.pair.region, state: previous.pair.state }
    : null;
  let pair = legacy,
    temporary = false;
  function write(blob) {
    const tmp = file + "." + randomUUID() + ".tmp";
    try {
      fs.writeFileSync(tmp, JSON.stringify({ ...layout, protectedPair: blob }), { flag: "wx", mode: 0o600 });
      fs.renameSync(tmp, file);
    } finally {
      fs.rmSync(tmp, { force: true });
    }
  }
  async function setPair(value) {
    if (!value) {
      write(undefined);
      pair = legacy = null;
      sealed = undefined;
      temporary = unreadable = false;
      return true;
    }
    let protectedPair;
    try {
      if (sealed && !pair) throw Error("Locked");
      if (!(await vault.isAsyncEncryptionAvailable())) throw Error("Unavailable");
      protectedPair = (await vault.encryptStringAsync(JSON.stringify(value))).toString("base64");
    } catch {
      if (sealed || legacy)
        throw Object.assign(Error("OS secure storage is unavailable"), { code: "VAULT_LOCKED" });
      pair = value;
      temporary = true;
      return false;
    }
    write(protectedPair);
    sealed = protectedPair;
    pair = value;
    legacy = null;
    temporary = unreadable = false;
    return true;
  }
  async function restore() {
    if (sealed && !pair) {
      let result, recovered;
      try {
        result = await vault.decryptStringAsync(Buffer.from(sealed, "base64"));
        recovered = JSON.parse(result.result);
      } catch {
        return;
      } // Keep the original ciphertext if the vault or record cannot be read.
      if (!validSnapshot(recovered)) return;
      pair = recovered;
      if (result.shouldReEncrypt) await setPair(recovered);
    } else if (legacy || temporary) {
      try {
        await setPair(pair);
      } catch (error) {
        if (error.code !== "VAULT_LOCKED") throw error;
      }
    }
  }
  await restore();
  return {
    get layout() {
      return layout;
    },
    get pair() {
      return pair;
    },
    get hasSavedPair() {
      return Boolean(sealed || legacy || unreadable);
    },
    setLayout(value) {
      layout = publicSettings({ ...layout, ...value });
      // Don't overwrite a legacy file until its encrypted replacement is ready.
      if (!legacy && !unreadable) write(sealed);
    },
    setPair,
    restore,
  };
}

module.exports = { openPreferences };
