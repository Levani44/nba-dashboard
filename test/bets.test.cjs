"use strict";
/* one row per pick on #/bets, and the same night total as the Telegram morning message */
const assert = require("node:assert/strict"), test = require("node:test");
const { betNights, betSum, betBand, betNeed, betWhy, betDoubt, betKind, parlaySum } = require("../bets.js");
const NOW = Date.parse("2026-12-28T22:00:00Z"), tips = { old: "2026-12-28T00:30:00Z", next: "2026-12-29T00:30:00Z" };
let id = 0;
const b = (o) => ({ id: ++id, player_id: "1", stat: "points", side: "under", line: 11.5, odds: "-110", placed: true, skip_reasons: [], result: null, profit: null,
  game_id: o.game_date === "2026-12-27" ? "old" : "next", strategy: "brain", ...o });
const run = (rows) => betNights(rows, NOW, (g) => tips[g]);
const later = [{ text: "საბოლოო ფსონი მატჩამდე დაახლოებით 30 წუთით ადრე დაიდება" }];

test("the 23:00 copy and the final bet are one row, counted once", () => {
  const [n] = run([b({ game_date: "2026-12-27", result: "won", profit: 0.77 }), b({ game_date: "2026-12-27", strategy: "brain_early", line: 12.5, result: "won", profit: 1 })]);
  assert.equal(n.rows.length, 1);
  assert.equal(n.rows[0].early.line, 12.5);
  assert.deepEqual([betSum(n.rows).won, betSum(n.rows).units], [1, 0.77]);
});
test("cancelled before tip: shown, not counted", () => {
  const [n] = run([b({ game_date: "2026-12-27", placed: false, result: "won", profit: 0.8, skip_reasons: [{ text: "ხაზი შეიცვალა" }] }), b({ game_date: "2026-12-27", strategy: "brain_early", result: "won", profit: 0.8 })]);
  assert.deepEqual([n.rows[0].state, n.rows[0].why], ["off", "ხაზი შეიცვალა"]);
  assert.deepEqual([betSum(n.rows).n, betSum(n.rows).units, betSum(n.rows).off], [0, 0, 1]);
});
test("a finished game never says that the bet will still be placed", () => {
  const [n] = run([b({ game_date: "2026-12-27", placed: false, skip_reasons: later }), b({ game_date: "2026-12-27", strategy: "brain_early" })]);
  assert.equal(n.rows[0].state, "off");
  assert.doesNotMatch(n.rows[0].why, /დაიდება/);
});
test("before tip: pending, and the doubt group replaces a stopped main bet", () => {
  const [n] = run([b({ game_date: "2026-12-28", placed: false, skip_reasons: [{ text: "არგუმენტები აბალანსებს" }] }), b({ game_date: "2026-12-28", strategy: "brain_doubt", line: 10.5, placed: false, skip_reasons: later })]);
  assert.equal(n.rows.length, 1);
  assert.deepEqual([n.rows[0].state, n.rows[0].b.line, betSum(n.rows).doubt, betSum(n.rows).n], ["doubt", 10.5, 1, 0]);
  assert.equal(run([b({ game_date: "2026-12-28", placed: false, skip_reasons: later })])[0].rows[0].state, "pending");
});
test("placed before tip, then live after tip", () => {
  assert.equal(run([b({ game_date: "2026-12-28" })])[0].rows[0].state, "placed");
  assert.equal(run([b({ game_date: "2026-12-27" })])[0].rows[0].state, "live");
});
test("never placed and never offered at 23:00: not listed after the game", () => {
  assert.deepEqual(run([b({ game_date: "2026-12-27", placed: false })]), []);
});
test("chance groups: 60+, 55-59, below 55", () => {
  assert.deepEqual([0.6, 0.55, 0.54].map((p) => betBand({ details: { brain_prob: p } })), ["hi", "mid", "lo"]);
  assert.equal(betBand({ details: {}, model_prob: 0.62 }), "hi");
  assert.equal(betNeed({ implied_prob: 0.6154 }), 62);
});

