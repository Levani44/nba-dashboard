"use strict";
/* the opened bet at a glance: every fact is turned towards OUR side */
const assert = require("node:assert/strict"), test = require("node:test");
const { sideWords, factorDir, noEcho, riskDir, riskInGame, position, verdict } = require("../position.js");
const NOW = Date.parse("2026-12-30T21:00:00Z"), TIP = Date.parse("2026-12-31T00:00:00Z");
const at = (m) => new Date(TIP - m * 60000 + 4 * 36e5).toISOString().slice(11, 16);
const base = () => ({ prob: 0.6, bet: { side: "under", implied: 0.6198, placed: false }, stage: { state: "confident" }, waiting_on: [], plan: [],
  forecast: { factors: [{ k: "ტრავმები", text: "Cade Cunningham არ თამაშობს. ამიტომ ეს მეტისკენ სწევს.", effect: "+", weight: 2 }, { k: "ბაზარი", text: "ამიტომ ბაზარი ოდნავ ნაკლებისკენ სწევს.", effect: "-", weight: 1 },
    { k: "ფორმა", text: "ეს ნაკლებისკენ სწევს.", effect: "-", weight: 2 }, { k: "დასვენება", text: "ნეიტრალურია.", effect: "0", weight: 1 }] },
  risks: [{ what: "Jalen Duren-მა შეიძლება ვერ ითამაშოს.", check: "სტატუსი 03:30-ზე გახდება ცნობილი.", effect: "მოლოდინი დაახლოებით 2.2 დარჩება და არჩევანი არ შეიცვლება.", chance_pct: 42 },
    { what: "შეიძლება 8-9-ჯერ ისროლოს.", check: "ამას მხოლოდ თამაშის დროს გავიგებთ.", effect: "ნაკლები სავარაუდოდ წააგებს.", chance_pct: 30 }] });
const PLAY = { "Jalen Duren": 0.58, "Alperen Sengun": 0.615, "Tari Eason": 0.615 }, play = (n) => (PLAY[n] ? { play: PLAY[n], n: 239, missed: 92 } : null);
const args = (r, o) => ({ r, outlook: "under", line: 2.5, name: "Daniss Jenkins", tip: TIP, now: NOW, at, dec: "1.61", play, ...o });
const run = (r, o = {}) => position(args(r, o)), say = (r, o = {}) => verdict(args(r, o));

