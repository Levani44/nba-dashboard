const test = require("node:test"), assert = require("node:assert");
const { tkChange, tkRecord } = require("../talk.js");
const t = (o) => ({ name: "Naz Reid", before: { side: "under", line: 17.5, expected: 17 }, side: "under", expected: 17, ...o });
test("what the second look changed", () => {
  assert.match(tkChange(t({})), /არ შეცვლილა \(ნაკლები 17\.5\)/);
  assert.match(tkChange(t({ expected: 17.6 })), /17-დან 17\.6-ზე/);
  assert.match(tkChange(t({ side: "over", expected: 19 })), /ახლა მეტი 17\.5/);
  assert.match(tkChange(t({ side: null })), /აღარ დადებდა/);
});
test("the record stays careful while small", () => {
  assert.match(tkRecord(null), /ჯერ არ ჩანს/);
  assert.match(tkRecord({ turned: { n: 3, main_right: 1 }, withdrawn: { n: 2, main_right: 1 } }), /5 დასრულებული.*2-ჯერ იყო სწორი.*3-ჯერ დაგვეხმარა.*ცოტაა/);
});
