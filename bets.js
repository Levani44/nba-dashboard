"use strict";
/* 🎯 "ფსონები" page (#/bets), Levan 2026-12-28: every test bet we place in ONE view, a click opens the brain's full card.
   One row = one player + stat + game. The paper_bets table keeps several copies of the same pick (23:00, final, doubt group,
   three timing tests), which is why the same bet was seen in several places; here they are folded into one row.
   The night total = bets in force at tip (brain + brain_doubt), the same number as the Telegram morning message. */
const BET_FORCE = ["brain", "brain_doubt"], BET_PENDING = /დაიდება/;
const BET_WAIT = /^ველოდები|თავიდან ფიქრობს|თავიდან ანალიზი ჯერ ვერ კეთდება/;   // stage texts of agents/stages.py: not cancelled, news is awaited
const BET_GEL = 10;   // lari per bet in the "what if" total, as in Telegram

/* pure: paper_bets rows -> [{ date, rows: [{ key, b, early, state, why }] }], newest night first.
   state: won/lost/push/void, live (tipped off, no result yet), placed, pending (chosen, last check before tip), doubt (same, but the brain is unsure), wait (stopped until news comes or the brain looks again), off (not in force) */
function betNights(bets, now, tipOf) {
  const by = {};
  for (const b of bets) (by[[b.game_date, b.player_id, b.stat].join("|")] ||= []).push(b);
  const nights = {};
  for (const [key, list] of Object.entries(by)) {
    const early = list.find((b) => b.strategy === "brain_early" && b.placed) || null;
    const main = list.filter((b) => b.strategy !== "brain_early"), inForce = main.filter((b) => b.placed);
    const any = main[0] || early, tip = tipOf(any.game_id), started = tip ? now >= +new Date(tip) : !!any.result;
    const add = (b, state, why = "") => (nights[b.game_date] ||= []).push({ key: `${key}|${b.id}`, b, early, state, why, tip });
    if (inForce.length) { inForce.forEach((b) => add(b, b.result || (started ? "live" : "placed"))); continue; }
    const text = (b) => (b.skip_reasons || []).map((x) => x.text).filter(Boolean).join("; ");
    const next = started ? null : main.find((b) => BET_PENDING.test(text(b)));
    if (next) { add(next, next.strategy === "brain_doubt" ? "doubt" : "pending"); continue; }   // the group title says when it is placed
    const wait = started ? null : main.find((b) => BET_WAIT.test(text(b)));
    if (wait) { add(wait, "wait", text(wait)); continue; }
    // the decision that stopped it; a finished game keeps only what was really on the table at 23:00
    const off = main.slice().sort((a, b) => b.id - a.id)[0];
    if (early || (off && !started)) { const t = off ? text(off) : "";
      add(off || early, "off", t && !BET_PENDING.test(t) ? t : "მატჩამდე ბოლო შემოწმებაზე ფსონი აღარ დაიდო"); }
  }
  return Object.entries(nights).map(([date, rows]) => ({ date, rows })).sort((a, b) => b.date.localeCompare(a.date));
}
/* pure: wins, losses, units of the rows that count */
function betSum(rows) {
  const l = rows.filter((r) => !["off", "pending", "doubt", "wait"].includes(r.state)), n = (s) => l.filter((r) => r.state === s).length;
  return { n: l.length, won: n("won"), lost: n("lost"), push: n("push"), voids: n("void"), open: n("live") + n("placed"),
    pending: rows.filter((r) => r.state === "pending").length, doubt: rows.filter((r) => r.state === "doubt").length, wait: rows.filter((r) => r.state === "wait").length, off: rows.filter((r) => r.state === "off").length,
    units: l.reduce((a, r) => a + Number(r.b.profit || 0), 0) };
}
/* pure: sure = the brain chose a side and nothing is left to find out; test = its arguments conflict, we bet anyway to check it
   (strategies brain_doubt / brain_lean); wait = news awaited; off = cancelled (Levan 2026-12-29). How sure it is = details.confidence */
const betKind = (r) => (["wait", "off"].includes(r.state) ? r.state : ["brain_doubt", "brain_lean"].includes(r.b.strategy) ? "test" : "sure");
/* the brain's own chance, in three groups, so that weak picks stand apart (Levan 2026-12-28). Display only: it changes no bet.
   need = the chance at which these odds break even (1 / decimal odds) */
