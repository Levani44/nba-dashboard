"use strict";
/* 🏀 "ქულების პროგნოზი" (#/scores), Levan 2026-12-26: our own expected points of both teams, total, margin, halves and
   quarters beside DraftKings, Pinnacle and bet365, and after the game the real result and who was closer.
   Data: NBA.scores() / NBA.scoreLines() (game_predictions, game_period_lines, game_total_bets, game_paper_bets),
   written by agents/game_predict.py on the PC. The market is shown next to our number, it never changes it. */
const SC_PER = [["q1", "1-ლი მეოთხედი"], ["q2", "მე-2 მეოთხედი"], ["h1", "პირველი ნახევარი"], ["q3", "მე-3 მეოთხედი"], ["q4", "მე-4 მეოთხედი"], ["h2", "მეორე ნახევარი"]];
const SC_BOOKS = ["DraftKings", "Pinnacle", "bet365"];
const SC_V2_FROM = "2026-12-30T12:00:00Z";
const SC_NEW = "2026-12-26T06:00:00Z";
let scPart = "all", scMore = false;
const scN = (v) => (v == null || v === "" || isNaN(v) ? null : Number(v));
const scAvg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const scTeam = (d, id) => d.teams[id] || { abbreviation: id, display_name: id };
const scShort = (t) => String(t.display_name || t.abbreviation).split(" ").slice(-1)[0];
/* who wins by how many points: "LAL 6.5" (from the home margin; a bookmaker's home line is the margin with a minus) */
const scMargin = (g, d, m) => { const v = scN(m); if (v == null) return "–"; if (Math.abs(v) < 0.05) return "თანაბარი";
  return `${esc(scTeam(d, v > 0 ? g.home_team_id : g.away_team_id).abbreviation)} ${num(Math.abs(v))}`; };
const scLineM = (g, d, sp) => scMargin(g, d, scN(sp) == null ? null : -scN(sp));
const scPts = (x) => num(x, 1);

/* one plain sentence: who wins by how much and how many points, ours and the bookmaker's */
function scSay(g, d) {
  const m = scN(g.our_margin), t = scN(g.our_total), sp = scN(g.dk_home_spread), dt = scN(g.dk_total);
  const who = (v) => scShort(scTeam(d, v > 0 ? g.home_team_id : g.away_team_id));
  let s = `ჩვენი გათვლით ${who(m)} მოიგებს ${num(Math.abs(m), 0) === "0" ? "1 ქულაზე ნაკლები სხვაობით" : `${num(Math.abs(m), 0)} ქულით`} და ჯამში ${num(t, 0)} ქულა დაგროვდება.`;
  if (sp != null && dt != null) s += ` DraftKings ${sp === 0 ? "თანაბარ მატჩს" : `${who(-sp)}-ის ${num(Math.abs(sp))} ქულით მოგებას`} და ${num(dt)} ქულას ელის.`;
  else s += " ბუკმეკერის ხაზი ჯერ არ გამოჩენილა.";
  return s;
}

/* Pinnacle and bet365 (OddsPapi) in one line under the table */
function scOther(g, d) {
  const r = SC_BOOKS.slice(1).map((b) => { const f = (m) => d.fullLines.find((l) => l.game_id === g.game_id && l.provider === b && l.market === m), t = f("total"), s = f("spread");
    return t || s ? `${b}: ტოტალი <b>${num(t?.line)}</b>, ფორა <b>${scLineM(g, d, s?.line)}</b>` : ""; }).filter(Boolean);
  return r.length ? `<p class="muted sc-out">${r.join("<br>")}</p>` : "";
}

function scCard(g, d) {
  const fin = g.final_home != null, h = scTeam(d, g.home_team_id), a = scTeam(d, g.away_team_id);
  const wp = scN(g.home_win_prob), row = (t, our, dk, real, p) => `<tr><td><span class="team"><img src="${esc(t.logo_url)}" alt="" loading="lazy"><b>${esc(t.abbreviation)}</b></span></td>
    <td class="num sc-our">${scPts(our)}</td><td class="num">${dk == null ? "–" : scPts(dk)}</td>${fin ? `<td class="num"><b>${real}</b></td>` : `<td class="num muted">${p == null ? "–" : pct(p, 0)}</td>`}</tr>`;
  const outs = [[a, g.away_team_id], [h, g.home_team_id]].map(([t, id]) => { const o = g.out_players?.[id] || []; return o.length ? `${esc(t.abbreviation)}: ${scOutNames(g, id)}` : ""; }).filter(Boolean);
  return `<div class="card click sc-card" data-sc="${esc(g.game_id)}">
    <div class="sc-top"><b>${esc(a.abbreviation)} – ${esc(h.abbreviation)}</b><span class="muted">${geTip(g.game_date)}</span></div>
    <table class="sc-t"><thead><tr><th>გუნდი</th><th class="num">ჩვენ</th><th class="num">DraftKings</th><th class="num">${fin ? "შედეგი" : "მოგების შანსი"}</th></tr></thead><tbody>
      ${row(a, g.our_away_pts, g.dk_away_pts, g.final_away, wp == null ? null : 1 - wp)}${row(h, g.our_home_pts, g.dk_home_pts, g.final_home, wp)}
      <tr><td>ტოტალი</td><td class="num sc-our">${scPts(g.our_total)}</td><td class="num">${scPts(g.dk_total)}</td><td class="num">${fin ? `<b>${g.final_home + g.final_away}</b>` : ""}</td></tr>
      <tr><td>ვინ რამდენით</td><td class="num sc-our">${scMargin(g, d, g.our_margin)}</td><td class="num">${scLineM(g, d, g.dk_home_spread)}</td><td class="num">${fin ? `<b>${scMargin(g, d, g.final_home - g.final_away)}</b>` : ""}</td></tr></tbody></table>
    ${scCardBets(g, d)}${scOther(g, d)}<p class="sc-say">${scSay(g, d)}</p>
    ${outs.length ? `<p class="muted sc-out">🩹 სავარაუდოდ აკლიათ: ${outs.join(" · ")}${g.details?.model ? ". ჩვენი რიცხვი ამას უკვე ითვალისწინებს." : ""}</p>` : ""}
    <div class="more">მეოთხედები და ყველა ხაზი →</div></div>`;
}