test("the two percents in plain words", () => {
  assert.match(betWhy(62, 66, 1.51), /62-ჯერ მოვა.*66-ჯერ მაინც.*დაახლოებით 64 ლარს წავაგებდით/);
  assert.match(betWhy(55, 44, 2.25), /დაახლოებით 238 ლარს მოვიგებდით/);
  assert.match(betWhy(50, 50, 2.01), /ნულზე გავალთ/);
});

test("waiting for news is not cancelled", () => {
  const [n] = run([b({ game_date: "2026-12-28", placed: false, skip_reasons: [{ text: "ველოდები, ითამაშებს თუ არა Grayson Allen" }] })]);
  assert.deepEqual([n.rows[0].state, betSum(n.rows).wait, betSum(n.rows).n], ["wait", 1, 0]);
  assert.equal(run([b({ game_date: "2026-12-28", placed: false, skip_reasons: [{ text: "ახალი ამბავი: Al Horford არ ითამაშებს. ტვინი თავიდან ფიქრობს" }] })])[0].rows[0].state, "wait");
});
test("a doubtful bet says why, what is open and what each outcome does", () => {
  const one = (info, state = "doubt") => betDoubt({ state, why: "ველოდები", b: { name: "Rudy Gobert", side: "over", details: { why: "ორივე მხარეს არის არგუმენტი" }, info } }, () => "07:10");
  const l = one({ waiting_on: [], plan: [], expects_starter: true, risks: [{ what: "დრო შეიძლება შემცირდეს", chance_pct: 20, effect: "მოლოდინი დაეცემა" }] });
  assert.deepEqual(l.map((x) => x[0]), ["რატომ არის საეჭვო", "რა ირკვევა", "რა შეცვლის ფსონს", "რისკები"]);
  assert.match(l[2][1][0], /07:10-ზე დაიდება/);
  assert.match(l[2][1][1], /სასტარტო ხუთეულში არ აღმოჩნდა/);
  const w = one({ waiting_on: ["A B"], plan: [{ if: { "A B": "out" }, outlook: "over" }, { if: { "A B": "plays" }, outlook: "skip" }] }, "wait");
  assert.match(w[2][1].join(" "), /A B არ ითამაშებს: ფსონი რჩება.*A B ითამაშებს: ფსონი აღარ იქნება/);
  const m = one({ mates: { "Jamison Battle": "unsure", "Scottie Barnes": "out" } });
  assert.match(m[1][1][0], /უცნობია, ითამაშებს თუ არა Jamison Battle\. .*არ ითამაშებს: Scottie Barnes/);
  assert.match(m[2][1][1], /თუ Jamison Battle ითამაშებს ან/);
  assert.deepEqual(betDoubt({ state: "pending", b: {} }), []);
});
test("combined bets: counted per test and size, beside the same picks bet one by one", () => {
  const leg = (result) => ({ odds: 1.5, result }), r = (o) => ({ source: "brain", size: 2, ...o });
  const s = parlaySum([r({ result: "won", profit: 1.25, legs: [leg("won"), leg("won")] }), r({ result: "lost", profit: -1, legs: [leg("won"), leg("lost")] }), r({ result: null, legs: [leg(), leg()] }),
    r({ size: 3, result: "won", profit: 1.25, legs: [leg("won"), leg("won"), leg("void")] })]);
  assert.deepEqual(s.map((x) => [x.size, x.n, x.won, x.units, +x.single.toFixed(3)]), [[2, 2, 1, 0.25, 0.25], [3, 1, 1, 1.25, 0.333]]);
});

test("sure bets and bets placed only as a test stand apart", () => {
  assert.deepEqual([["brain", "pending"], ["brain_doubt", "won"], ["brain_doubt", "doubt"], ["brain", "wait"], ["brain_doubt", "off"]].map(([strategy, state]) => betKind({ state, b: { strategy } })), ["sure", "test", "test", "wait", "off"]);
});
