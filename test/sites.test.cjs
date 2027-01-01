"use strict";
/* our pick at bet365 and Cloudbet */
const assert = require("node:assert/strict"), test = require("node:test");
const { siteDiff, sitePick } = require("../sites.js");
const CB = "https://www.cloudbet.com/en/sports/basketball/usa-nba/1?markets-tab=playerProps";
const info = { games: ["bet365", "Cloudbet"], quotes: [{ book: "Cloudbet", line: 12.5, over: 1.869, under: 1.775, at: "x", url: CB }, { book: "bet365", line: 11.5, over: "1.95", under: "1.83", at: "y" }] };

test("the odds of our side, bet365 first, the link only for Cloudbet", () => {
  const [a, b] = sitePick(info, "under", 11.5);
  assert.deepEqual([a.book, a.line, a.odds, a.diff, a.url], ["bet365", 11.5, "1.83", "", ""]);
  assert.deepEqual([b.book, b.line, b.odds, b.diff, b.url], ["Cloudbet", 12.5, "1.77", "better", CB]);
  assert.equal(sitePick(info, "over", 11.5)[1].diff, "worse");
});
test("another line: better or worse for our side", () => {
  assert.deepEqual([siteDiff("over", 5.5, 4.5), siteDiff("over", 5.5, 6.5), siteDiff("under", 5.5, 4.5), siteDiff("under", 5.5, 6.5), siteDiff("over", 5.5, "5.5")], ["better", "worse", "worse", "better", ""]);
});
test("game fetched but not this line = said openly; nothing fetched = silence", () => {
  assert.deepEqual(sitePick({ games: ["Cloudbet"], quotes: [] }, "over", 5.5), [{ book: "Cloudbet", none: true }]);
  assert.deepEqual(sitePick({ games: [], quotes: [] }, "over", 5.5), []);
  assert.deepEqual(sitePick(null, "over", 5.5), []);
  assert.deepEqual(sitePick(info, "skip", 5.5), []);
});
test("a link to any other site is not shown, a missing price is not a bet", () => {
  const q = (o) => sitePick({ games: ["Cloudbet"], quotes: [{ book: "Cloudbet", line: 1.5, over: 2, under: null, ...o }] }, o.side || "over", 1.5)[0];
  assert.equal(q({ url: "https://evil.example/www.cloudbet.com/" }).url, "");
  assert.equal(q({ side: "under" }).none, true);
});
