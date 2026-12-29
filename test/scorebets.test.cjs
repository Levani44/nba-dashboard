const test = require("node:test"), assert = require("node:assert");
const S = require("../scorebets.js");
const day = (i) => new Date(Date.UTC(2026, 10, 1 + i, 23)).toISOString();
const game = (i, x = {}) => ({ game_id: String(1000 + i), game_date: day(i), our_total: 230, our_margin: 4, our_home_pts: 117, our_away_pts: 113, home_win_prob: 0.6, dk_total: 225.5, dk_over_odds: 1.9, dk_under_odds: 1.9,
  dk_home_spread: -6.5, details: { home_spread_odds: 1.9, away_spread_odds: 1.95 }, dk_home_ml: 1.5, dk_away_ml: 2.6, periods: {}, final_home: 120, final_away: i % 2 ? 120 - 18 : 120 - 8 + 6, mode: "backtest", ...x });
test("side, result and profit", () => {
  const b = S.sbBuild([game(0, { final_home: 120, final_away: 115 })], [], []).games["1000"], f = (k) => b.dk.find((x) => x.key === k);
  assert.equal(f("total").over, true); assert.equal(f("total").result, "won"); assert.ok(Math.abs(f("total").profit - 0.9) < 1e-9);
  assert.equal(f("spread").over, false); assert.equal(f("spread").odds, 1.95); assert.equal(f("spread").result, "won");   // we say +4, line 6.5: away side; home won by 5
  assert.equal(f("win").result, "won"); assert.equal(f("total").p, null);   // no earlier games: no chance is stated
});
test("whole line can be a push and its chance leaves the push out", () => {
  const b = S.sbBuild([game(0, { dk_total: 225, final_home: 115, final_away: 110 })], [], []).games["1000"].dk[0];
  assert.equal(b.result, "push"); assert.equal(b.profit, 0);
  const c = S.sbChance(225, 225, 10); assert.ok(Math.abs(c.over - 0.5) < 1e-6 && Math.abs(c.over + c.under - 1) < 1e-9);
});
test("chance uses only earlier nights", () => {
  const gs = Array.from({ length: 60 }, (_, i) => game(i)), p = (l) => S.sbBuild(l, [], []).games["1050"].dk.find((x) => x.key === "total").p;
  const later = gs.map((g, i) => (i >= 50 ? { ...g, final_home: 200 } : g));
  assert.ok(p(gs) > 0.5); assert.equal(p(gs), p(later));
  assert.equal(S.sbBuild(gs, [], []).games["1039"].dk[0].p, null);
});
test("upcoming game: best price of the fresh books, old quotes are not chosen", () => {
  const now = Date.UTC(2027, 0, 1, 20), h = (x) => new Date(now - x * 36e5).toISOString();
  const up = game(61, { final_home: null, final_away: null, details: { home_spread_odds: 1.9, away_spread_odds: 1.9, line_fetched_at: h(1) } });
  const ln = (provider, line, o, at) => ({ game_id: up.game_id, provider, period: "full", scope: "game", market: "total", line, odds_a: o, odds_b: o, fetched_at: at });
  const gs = [...Array.from({ length: 60 }, (_, i) => game(i)), up];
  const b = S.sbBuild(gs, [ln("Pinnacle", 224.5, 1.95, h(3)), ln("bet365", 215.5, 1.95, h(9))], [{ game_id: up.game_id, provider: "FanDuel", fetched_at: h(2), home_spread: -8.5, home_spread_odds: "-110", away_spread_odds: "-110" }], now).games[up.game_id];
  assert.equal(b.best.find((x) => x.key === "total").book, "Pinnacle"); assert.equal(b.best.find((x) => x.key === "spread").book, "FanDuel");
  assert.equal(b.all.filter((x) => x.key === "total").length, 3); assert.ok(b.top.p > 0.5);
});
test("American odds", () => { assert.ok(Math.abs(S.sbDec("-110") - 1.909) < 1e-3); assert.ok(Math.abs(S.sbDec("+103") - 2.03) < 1e-9); assert.equal(S.sbDec("EVEN"), 2); });
test("checked chance: learned from earlier nights only, near 50% when our distance does not pay", () => {
  const gs = Array.from({ length: 160 }, (_, i) => game(i, i % 2 ? { final_home: 115, final_away: 105 } : { final_home: 122, final_away: 110 }));   // our over wins every second night
  const b = (l) => S.sbBuild(l, [], []).games["1150"].dk.find((x) => x.key === "total");
  assert.ok(b(gs).pc >= 0.5 - 1e-6 && b(gs).pc < b(gs).p); assert.equal(b(gs).pc, b(gs.map((g, i) => (i >= 150 ? { ...g, final_home: 150 } : g))).pc);
  const e = S.sbBuild(gs, [], []).games["1045"].dk[0];   // few own bets yet: the start measured on two earlier seasons
  assert.ok(e.pc > 0.5 && e.pc < e.p); assert.equal(S.sbBuild(gs, [], []).checked.length, 3);
});
