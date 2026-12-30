"use strict";
/* ⚖️ the opened bet at a glance (Levan 2026-12-31: "you read the facts but cannot tell whether they strengthen or weaken the pick").
   The brain marks a factor + / - for MORE / LESS; here every fact is turned towards OUR side: what strengthens the bet, what weakens
   it, what has to happen before the game, what is decided only in the game. Layout after reader tests: a fixed for / against format,
   short and scannable lines, words next to colours. Pure functions + HTML, no request of its own. */
const isSide = (s) => s === "over" || s === "under";
/* "მეტისკენ / ნაკლებისკენ სწევს" -> does it strengthen or weaken OUR bet */
function sideWords(text, side) {
  if (!isSide(side)) return String(text ?? "");
  const w = (o) => (o === side ? "ამყარებს" : "ასუსტებს");
  return String(text ?? "").replace(/(ოდნავ |მცირედ |ცოტათი )?(მეტ|ნაკლებ)ისკენ (ოდნავ )?სწევს/g,
    (m, a, d, b) => `ჩვენს ფსონს ${a || b || ""}${w(d === "მეტ" ? "over" : "under")}`);
}
/* +1 strengthens, -1 weakens, 0 neutral */
const factorDir = (f, side) => (!isSide(side) || !["+", "-"].includes(f?.effect) ? 0 : (f.effect === "+") === (side === "over") ? 1 : -1);
/* the column already says "strengthens / weakens", so the same words at the end of the text are left out */
const noEcho = (t) => String(t || "").trim().replace(/(?:,\s*|(?<=[.!?])\s+)(?:ამიტომ )?(?:ეს )?(?:ჩვენს ფსონს|ეს ჩვენს ფსონს) (?:ოდნავ |მცირედ |ცოტათი )?(?:ამყარებს|ასუსტებს)\.?$/, "").replace(/(?<![.!?])$/, ".");
/* what a risk does to the bet: help | hurt | void (no bet) | same | "" (cannot tell, then nothing is claimed) */
function riskDir(k, side) {
  const e = String(k?.effect || "");
  if (/ფსონი (?:უნდა )?(?:უქმდ|გაუქმდ)|ფსონი აღარ/.test(e)) return "void";
  if (/ეხმარებ|დაეხმარ/.test(e)) return "help";
  if (/წააგებ|სუსტებ|სუსტი გახდ|საფრთხე/.test(e)) return "hurt";
  if (/არჩევანი არ (?:იცვლება|შეიცვლება)/.test(e) || /მოლოდინი.{0,30}დარჩება/.test(e)) return "same";
  const up = /მოლოდინი.*(?:გაიზრდ|ავა|გადააჭარბ|აიწევ)/.test(e), down = /მოლოდინი.*(?:დაეცემ|შემცირდ|დაიწევ|ჩამოვა)/.test(e);
  return up === down || !isSide(side) ? "" : up === (side === "over") ? "help" : "hurt";
}
/* known only while the game is played, or before it starts */
const riskInGame = (k) => /(?:თამაშის|მატჩის|თამაშის მსვლელობის) დროს|მეოთხედ|ნახევ/.test(String(k?.check || ""));
/* c: { r, outlook, name, tip (ms), now (ms), graded, at(minutes before tip) -> "03:30" } -> null when the brain has no side or no factors */
function position(c) {
  const r = c.r || {}, side = c.outlook, fs = (r.forecast?.factors || []).filter((f) => f && f.text), b = r.bet || {}, st = r.stage?.state;
  if (!isSide(side) || !fs.some((f) => factorDir(f, side))) return null;
  const pick = (d) => fs.filter((f) => factorDir(f, side) === d).sort((a, z) => (z.weight || 1) - (a.weight || 1))
    .map((f) => ({ k: f.k === "სხვა" ? "სხვა მიზეზი" : f.k, text: noEcho(sideWords(f.text, side)), weight: Math.min(3, Math.max(1, f.weight || 1)) }));
  const pros = pick(1), cons = pick(-1), p = r.prob ?? b.prob, sideKa = side === "over" ? "მეტი" : "ნაკლები";
  if (p != null && b.implied != null && b.side === side && c.dec && Math.round(p * 100) < Math.round(b.implied * 100)) cons.push({ k: "კოეფიციენტი დაბალია", weight: 1,
    text: `${c.dec}-ზე 100 ასეთი ფსონიდან ${Math.round(b.implied * 100)} მაინც უნდა მოვიდეს, რომ წაგებაში არ დავრჩეთ, ტვინი კი დაახლოებით ${Math.round(p * 100)}-ს ელის.` });
  const over = c.graded || (c.tip && c.now >= c.tip), dot = (t) => String(t || "").trim().replace(/[.\s]+$/, "");
  const last = (n) => String(n || "").replace(/\s+(?:Jr|Sr|II|III|IV)\.?$/, "").split(" ").pop();
  const risks = (Array.isArray(r.risks) ? r.risks : []).filter((k) => k && k.what)
    .map((k) => ({ what: dot(k.what) + ".", effect: String(k.effect || "").trim(), chance: k.chance_pct == null ? null : Math.round(k.chance_pct), dir: riskDir(k, side), inGame: riskInGame(k) }));
  const out = { pros, cons, neutral: fs.filter((f) => !factorDir(f, side)).map((f) => f.k), next: null, inGame: over ? [] : risks.filter((k) => k.inGame) };
  if (over || !st) return out;
  // the rules of agents/stages.py in words: the last look is ~30 minutes before tip (doubtful bets ~20), nothing is placed before it
  const name = c.name || "მოთამაშე", rows = [], waits = r.waiting_on || [], plan = (r.plan || []).filter((x) => x && x.if);
  const add = (cond, res, tone, note = "") => rows.push({ cond, res, tone, note });
  const T30 = c.at(30), T20 = c.at(20), doubt = r.stage.kind === "doubt" && ["doubtful", "final_no"].includes(st);
  let head;
  if (b.placed) {
    head = "ბოლო შემოწმება გაიარა და ფსონი დადებულია.";
    add(`თუ ${name} ან სხვა მნიშვნელოვანი მოთამაშე ბოლო წუთებში გამოაკლდა`, "ფსონი შეიძლება გაუქმდეს", "warn");
  } else if (["final_yes", "final_no", "doubtful"].includes(st) && !doubt) {   // stopped: no plan and no "in the game" part for a bet that does not exist
    out.inGame = []; head = `${st === "doubtful" ? "ახლა ფსონი არ იდება" : "ფსონი არ იდება"}. ${dot(st === "final_yes" ? b.why_not : r.stage.text) || "მიზეზი ჩაწერილი არ არის"}.`;
  }
  else {
    const waiting = st === "waiting" && waits.length;
    head = waiting ? `ჯერ უცნობია, ${waits.length > 1 ? "ითამაშებენ" : "ითამაშებს"} თუ არა ${waits.join(", ")}. პასუხს დაახლოებით ${T30}-ზე ველოდებით.`
      : st === "recheck" ? "შემადგენლობა შეიცვალა და ტვინი თავიდან ფიქრობს."
      : doubt ? `ტვინის არგუმენტები ერთმანეთს ეწინააღმდეგება, ამიტომ ეს მხოლოდ სატესტო ფსონია. ბოლო შემოწმება დაახლოებით ${T20}-ზეა.`
      : `მხარე არჩეულია: ${sideKa}. ფსონი ჯერ არ დადებულა, რადგან სასტარტო ხუთეულები მატჩამდე დაახლოებით 30 წუთით ადრე ცხადდება. ბოლო შემოწმება დაახლოებით ${T30}-ზეა.`;
    if (st === "prelim") head = `ეს წინასწარი ვარაუდია, ტვინი მას საღამოს კიდევ გადახედავს. ${head}`;
    if (waiting) for (const x of plan) add(`თუ ${Object.entries(x.if).map(([n, v]) => `${n} ${v === "out" ? "არ ითამაშებს" : "ითამაშებს"}`).join(" და ")}`,
      x.outlook === "skip" ? "ფსონი აღარ იდება" : x.outlook === side ? "ფსონი იდება" : `ფსონი შეიცვლება: ${x.outlook === "over" ? "მეტი" : "ნაკლები"}`, x.outlook === "skip" ? "bad" : x.outlook === side ? "good" : "warn", String(x.why || "").replace(/^თუ [^,]+,\s*(?:მაშინ\s+)?/, ""));
    else if (st !== "recheck") add("თუ არაფერი შეიცვალა", "ფსონი იდება", "good");
    const pre = risks.filter((k) => !k.inGame && !waits.some((n) => k.what.includes(last(n)))), self = pre.some((k) => k.dir === "void" && k.what.includes(last(name)));
    const RES = { void: ["ფსონი აღარ იდება", "bad"], help: ["ფსონს ამყარებს", "good"], hurt: ["ფსონს ასუსტებს", "warn"], same: ["არჩევანი არ იცვლება", "mute"] };
    for (const k of pre) add(k.what.replace(/\.$/, "") + (k.chance != null ? ` (შანსი ${k.chance}%)` : ""), ...(RES[k.dir] || ["", "mute"]), k.effect);
    add("თუ სხვა მნიშვნელოვანი მოთამაშე მოულოდნელად გამოაკლდა ან დაბრუნდა", "ტვინი თავიდან იფიქრებს", "warn");
    if (!self) add(`თუ ${name} თვითონ არ ითამაშებს`, "ფსონი აღარ იდება", "bad");
  }
  out.next = { head, rows };
  return out;
}
if (typeof module !== "undefined") module.exports = { sideWords, factorDir, noEcho, riskDir, riskInGame, position };

