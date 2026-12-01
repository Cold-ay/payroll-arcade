const http = require("node:http");
const { randomBytes, createDecipheriv } = require("node:crypto");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const Payroll = require("../dist/payroll.js");

const website = "https://payroll-arcade.pages.dev";
const origins = [website, "https://payroll-arcade-hk.spicy-dog-4235.chatgpt.site"];
const regions = ["zh-HK", "zh-MO", "zh-TW", "en-US"];
const maxBody = 2 * 1024 * 1024;

function createBridge(saved, commit, { allowedOrigins = origins, now = Date.now } = {}) {
  let active = saved?.origin && saved?.key ? saved : null;
  let pending,
    deferredClose,
    sessionOnly = false;
  let changes = Promise.resolve();
  function ordered(change) {
    const done = changes.then(change);
    changes = done.catch(() => {});
    return done;
  }
  function invite(allowFile = false) {
    pending = {
      id: randomBytes(8).toString("hex"),
      key: randomBytes(32).toString("base64url"),
      until: now() + 600000,
      allowFile,
    };
    return ["v2", server.address().port, pending.id, pending.key].join(".");
  }

  async function accept(packet, source, closedAt) {
    if (!packet || typeof packet.iv !== "string" || typeof packet.data !== "string" || packet.iv.length !== 16)
      return 400;
    const newPair = pending && pending.id === packet.id && now() < pending.until;
    const pair = newPair ? pending : active;
    if (
      !pair ||
      pair.id !== packet.id ||
      (newPair ? source === "null" && !pair.allowFile : source !== pair.origin)
    )
      return 403;
    let payload;
    try {
      const encrypted = Buffer.from(packet.data, "base64");
      const iv = Buffer.from(packet.iv, "base64");
      if (iv.length !== 12 || encrypted.length <= 16) return 400;
      const cipher = createDecipheriv("aes-256-gcm", Buffer.from(pair.key, "base64url"), iv, {
        authTagLength: 16,
      });
      cipher.setAuthTag(encrypted.subarray(-16));
      payload = JSON.parse(Buffer.concat([cipher.update(encrypted.subarray(0, -16)), cipher.final()]));
    } catch {
      return 403;
    }
    if (closedAt !== undefined) {
      if (
        newPair ||
        payload?.version !== 1 ||
        payload.action !== "pause-on-close" ||
        payload.region !== active.region
      )
        return 403;
      const rev = payload.revision,
        current = active.state.deskRevision ?? 0;
      if (
        !Number.isSafeInteger(rev) ||
        rev < 0 ||
        !Number.isSafeInteger(closedAt) ||
        closedAt < now() - 120000 ||
        closedAt > now() + 5000
      )
        return 400;
      if (rev > current) {
        // A keepalive can overtake the normal update that enabled the option.
        if (!deferredClose || rev >= deferredClose.revision)
          deferredClose = { id: pair.id, revision: rev, at: closedAt };
      } else if (rev === current) {
        const state = Payroll.pauseOnClose(active.state, closedAt);
        if (state !== active.state) {
          const next = { ...active, state };
          sessionOnly = (await commit(next)) === false;
          active = next;
        }
      }
      return sessionOnly ? 202 : 204;
    }
    if (payload?.version !== 1 || !regions.includes(payload.region) || !Payroll.valid(payload.state))
      return 400;
    const rev = payload.state.deskRevision ?? 0;
    if (!Number.isSafeInteger(rev) || rev < 0) return 400;
    if (newPair) {
      if (
        typeof payload.sessionKey !== "string" ||
        !/^[A-Za-z0-9_-]{43}$/.test(payload.sessionKey) ||
        Buffer.from(payload.sessionKey, "base64url").toString("base64url") !== payload.sessionKey ||
        payload.sessionKey === pair.key
      )
        return 400;
    } else {
      if (payload.sessionKey !== undefined) return 403;
      if (active.region !== payload.region) return 409;
      if (rev <= (active.state.deskRevision ?? 0)) {
        if (sessionOnly) sessionOnly = (await commit(active)) === false;
        return sessionOnly ? 202 : 204;
      }
    }
    const next = {
      id: pair.id,
      key: newPair ? payload.sessionKey : pair.key,
      origin: source,
      region: payload.region,
      state: payload.state,
    };
    if (deferredClose && (newPair || deferredClose.revision <= rev)) {
      if (
        !newPair &&
        deferredClose.id === pair.id &&
        deferredClose.revision === rev &&
        deferredClose.at >= now() - 120000
      )
        next.state = Payroll.pauseOnClose(next.state, deferredClose.at);
      deferredClose = null;
    }
    sessionOnly = (await commit(next)) === false;
    active = next;
    if (pending === pair) pending = null;
    return sessionOnly ? 202 : 204;
  }

  const server = http.createServer(async (req, res) => {
    const host = "127.0.0.1:" + server.address().port;
    function finish(code, body = "") {
      res.writeHead(code);
      res.end(body);
    }
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    if (req.headers.host !== host) return finish(403);
    if (req.method === "GET" && ["/link", "/link.js"].includes(req.url)) {
      const script = req.url === "/link.js";
      res.setHeader("Content-Type", script ? "text/javascript" : "text/html; charset=utf-8");
      res.setHeader(
        "Content-Security-Policy",
        "default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
      );
      const file = readFileSync(path.join(__dirname, script ? "relay.js" : "relay.html"), "utf8");
      return finish(
        200,
        script ? "const desktopSites = " + JSON.stringify([...allowedOrigins, "null"]) + ";\n" + file : file,
      );
    }
    const closing = req.url === "/pause-on-close";
    if (req.url !== "/sync" && !closing) return finish(404);
    const origin = req.headers.origin;
    const relayed = origin === "http://" + host;
    const source = relayed ? req.headers["x-arcade-origin"] : origin;
    if (!allowedOrigins.includes(source) && !(relayed && source === "null")) return finish(403);
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    if (req.method === "OPTIONS") {
      res.setHeader("Access-Control-Allow-Methods", "POST");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
      res.setHeader("Access-Control-Allow-Private-Network", "true");
      return finish(204);
    }
    if (req.method !== "POST") return finish(405);
    if (
      closing
        ? req.headers["content-type"]?.split(";")[0] !== "text/plain"
        : req.headers["content-type"] !== "application/json"
    )
      return finish(415);
    const limit = closing ? 4096 : maxBody;
    if (Number(req.headers["content-length"]) > limit) return finish(413);
    try {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > limit) return finish(413);
        chunks.push(chunk);
      }
      let packet;
      try {
        packet = JSON.parse(Buffer.concat(chunks));
      } catch {
        return finish(400);
      }
      if (closing && !Number.isSafeInteger(packet?.at)) return finish(400);
      finish(
        await ordered(() => (closing ? accept(packet.packet, source, packet.at) : accept(packet, source))),
      );
    } catch (error) {
      if (!res.headersSent && !res.destroyed) finish(error.code === "VAULT_LOCKED" ? 423 : 500);
    }
  });
  server.requestTimeout = 10000;
  async function listen(port = 0) {
    const bind = (p) =>
      new Promise((resolve, reject) => {
        const failed = (e) => {
          server.off("listening", ready);
          reject(e);
        };
        const ready = () => {
          server.off("error", failed);
          resolve(server.address().port);
        };
        server.once("error", failed).once("listening", ready).listen(p, "127.0.0.1");
      });
    try {
      return await bind(port);
    } catch (e) {
      if (port && e.code === "EADDRINUSE") return bind(0);
      throw e;
    }
  }
  return {
    listen,
    invite,
    close: () => server.close(),
    forget: () =>
      ordered(async () => {
        await commit(null);
        active = pending = deferredClose = null;
        sessionOnly = false;
      }),
    restore: (read) =>
      ordered(async () => {
        const previous = await read();
        active = previous?.origin && previous?.key ? previous : null;
      }),
  };
}

module.exports = { createBridge, website };