/* ---- 🎯 which bet our number leads to, our chance, and how such bets ended so far (scorebets.js) ---- */
const scLari = (u) => `<span class="${sclass(u)}">${u > 0 ? "+" : ""}${(u * 10).toFixed(0)} ლარი</span>`;
function scBetName(d, b) {
  const g = b.g, ab = (home) => esc(scTeam(d, home ? g.home_team_id : g.away_team_id).abbreviation), side = b.over ? "მეტი" : "ნაკლები";
  const pre = b.period === "h1" ? "1-ლი ნახევარი: " : b.period === "q1" ? "1-ლი მეოთხედი: " : "";
  if (b.who === "win") return `გამარჯვებული: <b>${ab(b.over)}</b>`;
  if (b.who === "spread") { const v = b.over ? b.line : -b.line; return `${pre}ფორა <b>${ab(b.over)} ${v === 0 ? "0" : sgn(v)}</b>`; }
  return `${pre}${b.who === "game" ? "ტოტალი" : `${ab(b.who === "home")} ქულები`} <b>${side} ${num(b.line)}</b>`;
}
const scCame = (d, b) => { const x = b.p == null || b.key === "win" ? null : d.bets.bands[sbBand(b.p)]; return x?.n ? x : null; };
/* the checked chance is the main number, the one straight from our score stands small beside it */
const scChance = (b) => (b.pc == null ? pct(b.p, 0) : `${pct(b.pc, 0)}<br><small class="muted">ჩვენი რიცხვით ${pct(b.p, 0)}</small>`);
const scResPill = (b) => (b.result ? pill(...RES[b.result]) : "");
/* who is out and what it does to our number (agents/score_model.py, 2026-12-29): points his team loses against a night when he plays */
const scAbsent = (g, id) => g.details?.absent?.[id] || [];
function scOutNames(g, id) {
  const eff = Object.fromEntries(scAbsent(g, id).map((x) => [x.name, x.margin])), o = g.out_players?.[id] || [];
  return o.slice(0, 3).map((x) => `${esc(x.name)}${eff[x.name] ? ` (${sgn(eff[x.name])} ქულა)` : ""}`).join(", ") + (o.length > 3 ? ` და კიდევ ${o.length - 3}` : "");
}
const SC_WHY = [["strength", "გუნდების ძალა ამ სეზონში"], ["home", "საკუთარი მოედანი"], ["lineup", "ვინ თამაშობს და ვინ აკლია"], ["rest", "დასვენება"]];
function scWhyHtml(g, d) {
  const w = g.details?.why; if (!w) return "";
  const v1 = g.details.v1, fin = g.final_home != null;
  const abs = [g.away_team_id, g.home_team_id].flatMap((id) => scAbsent(g, id).map((x) => `<tr><td>${esc(x.name)} <small class="muted">${esc(scTeam(d, id).abbreviation)}</small></td><td class="num">${sgn(x.margin)}</td><td class="num">${sgn(x.total)}</td></tr>`));
  return `<h3>რატომ გამოვიდა ეს რიცხვი</h3><div class="table-wrap sc-w"><table><thead><tr><th>რა ითვლება</th><th class="num">ვის სასარგებლოდ და რამდენი ქულით</th></tr></thead><tbody>
    ${SC_WHY.map(([k, l]) => `<tr><td>${l}</td><td class="num">${Math.abs(w[k]) < 0.05 ? "არავის" : scMargin(g, d, w[k])}</td></tr>`).join("")}<tr class="sc-top1"><td><b>ჯამში</b></td><td class="num sc-our">${scMargin(g, d, g.our_margin)}</td></tr></tbody></table></div>
    ${abs.length ? `<h3>ვინ აკლია და რას ცვლის</h3><div class="table-wrap sc-w"><table><thead><tr><th>მოთამაშე</th><th class="num">მისი გუნდის ანგარიშში</th><th class="num">მატჩის ტოტალში</th></tr></thead><tbody>${abs.join("")}</tbody></table></div>
    <p class="muted sc-p">მინუს 2 ნიშნავს, რომ მის გარეშე გუნდს 2 ქულით უარეს შედეგს ველით, ვიდრე მასთან ერთად. პლუსი ნიშნავს, რომ უმისოდ გუნდი ამ სეზონებში უარესად არ თამაშობდა. ვინც დიდი ხანია არ თამაშობს, აქ არ წერია, რადგან გუნდის ბოლო შედეგები უკვე უმისოდ არის.</p>` : ""}
    ${v1 ? `<p class="muted sc-p">ძველი გათვლა ${fin ? "იყო" : "ამ მატჩზე არის"}: ${num(v1.away, 0)} – ${num(v1.home, 0)}.</p>` : ""}`;
}
/* old and new calculation on the same finished games: details.v1 / details.v2 stand beside the number that was shown */
function scOldNew(d) {
  const rows = d.preds.filter((g) => g.final_home != null && g.dk_total != null && g.dk_home_spread != null).map((g) => {
    const cur = { home: scN(g.our_home_pts), away: scN(g.our_away_pts) }, x = g.details || {};
    return { g, o: x.model ? x.v1 : cur, n: x.model ? cur : x.v2 }; }).filter((x) => x.o && x.n);
  if (!rows.length) return "";
  const dk = (g) => ({ home: (g.dk_total - g.dk_home_spread) / 2, away: (+g.dk_total + +g.dk_home_spread) / 2 }), m = (f) => scAvg(rows.map(f));
  const cols = [(x) => x.o, (x) => x.n, (x) => dk(x.g)], R = [["ტოტალი", (p, g) => Math.abs(p.home + p.away - g.final_home - g.final_away)], ["სხვაობა (ფორა)", (p, g) => Math.abs(p.home - p.away - g.final_home + g.final_away)],
    ["გუნდის ქულები", (p, g) => (Math.abs(p.home - g.final_home) + Math.abs(p.away - g.final_away)) / 2]];
  const win = cols.map((c) => m((x) => ((c(x).home > c(x).away) === (x.g.final_home > x.g.final_away) ? 1 : 0)));
  const was = (g) => { const v = g.details?.v1; return !v ? g : { ...g, our_home_pts: v.home, our_away_pts: v.away, our_total: v.home + v.away, our_margin: v.home - v.away, periods: v.periods || g.periods }; };
  const keep = new Set(rows.map((x) => x.g.game_id)), top = (sb) => sbRecord(sb, (g) => keep.has(g.game_id)).top, t1 = top(sbBuild(d.preds.map(was), d.betLines || [], [])), t2 = top(d.bets);
  return `<div class="card mt" id="sc-oldnew"><h2>ძველი და ახალი გათვლა</h2>
    <p class="muted sc-p">29 დეკემბრიდან ქულებს ახალი წესით ვითვლით. თითო მოთამაშეზე ვიცით, რამდენი ქულით აუმჯობესებს გუნდს შეტევაში და დაცვაში, და ვაჯამებთ მათ, ვინც ამაღამ თამაშობს. ასევე ვითვლით, რამდენად ძლიერ მეტოქეებთან ითამაშა გუნდმა და რამდენი ისვენა. ამ ცხრილში ერთი და იგივე ${rows.length} მატჩია, საშუალო ცდომილება ქულებში.</p>
    <div class="table-wrap sc-w mt"><table><thead><tr><th>რას ვადარებთ</th><th class="num">ძველი</th><th class="num">ახალი</th><th class="num">DraftKings</th></tr></thead><tbody>
    ${R.map(([l, f]) => `<tr><td>${l}</td>${cols.map((c, i) => `<td class="num ${i === 1 ? "sc-our" : ""}">${num(m((x) => f(c(x), x.g)), 2)}</td>`).join("")}</tr>`).join("")}
    <tr><td>გამარჯვებული სწორად</td>${win.map((v, i) => `<td class="num ${i === 1 ? "sc-our" : ""}">${pct(v, 0)}</td>`).join("")}</tr></tbody></table></div>
    <p class="muted sc-p">ახალი წესი წინა სამ სეზონზე ვასწავლეთ, ამ სეზონის მატჩები მხოლოდ შესამოწმებლად გამოვიყენეთ. წარსულ მატჩებზე ის უკან დაბრუნებით დავითვალეთ და ჩავთვალეთ, რომ მატჩამდე ვიცოდით, ვინ თამაშობდა.</p>
    ${t1.n && t2.n ? `<p class="sc-p">თითო მატჩზე ერთი ფსონი რომ დაგვედო DraftKings-თან, ძველი გათვლით ${t1.n}-დან ${t1.w} დაჯდებოდა (${pct(t1.pct, 0)}, ${scLari(t1.profit)}), ახლით კი ${t2.n}-დან ${t2.w} (${pct(t2.pct, 0)}, ${scLari(t2.profit)}). ანუ ახალი რიცხვი ანგარიშთან უფრო ახლოსაა, მაგრამ DraftKings-ის ბოლო ხაზთან მოგება ჯერ არ დასტურდება.</p>` : ""}</div>`;
}
/* rows of the old calculation did not subtract missing players: say so when a team misses three or more who normally play 15+ minutes */
function scMissing(g, d) {
  if (g.details?.model) return "";
  return [g.away_team_id, g.home_team_id].map((t) => [t, (g.out_players?.[t] || []).filter((x) => x.pct >= 60 && x.minutes >= 15).length]).filter(([, n]) => n >= 3)
    .map(([t, n]) => `<p class="sc-out">⚠️ ${esc(scTeam(d, t).abbreviation)}-ს აკლია ${n} მოთამაშე, რომლებიც ჩვეულებრივ 15 წუთზე მეტს თამაშობენ. ჩვენი რიცხვი მათ არყოფნას არ ითვალისწინებს, ამიტომ აქ ჩვენი შანსი შეიძლება ძალიან არაზუსტი იყოს.</p>`).join("");
}
function scCardBets(g, d) {
  const x = d.bets.games[g.game_id], bs = x?.best || [], top = x?.top;
  if (!bs.length) return `<div class="sc-bet"><b>🎯 ფსონი ჩვენი ვარაუდით</b><p class="muted sc-out">გამოჩნდება, როცა ბუკმეიკერი ხაზს დადებს.</p></div>`;
  const list = [...new Set([top, bs.find((b) => b.key === "total"), bs.find((b) => b.key === "spread")].filter(Boolean))], c = top && scCame(d, top);
  return `<div class="sc-bet"><b>🎯 ფსონი ჩვენი ვარაუდით</b><table class="sc-t"><thead><tr><th>ფსონი</th><th class="num">კოეფიციენტი</th><th class="num">ჩვენი შანსი</th></tr></thead><tbody>
    ${list.map((b) => `<tr class="${b === top ? "sc-top1" : ""}"><td>${scBetName(d, b)}</td><td class="num"><b>${num(b.odds, 2)}</b><br><small class="muted">${esc(b.book)}</small></td><td class="num sc-our">${scChance(b)}</td></tr>`).join("")}</tbody></table>
    ${c ? `<p class="muted sc-out">პირველი ფსონი ამ მატჩზე ჩვენი ყველაზე მაღალი შანსია. აქამდე, როცა ${c.label.replace(" და მეტი", " ან მეტი")} შანსს ვწერდით, ფსონების ${pct(c.pct, 0)} დაჯდა.</p>` : ""}${scMissing(g, d)}</div>`;
}
function scRecordHtml(d) {
  const keep = (g) => scPart === "all" || (scPart === "new") === (g.mode === "live"), r = sbRecord(d.bets, keep), nw = sbRecord(d.bets, (g) => g.mode === "live");
  const tr = (l, x, cls = "") => `<tr class="${cls}"><td>${l}</td><td class="num">${x.n + x.push}</td><td class="num"><b>${x.w}</b></td><td class="num">${pct(x.pct, 0)}</td><td class="num"><b>${x.n ? scLari(x.profit) : "–"}</b></td></tr>`;
  const head = (l) => `<thead><tr><th>${l}</th><th class="num">ფსონი</th><th class="num">დაჯდა</th><th class="num">პროცენტი</th><th class="num">დარჩებოდა</th></tr></thead>`;
  return `<div class="card mt" id="sc-record"><div class="toolbar" style="justify-content:space-between"><h2 style="margin:0">🎯 რამდენჯერ დაჯდებოდა ჩვენი ვარაუდი</h2>${scChips()}</div>
    <p class="muted sc-p">აქ წერია, რა მოხდებოდა, ყველა მატჩზე ჩვენი ვარაუდის მხარეს 10 ლარი რომ დაგვედო DraftKings-ის ბოლო ხაზითა და კოეფიციენტით. ეს სატესტო გამოთვლაა, რეალური ფული არ დადებულა.</p>
    ${r.games ? `<div class="table-wrap sc-w mt"><table>${head("ფსონის სახე")}<tbody>${r.top.n ? tr("<b>თითო მატჩზე ერთი, ყველაზე მაღალი შანსით</b>", r.top, "sc-top1") : ""}${r.rows.filter((x) => x.n).map((x) => tr(`${x.label}${x.before ? `<br><small class="muted">წინა ორ სეზონში ${pct(x.before[1], 1)} (${x.before[0]} ფსონი)</small>` : x.extra ? `<br><small class="muted">მხოლოდ ბოლო დღეების მატჩები</small>` : ""}`, x)).join("")}</tbody></table></div>
    <p class="muted sc-p">${r.games} მატჩი. დაახლოებით 1.90 კოეფიციენტზე ნულზე დასარჩენად ფსონების 53% უნდა დაჯდეს. გამარჯვებულზე კოეფიციენტი უფრო დაბალია, ამიტომ იქ მეტი უნდა დაჯდეს. ${scPart === "new" ? "ახალი თამაშები ჯერ ცოტაა, ამიტომ დასკვნისთვის ადრეა." : "წარსული თამაშები უკან დაბრუნებით არის დათვლილი, თუმცა თითოეულზე მხოლოდ მატჩამდე ცნობილი მონაცემებია გამოყენებული. ერთი სახის ფსონი კარგად შეიძლება შემთხვევითაც გამოჩნდეს, რადგან ბევრი სახე ერთად შევამოწმეთ. ნამდვილი შემოწმება ახალი თამაშებია."}</p>
    <p class="muted sc-p">ნახევარს და მეოთხედს ცალკე არ ვითვლით: ვითვლით მთელ მატჩს და ვყოფთ, ყველა გუნდისთვის ერთნაირი წილით. სტრიქონებს შორის სხვაობა შემთხვევითაც ადვილად ჩნდება, რადგან 300 ფსონზე პროცენტი 5-6 პუნქტით ისედაც მერყეობს. ამიტომ თითო სტრიქონის ქვეშ წერია, რამდენი დაჯდა იგივე ფსონი წინა ორ სეზონში. მე-2 ნახევრის ხაზს მატჩის დაწყებამდე მხოლოდ დეკემბრის ბოლოდან ვინახავთ.</p>` : `<div class="empty">აქ ჯერ დასრულებული თამაში არ არის.</div>`}
    <div class="grid sc-two mt"><div><h3>მართლდება თუ არა ჩვენი შანსი</h3><div class="table-wrap sc-w"><table>${head("რა შანსს ვწერდით")}<tbody>${d.bets.bands.map((x) => tr(x.label, x)).join("")}</tbody></table></div>
      <p class="muted sc-p">ყველა დასრულებული მატჩი, გამარჯვებულზე ფსონების გარდა. შანსს ვითვლით იმით, რამდენით ვცდებოდით მანამდე ჩატარებულ მატჩებზე, ამიტომ სეზონის პირველ მატჩებზე შანსი არ წერია. ეს ცხრილი აჩვენებს შანსს გასწორებამდე.</p>
      <div class="table-wrap sc-w mt"><table>${head("გასწორებული შანსი")}<tbody>${d.bets.checked.map((x) => tr(x.label, x)).join("")}</tbody></table></div>
      <p class="muted sc-p">ბარათებზე მთავარი რიცხვი გასწორებული შანსია: ვითვლით, ჩვენი რიცხვის ხაზიდან დაშორება აქამდე რამდენად ხშირად იგებდა. ათვლა წინა ორი სეზონის დაახლოებით 2150 მატჩიდან იწყება და ყოველ ღამე ამ სეზონის ფსონებით სწორდება.</p></div>
      <div><h3>ახალი თამაშები სხვადასხვა ბუკმეიკერთან</h3>${nw.books.length ? `<div class="table-wrap sc-w"><table>${head("ბუკმეიკერი")}<tbody>${nw.books.map((x) => tr(`${esc(x.book)}${x.spreadOnly ? ` <small class="muted">მხოლოდ ფორა</small>` : ""}`, x)).join("")}</tbody></table></div>
      <p class="muted sc-p">თითო ბუკმეიკერთან ვიღებთ მის საკუთარ ხაზს. Pinnacle და bet365 OddsPapi-დან მოდის, FanDuel, BetMGM და დანარჩენები კი The Odds API-დან. მათი ხაზები 26 დეკემბრამდე მატჩებზე არ გვაქვს.</p>` : `<div class="empty">ჯერ არ არის</div>`}</div></div></div>`;
}
function scTopLine(d) {
  const all = sbRecord(d.bets, () => true).top, nw = sbRecord(d.bets, (g) => g.mode === "live").top; if (!all.n) return "";
  return `<p class="sc-line">🎯 თითო მატჩზე ერთი ფსონი რომ დაგვედო, ჩვენი ყველაზე მაღალი შანსით, აქამდე ${all.n} ფსონიდან <b>${all.w}</b> დაჯდებოდა (${pct(all.pct, 0)}) და 10-ლარიანი ფსონებით <b>${scLari(all.profit)}</b> დარჩებოდა.${nw.n ? ` აქედან ახალ თამაშებზე ${nw.n} ფსონიდან დაჯდა ${nw.w}.` : ""} <button class="linkbtn" id="sc-jump">ვრცლად ↓</button></p>`;
}
const scChips = () => `<div class="chips">${[["all", "ყველა"], ["new", "ახალი თამაშები"], ["old", "წარსული თამაშები"]].map(([k, l]) => `<button class="chip sm ${k === scPart ? "on" : ""}" data-p="${k}">${l}</button>`).join("")}</div>`;
/* every bet of one game, in the game window */
function scGameBets(g, d) {
  const x = d.bets.games[g.game_id], bs = x?.best || [], fin = g.final_home != null; if (!bs.length) return "";
  const rows = [...bs].sort((a, b) => (b === x.top) - (a === x.top) || SB_GROUPS.findIndex(([k]) => k === a.group) - SB_GROUPS.findIndex(([k]) => k === b.group));
  const sp = fin ? [] : x.all.filter((b) => b.key === "spread" && !["DraftKings", "Pinnacle", "bet365"].includes(b.book));
  return `<h3>🎯 ფსონები ჩვენი ვარაუდით</h3><div class="table-wrap sc-w"><table><thead><tr><th>ფსონი</th><th class="num">ბუკმეიკერი</th><th class="num">კოეფ.</th><th class="num">ჩვენი შანსი</th><th class="num">${fin ? "შედეგი" : "ასეთი შანსი აქამდე დაჯდა"}</th></tr></thead><tbody>
    ${rows.map((b) => { const c = scCame(d, b); return `<tr class="${b === x.top ? "sc-top1" : ""}"><td>${scBetName(d, b)}</td><td class="num">${esc(b.book)}${!fin && b.at ? ` <small class="muted">${geTip(b.at)}</small>` : ""}</td><td class="num"><b>${num(b.odds, 2)}</b></td><td class="num sc-our">${scChance(b)}</td><td class="num">${fin ? scResPill(b) : c ? pct(c.pct, 0) : "–"}</td></tr>`; }).join("")}</tbody></table></div>
    <p class="muted sc-p">${x.top ? "პირველ სტრიქონში ამ მატჩის ყველაზე მაღალი შანსია. " : ""}${fin ? "აქ ყველა ფსონი DraftKings-ის ბოლო ხაზით არის." : `ვირჩევთ ბუკმეიკერს, რომელთანაც ჩვენი რიცხვით ყველაზე კარგი ხაზი და კოეფიციენტია. ${SB_FRESH_H} საათზე ძველ ფასს არ ვირჩევთ. დრო აჩვენებს, როდის ავიღეთ ფასი, ამიტომ დადებამდე გადაამოწმე.`}</p>${scMissing(g, d)}
    ${sp.length ? `<p class="muted sc-p">ფორა სხვა ბუკმეიკერებთან (The Odds API, ${geTip(sp[0].at)}): ${sp.map((b) => `${esc(b.book)} <b>${esc(scTeam(d, b.over ? g.home_team_id : g.away_team_id).abbreviation)} ${sgn(b.over ? b.line : -b.line)}</b> ${num(b.odds, 2)}`).join(", ")}.</p>` : ""}`;
}

