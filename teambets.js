"use strict";
/* 🏀 "გუნდების ფსონები" (#/teambets), Levan 2027-01-01: test bets on teams in EVERY game (total, both teams' points, spread; whole game,
   halves, quarters), our calculated number and the brain's own opinion side by side, what the results teach, and how the bets on
   players fit the bets on teams. Written by agents/team_bets.py: team_test_bets, team_bet_games, team_bet_reports. */
const TB_PER = [["full", "მთელი მატჩი"], ["h1", "1-ლი ნახევარი"], ["h2", "მე-2 ნახევარი"], ["q1", "1-ლი მეოთხედი"], ["q2", "მე-2 მეოთხედი"], ["q3", "მე-3 მეოთხედი"], ["q4", "მე-4 მეოთხედი"]];
const TB_OF = { full: "მთელი მატჩის", h1: "1-ლი ნახევრის", h2: "მე-2 ნახევრის", q1: "1-ლი მეოთხედის", q2: "მე-2 მეოთხედის", q3: "მე-3 მეოთხედის", q4: "მე-4 მეოთხედის" };
const TB_KIND = [["total", "ტოტალი"], ["team", "გუნდის ქულები"], ["spread", "ფორა"]];
const TB_GAP = ["ჩვენი რიცხვი თითქმის ხაზზეა", "განსხვავება მცირეა", "განსხვავება საშუალოა", "განსხვავება დიდია"];
const TB_SIDE = { over: "მეტი", under: "ნაკლები", home: "სახლის გუნდი ფორით", away: "სტუმარი გუნდი ფორით" };
const TB_STAT = { points: "ქულები", rebounds: "მოხსნები", assists: "პასები", fg3m: "სამიანები", blocks: "ბლოკები", steals: "ჩაჭრები" };
/* the same rule on the seasons 2024-25 and 2025-26 (ESPN's lines, 7 641 bets, research/team_bets): bets, share won, by size of the difference */
const TB_BEFORE = [[3839, 0.509], [2478, 0.513], [1244, 0.51], [80, 0.575]];
let tbPart = "live_code", tbOpen = new Set();

/* ---- pure functions (test/teambets.test.cjs) ---- */
const tbNum = (v) => (v == null || v === "" || isNaN(v) ? null : Number(v));
/* rows of one game from the top down: total, guest, home, spread per period, with the code's and the brain's bet */
function tbRows(bets, period) {
  const f = (m, s, src) => bets.find((b) => b.period === period && b.market === m && b.scope === s && b.source === src) || null;
  return [["total", "game"], ["total", "away"], ["total", "home"], ["spread", "game"]].map(([m, s]) => ({ market: m, scope: s, code: f(m, s, "code"), brain: f(m, s, "brain") })).filter((r) => r.code || r.brain);
}
/* the brain's points of a period from its four quarters */
function tbBrainPts(q, period, side) {
  if (!q) return null;
  const ks = period === "full" ? ["q1", "q2", "q3", "q4"] : period === "h1" ? ["q1", "q2"] : period === "h2" ? ["q3", "q4"] : [period];
  return ks.reduce((a, k) => a + Number(q[k][side]), 0);
}
function tbSum(bets) {
  const w = bets.filter((b) => b.result === "won").length, l = bets.filter((b) => b.result === "lost").length;
  return { n: w + l, w, profit: bets.reduce((a, b) => a + (b.result ? Number(b.profit) : 0), 0), pct: w + l ? w / (w + l) : null, open: bets.filter((b) => !b.result).length };
}
/* one plain sentence about a result row: is it enough to say something */
function tbVerdict(p) {
  if (!p) return "ჯერ დათვლილი ფსონი არ არის.";
  const r = p.all.range;
  if (p.games < 100) return `ჯერ ${p.games} მატჩია, დასკვნისთვის ცოტაა: ერთი მატჩის ფსონები ერთად იგებს ან ერთად აგებს, ამიტომ მატჩებს ვითვლით და არა ფსონებს.`;
  return !r || (r[0] < 0 && r[1] > 0) ? "ჯამში ჯერ არც მოგება ჩანს და არც წაგება: შედეგი შემთხვევითობის ფარგლებშია." : r[0] >= 0 ? "ჯამში მოგება შემთხვევითობაზე მეტია." : "ჯამში ეს ფსონები აგებს.";
}
if (typeof module !== "undefined") module.exports = { tbRows, tbBrainPts, tbSum, tbVerdict };

