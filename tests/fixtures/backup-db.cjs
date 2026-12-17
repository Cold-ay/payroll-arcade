// In-memory D1 adapter shared by the API and browser suites. Never connects to a deployed database.
const { DatabaseSync } = require("node:sqlite");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const root = resolve(__dirname, "../..");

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

module.exports = { database };
