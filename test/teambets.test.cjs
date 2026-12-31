const test = require("node:test"), assert = require("node:assert");
const { tbRows, tbBrainPts, tbSum, tbVerdict } = require("../teambets.js");
const b = (o) => ({ source: "code", period: "full", market: "total", scope: "game", result: null, profit: null, ...o });
test("rows go from the top down and hold both opinions", () => {
  const r = tbRows([b({ scope: "home" }), b({}), b({ source: "brain" }), b({ market: "spread" }), b({ period: "q1" })], "full");
  assert.deepEqual(r.map((x) => [x.market, x.scope, !!x.code, !!x.brain]), [["total", "game", true, true], ["total", "home", true, false], ["spread", "game", true, false]]);
});
test("the brain's halves come from its quarters", () => {
  const q = { q1: { home: 30 }, q2: { home: 28 }, q3: { home: 29 }, q4: { home: 27 } };
  assert.deepEqual(["full", "h1", "h2", "q3"].map((p) => tbBrainPts(q, p, "home")), [114, 58, 56, 29]);
});
test("sum counts won, lost, open and money", () => {
  const s = tbSum([b({ result: "won", profit: 0.9 }), b({ result: "lost", profit: -1 }), b({ result: "push", profit: 0 }), b({})]);
  assert.deepEqual([s.n, s.w, s.open, +s.profit.toFixed(2)], [2, 1, 1, -0.1]);
});
test("few games are never called a result", () => {
  assert.match(tbVerdict({ games: 12, all: { range: null } }), /ცოტაა/);
  assert.match(tbVerdict({ games: 300, all: { range: [-0.03, 0.03] } }), /შემთხვევითობის/);
  assert.match(tbVerdict({ games: 300, all: { range: [0.01, 0.09] } }), /მოგება/);
});
