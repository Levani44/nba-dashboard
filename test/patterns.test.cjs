"use strict";
const assert = require("node:assert/strict"), test = require("node:test");
const { ptCards, ptWhen, ptPast } = require("../patterns.js");
const r = (o) => ({ game_id: "g", player_id: "1", stat: "points", kind: "mate_out", about: "9", state: "active", main: true, chance: 0.99, side: "over", n: 6, same: 5, verdict: "both", score: 0.2, ...o,
  details: { about_names: ["Jayson Tatum"], n_season: 6, n_season_other: 20, avg_season: 25, avg_season_other: 19, ...o.details } });
test("one card per player, points first, strong before the rest", () => {
  const c = ptCards([r({ player_id: "2", verdict: "against", score: 0.9 }), r({ stat: "minutes", verdict: "no_line" }), r({}), r({ stat: "assists", main: false })]);
  assert.deepEqual(c.map((x) => [x.player_id, x.group, x.rows.map((y) => y.stat).join()]), [["2", "rest", "points"], ["1", "strong", "points,minutes"]]);
});
test("unsure team-mate and few games are never in the first group; minutes alone make no card", () => {
  assert.equal(ptCards([r({ state: "if" })])[0].group, "if");
  assert.equal(ptCards([r({ details: { few: true } })])[0].group, "rest");
  assert.equal(ptCards([r({ stat: "minutes" })]).length, 0);
  assert.equal(ptCards([r({ state: "gone" })]).length, 0);
});
test("words", () => {
  assert.equal(ptWhen(r({})), "Jayson Tatum არ თამაშობს");
  assert.match(ptWhen(r({ state: "if", chance: 0.455 })), /^თუ Jayson Tatum არ ითამაშებს \(შანსი 46%\)$/);
  assert.match(ptPast(r({})), /6 მატჩში საშუალოდ 25\.0 ქულა ჰქონდა, სხვა დროს კი 19\.0\. სულ 6-დან 5-ჯერ ჩვეულებრივზე მეტი/);
  assert.match(ptPast(r({ n: 9 })), /წინა სეზონებიანად სულ 9-დან/);
  assert.match(ptPast(r({ n: 29, details: { avg_season: 3.8, avg_season_other: 3.9 } })), /ანუ ამ სეზონში ეს ჯერ არ ჩანს/);
});