/* ---- ⏱ the second half at half time (agents/halftime.py): information, no bets ---- */
const scHalfBook = (g, d, x) => (x.line_h2_total == null ? "–" : `ტოტალი <b>${num(x.line_h2_total)}</b><br><small class="muted">${scLineM(g, d, x.line_h2_spread)}, ${esc(x.details?.book || "DraftKings")}</small>`);
function scHalfHtml(d) {
  const s = sbHalf(d.preds, d.half), list = d.preds.filter((g) => d.half[g.game_id]?.mode === "live").sort((a, b) => b.game_date.localeCompare(a.game_date)).slice(0, 12);
  const row = (l, x) => `<tr><td>${l}</td><td class="num">${num(x.pre)}</td><td class="num sc-our">${num(x.at)}</td><td class="num">${num(x.atB)} / ${num(x.book)}</td></tr>`;
  return `<div class="card mt" id="sc-half"><h2>⏱ მე-2 ნახევარი შესვენებაზე</h2>
    <p class="muted sc-p">როცა პირველი ნახევარი მთავრდება, მეორეს თავიდან ვითვლით და იმ მომენტის ხაზსაც ვინახავთ. ფსონი აქ არ იდება. წინა სეზონების შემოწმებამ აჩვენა: თუ გუნდი პირველ ნახევარში მოსალოდნელზე 10 ქულით უკეთ თამაშობს, მეორეში საშუალოდ 2 ქულა უკან ბრუნდება. ტოტალზე კი პირველი ნახევარი არაფერს ამბობს: ბევრი ქულის შემდეგ ისევ ჩვეულებრივ რაოდენობას ველით.</p>
    ${list.length ? `<div class="table-wrap sc-w mt"><table><thead><tr><th>მატჩი</th><th class="num">მე-2 ნახევარი: ჩვენ</th><th class="num">ბუკმეკერი</th><th class="num">შედეგი</th></tr></thead><tbody>
      ${list.map((g) => { const x = d.half[g.game_id], r = g.final_periods?.h2; return `<tr class="click" data-sc="${esc(g.game_id)}"><td><b>${esc(scTeam(d, g.away_team_id).abbreviation)} – ${esc(scTeam(d, g.home_team_id).abbreviation)}</b><br><small class="muted">${geTip(g.game_date)}<br>1-ლი: ${x.h1_away} – ${x.h1_home}</small></td>
        <td class="num sc-our">${num(x.our_h2_away, 0)} – ${num(x.our_h2_home, 0)}<br><small class="muted">ტოტალი ${num(+x.our_h2_home + +x.our_h2_away)}<br>ბოლოს ${num(x.our_final_away, 0)} – ${num(x.our_final_home, 0)}</small></td><td class="num">${scHalfBook(g, d, x)}</td>
        <td class="num">${g.final_home == null ? "–" : `<b>${g.final_away} – ${g.final_home}</b>${r ? `<br><small class="muted">მე-2: ${r.away} – ${r.home}</small>` : ""}`}</td></tr>`; }).join("")}</tbody></table></div>` : `<p class="sc-p">პირველი პროგნოზები ამაღამდელ მატჩებზე გამოჩნდება.</p>`}
    ${s.win.n ? `<h3>რამდენი ქულით ვცდებით მე-2 ნახევარში</h3><div class="table-wrap sc-w"><table><thead><tr><th>${s.win.n} მატჩი</th><th class="num">მატჩამდე</th><th class="num">შესვენებაზე</th><th class="num">ჩვენ / ბუკმეკერი შესვენებაზე</th></tr></thead><tbody>
      ${row("ტოტალი", s.total)}${row("სხვაობა", s.margin)}<tr><td>მატჩის გამარჯვებული სწორად</td><td class="num">${pct(s.win.pre, 0)}</td><td class="num sc-our">${pct(s.win.at, 0)}</td><td class="num">–</td></tr></tbody></table></div>
    <p class="muted sc-p">ბოლო სვეტში მხოლოდ ის ${s.total.nBook} მატჩია, რომლებზეც შესვენების ხაზი გვაქვს (ძველებზე Pinnacle, ახლებზე DraftKings). ტოტალში ბუკმეკერი შესვენებაზე ჩვენზე ზუსტია. ჯერ არ ვიცით, რას ხედავს ისეთს, რაც ჩვენს სტატისტიკაში არ ჩანს, და ხაზებს ამის გასარკვევად ვაგროვებთ.</p>` : ""}</div>`;
}
function scHalfGame(g, d) {
  const x = d.half[g.game_id]; if (!x) return "";
  const r = g.final_periods?.h2, h = esc(scTeam(d, g.home_team_id).abbreviation);
  return `<h3>⏱ შესვენებაზე</h3><p class="sc-p">პირველი ნახევარი <b>${x.h1_away} – ${x.h1_home}</b>. ამის შემდეგ მეორე ნახევარში ${x.mode === "live" ? "ველოდით" : "გათვლით გამოდიოდა"} <b>${num(x.our_h2_away, 0)} – ${num(x.our_h2_home, 0)}</b>, საბოლოოდ ${num(x.our_final_away, 0)} – ${num(x.our_final_home, 0)}, და ${h}-ის მოგების შანსი იყო ${pct(x.home_win_prob, 0)}.${x.line_h2_total != null ? ` ${esc(x.details?.book || "DraftKings")} მეორე ნახევარში ${num(x.line_h2_total)} ქულას ელოდა, ჩვენ ${num(+x.our_h2_home + +x.our_h2_away)}-ს.` : ""}${r ? ` სინამდვილეში მეორე ნახევარი ${r.away} – ${r.home} დასრულდა.` : ""}</p>`;
}

