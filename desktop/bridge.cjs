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
  let active = saved || null;
  let pending;
  function invite() {
    pending = {
      id: randomBytes(8).toString("hex"),
      key: randomBytes(32).toString("base64url"),
      until: now() + 600000,
    };
    return [server.address().port, pending.id, pending.key].join(".");
  }

  function accept(packet) {
    if (!packet || typeof packet.iv !== "string" || typeof packet.data !== "string" || packet.iv.length !== 16)
      return 400;
    const newPair = pending && pending.id === packet.id && now() < pending.until;
    const pair = newPair ? pending : active;
    if (!pair || pair.id !== packet.id) return 403;
    let payload;
    try {
      const encrypted = Buffer.from(packet.data, "base64");
      const cipher = createDecipheriv(
        "aes-256-gcm",
        Buffer.from(pair.key, "base64url"),
        Buffer.from(packet.iv, "base64"),
      );
      cipher.setAuthTag(encrypted.subarray(-16));
      payload = JSON.parse(Buffer.concat([cipher.update(encrypted.subarray(0, -16)), cipher.final()]));
    } catch {
      return 403;
    }
    if (payload?.version !== 1 || !regions.includes(payload.region) || !Payroll.valid(payload.state))
      return 400;
    const rev = payload.state.deskRevision ?? 0;
    if (!Number.isSafeInteger(rev) || rev < 0) return 400;
    if (!newPair) {
      if (active.region !== payload.region) return 409;
      if (rev <= (active.state.deskRevision ?? 0)) return 204;
    }
    const next = { id: pair.id, key: pair.key, region: payload.region, state: payload.state };
    commit(next);
    active = next;
    if (newPair) pending = null;
    return 204;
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
      return finish(200, readFileSync(path.join(__dirname, script ? "relay.js" : "relay.html")));
    }
    if (req.url !== "/sync") return finish(404);
    const origin = req.headers.origin;
    if (origin !== "http://" + host && !allowedOrigins.includes(origin)) return finish(403);
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    if (req.method === "OPTIONS") {
      res.setHeader("Access-Control-Allow-Methods", "POST");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
      res.setHeader("Access-Control-Allow-Private-Network", "true");
      return finish(204);
    }
    if (req.method !== "POST") return finish(405);
    if (req.headers["content-type"] !== "application/json") return finish(415);
    try {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > maxBody) return finish(413);
        chunks.push(chunk);
      }
      let packet;
      try {
        packet = JSON.parse(Buffer.concat(chunks));
      } catch {
        return finish(400);
      }
      finish(accept(packet));
    } catch {
      if (!res.headersSent && !res.destroyed) finish(500);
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
    forget() {
      commit(null);
      active = pending = null;
    },
  };
}

module.exports = { createBridge, website };
