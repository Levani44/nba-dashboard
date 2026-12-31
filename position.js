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
  const t = String(text ?? "").replace(/([ა-ჰ]+ს) (მეტ|ნაკლებ)ისკენ სწევს/g, (m, x, d) => (/^ეს$/.test(x) ? m : `${x} ჩვენი ფსონის ${w(d === "მეტ" ? "over" : "under") === "ამყარებს" ? "სასარგებლოდ" : "საწინააღმდეგოდ"} სწევს`));
  return t.replace(/(ოდნავ |მცირედ |ცოტათი )?(მეტ|ნაკლებ)ისკენ (ოდნავ )?სწევს/g,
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
/* c: { r, outlook, line, name, tip (ms), now (ms), graded, dec, at(minutes before tip) -> "03:30", play(name) -> { play 0..1, n, missed } | null }
   for / against + what else can happen; null when the brain has no side or no factors */
const lastName = (n) => String(n || "").replace(/\s+(?:Jr|Sr|II|III|IV)\.?$/, "").split(" ").pop();
const noDot = (t) => String(t || "").trim().replace(/[.\s]+$/, "");
const isOver = (c) => !!(c.graded || (c.tip && c.now >= c.tip));
const openMates = (r) => [...new Set([...(r.waiting_on || []), ...Object.entries(r.inputs?.mates || {}).filter((x) => x[1] === "unsure").map((x) => x[0])])];
function position(c) {
  const r = c.r || {}, side = c.outlook, fs = (r.forecast?.factors || []).filter((f) => f && f.text), b = r.bet || {}, st = r.stage?.state;
  if (!isSide(side) || !fs.some((f) => factorDir(f, side))) return null;
  const pick = (d) => fs.filter((f) => factorDir(f, side) === d).sort((a, z) => (z.weight || 1) - (a.weight || 1))
    .map((f) => ({ k: f.k === "სხვა" ? "სხვა მიზეზი" : f.k, text: noEcho(sideWords(f.text, side)), weight: Math.min(3, Math.max(1, f.weight || 1)) }));
  const pros = pick(1), cons = pick(-1), p = r.prob ?? b.prob;
  if (p != null && b.implied != null && b.side === side && c.dec && Math.round(p * 100) < Math.round(b.implied * 100)) cons.push({ k: "კოეფიციენტი დაბალია", weight: 1,
    text: `${c.dec}-ზე 100 ასეთი ფსონიდან ${Math.round(b.implied * 100)} მაინც უნდა მოვიდეს, რომ წაგებაში არ დავრჩეთ, ტვინი კი დაახლოებით ${Math.round(p * 100)}-ს ელის.` });
  const stopped = ["final_yes", "final_no", "doubtful"].includes(st) && !b.placed && r.stage.kind !== "doubt", named = openMates(r);
  const risks = isOver(c) || stopped ? [] : (Array.isArray(r.risks) ? r.risks : []).filter((k) => k && k.what && !named.some((n) => k.what.includes(lastName(n))))
    .map((k) => ({ what: noDot(k.what), effect: String(k.effect || "").trim(), chance: k.chance_pct == null ? null : Math.round(k.chance_pct), dir: riskDir(k, side), inGame: riskInGame(k) }));
  return { pros, cons, neutral: fs.filter((f) => !factorDir(f, side)).map((f) => f.k), pre: risks.filter((k) => !k.inGame), inGame: risks.filter((k) => k.inGame) };
}
/* 📌 the conclusion (Levan 2026-12-31: "unknown whether Tari Eason plays: what is the chance, and what then? no conclusion is drawn").
   Every player who is still open gets his chance to play (agents/availability.py: how players with the same status did this season),
   what the brain's plan does in each case, and which case is more likely. Nothing is invented: where the brain wrote no plan, it says so.
   -> { title, tone, lines: [text], cases: [{ cond, pct, res, tone, note }], others: [{ name, pct, text, both: [{ cond, res, tone, note, why }] }], foot } | null */
const plainWhy = (t) => String(t || "").replace(/^თუ [^,]+,\s*(?:მაშინ\s+)?/, "");   // the case is already named beside it
function verdict(c) {
  const r = c.r || {}, side = c.outlook, b = r.bet || {}, st = r.stage?.state, p = r.prob ?? b.prob;
  if (side === "skip") return { title: isOver(c) ? "ამ მატჩზე ფსონი არ გვქონდა" : "არ ვდებთ", tone: "mute", cases: [], others: [], foot: "",
    lines: [r.stage?.text, r.bet_reason].filter(Boolean).slice(-1).map((x) => `${noDot(x)}.`) };   // the brain's own reason, else the stage text
  if (!isSide(side) || !st || c.graded) return null;
  const pickTxt = (o, l = c.line) => `${o === "over" ? "▲ მეტი" : "▼ ნაკლები"} ${l != null ? Number(l) : ""}`.trim(), mine = pickTxt(side);
  const pct = (x) => (x == null ? null : Math.round(x * 100)), name = c.name || "მოთამაშე", out = { title: "", tone: "mute", lines: [], cases: [], others: [], foot: "" };
  const feel = (q) => (q == null ? "" : q < 0.55 ? `ტვინის შანსი ${pct(q)}%-ია, ანუ თითქმის ორმოცდაათი ორმოცდაათზე. ეს სუსტი არჩევანია.` : q < 0.6 ? `ტვინის შანსი ${pct(q)}%-ია, ანუ უპირატესობა მცირეა.` : `ტვინის შანსი ${pct(q)}%-ია, ანუ ამ მხარეს უფრო ენდობა.`);
  const add = (...l) => out.lines.push(...l.filter(Boolean));
  if (isOver(c)) { out.title = b.placed ? `ფსონი დადებულია: ${mine}` : `ფსონი არ დაიდო (${mine})`; out.tone = b.placed ? "good" : "mute";
    add(b.placed ? "მატჩი დაიწყო, შედეგს ველოდებით." : b.why_not ? `${noDot(b.why_not)}.` : ""); return out; }
  const doubt = r.stage.kind === "doubt" && ["doubtful", "final_no"].includes(st), h = r.stage.held;   // held = only the line moved, to our side: the 23:00 bet stays (stages.hand_held)
  const held = h ? `ხაზი ჩვენს მხარეს გადავიდა (${h.line} → ${h.now}), ამიტომ ადრე დადებული ფსონი ძალაში რჩება.` : "";
  if (b.placed) { out.title = `ფსონი დადებულია: ${mine}`; out.tone = "good"; add(held, feel(p)); out.foot = `თუ ${name} ან სხვა მნიშვნელოვანი მოთამაშე ბოლო წუთებში გამოაკლდება, ფსონი შეიძლება გაუქმდეს.`; return out; }
  if (["final_yes", "final_no", "doubtful"].includes(st) && !doubt) { out.title = st === "doubtful" ? "ახლა არ ვდებთ" : "არ ვდებთ"; add(`${noDot(st === "final_yes" ? b.why_not : r.stage.text) || "მიზეზი ჩაწერილი არ არის"}.`); return out; }
  const wait = st === "waiting" ? r.waiting_on || [] : [], plan = wait.length ? (r.plan || []).filter((x) => x && x.if) : [], info = (n) => (c.play ? c.play(n) : null);
  // the cases of the plan with their chance (two open players: the chances are multiplied)
  const cases = plan.map((x) => { const q = Object.entries(x.if).map(([n, v]) => { const a = info(n); const y = a && Math.round(a.play * 100) / 100; return a ? (v === "out" ? 1 - y : y) : null; });   // rounded first, so that the two cases add up to 100
    return { x, q: q.some((v) => v == null) ? null : q.reduce((a, v) => a * v, 1) }; }).sort((a, z) => (z.q ?? 0) - (a.q ?? 0));
  out.cases = cases.map(({ x, q }) => ({ cond: Object.entries(x.if).map(([n, v]) => `${n} ${v === "out" ? "არ ითამაშებს" : "ითამაშებს"}`).join(" და "), pct: pct(q),
    res: x.outlook === "skip" ? "არ ვდებთ" : pickTxt(x.outlook), tone: x.outlook === "skip" ? "mute" : x.outlook === "over" ? "good" : "bad",
    note: [x.expected != null ? `მოლოდინი ${x.expected}` : "", x.outlook !== "skip" && x.prob != null ? `ტვინის შანსი ${pct(x.prob)}%` : ""].filter(Boolean).join(", "),
    why: plainWhy(x.why) }));
  // still open, but in no case of the plan
  const covered = new Set(plan.flatMap((x) => Object.keys(x.if)));
  for (const n of openMates(r).filter((x) => !covered.has(x))) {
    const a = info(n), risk = (r.risks || []).find((k) => k?.what?.includes(lastName(n))), d = risk ? riskDir(risk, side) : "";
    if (!a && !wait.includes(n)) continue;   // no longer on the injury list
    const said = (r.open_mates || []).find((k) => k?.name === n), both = [["plays", "თუ ითამაშებს"], ["out", "თუ არ ითამაშებს"]].filter(([k]) => said?.[k]?.why).map(([k, cond]) => { const x = said[k];   // the brain's words for both cases (since 2026-12-31)
      return { cond, res: x.outlook === "skip" ? "არ ვდებთ" : isSide(x.outlook) ? pickTxt(x.outlook) : "", tone: x.outlook === "over" ? "good" : x.outlook === "under" ? "bad" : "mute", note: x.expected != null ? `მოლოდინი ${x.expected}` : "", why: plainWhy(x.why) }; });
    if (both.length) { out.others.push({ name: n, pct: a ? pct(a.play) : null, text: r.readiness === "confident" ? "" : "როცა გაირკვევა, ტვინი თავიდან იფიქრებს.", both }); continue; }
    out.others.push({ name: n, pct: a ? pct(a.play) : null, text: r.readiness === "confident" ? (d === "void" ? "თუ არ ითამაშებს, ფსონი უქმდება." : "ტვინის აზრით ეს არჩევანს არ ცვლის.")
      : "ტვინს არ დაუწერია, ეს რას შეცვლის. როცა გაირკვევა, თავიდან იფიქრებს." });
  }
  const T = c.at(doubt ? 20 : 30);
  if (st === "recheck") { out.title = "ჯერ არ ვდებთ, ტვინი თავიდან ფიქრობს"; out.tone = "warn"; add(`${noDot(String(r.stage.text || "").replace(/\.?\s*ტვინი თავიდან ფიქრობს\.?$/, ""))}.`); }
  else if (wait.length) {
    out.title = `ჯერ არ ვდებთ: ${wait.join(" და ")} ${wait.length > 1 ? "წყვეტენ" : "წყვეტს"}`; out.tone = "warn";
    const sum = {}; cases.forEach(({ x, q }) => { if (q != null) sum[x.outlook] = (sum[x.outlook] || 0) + q; });
    const top = Object.entries(sum).sort((a, z) => z[1] - a[1])[0], full = Object.values(sum).reduce((a, v) => a + v, 0);
    if (top && full > 0.95 && cases.every((x) => x.q != null)) {
      const best = cases.filter(({ x }) => x.outlook === top[0])[0].x, how = top[1] >= 0.75 ? "დიდი შანსია" : top[1] >= 0.55 ? "უფრო მოსალოდნელია" : "თითქმის თანაბარი შანსია";
      add(`${how} (${pct(top[1])}%), რომ ${top[0] === "skip" ? "ფსონი საერთოდ არ იქნება" : top[0] === side ? `${mine} დარჩება` : `მხარე შეიცვლება და ${pickTxt(top[0])} იქნება`}.`, top[0] === "skip" ? "" : feel(best.prob));
    }
    add(`პასუხი დაახლოებით ${T}-ზე გვეცოდინება.`);
  } else if (doubt) { out.title = `მხოლოდ სატესტოდ ვდებთ: ${mine}`; out.tone = "warn"; add(r.conflict ? `${noDot(r.conflict)}.` : "მომხრე და საწინააღმდეგო არგუმენტები თითქმის თანაბარია.", feel(p), `ფსონი დაახლოებით ${T}-ზე დაიდება.`); }
  else { out.title = `${st === "prelim" ? "წინასწარ ვირჩევთ" : "ვირჩევთ"}: ${mine}`; out.tone = "good"; add(held, feel(p), st === "prelim" ? "საღამოს ტვინი კიდევ გადახედავს." : "", `ფსონი დაახლოებით ${T}-ზე დაიდება, როცა სასტარტო ხუთეულები გამოცხადდება.`); }
  const own = info(name);
  out.foot = `თუ ${name} თვითონ არ ითამაშებს${own && own.play < 0.9 ? ` (ითამაშებს ${pct(own.play)}% შანსით)` : ""}, ფსონი არ იქნება. თუ სხვა მნიშვნელოვანი მოთამაშე მოულოდნელად გამოაკლდება, ტვინი თავიდან იფიქრებს.`;
  return out;
}
if (typeof module !== "undefined") module.exports = { sideWords, factorDir, noEcho, riskDir, riskInGame, position, verdict };

const PO_W = { 3: "ძლიერი", 2: "საშუალო", 1: "მცირე" };
function verdictBox(c, { small = false } = {}) {
  const v = verdict(c);
  if (!v) return "";
  const src = c.play && [...v.cases, ...v.others].some((x) => x.pct != null) ? openMates(c.r).map(c.play).find((a) => a?.n >= 10) : null;
  return `<div class="vd ${v.tone}">${small ? "" : `<h4>📌 დასკვნა</h4>`}<b class="vd-t">${esc(v.title)}</b>${v.lines.length ? `<p>${esc(v.lines.join(" "))}</p>` : ""}
    ${v.cases.map((x) => `<div class="vd-c"><b>${x.pct != null ? x.pct + "%" : "?"}</b><div>${esc(x.cond)}${small || !x.why ? "" : `<small>${esc(x.why)}</small>`}</div><div>${pill(x.res, x.tone)}${x.note ? `<small>${esc(x.note)}</small>` : ""}</div></div>`).join("")}
    ${v.others.map((x) => `<div class="vd-c"><b>${x.pct != null ? x.pct + "%" : "?"}</b><div>${esc(x.name)} ითამაშებს${(x.both || []).map((k) => `<div class="vd-b">${k.cond}: ${k.res ? pill(k.res, k.tone) : ""}${k.note ? ` <small>${esc(k.note)}</small>` : ""}${small ? "" : `<small>${esc(k.why)}</small>`}</div>`).join("")}${x.text ? `<small>${esc(x.text)}</small>` : ""}</div></div>`).join("")}
    ${src ? `<p class="vd-f">შანსი იქიდან მოდის, რომ ამ სეზონში ასეთი სტატუსით ${src.n}-დან ${src.n - src.missed}-მა ითამაშა.</p>` : ""}${v.foot && !small ? `<p class="vd-f">${esc(v.foot)}</p>` : ""}</div>`;
}
function positionBox(c, { top = 2 } = {}) {
  const x = position(c);
  if (!x) return "";
  const row = (f) => `<li><b>${esc(f.k)}</b> <small>${PO_W[f.weight]}</small><span>${esc(f.text)}</span></li>`;
  const col = (cls, title, l, none) => `<div class="po-col ${cls}"><h4>${title} <span>${l.length}</span></h4>${l.length ? `<ul>${l.slice(0, top).map(row).join("")}</ul>` : `<p>${none}</p>`}${
    l.length > top ? `<details class="po-more"><summary>კიდევ ${l.length - top}</summary><ul>${l.slice(top).map(row).join("")}</ul></details>` : ""}</div>`;
  const G = { help: ["ფსონს ამყარებს", "good"], hurt: ["ფსონს ასუსტებს", "bad"], void: ["ფსონი უქმდება", "mute"], same: ["არჩევანი არ იცვლება", "mute"] };
  const line = (k) => { const g = G[k.dir]; return `<div class="po-if"><div>${esc(k.what)}${k.chance != null ? ` <b>${k.chance}%</b>` : ""}${k.effect ? `<small>${esc(k.effect)}</small>` : ""}</div>${g ? `<div>${pill(...g)}</div>` : ""}</div>`; };
  const more = [...x.pre, ...x.inGame];
  return `<div class="po"><div class="po-cols">${col("pro", "✅ რა ამყარებს ფსონს", x.pros, "ძლიერი არგუმენტი არ ჩანს.")}${col("con", "⚠️ რა ასუსტებს ფსონს", x.cons, "საწინააღმდეგო არგუმენტი არ ჩანს.")}</div>
    ${more.length ? `<details class="po-sec"><summary><b>🎲 კიდევ რა შეიძლება მოხდეს (${more.length})</b></summary>${x.pre.length ? `<h4>მატჩამდე</h4>${x.pre.map(line).join("")}` : ""}${x.inGame.length ? `<h4>მხოლოდ მატჩის დროს</h4>${x.inGame.map(line).join("")}` : ""}</details>` : ""}</div>`;
}