/* ---- HTML ---- */
const tbAb = (d, g, s) => esc((d.teams[s === "home" ? g.home_team_id : g.away_team_id] || {}).abbreviation || "?");
const tbLari = (u) => { const v = Math.round(u * 10) || 0; return `<span class="${sclass(v)}" style="white-space:nowrap">${v > 0 ? "+" : ""}${v} ლარი</span>`; };
function tbBet(d, g, b, other) {
  if (!b) return `<span class="muted">${other ? "ზუსტად ხაზზეა" : "–"}</span>`;   // the other opinion has a line here: this number is exactly on it
  const t = b.market === "spread" ? `${tbAb(d, g, b.side)} ${Number(b.line) === 0 ? "0" : sgn(Number(b.line))}` : `${TB_SIDE[b.side]} ${num(b.line)}`;
  const r = b.result === "won" ? ` <b class="up">✓</b>` : b.result === "lost" ? ` <b class="down">✗</b>` : b.result ? " =" : "";
  return `<b>${t}</b>${r}<br><small class="muted">${num(b.odds_dec, 2)} ${esc(b.provider)}${b.prob == null ? "" : `, შანსი ${pct(b.prob, 0)}`}</small>`;
}
function tbTable(d, g, bets, period) {
  const rows = tbRows(bets, period); if (!rows.length) return "";
  const nm = (r) => (r.market === "spread" ? "ფორა" : r.scope === "game" ? "ტოტალი" : tbAb(d, g, r.scope)), hasBrain = bets.some((b) => b.source === "brain");
  const v = (b) => (b ? (b.market === "spread" ? `${tbAb(d, g, Number(b.our_number) >= 0 ? "home" : "away")} +${num(Math.abs(b.our_number))}` : num(b.our_number)) : "–");
  const real = (r) => { const b = r.code || r.brain; if (b.actual == null) return null; const a = Number(b.actual); if (b.market !== "spread") return num(a, 0); const m = b.side === "home" ? a : -a; return m === 0 ? "0" : `${tbAb(d, g, m > 0 ? "home" : "away")} +${num(Math.abs(m), 0)}`; };
  const fin = rows.some((r) => real(r) != null);
  return `<div class="table-wrap sc-w tb-w"><table><thead><tr><th></th><th class="num">გათვლა</th><th>ფსონი</th>${hasBrain ? `<th class="num">ტვინი</th><th>ტვინის ფსონი</th>` : ""}${fin ? `<th class="num">შედეგი</th>` : ""}</tr></thead><tbody>
    ${rows.map((r) => `<tr class="${r.scope === "game" && r.market === "total" ? "sc-top1" : ""}"><td>${nm(r)}</td><td class="num sc-our">${r.code || period !== "full" || r.scope === "game" ? v(r.code) : num(g.tree?.[r.scope]?.pts)}</td><td>${tbBet(d, g, r.code, r.brain)}</td>${hasBrain ? `<td class="num sc-our">${v(r.brain)}</td><td>${tbBet(d, g, r.brain, r.code)}</td>` : ""}${fin ? `<td class="num"><b>${real(r) ?? "–"}</b></td>` : ""}</tr>`).join("")}</tbody></table></div>`;
}
/* the bets on players of this game beside the bet on their team */
function tbLinks(d, g) {
  const ls = g.tree?.links || []; if (!ls.length) return "";
  const row = (l) => { const what = l.stat === "points" ? `გუნდის ქულებზე ჩვენი ფსონია „${TB_SIDE[l.team_side]}“` : `გუნდის ეს რიცხვი დღეს ჩვეულებრივზე ${l.team_side === "over" ? "მეტია" : "ნაკლებია"} (${num(l.team_number)}, საშუალოდ ${num(l.team_average)})`;
    return `<li>${l.with == null ? "▫️" : l.with ? "✅" : "⚠️"} <b>${esc(l.player)}</b> (${tbAb(d, g, l.team)}), ${TB_STAT[l.stat] || esc(l.stat)}: ${TB_SIDE[l.side]} ${num(l.line)}. ${l.with == null ? "გუნდის რიცხვი აქ არც ერთ მხარეს არ უჭერს მხარს." : `${what}, ანუ ორი ფსონი ${l.with ? "ერთმანეთს ეთანხმება" : "ერთმანეთს ეწინააღმდეგება"}.`}</li>`; };
  return `<h4 class="tb-h">მოთამაშეების ფსონები ამ მატჩზე</h4><ul class="tb-ul">${ls.map(row).join("")}</ul>`;
}
function tbBrain(d, g) {
  const b = g.brain; if (!b) return "";
  const mv = (b.moves || []).filter((m) => m.why).map((m) => `<li>${m.who === "both" ? "ორივე გუნდი" : tbAb(d, g, m.who)}${Number(m.points) ? ` <b>${sgn(Number(m.points))}</b>` : ""}: ${esc(m.why)}</li>`).join("");
  return `<h4 class="tb-h">🧠 როგორ წავა მატჩი, ტვინის აზრით</h4><p class="sc-p">${esc(b.story)}</p>${mv ? `<p class="sc-p">რა შეცვალა გუნდის სეზონის საშუალო ქულებთან შედარებით:</p><ul class="tb-ul">${mv}</ul>` : ""}${b.players_fit ? `<p class="sc-p">${esc(b.players_fit)}</p>` : ""}${b.quarters_why ? `<p class="sc-p">${esc(b.quarters_why)}</p>` : ""}`;
}
/* after the game: why a team scored more or less than we said */
function tbReview(d, g) {
  const r = g.review; if (!r) return "";
  const one = (s) => { const x = r[s]; if (!x || x.miss == null) return ""; const w = [["volume", "სროლების რაოდენობამ"], ["threes", "სამიანების სიზუსტემ"], ["twos", "ორიანების სიზუსტემ"], ["free", "საჯარიმოების სიზუსტემ"]].filter(([k]) => Math.abs(x[k] || 0) >= 2).sort((a, b) => Math.abs(x[b[0]]) - Math.abs(x[a[0]]));
    return `<li><b>${tbAb(d, g, s)}</b>: ველოდით ${num(x.our)} ქულას${x.brain != null ? ` (ტვინი ${num(x.brain)})` : ""}, ჩააგდო ${x.real}.${w.length ? ` ${w.map(([k, l]) => `${l} ${sgn(Number(x[k]))} ქულა`).join(", ")} შეცვალა.` : ""}${x.players?.length ? ` ყველაზე მეტად აცდნენ მოლოდინს: ${x.players.map(([n, v]) => `${esc(n)} ${sgn(v)}`).join(", ")}.` : ""}</li>`; };
  return `<h4 class="tb-h">რატომ გამოვიდა ასე</h4><ul class="tb-ul">${one("away")}${one("home")}${r.ot ? "<li>მატჩი დამატებით დროში გადავიდა, ამიტომ ქულები მეტია.</li>" : ""}</ul>`;
}
function tbTree(d, g) {
  const t = g.tree; if (!t?.home?.players?.length && !t?.away?.players?.length) return "";
  const side = (s) => { const x = t[s]; if (!x?.players?.length) return ""; const left = Math.round(240 - x.players.reduce((n, p) => n + (p.min || 0) * (p.chance ?? 1), 0)); return `<div><h4 class="tb-h">${tbAb(d, g, s)}: გუნდზე ვწერთ ${num(x.pts)} ქულას, ამ ${x.players.length} მოთამაშის ჯამი ${num(x.players_pts)}${left >= 15 ? `, კიდევ ${left} წუთი კი სხვა მოთამაშეებს რჩებათ` : ""}</h4><p class="sc-p">${x.players.slice(0, 9).map((p) => `${esc(p.name)} <b>${num(p.points)}</b>`).join(", ")}${x.out?.length ? `. არ ველოდებით: ${x.out.map(esc).join(", ")}` : ""}</p></div>`; };
  return `<div class="grid sc-two">${side("away")}${side("home")}</div>`;
}
function tbCard(d, g) {
  const bets = d.byGame[g.game_id] || [], open = tbOpen.has(g.game_id), s = tbSum(bets), fin = bets.length && s.open === 0 && s.n > 0, sb = tbSum(bets.filter((b) => b.source === "brain")), sc = tbSum(bets.filter((b) => b.source === "code"));
  return `<div class="card tb-card"><div class="sc-top"><b>${tbAb(d, g, "away")} – ${tbAb(d, g, "home")}</b><span class="muted">${geTip(g.game_date)}</span></div>
    ${fin ? `<p class="sc-p">ჩვენი გათვლა: ${sc.n} ფსონიდან დაჯდა <b>${sc.w}</b>, ${tbLari(sc.profit)}.${sb.n ? ` ტვინი: ${sb.n}-დან <b>${sb.w}</b>, ${tbLari(sb.profit)}.` : ""}</p>` : `<p class="muted sc-p">${bets.length ? `სულ ${bets.length} სატესტო ფსონი.` : "ფსონები გაჩნდება, როცა ბუკმეიკერი ხაზს დადებს."}${bets.length && !g.brain ? " ტვინი თავის აზრს ღამით, დაახლოებით 23:50-ის შემდეგ წერს." : ""}</p>`}
    ${tbTable(d, g, bets, "full")}${tbBrain(d, g)}${tbReview(d, g)}${tbLinks(d, g)}
    ${open ? `${TB_PER.slice(1).map(([k, l]) => { const t = tbTable(d, g, bets, k); return t ? `<h4 class="tb-h">${l}</h4>${t}` : ""; }).join("")}${tbTree(d, g)}` : ""}
    <button class="linkbtn more-btn" data-tb="${esc(g.game_id)}">${open ? "დახურვა ↑" : "ნახევრები, მეოთხედები და მოთამაშეები ↓"}</button></div>`;
}
function tbResults(d) {
  const P = d.report?.parts || {}, p = P[tbPart], chips = [["live_code", "ჩვენი გათვლა, ახალი"], ["live_brain", "ტვინი, ახალი"], ["past_code", "ჩვენი გათვლა, წარსული მატჩები"]];
  const head = (l, x = "") => `<thead><tr><th>${l}</th><th class="num">ფსონი</th><th class="num">დაჯდა</th><th class="num">საჭირო იყო</th><th class="num">დარჩებოდა</th>${x}</tr></thead>`;
  const tr = (l, s, x = "") => `<tr><td>${l}</td><td class="num">${s.n}</td><td class="num"><b>${pct(s.pct, 0)}</b></td><td class="num muted">${pct(s.need, 0)}</td><td class="num">${tbLari(s.profit)}</td>${x}</tr>`;
  const list = (o, name) => Object.entries(o || {}).filter(([, s]) => s.n).map(([k, s]) => tr(name(k), s)).join("");
  const grp = p ? TB_PER.flatMap(([per, l]) => TB_KIND.map(([k, kl]) => [p.group[`${per}_${k}`], `${per === "full" ? "" : TB_OF[per] + " "}${kl}`])).filter(([s]) => s?.n).map(([s, l]) => tr(l, s)).join("") : "";
  return `<div class="card mt tb-res"><div class="toolbar" style="justify-content:space-between"><h2 style="margin:0">🎯 როგორ დაჯდა ეს ფსონები</h2><div class="chips">${chips.map(([k, l]) => `<button class="chip sm ${k === tbPart ? "on" : ""}" data-tbp="${k}">${l}</button>`).join("")}</div></div>
    <p class="muted sc-p">თითო ფსონი 10 ლარია, მხოლოდ სატესტოდ. „საჭირო იყო“ ნიშნავს, რამდენი პროცენტი უნდა დამჯდარიყო ამ კოეფიციენტებზე ნულზე დასარჩენად.</p>
    ${p ? `<p class="sc-line">სულ ${p.games} მატჩი და ${p.all.n} ფსონი: დაჯდა <b>${pct(p.all.pct, 1)}</b>, საჭირო იყო ${pct(p.all.need, 1)}, დარჩებოდა ${tbLari(p.all.profit)}. ${tbVerdict(p)}</p>
    <div class="grid sc-two"><div><h3>რაზე იდებოდა</h3><div class="table-wrap sc-w"><table>${head("ფსონის სახე")}<tbody>${grp}</tbody></table></div></div>
    <div><h3>რამდენად შორს ვიყავით ხაზისგან</h3><div class="table-wrap sc-w"><table>${head("ჩვენი რიცხვი და ხაზი", tbPart === "past_code" ? `<th class="num">წინა 2 სეზონი</th>` : "")}<tbody>${Object.entries(p.gap).map(([k, s]) => tr(TB_GAP[k], s, tbPart === "past_code" ? `<td class="num muted">${pct(TB_BEFORE[k][1], 0)}<br><small>${TB_BEFORE[k][0]} ფსონი</small></td>` : "")).join("")}</tbody></table></div>
      ${tbPart === "past_code" ? `<p class="muted sc-p">ამ სეზონში კარგად ჩანს ის ფსონები, სადაც ხაზს მეტად ვშორდებით. იგივე წესი წინა ორ სეზონზეც შევამოწმეთ და იქ ასე აღარ იყო, ამიტომ ჯერ წესად არ ვაქცევთ და ახალ მატჩებს ვაკვირდებით.</p>` : ""}
      <h3 class="mt">რომელ მხარეს</h3><div class="table-wrap sc-w"><table>${head("მხარე")}<tbody>${list(p.side, (k) => TB_SIDE[k])}</tbody></table></div>
      <h3 class="mt">ღამის 3 ყველაზე ძლიერი</h3><p class="sc-p">თითო მატჩიდან ერთი, ყველაზე მაღალი შანსით: ${p.best.n} ფსონიდან დაჯდა <b>${p.best.w}</b> (${pct(p.best.pct, 0)}), ${tbLari(p.best.profit)}.</p></div></div>` : `<div class="empty">ამ ნაწილში ჯერ დასრულებული ფსონი არ არის.</div>`}</div>`;
}
function tbLearn(d) {
  const r = d.report; if (!r) return "";
  const x = r.pairs, l = r.links, w = r.why, e = r.early, li = [];
  if (l) { const s = (k) => (l[k] ? `${l[k].n}-დან დაჯდა <b>${l[k].w}</b> (${pct(l[k].w / l[k].n, 0)})` : "ჯერ არ ყოფილა");
    li.push(`<b>მოთამაშის და გუნდის ფსონი ერთად.</b> როცა ტვინის ფსონი მოთამაშის ქულებზე და ჩვენი ფსონი მისი გუნდის ქულებზე ერთ მხარეს იყო, მოთამაშის ფსონებიდან ${s("same")}. როცა ერთმანეთს ეწინააღმდეგებოდა, ${s("against")}. ჯერ ცოტა ფსონია, მაგრამ ტვინი ამას უკვე ხედავს.`); }
  if (x) li.push(`<b>ტვინი და გათვლა.</b> როცა ტვინი გათვლას დაეთანხმა, ტვინის ${x.same.n} ფსონიდან დაჯდა ${x.same.w}. როცა მეორე მხარე აირჩია, ${x.other.n}-დან ${x.other.w}. რეალურ შედეგთან ტვინი უფრო ახლოს იყო ${x.brain_closer}-ჯერ, გათვლა ${x.code_closer}-ჯერ.`);
  if (w) li.push(`<b>რატომ ვცდებით.</b> ერთ გუნდზე საშუალოდ ${num(w.miss)} ქულით ვცდებით. სროლების რაოდენობა საშუალოდ ${num(w.volume)} ქულას ცვლის, სამიანების სიზუსტე ${num(w.threes)}-ს, ორიანების ${num(w.twos)}-ს და საჯარიმოების ${num(w.free)}-ს.`);
  if (e?.first?.n) li.push(`<b>ადრე თუ გვიან.</b> პირველივე ხაზით დადებული ფსონებიდან დაჯდა ${pct(e.first.pct, 0)} (${tbLari(e.first.profit)}), მატჩის წინ ბოლო ხაზით კი ${pct(e.last.pct, 0)} (${tbLari(e.last.profit)}).`);
  return li.length ? `<div class="card mt"><h2>რას გვასწავლის შედეგები</h2><ul class="tb-ul">${li.map((t) => `<li>${t}</li>`).join("")}</ul><p class="muted sc-p">ტვინი ამ შედეგებს მომდევნო ღამის აზრის დაწერამდე კითხულობს.</p></div>` : "";
}
async function teamBetsView() {
  const d = await NBA.teamBets(), now = Date.now(), t = (g) => new Date(g.game_date).getTime();
  const up = d.games.filter((g) => t(g) > now - 4 * 36e5 && !g.review).sort((a, b) => t(a) - t(b)), done = d.games.filter((g) => g.review).sort((a, b) => t(b) - t(a));
  view.innerHTML = `<div class="head"><div><h1>გუნდების ფსონები</h1><p class="sub">ყველა მატჩზე სატესტო ფსონი ტოტალზე, თითო გუნდის ქულებზე და ფორაზე: მთელ მატჩზე, ნახევრებზე და მეოთხედებზე, სადაც კი ბუკმეიკერს ხაზი აქვს. ორი აზრი გვერდიგვერდ წერია: ჩვენი გათვლა და ტვინის საკუთარი აზრი, რომელიც ბუკმეიკერის ხაზს ვერ ხედავს.</p></div></div>
    <h2 class="wgh" style="margin-top:0">მომდევნო მატჩები <small class="muted">${up.length || ""}</small></h2>
    ${up.length ? `<div class="grid tb-grid">${up.map((g) => tbCard(d, g)).join("")}</div>` : `<div class="card empty">მომდევნო მატჩების ფსონები ჯერ არ არის. ახალი გათვლა 15:00-ზე კეთდება.</div>`}
    ${tbResults(d)}${tbLearn(d)}
    ${done.length ? `<h2 class="wgh">ბოლო მატჩები</h2><div class="grid tb-grid">${done.slice(0, 12).map((g) => tbCard(d, g)).join("")}</div>` : ""}`;
  view.querySelectorAll("[data-tb]").forEach((b) => (b.onclick = () => { const k = b.dataset.tb, y = scrollY; tbOpen.has(k) ? tbOpen.delete(k) : tbOpen.add(k); teamBetsView().then(() => scrollTo(0, y)); }));
  view.querySelectorAll("[data-tbp]").forEach((b) => (b.onclick = () => { const y = scrollY; tbPart = b.dataset.tbp; teamBetsView().then(() => scrollTo(0, y)); }));
}