const betP = (b) => { const p = b.details?.brain_prob ?? b.model_prob; return p == null ? null : Math.round(p * 100); };
const betBand = (b) => { const p = betP(b); return p == null ? "" : p >= 60 ? "hi" : p >= 55 ? "mid" : "lo"; };
const betNeed = (b) => (b.implied_prob == null ? null : Math.round(b.implied_prob * 100));
/* the two percents in plain words, with this bet's own numbers (Levan 2026-12-29: "what does it mean?") */
function betWhy(p, need, dec) {
  const sum = Math.round(p * dec * BET_GEL - 100 * BET_GEL), a = `ტვინი ფიქრობს, რომ ასეთი ფსონი 100-დან დაახლოებით ${p}-ჯერ მოვა. ეს ტვინის აზრია. `
    + `მეორე რიცხვი კოეფიციენტიდან გამოდის. ${dec.toFixed(2)}-ზე დადებული ${BET_GEL} ლარი მოგებისას ${((dec - 1) * BET_GEL).toFixed(2)} ლარს გვმატებს, წაგებისას კი ${BET_GEL} ლარს გვაკლებს, ამიტომ 100-დან ${need}-ჯერ მაინც უნდა მოვიდეს, რომ წაგებაში არ დავრჩეთ. `;
  return a + (p === need ? "აქ ორივე ერთნაირია, ანუ დაახლოებით ნულზე გავალთ."
    : p < need ? `აქ ${p} ნაკლებია ${need}-ზე, ანუ კოეფიციენტი ცოტას იხდის: 100 ასეთ ფსონზე, თითოზე ${BET_GEL} ლარით, დაახლოებით ${-sum} ლარს წავაგებდით.`
    : `აქ ${p} მეტია ${need}-ზე, ანუ კოეფიციენტი საკმარისს იხდის: 100 ასეთ ფსონზე, თითოზე ${BET_GEL} ლარით, დაახლოებით ${sum} ლარს მოვიგებდით, თუ ტვინი მართალია.`);
}
/* pure: why a bet is doubtful / waits, what is still open and what each outcome does to it (Levan 2026-12-29). The reasons are the
   brain's own texts (paper_bets.details.why, result.waiting_on / plan / risks); what happens next are the rules of agents/stages.py.
   tm = (minutes before tip) -> "04:40". -> [[title, [sentences]]]; the risks come last, only the opened bet shows them */
function betDoubt(r, tm) {
  if (!["doubt", "wait"].includes(r.state)) return [];
  const b = r.b, i = b.info || {}, name = b.name || b.player_name, dot = (t) => { const x = String(t || "").trim(); return x && !/[.!?]$/.test(x) ? x + "." : x; };
  const st = (v) => Object.entries(i.mates || {}).filter((x) => x[1] === v).map((x) => x[0]), gone = st("out");
  const names = [...new Set([...(i.waiting_on || []), ...st("unsure")])], plan = (i.plan || []).filter((p) => p && p.if), side = (o) => (o === "over" ? "მეტი" : "ნაკლები"), out = [];
  const why = [i.conflict, b.details?.why].filter(Boolean).map(dot);
  if (r.state === "wait") out.push(["რას ველოდებით", [dot(r.why)]]);
  if (why.length) out.push([r.state === "wait" ? "რატომ აირჩია ტვინმა" : "რატომ არის საეჭვო", why]);
  if (r.state === "doubt") out.push(["რა ირკვევა", [(names.length ? `ჯერ უცნობია, ${names.length > 1 ? "ითამაშებენ" : "ითამაშებს"} თუ არა ${dot(names.join(", "))}` : "კონკრეტულ ამბავს არ ველოდებით, უბრალოდ ორივე მხარეს არის არგუმენტი. მატჩამდე მხოლოდ იმას ვამოწმებთ, ვინ ითამაშებს.")
    + (gone.length ? ` ტვინმა უკვე გაითვალისწინა, რომ არ ${gone.length > 1 ? "ითამაშებენ" : "ითამაშებს"}: ${dot(gone.join(", "))}` : "")]]);
  const next = plan.map((p) => `თუ ${Object.entries(p.if).map(([n, v]) => `${n} ${v === "out" ? "არ ითამაშებს" : "ითამაშებს"}`).join(" და ")}: ${p.outlook === "skip" ? "ფსონი აღარ იქნება" : p.outlook === b.side ? "ფსონი რჩება" : `ფსონი შეიცვლება, იქნება ${side(p.outlook)}`}.${p.why ? ` ${dot(p.why)}` : ""}`);
  if (r.state === "doubt") next.push(`თუ არაფერი შეიცვალა: ფსონი დაახლოებით ${tm(20)}-ზე დაიდება.`);
  if (r.state === "doubt" || !plan.length) next.push(`თუ ${names.length && !plan.length ? `${names.join(" ან ")} ითამაშებს ან საბოლოოდ გამოაკლდება, ან სხვა ` : ""}მნიშვნელოვანი მოთამაშე მოულოდნელად გამოაკლდა ან დაბრუნდა${typeof i.expects_starter === "boolean" ? `, ან ${name} ${i.expects_starter ? "სასტარტო ხუთეულში არ აღმოჩნდა" : "სასტარტო ხუთეულში აღმოჩნდა"}` : ""}: ტვინი თავიდან იფიქრებს და ფსონი დარჩება, მხარეს შეიცვლის ან გაუქმდება. თუ ვეღარ მოასწრებს, ფსონი არ დაიდება.`);
  next.push(`თუ ${name} თვითონ არ ითამაშებს: ფსონი არ იქნება.`);
  out.push(["რა შეცვლის ფსონს", next]);
  const risks = (i.risks || []).filter((k) => k && k.what).map((k) => [dot(k.what), k.chance_pct != null ? `შანსი დაახლოებით ${Math.round(k.chance_pct)}%.` : "", dot(k.effect), dot(k.check)].filter(Boolean).join(" "));
  if (risks.length) out.push(["რისკები", risks]);
  return out;
}
/* pure: 🔗 combined bets (table parlay_bets, agents/parlays.py) per test and size: how many came in, units, the same picks bet one by one with the same money */
function parlaySum(rows) {
  const out = {};
  for (const r of rows.filter((x) => x.result === "won" || x.result === "lost")) {
    const o = (out[`${r.source}|${r.size}`] ||= { source: r.source, size: r.size, n: 0, won: 0, units: 0, single: 0 });
    o.n++; o.won += r.result === "won"; o.units += Number(r.profit || 0);
    o.single += r.legs.reduce((a, x) => a + (x.result === "won" ? x.odds - 1 : x.result === "lost" ? -1 : 0), 0) / r.legs.length;
  }
  return Object.values(out).sort((a, b) => a.source.localeCompare(b.source) || a.size - b.size);
}
if (typeof module !== "undefined") module.exports = { parlaySum, betNights, betSum, betP, betBand, betNeed, betWhy, betDoubt, betKind };

