const test = require("node:test"), assert = require("node:assert"), m = require("../teamstats.js");
const sd = Object.fromEntries(m.TS_STATS.map(([k]) => [k, 5])), S = Object.fromEntries(m.TS_STATS.map(([k]) => [k, 20])), A = { ...S, reb: 28 };
const row = { game_id: "g", mode: "live", stats: { home: S, away: S }, average: { home: S, away: A }, sim: { sd }, actual: { home: S, away: { ...S, reb: 18 } } };
test("the same chance as agents/team_stats.over()", () => { assert.ok(Math.abs(m.tsOver("stl", 8, 8.5, 2.9) - 0.407436) < 1e-5); assert.ok(Math.abs(m.tsOver("reb", 44, 44.5, 6.2) - 0.467862) < 1e-5); });
test("over, under and push add up, a half line has no push", () => { const a = m.tsLine(row, "home", "reb", 20), b = m.tsLine(row, "home", "reb", 20.5); assert.ok(Math.abs(a.over + a.under + a.push - 1) < 1e-9 && a.push > 0); assert.equal(b.push, 0); assert.equal(m.tsLine(row, "home", "reb", NaN), null); });
test("the biggest difference from the average comes first", () => { const u = m.tsUnusual([row], 1)[0]; assert.equal(u.k, "reb"); assert.equal(u.s, "away"); assert.equal(u.up, false); assert.ok(u.p > 0.9); });
test("record: our miss, the average's miss, stated chance", () => { const r = m.tsRecord([row]), x = r.list.find((q) => q.k === "reb"); assert.equal(x.n, 2); assert.equal(x.our, 1); assert.equal(x.avg, 5); assert.deepEqual([r.big.n, r.big.ok], [1, 1]); });
