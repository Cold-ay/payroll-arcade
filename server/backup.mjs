const mirror = "https://payroll-arcade-hk.spicy-dog-4235.chatgpt.site";
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const b64 = /^[A-Za-z0-9_-]+$/;
const maxBody = 800000;
const encoder = new TextEncoder();
const latest = "SELECT id FROM backup_versions WHERE vault=? ORDER BY seq DESC LIMIT 1";

async function hash(value) {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
  return Array.from(bytes, n => n.toString(16).padStart(2, "0")).join("");
}

async function readEnvelope(request) {
  if (!request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json")) return null;
  if (Number(request.headers.get("Content-Length")) > maxBody) return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  let size = 0, body = "";
  const decoder = new TextDecoder("utf-8", { fatal: true });
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > maxBody) { await reader.cancel(); return null; }
      body += decoder.decode(value, { stream: true });
    }
    const item = JSON.parse(body + decoder.decode());
    if (!item || typeof item.id !== "string" || !uuid.test(item.id) ||
        !(item.parent === null || (typeof item.parent === "string" && uuid.test(item.parent))) ||
        typeof item.iv !== "string" || item.iv.length !== 16 || !b64.test(item.iv) ||
        typeof item.data !== "string" || item.data.length < 24 || item.data.length > maxBody - 256 ||
        !b64.test(item.data) || item.data.length % 4 === 1) return null;
    return item;
  } catch { return null; }
}

async function allowWrite(db, ip, create) {
  // Cloudflare supplies the client IP. Keep an hourly rotating hash and discard expired counts.
  const hour = Math.floor(Date.now() / 3600000);
  const subject = await hash([hour, create ? "new" : "save", ip].join(":"));
  const [, result] = await db.batch([
    db.prepare("DELETE FROM backup_limits WHERE bucket < ?").bind(hour - 1),
    db.prepare("INSERT INTO backup_limits VALUES(?, ?, 1) ON CONFLICT(bucket,subject) DO UPDATE SET writes=writes+1 WHERE writes<?")
      .bind(hour, subject, create ? 30 : 900),
  ]);
  return result.meta.changes === 1;
}

export async function handleBackup(request, db) {
  const url = new URL(request.url), origin = request.headers.get("Origin");
  const headers = { "Cache-Control": "no-store", "Content-Type": "application/json", "X-Content-Type-Options": "nosniff", Vary: "Origin" };
  const reply = (status, data = {}) => new Response(status === 204 ? null : JSON.stringify(data), { status, headers });
  if (origin && origin !== url.origin && origin !== mirror) return reply(403);
  if (origin) headers["Access-Control-Allow-Origin"] = origin;
  if (request.method === "OPTIONS") {
    headers["Access-Control-Allow-Methods"] = "GET, POST, DELETE, OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Authorization, Content-Type, If-Match";
    return reply(204);
  }
  if (!["GET", "POST", "DELETE"].includes(request.method)) return reply(405);
  const auth = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(request.headers.get("Authorization") ?? "");
  if (!auth) return reply(401);
  if (!db) return reply(503);
  try {
    const vault = await hash(auth[1]);
    const q = (sql, ...args) => db.prepare(sql).bind(...args);
    if (request.method === "GET") {
      const id = url.searchParams.get("version");
      if (id !== null) {
        if (!uuid.test(id)) return reply(400);
        const item = await q("SELECT id,created,iv,data FROM backup_versions WHERE vault=? AND id=?", vault, id).first();
        return item ? reply(200, item) : reply(404);
      }
      const rows = await q("SELECT id,created FROM backup_versions WHERE vault=? ORDER BY seq DESC LIMIT 20", vault).all();
      if (!rows.results.length) return reply(404);
      return rows.results[0].id === "deleted" ? reply(410) : reply(200, { versions: rows.results });
    }
    if (request.method === "DELETE") {
      const head = request.headers.get("If-Match")?.replace(/^"|"$/g, "");
      if (!uuid.test(head ?? "")) return reply(400);
      const [change] = await db.batch([
        q("UPDATE backup_versions SET id='deleted',iv='',data='',created=0 WHERE vault=? AND id=? AND id=(" + latest + ")",vault,head,vault),
        q("DELETE FROM backup_versions WHERE vault=? AND id<>'deleted' AND EXISTS(SELECT 1 FROM backup_versions WHERE vault=? AND id='deleted')",vault,vault),
      ]);
      return reply(change.meta.changes ? 204 : 409);
    }
    const item = await readEnvelope(request);
    if (!item) return reply(400);
    if (!await allowWrite(db, request.headers.get("CF-Connecting-IP") || "development", item.parent === null)) {
      headers["Retry-After"] = "3600";
      return reply(429);
    }
    const created = Date.now();
    const [insert] = await db.batch([
      q("INSERT INTO backup_versions(vault,seq,id,created,iv,data) " +
        "SELECT ?,COALESCE((SELECT MAX(seq) FROM backup_versions WHERE vault=?),0)+1,?,?,?,? " +
        "WHERE COALESCE((" + latest + "),'')=? ON CONFLICT(vault,id) DO NOTHING",
        vault,vault,item.id,created,item.iv,item.data,vault,item.parent ?? ""),
      q("DELETE FROM backup_versions WHERE vault=? AND seq <= (SELECT MAX(seq)-20 FROM backup_versions WHERE vault=?)",vault,vault),
    ]);
    if (insert.meta.changes) return reply(201, { id: item.id, created });
    const head = await q("SELECT id,created,iv,data FROM backup_versions WHERE vault=? ORDER BY seq DESC LIMIT 1", vault).first();
    if (head?.id === "deleted") return reply(410);
    if (head?.id === item.id && head.iv === item.iv && head.data === item.data) return reply(200, { id: head.id, created: head.created });
    return reply(409);
  } catch { return reply(503); }
}
