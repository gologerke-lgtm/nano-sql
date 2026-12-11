const test = require("node:test");
const assert = require("node:assert/strict");
const { NanoSQL } = require("./sql");

test("NanoSQL parses and executes SELECT, WHERE, ORDER BY, and LIMIT queries", () => {
  const db = new NanoSQL().createTable("orders", [
    { id: 1, tier: "PRO", total: 120 },
    { id: 2, tier: "FREE", total: 15 },
    { id: 3, tier: "PRO", total: 340 },
    { id: 4, tier: "PRO", total: 210 },
  ]);

  const res = db.query("SELECT id, total FROM orders WHERE tier = 'PRO' AND total > 150 ORDER BY total DESC LIMIT 2");
  assert.deepEqual(res, [
    { id: 3, total: 340 },
    { id: 4, total: 210 },
  ]);
});

test("NanoSQL throws descriptive syntax and table lookup errors", () => {
  const db = new NanoSQL();
  assert.throws(() => db.query("SELECT * FROM missing_table"), /Unknown table/);
  assert.throws(() => db.query("SELECT id FROM"), /Expected IDENT/);
});