const BET_STATE = { placed: ["✅ დადებულია", "good"], pending: ["🎯 არჩეულია", "info"], doubt: ["⚠️ საეჭვოა", "warn"], wait: ["⏳ ამბავს ველოდებით", "warn"], live: ["🏀 მატჩი დაიწყო", "info"], off: ["🚫 გაუქმდა", "mute"],
  won: ["✓ მოიგო", "good"], lost: ["✗ წააგო", "bad"], push: ["= ფრე", "mute"], void: ["არ ითამაშა", "mute"] };
const BANDS = { hi: ["60% და მეტი", "good"], mid: ["55-59%", "info"], lo: ["55%-ზე ნაკლები", "warn"] };
const BET_ORDER = ["placed", "pending", "doubt", "wait", "live", "won", "lost", "push", "void", "off"];
const BET_KIND = { sure: ["✅ ტვინმა გადაწყვიტა", "მხარე არჩეულია, რჩება მხოლოდ ბოლო შემოწმება მატჩამდე 30 წუთით ადრე"], test: ["🧪 მხოლოდ სატესტოდ ვდებთ", "რაღაც ბოლომდე არ გამოვიდა: ტვინის არგუმენტები ერთმანეთს ეწინააღმდეგება. მაინც ვდებთ, რომ შევამოწმოთ"],
  wait: ["⏳ ამბავს ველოდებით", "ფსონი დაიდება თუ არა, ამ ამბავზეა დამოკიდებული"], off: ["🚫 გაუქმდა", "ჯამში არ ითვლება"] };
const BET_CONF = { low: "დაბალი", medium: "საშუალო", high: "მაღალი" };
const betRank = (st) => (["placed", "pending", "doubt", "wait"].includes(st) ? 0 : BET_ORDER.indexOf(st));   // upcoming bets are one list, highest chance first (Levan 2026-12-29)
const BET_ST = { points: "ქულა", rebounds: "მოხსნა", assists: "პასი", fg3m: "სამქულიანი", blocks: "ბლოკი", steals: "მოპარვა", minutes: "წუთი" };
const gel = (u) => `<span class="${sclass(u)}">${u > 0 ? "+" : ""}${(u * BET_GEL).toFixed(1)} ლარი</span>`;
const betPill = (b) => pill(`${b.side === "over" ? "▲ მეტი" : "▼ ნაკლები"} ${num(b.line)} ${BET_ST[b.stat] || STAT_KA[b.stat] || b.stat}`, b.side === "over" ? "good" : "bad");
const betFull = (d, id) => { const t = d.teams[id]; return t ? `<span class="team bt-team">${t.logo_url ? `<img src="${esc(t.logo_url)}" alt="" loading="lazy">` : ""}${esc(t.display_name)}</span>` : ""; };
const betVs = (d, b) => { const g = d.games[b.game_id]; if (!g) return ""; const home = g.home_team_id === b.team_id, o = d.teams[home ? g.away_team_id : g.home_team_id]; return o ? `${esc(o.abbreviation)}-თან ${home ? "სახლში" : "გასვლაზე"}` : ""; };

