"use strict";
/* "What every section says" in the player window (2026-12-28): the pure part, crossRows() in data.js. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const src = fs.readFileSync(path.join(__dirname, "..", "data.js"), "utf8").replace(/\r\n/g, "\n");
const body = src.slice(src.indexOf("const CIQ_TO_STAT"), src.indexOf("async function crossViews"));
const pick = (re) => src.match(re)[0];
const crossRows = new Function(`${pick(/^const STAT_ORDER.*$/m)}\n${/^const statRank/m.test(src) ? pick(/^const statRank.*$/m) : ""}\n${pick(/^const INTEREST_T .*$|^const INTEREST_T=.*$/m)}\n${body}\nreturn crossRows;`)();

test("points first, opposite sides are marked", () => {
  const rows = crossRows({
    lines: [{ stat: "fg3m", line: 2.5 }, { stat: "points", line: 11.5 }],
    preds: [{ stat: "fg3m", predicted: 1.0 }, { stat: "points", predicted: 14.9 }, { stat: "rebounds", predicted: 4 }],
    calls: [{ stat: "fg3m", outlook: "under", line: 2.5, result: { prob: 0.6, stage: { state: "final_no" } } }],
    bets: [{ strategy: "fibonacci", stat: "points", side: "over", line: 11.5 }, { strategy: "compensation", stat: "points", side: "under", line: 12.5 }],
    ciq: [{ stat: "fg3m", side: "under", line: 2.5, probability: 0.55 }],
  });
  assert.deepEqual(rows.map((r) => r.stat), ["points", "fg3m"]);  // rebounds: no line and nobody else speaks
  assert.equal(rows[0].split, true);
  assert.equal(rows[1].split, false);
  assert.equal(rows[0].pred.side, 1);
  assert.equal(rows[1].brain.side, -1);
});

test("a projection close to the line takes no side", () => {
  const [r] = crossRows({ lines: [{ stat: "points", line: 11.5 }], preds: [{ stat: "points", predicted: 11.6 }], bets: [{ strategy: "value", stat: "points", side: "under", line: 11.5 }] });
  assert.equal(r.pred.side, 0);
  assert.equal(r.split, false);
});

test("nothing known gives no rows, the newest brain call wins", () => {
  assert.deepEqual(crossRows({}), []);
  const [r] = crossRows({ calls: [{ stat: "points", outlook: "over", updated_at: "2026-12-28T20:00" }, { stat: "points", outlook: "under", updated_at: "2026-12-28T19:00" }] });
  assert.equal(r.brain.side, 1);
});