/* ---- miss of our number and of DraftKings, on the same games ---- */
function scMiss(rows, d) {
  const q1 = {}, h1 = {};
  for (const l of d.periodTotals) (l.period === "q1" ? q1 : h1)[l.game_id] = scN(l.line);
  const f = rows.filter((g) => g.final_home != null && g.dk_total != null && g.dk_home_spread != null);
  const pair = (list, our, mk, real) => { const o = [], m = []; for (const g of list) { const x = our(g), y = mk(g), r = real(g); if ([x, y, r].some((v) => v == null || isNaN(v))) continue; o.push(Math.abs(x - r)); m.push(Math.abs(y - r)); }
    return { n: o.length, our: scAvg(o), mk: scAvg(m), closer: o.filter((x, i) => x < m[i] - 0.049).length, tie: o.filter((x, i) => Math.abs(x - m[i]) < 0.05).length }; };
  const per = (k, src) => pair(f, (g) => scN(g.periods?.[k]?.home) + scN(g.periods?.[k]?.away), (g) => src[g.game_id], (g) => (g.final_periods?.[k] ? g.final_periods[k].home + g.final_periods[k].away : null));
  const th = pair(f, (g) => scN(g.our_home_pts), (g) => scN(g.dk_home_pts), (g) => g.final_home), ta = pair(f, (g) => scN(g.our_away_pts), (g) => scN(g.dk_away_pts), (g) => g.final_away);
  const n = th.n + ta.n;
  return [["გუნდის ქულები", { n, our: n ? (th.our * th.n + ta.our * ta.n) / n : null, mk: n ? (th.mk * th.n + ta.mk * ta.n) / n : null, closer: th.closer + ta.closer, tie: th.tie + ta.tie }, "გუნდიდან"],
    ["ტოტალი", pair(f, (g) => scN(g.our_total), (g) => scN(g.dk_total), (g) => g.final_home + g.final_away), "თამაშიდან"],
    ["სხვაობა (ფორა)", pair(f, (g) => scN(g.our_margin), (g) => -scN(g.dk_home_spread), (g) => g.final_home - g.final_away), "თამაშიდან"],
    ["1-ლი მეოთხედი", per("q1", q1), "თამაშიდან"], ["პირველი ნახევარი", per("h1", h1), "თამაშიდან"]];
}
function scWinner(rows) {
  const f = rows.filter((g) => g.final_home != null && g.home_win_prob != null);
  return { n: f.length, ok: f.filter((g) => (Number(g.home_win_prob) > 0.5) === (g.final_home > g.final_away)).length };
}