test("for an under, + is against the bet; for an over it is for it", () => {
  const f = { effect: "+" };
  assert.deepEqual([factorDir(f, "under"), factorDir(f, "over"), factorDir({ effect: "0" }, "over"), factorDir(f, "skip")], [-1, 1, 0, 0]);
  assert.equal(sideWords("ამიტომ ეს ოდნავ მეტისკენ სწევს.", "under"), "ამიტომ ეს ჩვენს ფსონს ოდნავ ასუსტებს.");
  assert.equal(sideWords("ეს მეტისკენ სწევს.", "over"), "ეს ჩვენს ფსონს ამყარებს.");
  assert.equal(sideWords("ეს მეტისკენ სწევს.", "skip"), "ეს მეტისკენ სწევს.");
});
test("strongest first, a low price is one small argument against, neutral named apart", () => {
  const x = run(base());
  assert.deepEqual(x.pros.map((f) => f.k), ["ფორმა", "ბაზარი"]);
  assert.deepEqual(x.cons.map((f) => f.k), ["ტრავმები", "კოეფიციენტი დაბალია"]);
  assert.deepEqual(x.neutral, ["დასვენება"]);
});
test("a chosen side: the pick, how strong it is, when it is placed", () => {
  const v = say(base());
  assert.equal(v.title, "ვირჩევთ: ▼ ნაკლები 2.5");
  assert.match(v.lines.join(" "), /60%-ია, ანუ ამ მხარეს უფრო ენდობა.*03:30-ზე დაიდება/);
  const x = run(base());
  assert.deepEqual([x.pre.length, x.inGame.map((k) => k.dir)], [1, ["hurt"]]);
});
test("waiting: every case with its chance, the likelier one is the conclusion", () => {
  const smart = { ...base(), prob: 0.51, stage: { state: "waiting" }, readiness: "waiting", waiting_on: ["Alperen Sengun"], inputs: { mates: { "Tari Eason": "unsure", "Alperen Sengun": "unsure", "Kevin Durant": "out" } },
    plan: [{ if: { "Alperen Sengun": "out" }, outlook: "over", prob: 0.59, expected: 4.2 }, { if: { "Alperen Sengun": "plays" }, outlook: "under", prob: 0.54, expected: 3.3 }] };
  const v = say(smart, { outlook: "over", line: 3.5, name: "Marcus Smart" });
  assert.deepEqual(v.cases.map((x) => [x.pct, x.res, x.note]), [[62, "▼ ნაკლები 3.5", "მოლოდინი 3.3, ტვინის შანსი 54%"], [38, "▲ მეტი 3.5", "მოლოდინი 4.2, ტვინის შანსი 59%"]]);
  assert.match(v.title, /Alperen Sengun წყვეტს/);
  assert.match(v.lines.join(" "), /უფრო მოსალოდნელია \(62%\), რომ მხარე შეიცვლება და ▼ ნაკლები 3\.5 იქნება\. ტვინის შანსი 54%-ია.*სუსტი/);
  assert.deepEqual(v.others.map((x) => [x.name, x.pct]), [["Tari Eason", 62]]);
  assert.match(v.others[0].text, /არ დაუწერია/);
  const blind = say(smart, { outlook: "over", play: () => null });   // no chance known: no conclusion is invented
  assert.deepEqual([blind.cases.map((x) => x.pct), blind.lines.length], [[null, null], 1]);
});
test("another open player: both cases in the brain's words, his chance beside them", () => {
  const r = { ...base(), stage: { state: "waiting" }, readiness: "waiting", waiting_on: ["Alperen Sengun"], inputs: { mates: { "Tari Eason": "unsure", "Alperen Sengun": "unsure" } }, plan: [{ if: { "Alperen Sengun": "out" }, outlook: "over" }, { if: { "Alperen Sengun": "plays" }, outlook: "under" }],
    open_mates: [{ name: "Tari Eason", plays: { outlook: "over", expected: 3.6, why: "თუ Tari Eason ითამაშებს, პასები თითქმის არ იცვლება." }, out: { outlook: null, expected: null, why: "წუთი ემატება." } }] };
  const [e] = say(r, { outlook: "over", line: 3.5, name: "Marcus Smart" }).others;
  assert.deepEqual([e.name, e.pct, e.text], ["Tari Eason", 62, "როცა გაირკვევა, ტვინი თავიდან იფიქრებს."]);
  assert.deepEqual(e.both, [{ cond: "თუ ითამაშებს", res: "▲ მეტი 3.5", tone: "good", note: "მოლოდინი 3.6", why: "პასები თითქმის არ იცვლება." }, { cond: "თუ არ ითამაშებს", res: "", tone: "mute", note: "", why: "წუთი ემატება." }]);
  assert.match(say({ ...r, open_mates: [{ name: "Tari Eason" }] }, { outlook: "over" }).others[0].text, /არ დაუწერია/);
});
test("two open players: the chances are multiplied", () => {
  const plan = [["plays", "plays", "under"], ["plays", "out", "under"], ["out", "plays", "skip"], ["out", "out", "skip"]].map(([a, b, outlook]) => ({ if: { "Alperen Sengun": a, "Jalen Duren": b }, outlook }));
  const v = say({ ...base(), stage: { state: "waiting" }, waiting_on: ["Alperen Sengun", "Jalen Duren"], plan });
  assert.deepEqual(v.cases.map((x) => x.pct), [36, 26, 22, 16]);
  assert.match(v.lines[0], /62%\), რომ ▼ ნაკლები 2\.5 დარჩება/);
});
test("a sure pick: an open player changes nothing, with his chance", () => {
  const v = say({ ...base(), readiness: "confident", inputs: { mates: { "Jalen Duren": "unsure" } } });
  assert.deepEqual(v.others, [{ name: "Jalen Duren", pct: 58, text: "ტვინის აზრით ეს არჩევანს არ ცვლის." }]);
});
test("placed, started, stopped and no-bet cards never promise a bet", () => {
  assert.match(say({ ...base(), stage: { state: "final_yes" }, bet: { placed: true } }).title, /დადებულია/);
  assert.match(say(base(), { now: TIP + 1 }).title, /არ დაიდო/);
  assert.equal(run(base(), { now: TIP + 1 }).inGame.length, 0);
  const off = { ...base(), stage: { state: "doubtful", text: "ხაზი შეიცვალა (3.5 → 4.5)" } };
  assert.deepEqual([say(off).title, say(off).lines[0], run(off).inGame.length], ["ახლა არ ვდებთ", "ხაზი შეიცვალა (3.5 → 4.5).", 0]);
  const d = say({ ...base(), stage: { state: "doubtful", kind: "doubt" } });
  assert.match(d.title + d.lines.join(" "), /მხოლოდ სატესტოდ.*03:40/);
  assert.equal(say(base(), { graded: true }), null);
  const no = say({ ...base(), bet_reason: "უპირატესობა არ ჩანს" }, { outlook: "skip" });
  assert.deepEqual([no.title, no.lines], ["არ ვდებთ", ["უპირატესობა არ ჩანს."]]);
});
test("grammar: an object keeps its verb", () => assert.equal(sideWords("მეტი დრო პასების რაოდენობას მეტისკენ სწევს.", "over"), "მეტი დრო პასების რაოდენობას ჩვენი ფსონის სასარგებლოდ სწევს."));
test("risk direction from the brain's own words, unknown stays unknown", () => {
  const d = (effect, side = "under") => riskDir({ effect }, side);
  assert.equal(d("მოლოდინი 5.3-დან დაახლოებით 7.5 ქულამდე გაიზრდება და ნაკლები სავარაუდოდ წააგებს."), "hurt");
  assert.equal(d("მოლოდინი 2.2-დან დაახლოებით 1.5-მდე დაეცემა, რაც ნაკლებს ეხმარება."), "help");
  assert.equal(d("თუ ის არ ითამაშებს, ფსონი უქმდება, ხოლო სათადარიგოდ მოლოდინი დაიწევს."), "void");
  assert.equal(d("მოლოდინი 21.2-დან დაახლოებით 21.8-მდე გაიზრდება."), "hurt");
  assert.equal(d("მოლოდინი 21.2-დან დაახლოებით 21.8-მდე გაიზრდება.", "over"), "help");
  assert.equal(d("მოლოდინი 8-მდე გაიზრდება და ნაკლებზე ფსონი უქმდება."), "void");
  assert.equal(d("რთული სათქმელია."), "");
  assert.equal(riskInGame({ check: "ეს მეოთხე მეოთხედის დასაწყისში გამოჩნდება." }), true);
  assert.equal(riskInGame({ check: "ამას 31.12-ს 03:30-დან 05:00-მდე გავიგებთ." }), false);
});
test("the closing words are not repeated under the heading, the reason stays", () => {
  assert.equal(noEcho("ასეთ 11 თამაშში 1.5 სამქულიანს აგდებდა, ამიტომ ეს ჩვენს ფსონს ამყარებს."), "ასეთ 11 თამაშში 1.5 სამქულიანს აგდებდა.");
  assert.equal(noEcho("ეს საშუალოზე მეტია, ამიტომ ჩვენს ფსონს ასუსტებს."), "ეს საშუალოზე მეტია.");
  assert.equal(noEcho("სროლები ნაწილდება. ეს ჩვენს ფსონს ამყარებს."), "სროლები ნაწილდება.");
  assert.equal(noEcho("ამიტომ ბაზარი ჩვენს ფსონს ოდნავ ამყარებს."), "ამიტომ ბაზარი ჩვენს ფსონს ოდნავ ამყარებს.");
});
test("the expectation stays: the choice does not change", () => assert.equal(riskDir({ effect: "მოლოდინი დაახლოებით 2.2 დარჩება, იმიტომ, რომ ის სხვა პოზიციაზე თამაშობს." }, "under"), "same"));
test("the line moved to our side: the earlier bet stays in force and the card says so", () => {
  const r = { ...base(), stage: { state: "confident", held: { line: 2.5, now: 1.5 } } };
  assert.match(say(r).lines.join(" "), /ჩვენს მხარეს გადავიდა \(2\.5 → 1\.5\).*ძალაში რჩება/);
  assert.match(say(r).title, /^ვირჩევთ/);
  assert.doesNotMatch(say(base()).lines.join(" "), /ძალაში რჩება/);
});
