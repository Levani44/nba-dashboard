"use strict";
/* the opened bet at a glance: every fact is turned towards OUR side */
const assert = require("node:assert/strict"), test = require("node:test");
const { sideWords, factorDir, noEcho, riskDir, riskInGame, position } = require("../position.js");
const NOW = Date.parse("2026-12-30T21:00:00Z"), TIP = Date.parse("2026-12-31T00:00:00Z");
const at = (m) => new Date(TIP - m * 60000 + 4 * 36e5).toISOString().slice(11, 16);
const base = () => ({ prob: 0.6, bet: { side: "under", implied: 0.6198, placed: false }, stage: { state: "confident" }, waiting_on: [], plan: [],
  forecast: { factors: [{ k: "ტრავმები", text: "Cade Cunningham არ თამაშობს. ამიტომ ეს მეტისკენ სწევს.", effect: "+", weight: 2 }, { k: "ბაზარი", text: "ამიტომ ბაზარი ოდნავ ნაკლებისკენ სწევს.", effect: "-", weight: 1 },
    { k: "ფორმა", text: "ეს ნაკლებისკენ სწევს.", effect: "-", weight: 2 }, { k: "დასვენება", text: "ნეიტრალურია.", effect: "0", weight: 1 }] },
  risks: [{ what: "Jalen Duren-მა შეიძლება ვერ ითამაშოს.", check: "სტატუსი 03:30-ზე გახდება ცნობილი.", effect: "მოლოდინი დაახლოებით 2.2 დარჩება და არჩევანი არ შეიცვლება.", chance_pct: 42 },
    { what: "შეიძლება 8-9-ჯერ ისროლოს.", check: "ამას მხოლოდ თამაშის დროს გავიგებთ.", effect: "ნაკლები სავარაუდოდ წააგებს.", chance_pct: 30 }] });
const run = (r, o = {}) => position({ r, outlook: "under", name: "Daniss Jenkins", tip: TIP, now: NOW, at, dec: "1.61", ...o });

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
test("a chosen side: says that the bet is not placed yet, why, and when", () => {
  const x = run(base());
  assert.match(x.next.head, /ჯერ არ დადებულა, რადგან სასტარტო ხუთეულები.*03:30/);
  assert.deepEqual(x.next.rows.map((k) => k.res), ["ფსონი იდება", "არჩევანი არ იცვლება", "ტვინი თავიდან იფიქრებს", "ფსონი აღარ იდება"]);
  assert.deepEqual(x.inGame.map((k) => k.dir), ["hurt"]);
});
test("waiting: the plan decides, the awaited player is not listed twice", () => {
  const r = { ...base(), stage: { state: "waiting" }, waiting_on: ["Jalen Duren"], plan: [{ if: { "Jalen Duren": "plays" }, outlook: "under" }, { if: { "Jalen Duren": "out" }, outlook: "skip" }] };
  const x = run(r);
  assert.match(x.next.head, /ითამაშებს თუ არა Jalen Duren/);
  assert.deepEqual(x.next.rows.map((k) => k.res), ["ფსონი იდება", "ფსონი აღარ იდება", "ტვინი თავიდან იფიქრებს", "ფსონი აღარ იდება"]);
});
test("placed, started and no-bet cards never promise a bet", () => {
  assert.match(run({ ...base(), stage: { state: "final_yes" }, bet: { placed: true } }).next.head, /დადებულია/);
  assert.equal(run(base(), { now: TIP + 1 }).next, null);
  assert.equal(run(base(), { now: TIP + 1 }).inGame.length, 0);
  assert.equal(run({ ...base(), stage: { state: "final_no", text: "ხაზი შეიცვალა" } }).next.rows.length, 0);
  const off = run({ ...base(), stage: { state: "doubtful", text: "ხაზი შეიცვალა (3.5 → 4.5) და არჩევანი აზრს კარგავს" } });
  assert.match(off.next.head, /^ახლა ფსონი არ იდება\. ხაზი შეიცვალა/);
  assert.deepEqual([off.next.rows.length, off.inGame.length], [0, 0]);
  assert.match(run({ ...base(), stage: { state: "doubtful", kind: "doubt" } }).next.head, /სატესტო ფსონია.*03:40/);
  assert.equal(run(base(), { outlook: "skip" }), null);
});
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