/* ---- test bets ---- */
const scRec = (bs) => { const s = bs.filter((b) => ["won", "lost", "push"].includes(b.result)), w = s.filter((b) => b.result === "won").length, l = s.filter((b) => b.result === "lost").length;
  return { w, l, n: w + l, pl: s.reduce((a, b) => a + Number(b.profit || 0), 0), open: bs.filter((b) => !b.result).length }; };
const scRecHtml = (label, r) => `<div class="sc-rec"><span class="muted">${label}</span>${r.n ? `<span><b>${r.w}–${r.l}</b> (${pct(r.w / r.n, 0)})</span><span class="${sclass(r.pl)}">${units(r.pl)} ერთ.</span>` : `<span class="muted">${r.open ? "შედეგს ველოდებით" : "ჯერ არ არის"}</span><span></span>`}</div>`;
function scSpreadBet(g, home) {   // result of a spread bet on one side at DraftKings' line
  const v = (g.final_home - g.final_away) + Number(g.dk_home_spread), o = Number((home ? g.details?.home_spread_odds : g.details?.away_spread_odds) || 1.91);
  return v === 0 ? { result: "push", profit: 0 } : (v > 0) === home ? { result: "won", profit: o - 1 } : { result: "lost", profit: -1 };
}
function scBets(d) {
  const live = d.spreadBets.filter((b) => b.mode === "live" && b.result !== "void"), start = live.map((b) => b.game_date).sort()[0] || SC_NEW;
  const f = d.preds.filter((g) => g.final_home != null && g.dk_home_spread != null), old = f.filter((g) => g.game_date < start), now = f.filter((g) => g.game_date >= start);
  const dogs = (l) => l.filter((g) => Math.abs(g.dk_home_spread) >= 7).map((g) => scSpreadBet(g, Number(g.dk_home_spread) > 0));
  const gap = (g) => (g.details?.v1 ? g.details.v1.home - g.details.v1.away + Number(g.dk_home_spread) : Number(g.spread_gap));   // this test stays on the old calculation
  const rule = old.filter((g) => Math.abs(gap(g)) >= 4).map((g) => scSpreadBet(g, gap(g) > 0));
  /* the same rule on the new number: past games = those before the test began (SC_V2_FROM) */
  const v2gap = (g) => { const v = g.details?.v2; return v ? v.home - v.away + Number(g.dk_home_spread) : g.details?.model ? Number(g.spread_gap) : null; };
  const rule2 = f.filter((g) => g.game_date < SC_V2_FROM && v2gap(g) != null && Math.abs(v2gap(g)) >= 4).map((g) => scSpreadBet(g, v2gap(g) > 0));
  const tb = (k) => d.totalBets.filter((b) => b.strategy === k), q = (k, m) => scRec(tb(k).filter((b) => b.mode === m)), openT = (k) => tb(k).filter((b) => b.mode === "live" && !b.result);
  const box = (t, txt, a, b, extra = "") => `<div class="card"><h2>${t}</h2><p class="muted sc-p">${txt}</p>${scRecHtml("ახალი თამაშები", a)}${scRecHtml("წარსული თამაშები", b)}${extra}</div>`;
  const openS = live.filter((b) => !b.result);
  const nm = (b) => `${esc(scTeam(d, b.away_team_id).abbreviation)} – ${esc(scTeam(d, b.home_team_id).abbreviation)}`;
  const lst = (xs, fn) => (xs.length ? `<p class="sc-p">ღია ფსონები:<br>${xs.map(fn).join("<br>")}</p>` : "");
  return `<h2 class="wgh">სატესტო ფსონები <small class="muted">რეალური ფული არ იდება, თითო ფსონი 1 ერთეულია</small></h2><div class="grid sc-bets">
    ${box("ფორა ძველი გათვლით", "სატესტო ფსონი იდება, როცა ჩვენი სხვაობა DraftKings-ის ფორას 4 ქულით ან მეტით შორდება. ეს ტესტი ძველი გათვლით გრძელდება, რომ შუა გზაზე წესი არ შეიცვალოს.", scRec(live), scRec(rule), lst(openS, (b) => `${nm(b)}: <b>${esc(scTeam(d, b.pick === "home" ? b.home_team_id : b.away_team_id).abbreviation)} ${sgn((b.pick === "home" ? 1 : -1) * b.home_spread)}</b> · ${Number(b.odds_dec).toFixed(2)}`))}
    ${box("ფორა ახალი გათვლით", "იგივე წესი ახალი რიცხვით, 30 დეკემბრიდან: სატესტო ფსონი იდება, როცა ახალი გათვლა DraftKings-ის ფორას 4 ქულით ან მეტით შორდება. მატჩის დაწყებამდე ფსონი ხაზს და ტრავმებს მიჰყვება, და თუ სხვაობა 4-ზე ნაკლები გახდა, უქმდება. სამი სეზონის შემოწმებაში 216 ასეთი ფსონიდან 127 დაჯდა (59%), მაგრამ ეს რამდენიმე ვარიანტიდან ერთ-ერთი იყო. დასკვნას 100-150 ახალი ფსონის მერე გავაკეთებთ.", q("spread_v2", "live"), scRec(rule2), lst(openT("spread_v2"), (b) => `${nm(b)}: <b>${esc(scTeam(d, b.side === "home" ? b.home_team_id : b.away_team_id).abbreviation)} ${sgn(+b.line)}</b> · ${Number(b.odds_dec).toFixed(2)}`))}
    ${box("შესადარებლად: ყოველთვის სუსტი გუნდი", "აქ ჩვენი გათვლა საერთოდ არ მონაწილეობს: ყოველთვის ვიღებთ გუნდს, რომელსაც 7 ქულით ან მეტით წაგებას უწინასწარმეტყველებენ. თუ ესეც ასევე იგებს, წინა წესის მოგება ჩვენი გათვლის დამსახურება არ არის.", scRec(dogs(now)), scRec(dogs(old)))}
    ${box("1-ლი მეოთხედის ნაკლები", "ყველა თამაშზე ვიღებთ პირველი მეოთხედის ტოტალის ნაკლებს, DraftKings-ის ხაზითა და კოეფიციენტით. წარსულში ეს კარგად ჩანდა, მაგრამ დაახლოებით 10 სახის ხაზიდან ამოვარჩიეთ, ამიტომ მხოლოდ ახალი თამაშების შედეგი გვეტყვის, მართლა მუშაობს თუ არა. წინა ორ სეზონში ნაკლები თითქმის ნახევარჯერ იგებდა (733 თამაში, 51%), ანუ იქ ეს არ დადასტურდა.", q("q1_under", "live"), q("q1_under", "backtest"), lst(openT("q1_under"), (b) => `${nm(b)}: <b>ნაკლები ${num(b.line)}</b> · ${Number(b.odds_dec).toFixed(2)}`))}
    ${box("მე-4 მეოთხედის ფორა", "ზოგი გუნდი მე-4 მეოთხედში უკეთ თამაშობს, ვიდრე დანარჩენ თამაშში, ზოგი უარესად. როცა ორ გუნდს შორის ეს განსხვავება 1 ქულა ან მეტია, უკეთესის მხარეს ვდებთ მე-4 მეოთხედის ფორაზე, DraftKings-ის კოეფიციენტით, მატჩის დაწყებამდე. ამ სეზონში კარგად ჩანდა, მაგრამ სამ წინა სეზონზე შევამოწმეთ და იქ ეს ჩვევა აღარ განმეორდა. ამიტომ წარსული მოგება დიდი ალბათობით შემთხვევითია. ვტოვებთ მხოლოდ სატესტოდ.", q("q4_spread", "live"), q("q4_spread", "backtest"), lst(openT("q4_spread"), (b) => `${nm(b)}: <b>${esc(scTeam(d, b.side === "home" ? b.home_team_id : b.away_team_id).abbreviation)} ${sgn(+b.line)}</b> · ${Number(b.odds_dec).toFixed(2)}`))}
  </div>`;
}