const PO_W = { 3: "ძლიერი", 2: "საშუალო", 1: "მცირე" };
function positionBox(c, { next = true } = {}) {
  const x = position(c);
  if (!x) return "";
  const row = (f) => `<li><b>${esc(f.k)}</b> <small>${PO_W[f.weight]}</small><span>${esc(f.text)}</span></li>`;
  const col = (cls, title, l, none) => `<div class="po-col ${cls}"><h4>${title} <span>${l.length}</span></h4>${l.length ? `<ul>${l.slice(0, 3).map(row).join("")}</ul>` : `<p>${none}</p>`}${
    l.length > 3 ? `<details class="po-more"><summary>კიდევ ${l.length - 3}</summary><ul>${l.slice(3).map(row).join("")}</ul></details>` : ""}</div>`;
  const G = { help: ["ფსონს ამყარებს", "good"], hurt: ["ფსონს ასუსტებს", "bad"], void: ["ფსონი უქმდება", "mute"], same: ["არჩევანი არ იცვლება", "mute"] };
  const line = (cond, res, tone, note) => `<div class="po-if"><div>${esc(cond)}${note ? `<small>${esc(note)}</small>` : ""}</div>${res ? `<div>${pill(res, tone)}</div>` : ""}</div>`;
  return `<div class="po"><div class="po-cols">${col("pro", "✅ რა ამყარებს ფსონს", x.pros, "ძლიერი არგუმენტი არ ჩანს.")}${col("con", "⚠️ რა ასუსტებს ფსონს", x.cons, "საწინააღმდეგო არგუმენტი არ ჩანს.")}</div>
    ${x.neutral.length ? `<p class="po-n">არც ამყარებს და არც ასუსტებს: ${esc(x.neutral.join(", "))}.</p>` : ""}
    ${next && x.next ? `<div class="po-sec"><h4>⏭ რა უნდა მოხდეს მატჩამდე</h4><p>${esc(x.next.head)}</p>${x.next.rows.map((k) => line(k.cond, k.res, k.tone, k.note)).join("")}</div>` : ""}
    ${x.inGame.length ? `<div class="po-sec"><h4>🏀 რა გაირკვევა მხოლოდ მატჩის დროს</h4>${x.inGame.map((k) => line(k.what.replace(/\.$/, "") + (k.chance != null ? ` (შანსი ${k.chance}%)` : ""), ...(G[k.dir] || ["", "mute"]), k.effect)).join("")}</div>` : ""}</div>`;
}