const doubtHtml = (r, card) => { const at = (min) => (r.tip ? geTip(new Date(+new Date(r.tip) - min * 60000).toISOString()).split(" ").pop() : "მატჩის წინა შემოწმება"), l = betDoubt(r, at).filter(([t]) => card || !["რისკები", "რატომ არის საეჭვო", "რატომ აირჩია ტვინმა"].includes(t))   // the reason itself stands in the row;
  return l.map(([t, x]) => `<div class="bt-dq"><b>${esc(t)}</b>${x.length > 1 ? `<ul>${x.map((y) => `<li>${esc(y)}</li>`).join("")}</ul>` : `<p>${esc(x[0])}</p>`}</div>`).join(""); };
function betRow(d, r, card) {   // card = the opened bet: there the break-even percent is also explained in words
  const b = r.b, e = r.early, s = BET_STATE[r.state] || [r.state, "mute"], p = betP(b), need = betNeed(b), dq = doubtHtml(r, card);
  const moved = e && (e.side !== b.side || Number(e.line) !== Number(b.line) || decOdds(e.odds) !== decOdds(b.odds));
  const hand = !e ? "" : r.state === "off" ? "23:00-ზე დადებული იყო" : moved ? `23:00-ზე: ${SIDE_KA[e.side]} ${num(e.line)} · ${esc(decOdds(e.odds))}` : ["pending", "doubt", "wait"].includes(r.state) ? "23:00-ზეც ეს იყო" : "";
  return `<div class="bt-row click ${r.state}" data-bet="${esc(r.key)}" tabindex="0" role="button">
    <div class="bt-who">${b.headshot ? `<img class="avatar" src="${esc(b.headshot)}" alt="" loading="lazy">` : ""}<div><b>${esc(b.name)}</b>${betFull(d, b.team_id)}<small class="muted">${esc(gameWhen(b.game_date, { game: b.game_id }))} · ${betVs(d, b)}</small></div></div>
    <div class="bt-pick">${betPill(b)} <b>${esc(decOdds(b.odds))}</b>${hand ? `<small class="muted">🖐 ${hand}</small>` : ""}</div>
    <div class="bt-src">${p != null ? `<span class="bt-p">${pill(p + "%", BANDS[betBand(b)][1])} <small>ტვინის აზრით მოვა</small></span>${need != null ? `<small class="muted">წაგებაში რომ არ დავრჩეთ, საჭიროა ${need}%</small>` : ""}` : ""}<small class="muted">${b.source === "signal" ? "👁 ჩემი სიგნალი" : "💡 ტვინის შეთავაზება"}</small>${BET_CONF[b.details?.confidence] ? `<small class="muted">ტვინის დარწმუნება: ${BET_CONF[b.details.confidence]}</small>` : ""}</div>
    <div class="bt-st">${pill(s[0], s[1])}${dq && !card ? `<small class="bt-ask">რა შეცვლის?</small><div class="bt-tip">${dq}</div>` : ""}${b.actual != null ? `<small>გამოვიდა <b>${num(b.actual, 0)}</b> <span class="minl">${num(b.actual_minutes, 0)}min</span></small>` : r.why && !dq ? `<small class="muted">${esc(r.why)}</small>` : ""}</div>
    <span class="bt-go">›</span>${!card && b.details?.why && ["sure", "test", "wait"].includes(betKind(r)) && (!b.result || betKind(r) === "test") ? `<div class="bt-rs">${betKind(r) === "test" ? "🧪" : "💬"} ${esc(b.details.why)}</div>` : ""}${card && dq ? `<div class="bt-why bt-dw">${dq}</div>` : ""}${card && p != null && need != null ? `<div class="bt-why">${esc(betWhy(p, need, Number(decOdds(b.odds))))}</div>` : ""}</div>`;
}
/* bets on teams (four separate tests, agents/game_predict.py): counted apart, as in Telegram */
function teamBetTxt(d, b) {
  const ab = (id) => esc(d.teams[id]?.abbreviation || id), side = (b.pick || b.side) === "home" ? b.home_team_id : b.away_team_id;
  return b.strategy === "q1_under" ? `1-ლი მეოთხედი, ორივე გუნდის ქულები: ნაკლები ${num(b.line)}`
    : b.strategy === "q4_spread" ? `მე-4 მეოთხედის ფორა: ${ab(side)} ${sgn(+b.line)}` : b.strategy === "spread_v2" ? `მატჩის ფორა (ახალი გათვლით): ${ab(side)} ${sgn(+b.line)}` : `მატჩის ფორა: ${ab(side)} ${sgn((b.pick === "home" ? 1 : -1) * b.home_spread)}`;
}
function teamBetsHtml(d, list) {
  if (!list.length) return "";
  const w = list.filter((b) => b.result === "won").length, l = list.filter((b) => b.result === "lost").length, u = list.reduce((a, b) => a + Number(b.profit || 0), 0);
  return `<details class="fold bt-sub"><summary>📐 ფსონები გუნდებზე: ${list.length}${w + l ? ` · ${w} მოგება, ${l} წაგება · ${gel(u)}` : ""} <small class="muted">ცალკე ითვლება</small></summary><div class="fbody">
    ${list.map((b) => { const s = BET_STATE[b.result || (Date.now() >= +new Date(b.game_date) ? "live" : "placed")] || [b.result, "mute"];
      return `<div class="bt-row bt-t click" data-game-bet="${esc(b.game_id)}" tabindex="0" role="button"><div><b>${esc(d.teams[b.away_team_id]?.abbreviation || "")} – ${esc(d.teams[b.home_team_id]?.abbreviation || "")}</b> <small class="muted">${esc(geTip(b.game_date))}</small></div><div>${teamBetTxt(d, b)} · <b>${Number(b.odds_dec).toFixed(2)}</b></div><div class="bt-st">${pill(s[0], s[1])}</div><span class="bt-go">›</span></div>`; }).join("")}</div></details>`;
}
/* rule-based strategies and CourtIQ place bets without the brain: short folded list, details stay on their own pages */
function autoBetsHtml(d) {
  if (!d.auto.length) return "";
  const n = {}; d.auto.forEach((b) => (n[b.label] = (n[b.label] || 0) + 1));
  return `<details class="fold card mt bt-auto"><summary>🤖 ავტომატური სტრატეგიების ღია ფსონები: ${d.auto.length} <small class="muted">${Object.entries(n).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${esc(k)} ${v}`).join(" · ")}</small></summary><div class="fbody">
    <p class="muted" style="margin:0 0 8px">ამ ფსონებს ტვინი არ ირჩევს. მათ წესები ან CourtIQ დებს, რომ იდეები შევამოწმოთ, ამიტომ ზედა ჯამში არ ითვლება. შედეგები: <a href="#/strategies"><u>სტრატეგიები</u></a>, <a href="#/courtiq"><u>CourtIQ</u></a>.</p>
    <div class="table-wrap"><table><thead><tr><th>მოთამაშე</th><th>გუნდი</th><th>ფსონი</th><th class="num">კოეფ.</th><th>ვინ დებს</th><th>მატჩი</th></tr></thead><tbody>
    ${d.auto.map((b) => `<tr class="click" data-player="${esc(b.player_id)}"><td><b>${esc(b.name)}</b></td><td>${esc(b.team)}</td><td>${betPill(b)}</td><td class="num">${esc(b.dec)}</td><td>${esc(b.label)}</td><td class="muted">${esc(b.when)}</td></tr>`).join("")}</tbody></table></div></div></details>`;
}
/* 🔗 2 and 3 strongest picks of a night in one bet (Levan 2026-12-29): a separate test, in no other total */
const PARLAY_SRC = { brain: "🧠 ტვინის არჩევანი", number: "🔢 ჩვენი უფასო გათვლის არჩევანი" };
function parlayHtml(d) {
  if (!d.parlays) return "";
  const dates = [...new Set(d.parlays.map((r) => r.game_date))].sort().reverse(), sums = parlaySum(d.parlays);
  const LEG = { won: ["✓", "good"], lost: ["✗", "bad"], void: ["არ ითამაშა", "mute"], push: ["ფრე", "mute"] };
  const leg = (x) => { const s = LEG[x.result];
    return `<div class="bt-leg"><b>${esc(x.player_name)}</b> ${betFull(d, x.team_id)} ${betPill(x)} <b>${Number(x.odds).toFixed(2)}</b> <small class="muted">შანსი ${Math.round(x.prob * 100)}%</small> ${s ? pill(s[0], s[1]) : ""}${x.actual != null ? ` <small>გამოვიდა <b>${num(x.actual, 0)}</b> <span class="minl">${num(x.minutes, 0)}min</span></small>` : ""}</div>`; };
  const one = (r) => { const s = r.result ? BET_STATE[r.result === "void" ? "void" : r.result] : ["⏳ შედეგს ველოდებით", "info"];
    return `<div class="bt-par"><div class="bt-par-h"><b>${PARLAY_SRC[r.source] || esc(r.source)}: ${r.size} ფსონი ერთად</b> · კოეფიციენტი <b>${Number(r.odds).toFixed(2)}</b> · ყველა ერთად მოვა ${Math.round(r.prob * 100)}%-ით ${pill(s[0], s[1])} ${r.result === "won" || r.result === "lost" ? gel(Number(r.profit)) : `<small class="muted">${BET_GEL} ლარი მოგებისას ${(r.odds * BET_GEL).toFixed(1)} ლარი გახდება</small>`}</div>${r.legs.map(leg).join("")}</div>`; };
  const night = (date) => `<h3 class="bt-h">${esc(fmtDay(date))}</h3>${d.parlays.filter((r) => r.game_date === date).sort((a, b) => a.source.localeCompare(b.source) || a.size - b.size).map(one).join("")}`;
  return `<details class="fold card bt-night" open><summary><b>🔗 გადაბმული ფსონები</b> <small class="muted">ცალკე ტესტი, სხვა ჯამში არ ითვლება</small></summary><div class="fbody">
    <p class="muted" style="margin:0 0 8px">ყოველ ღამე 2 და 3 ყველაზე ძლიერი არჩევანი ერთ ფსონად ერთიანდება. თითო ფსონი სხვადასხვა მატჩიდანაა და ყველა უნდა მოვიდეს. თითო გადაბმაზე ${BET_GEL} ლარს ვთვლით.</p>
    ${sums.length ? `<div class="table-wrap"><table><thead><tr><th>ვინ ირჩევს</th><th class="num">ერთად</th><th class="num">მოვიდა</th><th class="num">შედეგი</th><th class="num">იგივე ფული ცალ-ცალკე</th></tr></thead><tbody>${sums.map((s) => `<tr><td>${PARLAY_SRC[s.source] || esc(s.source)}</td><td class="num">${s.size}</td><td class="num">${s.n}-დან ${s.won}</td><td class="num">${gel(s.units)}</td><td class="num">${gel(s.single)}</td></tr>`).join("")}</tbody></table></div><p class="muted" style="margin:8px 0 0">დასკვნისთვის დაახლოებით 30 ღამე გვჭირდება.</p>` : ""}
    ${dates.length ? night(dates[0]) : `<p class="muted">პირველი გადაბმა ღამით, 00:35-ის შემდეგ გამოჩნდება.</p>`}
    ${dates.length > 1 ? `<details class="fold bt-sub"><summary>წინა ღამეები: ${dates.length - 1}</summary><div class="fbody">${dates.slice(1).map(night).join("")}</div></details>` : ""}</div></details>`;
}
const nightHead = (s) => [s.won + s.lost ? `<b>${s.won} მოგება, ${s.lost} წაგება</b>` : "", s.won + s.lost ? gel(s.units) : "", s.open ? `${s.open} ელოდება შედეგს` : "", s.voids ? `${s.voids} არ ითამაშა` : ""].filter(Boolean).join(" · ") || `<span class="muted">ფსონი არ იყო</span>`;

/* which chances really win: the whole record, split by the chance the brain gave */
function bandCard(rows) {
  const line = (l, name) => { const s = betSum(l); return s.won + s.lost ? `<tr><td>${name}</td><td class="num">${s.won + s.lost}</td><td class="num">${s.won}–${s.lost}</td><td class="num"><b>${pct(s.won / (s.won + s.lost), 0)}</b></td><td class="num">${gel(s.units)}</td></tr>` : ""; };
  const inF = rows.filter((r) => ["won", "lost"].includes(r.state)), under = (r) => betP(r.b) != null && betNeed(r.b) != null && betP(r.b) < betNeed(r.b);
  if (!inF.length) return "";
  return `<details class="fold card bt-night" data-k="bt-band" ${wOpen.has("bt-band") ? "open" : ""}><summary><b>📊 რამდენად მართლდება ტვინის პროცენტი</b> <small class="muted">შედეგები ჯგუფებად</small></summary><div class="fbody"><div class="table-wrap"><table><thead><tr><th>ტვინის აზრით მოვა</th><th class="num">ფსონი</th><th class="num">მოგება–წაგება</th><th class="num">მოგებული</th><th class="num">10 ლარით</th></tr></thead><tbody>
    ${["hi", "mid", "lo"].map((k) => line(inF.filter((r) => betBand(r.b) === k), pill(...BANDS[k]))).join("")}
    ${line(inF.filter(under), "ტვინის პროცენტი საჭიროზე ნაკლებია")}${line(inF.filter((r) => !under(r)), "ტვინის პროცენტი საჭიროზე მეტია ან ტოლია")}</tbody></table></div>
    <p class="muted" style="margin:8px 0 0">თითო ჯგუფში ჯერ ცოტა ფსონია, ამიტომ განსხვავება შეიძლება შემთხვევითი იყოს.</p></div></details>`;
}
let btSrc = "all", btBand = "all", btMore = false;
async function betsView() {
  const d = await window.NBA.betsPage(), now = Date.now(), today = d.today;
  for (const b of d.auto) { b.label = b.ciq ? "CourtIQ" : STRAT[b.strategy]?.[0] || b.strategy; b.dec = b.ciq ? Number(b.odds).toFixed(2) : decOdds(b.odds); b.when = b.ciq ? geTip(b.tip_off) : gameWhen(b.game_date, { game: b.game_id }); }
  d.auto.sort((a, b) => a.label.localeCompare(b.label) || statRank(a.stat) - statRank(b.stat));
  const nights = betNights(d.bets, now, window.NBA.tipOfGame), all = nights.flatMap((n) => n.rows), pass = (r) => (btSrc === "all" || r.b.source === btSrc) && (btBand === "all" || betBand(r.b) === btBand), whole = btSrc === "all" && btBand === "all";
  nights.forEach((n) => n.rows.sort((a, b) => betRank(a.state) - betRank(b.state) || (betP(b.b) ?? 0) - (betP(a.b) ?? 0) || String(a.tip).localeCompare(String(b.tip)) || statRank(a.b.stat) - statRank(b.b.stat)));
  const isOpen = (n) => n.date >= today || n.rows.some((r) => r.state === "live" || r.state === "placed");
  const open = nights.filter(isOpen), past = nights.filter((n) => !isOpen(n) && n.rows.some(pass));
  const kindRec = (k) => { const g = betSum(all.filter((r) => pass(r) && betKind(r) === k)); return `${g.won}–${g.lost}`; };
  const T = betSum(all.filter(pass)), O = betSum(open.flatMap((n) => n.rows).filter(pass)), dayTeam = (date) => d.team.filter((b) => b.et_date === date);
  const openDates = [...new Set([...open.map((n) => n.date), ...d.team.filter((b) => !b.result).map((b) => b.et_date)])].sort();
  const group = (rows, kinds = Object.keys(BET_KIND)) => kinds.map((k) => { const l = rows.filter((r) => betKind(r) === k), g = betSum(l), t = BET_KIND[k];
    return l.length ? `<h3 class="bt-h bt-k-${k}">${t[0]} <small class="muted">${l.length} · ${k !== "off" && g.won + g.lost ? `${g.won} მოგება, ${g.lost} წაგება · ${gel(g.units)}` : t[1]}</small></h3>${l.map((r) => betRow(d, r)).join("")}` : ""; }).join("");
  const openHtml = openDates.map((date) => { const rows = (open.find((n) => n.date === date)?.rows || []).filter(pass);
    return `<div class="card bt-night"><h2>${esc(fmtDay(date))}</h2>
      ${rows.length ? group(rows) : !whole ? `<p class="muted">ამ ფილტრით ფსონი არ არის.</p>` : `<p class="muted">ტვინს არჩევანი ჯერ არ აქვს. მთავარი ანალიზი 23:00-ზე კეთდება.</p>`}
      ${rows.some((r) => ["pending", "doubt"].includes(r.state)) ? `<p class="muted small bt-note">${rows.some((r) => r.state === "pending") ? "🎯 არჩეულია: მატჩამდე დაახლოებით 30 წუთით ადრე ბოლოჯერ შემოწმდება და დაიდება. " : ""}${rows.some((r) => r.state === "doubt") ? "⚠️ საეჭვოა: რა ირკვევა და რა შეცვლის ფსონს, ჩანს მაუსის მიტანაზე ან ფსონის გახსნაზე." : ""}</p>` : ""}
      ${teamBetsHtml(d, dayTeam(date))}</div>`; }).join("") || `<div class="card empty">ახლა ღია ფსონი არ არის. მთავარი ანალიზი 23:00-ზე კეთდება და ფსონები მერე გამოჩნდება.</div>`;
  const shown = btMore ? past : past.slice(0, 7);
  view.innerHTML = `
    <div class="head"><div><h1>ფსონები</h1><p class="sub">ტვინის ყველა სატესტო ფსონი ერთად: შენი სიგნალებიც და მისი შეთავაზებებიც. დააჭირე ფსონს და გაიხსნება სრული ანალიზი.</p></div>
      <div class="toolbar"><div class="chips">${[["all", "ყველა"], ["signal", "👁 ჩემი სიგნალები"], ["proposal", "💡 ტვინის შეთავაზებები"]].map(([k, l]) => `<button class="chip ${btSrc === k ? "on" : ""}" data-src="${k}">${l}</button>`).join("")}</div></div></div>
    <div class="chips bt-bands"><small class="muted">ტვინის აზრით მოვა:</small>${[["all", "ყველა"], ...Object.entries(BANDS).map(([k, v]) => [k, v[0]])].map(([k, l]) => `<button class="chip sm ${btBand === k ? "on" : ""}" data-band="${k}">${l}</button>`).join("")}</div>
    <div class="grid kpis">
      <div class="card kpi"><div class="label">ღია ფსონები</div><div class="value">${O.open + O.pending + O.doubt + O.wait}</div><div class="hint">${[O.open ? `${O.open} დადებულია` : "", O.pending ? `${O.pending} გადაწყვეტილი` : "", O.doubt ? `${O.doubt} მხოლოდ სატესტოდ` : "", O.wait ? `${O.wait} ამბავს ელოდება` : ""].filter(Boolean).join(" · ") || "ახალი არჩევანი 23:00-ზე იქნება"}</div></div>
      <div class="card kpi"><div class="label">სულ მოგება–წაგება</div><div class="value">${T.won}–${T.lost}</div><div class="hint">${T.won + T.lost ? `${pct(T.won / (T.won + T.lost), 0)} მოგებული<br>✅ გადაწყვეტილი ${kindRec("sure")} · 🧪 სატესტო ${kindRec("test")}` : ""}</div></div>
      <div class="card kpi"><div class="label">თითოზე ${BET_GEL} ლარი რომ დაგვედო</div><div class="value">${gel(T.units)}</div><div class="hint">რეალური ფული არ იდება</div></div></div>
    ${openHtml}
    ${parlayHtml(d)}
    ${bandCard(all.filter((r) => btSrc === "all" || r.b.source === btSrc))}
    ${past.length ? `<h2 class="wgh">წინა ღამეები ${whole ? `<small class="muted">იგივე ჯამი, რაც Telegram-ის დილის შეტყობინებაშია</small>` : ""}</h2>${shown.map((n, i) => { const rows = n.rows.filter(pass), s = betSum(rows), k = "bt" + n.date;
      return `<details class="fold card bt-night" data-k="${k}" ${wOpen.has(k) || (!i && !wOpen.has("bt-shut")) ? "open" : ""}><summary><b>${esc(fmtDay(n.date))}</b> ${nightHead(s)}</summary><div class="fbody">${group(rows)}${teamBetsHtml(d, dayTeam(n.date))}</div></details>`; }).join("")}
      ${past.length > shown.length ? `<button class="linkbtn more-btn" id="bt-more">ყველა ღამის ჩვენება (${past.length})</button>` : ""}` : ""}
    ${autoBetsHtml(d)}`;
  view.querySelectorAll("[data-src]").forEach((b) => (b.onclick = () => { btSrc = b.dataset.src; betsView(); }));
  view.querySelectorAll("[data-band]").forEach((b) => (b.onclick = () => { btBand = b.dataset.band; betsView(); }));
  view.querySelectorAll("details[data-k]").forEach((el) => el.addEventListener("toggle", () => { el.open ? wOpen.add(el.dataset.k) : (wOpen.delete(el.dataset.k), el.dataset.k !== "bt-band" && wOpen.add("bt-shut")); }));
  const act = (el, fn) => { el.onclick = fn; el.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(); } }; };
  view.querySelectorAll("[data-bet]").forEach((el) => act(el, () => openBet(d, all.find((r) => r.key === el.dataset.bet))));
  view.querySelectorAll("[data-game-bet]").forEach((el) => act(el, () => openScore(el.dataset.gameBet)));
  view.querySelectorAll("tr[data-player]").forEach((el) => (el.onclick = () => openPlayer(el.dataset.player)));
  const more = $("#bt-more"); if (more) more.onclick = () => { btMore = true; betsView(); };
}
/* the bet itself on top, under it the same full card as on the watch page, with the analysis made for THIS game */
async function openBet(d, r) {
  if (!r) return;
  const head = `<div class="bt-card">${betRow(d, r, true).replace(' click ', " ").replace(/ data-bet="[^"]*" tabindex="0" role="button"/, "").replace('<span class="bt-go">›</span>', "")}</div>`;
  modal(`${head}<div class="loading">ანალიზი იტვირთება…</div>`);
  const mine = $("#modal-body").firstElementChild;
  let c = null, err = "";
  try { c = await window.NBA.betCard(r.b); } catch (e) { err = e.message; }
  if (!mine.isConnected || $("#modal").hidden) return;   // closed or another window opened meanwhile
  if (!c) {
    modal(`${head}<p class="muted">${err ? `ანალიზი ვერ ჩაიტვირთა: ${esc(err)}` : "ამ ფსონის სრული ანალიზი შენახული არ არის."}</p>${r.b.details?.why ? `<p>🎯 რატომ: ${esc(r.b.details.why)}</p>` : ""}<button class="chip" id="bt-pl">მოთამაშის გვერდი</button>`);
    $("#bt-pl").onclick = () => openPlayer(r.b.player_id);
    return;
  }
  const opt = { next: !["doubt", "wait"].includes(r.state) };   // there the bet on top already says what is open
  const full = {}, put = (k, html, x) => { full[k] = () => head + html(); Object.assign(full[k], x); return k; };
  const keys = c.t ? [c.t, ...c.more].map((t) => put("w" + t.id, () => watchFull(t, opt), { t })) : [put("p", () => proposalFull(c.x, opt), { px: c.x })];
  openWatch(keys[0], full, () => { window.NBA.clearCache(); betsView().then(() => openBet(d, r)); }, keys);
}