async function scoresView() {
  const d = await NBA.scores(), now = Date.now();
  const up = d.preds.filter((g) => g.final_home == null && new Date(g.game_date) > now - 4 * 36e5).sort((a, b) => a.game_date.localeCompare(b.game_date));
  const done = d.preds.filter((g) => g.final_home != null).sort((a, b) => b.game_date.localeCompare(a.game_date));
  const part = done.filter((g) => scPart === "all" || (scPart === "new") === (g.mode === "live")), miss = scMiss(part, d), w = scWinner(part);
  const arch = scMore ? done : done.slice(0, 15), who = (c) => (c === "ours" ? pill("ჩვენ", "good") : c === "market" ? pill("DraftKings", "mute") : c ? pill("თანაბრად", "mute") : "–");
  view.innerHTML = `
    <div class="head"><div><h1>ქულების პროგნოზი</h1><p class="sub">რამდენ ქულას დააგროვებს თითო გუნდი: მთელ მატჩში, ნახევრებში და მეოთხედებში. რიცხვს თვითონ ვითვლით, ვინ თამაშობს და ვინ აკლია, რიცხვში უკვე შედის. ბუკმეკერის ხაზი გვერდით გვიწერია შესადარებლად და ჩვენს რიცხვს არ ცვლის. თითო მატჩზე ისიც წერია, რომელი ფსონი გამოდის ჩვენი რიცხვიდან და რა შანსი აქვს.</p></div></div>
    ${scTopLine(d)}
    <h2 class="wgh" style="margin-top:0">მომდევნო მატჩები <small class="muted">${up.length ? `${up.length} მატჩი · გათვლა ${geTip(up.map((g) => g.made_at).sort().at(-1))}` : ""}</small></h2>
    ${up.length ? `<div class="grid sc-grid">${up.map((g) => scCard(g, d)).join("")}</div>` : `<div class="card empty">მომდევნო მატჩების გათვლა ჯერ არ არის. ახალი გათვლა 15:00-ზე კეთდება.</div>`}
    ${scOldNew(d)}
    ${scRecordHtml(d)}
    ${tsMainHtml(d)}
    ${scHalfHtml(d)}
    <div class="card mt"><div class="toolbar" style="justify-content:space-between"><h2 style="margin:0">საშუალოდ რამდენი ქულით ვცდებით</h2>${scChips()}</div>
      ${part.length ? `<div class="table-wrap mt"><table><thead><tr><th>რას ვადარებთ</th><th class="num">ჩვენი ცდომილება</th><th class="num">DraftKings-ის</th><th class="num">ჩვენ უფრო ახლოს</th></tr></thead><tbody>
        ${miss.map(([l, m, unit]) => `<tr><td>${l}</td><td class="num ${m.n && m.our < m.mk ? "up" : ""}"><b>${num(m.our)}</b></td><td class="num">${num(m.mk)}</td><td class="num">${m.n ? `${m.closer} <small class="muted">${m.n} ${unit}</small>` : "–"}</td></tr>`).join("")}</tbody></table></div>
        <p class="muted sc-p">რაც ნაკლებია ცდომილება, მით უკეთესია. გამარჯვებული სწორად გამოვიცანით ${w.ok}-ჯერ ${w.n} თამაშიდან (${pct(w.n ? w.ok / w.n : null, 0)}). „წარსული“ არის თამაშები, რომლებიც უკვე ჩატარებული იყო, როცა ეს გვერდი გაკეთდა. მათზე გათვლა მხოლოდ იმ მონაცემებით გაკეთდა, რაც მატჩამდე ვიცოდით.</p>` : `<div class="empty">აქ ჯერ დასრულებული თამაში არ არის.</div>`}</div>
    ${scBets(d)}
    <div class="card mt"><h2>დასრულებული მატჩები <small class="muted" style="font-weight:400">${done.length}</small></h2>${done.length ? `<div class="table-wrap"><table><thead><tr><th>დრო</th><th>მატჩი</th><th class="num">ჩვენი ანგარიში</th><th class="num">შედეგი</th><th class="num">ტოტალი: ჩვენ</th><th class="num">DraftKings</th><th class="num">შედეგი</th><th>ტოტალთან ახლოს</th><th>სხვაობასთან ახლოს</th><th title="დაჯდა თუ არა: ტოტალი / ფორა">ფსონები</th></tr></thead><tbody>
      ${arch.map((g) => `<tr class="click" data-sc="${esc(g.game_id)}"><td class="muted">${geTip(g.game_date)}</td><td><b>${esc(scTeam(d, g.away_team_id).abbreviation)} – ${esc(scTeam(d, g.home_team_id).abbreviation)}</b></td><td class="num">${num(g.our_away_pts, 0)} – ${num(g.our_home_pts, 0)}</td><td class="num"><b>${g.final_away} – ${g.final_home}</b>${otTag(g.periods_played)}</td><td class="num">${num(g.our_total)}</td><td class="num">${num(g.dk_total)}</td><td class="num"><b>${g.final_home + g.final_away}</b></td><td>${who(g.total_closer)}</td><td>${who(g.margin_closer)}</td><td>${["total", "spread"].map((k) => { const r = d.bets.games[g.game_id]?.dk.find((x) => x.key === k)?.result; return r === "won" ? `<b class="up">✓</b>` : r === "lost" ? `<b class="down">✗</b>` : r ? "=" : "–"; }).join(" / ")}</td></tr>`).join("")}</tbody></table></div>
      ${!scMore && done.length > 15 ? `<button class="linkbtn more-btn" id="sc-more">ყველას ჩვენება (${done.length})</button>` : ""}` : `<div class="empty">ჯერ არ არის</div>`}</div>`;
  view.querySelectorAll("[data-p]").forEach((b) => (b.onclick = () => { scPart = b.dataset.p; scoresView(); }));
  view.querySelectorAll("[data-sc]").forEach((b) => (b.onclick = () => openScore(b.dataset.sc)));
  const jump = $("#sc-jump"); if (jump) jump.onclick = () => $("#sc-record").scrollIntoView({ behavior: "smooth" });
  const more = $("#sc-more"); if (more) more.onclick = () => { scMore = true; scoresView(); };
}

