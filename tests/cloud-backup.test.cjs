const { test } = require("node:test");
const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { runInNewContext } = require("node:vm");
const root = resolve(__dirname, "..");
const data = runInNewContext(readFileSync(resolve(root,"dist/backup-data.js"),"utf8") + "\nArcadeBackupData", {
  crypto, atob, btoa, Uint8Array, TextEncoder, TextDecoder,
  Payroll:require("../dist/payroll.js"), ArcadeRewards:require("../dist/rewards.js"),
});
const source = {format:1,settings:[["payroll-arcade.sound.v1","on"]],bags:[]};

function database() {
  const sql = new DatabaseSync(":memory:");
  sql.exec(readFileSync(resolve(root,"migrations/0001_cloud_backups.sql"),"utf8"));
  return {
    sql,
    prepare(statement) { return { bind(...args) {
      const q = sql.prepare(statement);
      return { first:() => q.get(...args), all:() => ({results:q.all(...args)}), run:() => ({meta:q.run(...args)}) };
    } }; },
    batch(queries) {
      sql.exec("BEGIN"); try { const result = queries.map(q => q.run()); sql.exec("COMMIT"); return result; }
      catch (e) { sql.exec("ROLLBACK"); throw e; }
    },
  };
}
async function endpoint() {
  const { handleBackup } = await import("../server/backup.mjs");
  const db = database(), url = "https://payroll-arcade.pages.dev/api/backup";
  const call = (link, method = "GET", body, options = {}) => {
    const headers = { "Content-Type":"application/json",...options.headers };
    if (link) headers.Authorization = "Bearer " + link.auth;
    return handleBackup(new Request(url + (options.query || ""), {method,headers,body:body && JSON.stringify(body)}),db);
  };
  return {call, db};
}

test("recovery code yields independent access and encryption keys; tampering fails", async () => {
  const code = data.newCode(), a = await data.keys(code), b = await data.keys(code);
  assert.equal(a.auth,b.auth); assert.notEqual(a.auth,code.slice(4)); assert.equal(a.key.extractable,false);
  const sealed = await data.seal(source,a);
  assert.equal(JSON.stringify(await data.open(sealed,b)),JSON.stringify(source));
  const other = await data.keys(data.newCode());
  await assert.rejects(data.open(sealed,other));
  await assert.rejects(data.open({...sealed,id:crypto.randomUUID()},a));
  await assert.rejects(data.open({...sealed,data:(sealed.data[0]==="a"?"b":"a")+sealed.data.slice(1)},b));
  assert.throws(() => data.validate({...source,settings:[["payroll-arcade.desktop-link.v1","secret"]]}));
  assert.throws(() => data.validate({...source,bags:[[0,{"bad":{count:-1}}]]}));
  for (const k of ["payroll-arcade.shift.v1.open.abc","payroll-arcade.shift.v1.closed","payroll-arcade.desktop-keys","unrelated"]) assert.equal(data.tracked(k),false);
});

test("vault isolation, conditional writes, retry safety and retention",async () => {
  const {call,db} = await endpoint();
  const a = await data.keys(data.newCode()), b = await data.keys(data.newCode());
  assert.equal((await call(null)).status,401);
  assert.equal((await call(a,"GET",null,{headers:{Origin:"https://example.org"}})).status,403);
  const first = await data.seal(source,a);
  assert.equal((await call(a,"POST",first)).status,201);
  assert.equal((await call(a,"POST",first)).status,200);
  assert.equal((await call(b)).status,404);
  assert.equal((await call(b,"GET",null,{query:"?version="+first.id})).status,404);
  assert.equal((await call(a,"POST",await data.seal(source,a))).status,409);
  assert.equal((await call(a,"POST",{...first,data:"no"})).status,400);
  a.head = first.id;
  for (let i = 0; i < 22; i++) {
    const item = await data.seal(source,a);
    assert.equal((await call(a,"POST",item)).status,201); a.head = item.id;
  }
  const versions = (await (await call(a)).json()).versions;
  assert.equal(versions.length,20); assert.equal(versions[0].id,a.head);
  assert.equal((await call(a,"GET",null,{query:"?version="+first.id})).status,404);
  assert.equal((await call(a,"DELETE",null,{headers:{"If-Match":first.id}})).status,409);
  assert.equal((await call(a,"DELETE",null,{headers:{"If-Match":a.head}})).status,204);
  assert.equal((await call(a)).status,410);
  a.head = null;
  assert.equal((await call(a,"POST",await data.seal(source,a))).status,410);
  assert.equal(db.sql.prepare("SELECT SUM(length(data)) AS n FROM backup_versions").get().n,0);
  db.sql.close();
});