/* everything about one game */
async function openScore(id) {
  modal(`<div class="loading">იტვირთება…</div>`);
  const [d, lines] = await Promise.all([NBA.scores(), NBA.scoreLines(id)]);
  const g = d.preds.find((x) => x.game_id === id), h = scTeam(d, g.home_team_id), a = scTeam(d, g.away_team_id), fin = g.final_home != null;
  const L = {}; for (const l of lines) { const k = `${l.provider}|${l.period}|${l.scope}|${l.market}`; if (!L[k] || l.kind === "last") L[k] = l; }
  const ln = (b, p, s, m) => L[`${b}|${p}|${s}|${m}`];
  const books = SC_BOOKS.filter((b) => b === "DraftKings" || lines.some((l) => l.provider === b));
  const tot = (l) => (l?.line == null ? "–" : `<b>${num(l.line)}</b>${l.odds_a ? ` <small class="muted">${Number(l.odds_a).toFixed(2)} / ${Number(l.odds_b).toFixed(2)}</small>` : ""}`);
  const ourP = (p, s) => { const x = g.periods?.[p]; return x ? (s ? scN(x[s]) : scN(x.home) + scN(x.away)) : null; };
  const realP = (p, s) => { const x = g.final_periods?.[p]; return x ? (s ? x[s] : x.home + x.away) : null; };
  const dk = { total: g.dk_total == null ? "–" : `<b>${num(g.dk_total)}</b> <small class="muted">${num(g.dk_over_odds, 2)} / ${num(g.dk_under_odds, 2)}</small>`,
    spread: `<b>${scLineM(g, d, g.dk_home_spread)}</b>`, ml: g.dk_home_ml ? `${num(g.dk_away_ml, 2)} / ${num(g.dk_home_ml, 2)}` : "–" };
  const cell = (b, m) => { if (b === "DraftKings") return dk[m]; const l = ln(b, "full", "game", m === "ml" ? "moneyline" : m); return !l ? "–" : m === "total" ? tot(l) : m === "spread" ? `<b>${scLineM(g, d, l.line)}</b>` : `${num(l.odds_b, 2)} / ${num(l.odds_a, 2)}`; };
  const head = `<th></th><th class="num">ჩვენ</th>${books.map((b) => `<th class="num">${b}</th>`).join("")}${fin ? `<th class="num">შედეგი</th>` : ""}`;
  const tr = (l, our, f, real) => `<tr><td>${l}</td><td class="num sc-our">${our}</td>${books.map((b) => `<td class="num">${f(b)}</td>`).join("")}${fin ? `<td class="num"><b>${real ?? "–"}</b></td>` : ""}</tr>`;
  const times = books.map((b) => { const t = b === "DraftKings" ? g.details?.line_fetched_at : lines.filter((l) => l.provider === b && l.kind === "last").map((l) => l.fetched_at).sort().at(-1); return t && String(t).includes("T") ? `${b} ${geTip(t)}` : ""; }).filter(Boolean);
  const outs = [[a, g.away_team_id], [h, g.home_team_id]].map(([t, tid]) => { const o = g.out_players?.[tid] || []; return o.length ? `<p class="sc-p"><b>${esc(t.abbreviation)}</b>: ${o.map((x) => `${esc(x.name)} <small class="muted">გამოტოვებს ${x.pct}% შანსით${x.minutes ? `, ჩვეულებრივ ${num(x.minutes, 0)} წუთს თამაშობს` : ""}</small>`).join(", ")}</p>` : ""; }).join("");
  const bets = [...d.totalBets.filter((b) => b.game_id === id && b.mode === "live").map((b) => [b.strategy === "spread_v2" ? `მატჩის ფორა ახალი გათვლით: ${esc(scTeam(d, b.side === "home" ? b.home_team_id : b.away_team_id).abbreviation)} ${sgn(+b.line)} · ${Number(b.odds_dec).toFixed(2)}` : b.strategy === "q4_spread" ? `მე-4 მეოთხედის ფორა: ${esc(scTeam(d, b.side === "home" ? b.home_team_id : b.away_team_id).abbreviation)} ${sgn(+b.line)} · ${Number(b.odds_dec).toFixed(2)}` : `1-ლი მეოთხედი: ნაკლები ${num(b.line)} · ${Number(b.odds_dec).toFixed(2)}`, b]),
    ...d.spreadBets.filter((b) => b.game_id === id && b.mode === "live").map((b) => [`ფორა: ${esc(scTeam(d, b.pick === "home" ? b.home_team_id : b.away_team_id).abbreviation)} ${sgn((b.pick === "home" ? 1 : -1) * b.home_spread)} · ${Number(b.odds_dec).toFixed(2)}`, b])];
  modal(`<div class="box-head"><div class="t"><img src="${esc(a.logo_url)}" alt=""><div>${esc(a.abbreviation)}</div></div>
      <div class="s">${fin ? `${g.final_away} – ${g.final_home}` : `${num(g.our_away_pts, 0)} – ${num(g.our_home_pts, 0)}`}</div>
      <div class="t"><img src="${esc(h.logo_url)}" alt=""><div>${esc(h.abbreviation)}</div></div></div>
    <p class="sub" style="text-align:center">${geTip(g.game_date)} · ${fin ? `დასრულდა${otTag(g.periods_played)}, ჩვენი პროგნოზი იყო ${num(g.our_away_pts, 0)} – ${num(g.our_home_pts, 0)}` : "ჩვენი სავარაუდო ანგარიში"}</p>
    <p>${fin ? "მატჩამდე ასე ვფიქრობდით: " : ""}${scSay(g, d)} ${g.home_win_prob != null ? `${esc(scShort(h))}-ის მოგების შანსი ჩვენი გათვლით ${pct(g.home_win_prob, 0)}-ია.` : ""}</p>
    ${scGameBets(g, d)}${scWhyHtml(g, d)}
    <h3>მთელი მატჩი</h3><div class="table-wrap sc-w"><table><thead><tr>${head}</tr></thead><tbody>
      ${tr(`${esc(a.abbreviation)} ქულები`, scPts(g.our_away_pts), (b) => (b === "DraftKings" && !ln(b, "full", "away", "total") ? num(g.dk_away_pts) : tot(ln(b, "full", "away", "total"))), g.final_away)}
      ${tr(`${esc(h.abbreviation)} ქულები`, scPts(g.our_home_pts), (b) => (b === "DraftKings" && !ln(b, "full", "home", "total") ? num(g.dk_home_pts) : tot(ln(b, "full", "home", "total"))), g.final_home)}
      ${tr("ტოტალი", scPts(g.our_total), (b) => cell(b, "total"), g.final_home + g.final_away)}
      ${tr("ვინ რამდენით იგებს (ფორა)", scMargin(g, d, g.our_margin), (b) => cell(b, "spread"), scMargin(g, d, g.final_home - g.final_away))}
      ${tr(`მოგება: ${esc(a.abbreviation)} / ${esc(h.abbreviation)}`, g.home_win_prob == null ? "–" : `${pct(1 - g.home_win_prob, 0)} / ${pct(g.home_win_prob, 0)}`, (b) => cell(b, "ml"), esc((g.final_home > g.final_away ? h : a).abbreviation))}
    </tbody></table></div>
    <h3>მეოთხედები და ნახევრები <small class="muted" style="font-weight:400">ორივე გუნდის ჯამი</small></h3><div class="table-wrap sc-w"><table><thead><tr>${head}</tr></thead><tbody>
      ${SC_PER.map(([p, l]) => tr(p[0] === "h" ? `<b>${l}</b>` : l, scPts(ourP(p)), (b) => tot(ln(b, p, "game", "total")), realP(p))).join("")}</tbody></table></div>
    ${scHalfGame(g, d)}<h3>თითო გუნდი მეოთხედებში</h3><div class="table-wrap sc-w"><table><thead><tr><th></th><th class="num">${esc(a.abbreviation)}: ჩვენ</th><th class="num">DraftKings</th>${fin ? `<th class="num">შედეგი</th>` : ""}<th class="num">${esc(h.abbreviation)}: ჩვენ</th><th class="num">DraftKings</th>${fin ? `<th class="num">შედეგი</th>` : ""}</tr></thead><tbody>
      ${SC_PER.map(([p, l]) => `<tr><td>${p[0] === "h" ? `<b>${l}</b>` : l}</td>${["away", "home"].map((s) => `<td class="num sc-our">${scPts(ourP(p, s))}</td><td class="num">${tot(ln("DraftKings", p, s, "total"))}</td>${fin ? `<td class="num"><b>${realP(p, s) ?? "–"}</b></td>` : ""}`).join("")}</tr>`).join("")}</tbody></table></div>
    ${tsGameHtml(g, d)}
    ${outs ? `<h3>სავარაუდოდ აკლიათ</h3>${outs}<p class="muted sc-p">${g.details?.model ? "ჩვენი რიცხვი ამას უკვე ითვალისწინებს. ვისზეც ჯერ გაურკვეველია, იმდენად ვთვლით, რამდენი შანსიცაა, რომ ითამაშოს." : "ეს ინფორმაციისთვისაა, ძველი გათვლა არმყოფებს არ აკლებდა."}</p>` : ""}
    ${bets.length ? `<h3>სატესტო ფსონები ამ მატჩზე</h3>${bets.map(([t, b]) => `<p class="sc-p">${t} ${b.result ? pill(...(b.result === "void" ? ["გაუქმდა", "mute"] : RES[b.result])) : pill("ღიაა", "info")}</p>`).join("")}` : ""}
    <p class="muted sc-p">ხაზის გვერდით პატარა რიცხვები კოეფიციენტებია: მეტი / ნაკლები. მოგების სტრიქონში ბუკმეკერებთან კოეფიციენტებია, ჩვენთან კი შანსი.${times.length ? ` ხაზების დრო: ${times.join(", ")}.` : ""}${fin ? " დასრულებულ წარსულ მატჩებზე მე-2, მე-3 და მე-4 მეოთხედისა და მეორე ნახევრის ხაზი პირველი გამოქვეყნებული ხაზია." : ""} მეორე ნახევრის შედეგში დამატებითი დროც ითვლება, როგორც ბუკმეკერებთან.</p>`);
  tsBind(g, d);
}
