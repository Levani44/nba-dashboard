"use strict";
/* 📊 Every team statistic of a game and the virtual game (Levan 2026-12-30), written by agents/team_stats.py into game_team_stats.
   Pure functions first (tests: test/teamstats.test.cjs), then the HTML for scores.js. */
const TS_STATS = [["pts", "ქულები"], ["reb", "მოხსნები"], ["ast", "პასები"], ["fg3m", "ჩაგდებული სამიანები"], ["fg3a", "სამიანის ცდები"], ["fgm", "ჩაგდებული სროლები"], ["fga", "სროლები სულ"],
  ["ftm", "ჩაგდებული საჯარიმოები"], ["fta", "საჯარიმო სროლები"], ["orb", "შეტევითი მოხსნები"], ["drb", "დაცვითი მოხსნები"], ["stl", "ჩაჭრები"], ["blk", "ბლოკები"], ["tov", "დაკარგვები"], ["pf", "ფოლები"]];
const TS_NAME = Object.fromEntries(TS_STATS);
const TS_MEAN = { stl: 8.1, blk: 4.9, tov: 13.4, orb: 11.3, fg3m: 13.4 };   // the same rule as team_stats.over(): few and whole = negative binomial, else a normal curve
const tsErf = (z) => { const x = Math.abs(z), t = 1 / (1 + 0.3275911 * x), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return z < 0 ? -y : y; };
function tsOver(stat, mean, line, sd) {   // chance of MORE than the line
  if (!TS_MEAN[stat]) return 0.5 * (1 - tsErf((Math.floor(line) + 0.5 - mean) / sd / Math.SQRT2));
  if (line < 0) return 1;
  const v = Math.max((sd * sd * mean) / TS_MEAN[stat], mean * 1.02), n = (mean * mean) / (v - mean), q = mean / v;
  let t = Math.exp(n * Math.log(q)), c = t;
  for (let k = 1; k <= Math.floor(line); k++) { t *= ((k - 1 + n) / k) * (1 - q); c += t; }
  return Math.max(1 - c, 0);
}
/* {over, under, push} of one line; a whole line can end in a push */
function tsLine(row, side, stat, line) {
  const m = row.stats[side][stat], sd = row.sim?.sd?.[stat]; if (m == null || !sd || !(line >= 0)) return null;
  const over = tsOver(stat, m, line, sd), push = Number.isInteger(line) ? tsOver(stat, m, line - 1, sd) - over : 0;
  return { over, push, under: Math.max(0, 1 - over - push) };
}
/* where tonight differs most from the team's usual game */
function tsUnusual(rows, n = 10) {
  const out = [];
  for (const r of rows) for (const s of ["away", "home"]) for (const [k] of TS_STATS) {
    const x = r.stats[s][k], a = r.average?.[s]?.[k], sd = r.sim?.sd?.[k]; if (x == null || a == null || !sd || ["fgm", "ftm", "orb", "drb"].includes(k)) continue;
    const p = tsOver(k, x, a, sd), up = x > a; out.push({ r, s, k, x, a, up, p: up ? p : 1 - p, z: Math.abs(x - a) / sd });
  }
  return out.sort((a, b) => b.z - a.z).slice(0, n);
}
/* finished games: miss of our number and of the plain season average; how often a stated 60%+ chance came true */
function tsRecord(rows) {
  const done = rows.filter((r) => r.actual && r.average), big = { n: 0, ok: 0, said: 0 };
  const list = TS_STATS.map(([k, l]) => { let n = 0, o = 0, a = 0, c = 0;
    for (const r of done) for (const s of ["home", "away"]) { const x = r.stats[s][k], v = r.average[s]?.[k], y = r.actual[s]?.[k], sd = r.sim?.sd?.[k]; if (x == null || v == null || y == null) continue;
      n++; o += Math.abs(x - y); a += Math.abs(v - y); c += Math.abs(x - y) < Math.abs(v - y);
      if (sd) { const p = tsOver(k, x, v, sd), q = Math.max(p, 1 - p); if (q >= 0.6 && y !== v) { big.n++; big.said += q; big.ok += p >= 0.5 ? y > v : y < v; } } }
    return { k, l, n, our: n ? o / n : null, avg: n ? a / n : null, closer: n ? c / n : null }; });
  return { games: done.length, live: done.filter((r) => r.mode === "live").length, list: list.filter((x) => x.n), big };
}

/* how the team's number moved the numbers of its players (agents/team_stats.link): [{side, stat, team, move in %}] */
function tsLinks(r) {
  const L = r.sim?.player_link || {}, K = { points: "ქულები", rebounds: "მოხსნები", blocks: "ბლოკები" };
  return ["away", "home"].flatMap((s) => Object.keys(K).filter((k) => L[s]?.[k]).map((k) => ({ s, k: K[k], team: L[s][k].team, move: Math.round((L[s][k].factor - 1) * 100) })));
}

/* ---- HTML ---- */
function tsLinkHtml(r, a, h) {
  const x = tsLinks(r); if (!x.length) return "";
  const say = (m) => (m > 0 ? `<b class="up">${m}%-ით მეტი</b>` : m < 0 ? `<b class="down">${-m}%-ით ნაკლები</b>` : "არ იცვლება");
  return `<h3>როგორ მოქმედებს ეს მოთამაშეებზე</h3><p class="sc-p">მოთამაშეებს ერთად იმაზე მეტი მოხსნა ვერ ექნებათ, რამდენსაც მათი გუნდი გააკეთებს. ამიტომ თითო მოთამაშის რიცხვს გუნდის რიცხვთან ვადარებთ და თუ ჯამი არ ემთხვევა, მოთამაშის მოლოდინი იცვლება. ეს უკვე შედის პროგნოზებშიც და ტვინის გათვლებშიც.</p>
    <div class="table-wrap sc-w"><table><thead><tr><th>გუნდი</th>${["ქულები", "მოხსნები", "ბლოკები"].map((k) => `<th class="num">${k}</th>`).join("")}</tr></thead><tbody>${[["away", a], ["home", h]].map(([s, t]) => `<tr><td><b>${t}</b></td>${["ქულები", "მოხსნები", "ბლოკები"].map((k) => { const v = x.find((y) => y.s === s && y.k === k); return `<td class="num">${v ? say(v.move) : "–"}</td>`; }).join("")}</tr>`).join("")}</tbody></table></div>`;
}
function tsMainHtml(d) {
  const up = d.preds.filter((g) => g.final_home == null && d.tstats[g.game_id]).map((g) => d.tstats[g.game_id]), u = tsUnusual(up), rec = tsRecord(Object.values(d.tstats));
  const g = (r) => d.preds.find((x) => x.game_id === r.game_id), ab = (id) => esc(scTeam(d, id).abbreviation);
  return `<div class="card mt" id="sc-tstats"><h2>📊 გუნდების სროლები, მოხსნები, სამიანები და დანარჩენი</h2>
    <p class="muted sc-p">თითო გუნდის ყველა მაჩვენებელს ცალკე ვითვლით. რიცხვში შედის გუნდის ჩვეული თამაში, ის, რასაც მეტოქე უშვებს, მატჩის ტემპი და იმ მოთამაშეების ჯამი, ვინც ითამაშებს. ამ მაჩვენებლებზე ბუკმეკერის ხაზი ჩვენს წყაროებში არ არის, ამიტომ ფსონს თვითონ არ ვირჩევთ. თუ ხაზს სადმე ნახავ, გახსენი მატჩი, ჩაწერე და ჩვენს შანსს დაინახავ.</p>
    ${u.length ? `<h3>სად ველით ჩვეულზე მეტს ან ნაკლებს</h3><div class="table-wrap sc-w"><table><thead><tr><th>გუნდი</th><th class="num">ველით</th><th class="num">საშუალო</th><th class="num">შანსი</th></tr></thead><tbody>
      ${u.map((x) => { const G = g(x.r), t = x.s === "home" ? G.home_team_id : G.away_team_id, o = x.s === "home" ? G.away_team_id : G.home_team_id;
        return `<tr class="click" data-sc="${esc(x.r.game_id)}"><td><b>${ab(t)}</b> ${TS_NAME[x.k]}<br><small class="muted">${ab(o)}-ის წინააღმდეგ, ${geTip(G.game_date)}</small></td><td class="num sc-our">${num(x.x)}</td><td class="num">${num(x.a)}</td><td class="num"><b class="${x.up ? "up" : "down"}">${pct(x.p, 0)}</b><br><small class="muted">${x.up ? "საშუალოზე მეტი" : "საშუალოზე ნაკლები"}</small></td></tr>`; }).join("")}</tbody></table></div>` : `<p class="sc-p">მომდევნო მატჩების გათვლა მალე გამოჩნდება.</p>`}
    ${rec.games ? `<h3>რამდენად ზუსტია</h3><div class="table-wrap sc-w"><table><thead><tr><th>${rec.games} მატჩი</th><th class="num">ჩვენი ცდომილება</th><th class="num">უბრალო საშუალოსი</th><th class="num">ჩვენ უფრო ახლოს</th></tr></thead><tbody>
      ${rec.list.map((x) => `<tr><td>${x.l}</td><td class="num ${x.our < x.avg ? "up" : ""}"><b>${num(x.our, 2)}</b></td><td class="num">${num(x.avg, 2)}</td><td class="num">${pct(x.closer, 0)}</td></tr>`).join("")}</tbody></table></div>
    <p class="muted sc-p">უბრალო საშუალო არის ის, რასაც გუნდი ამ სეზონში აკეთებდა მატჩამდე. ${rec.big.n ? `როცა 60%-ზე მეტ შანსს ვამბობდით, რომ გუნდი საშუალოზე მეტს ან ნაკლებს გააკეთებდა (საშუალოდ ${pct(rec.big.said / rec.big.n, 0)}), ეს ${pct(rec.big.ok / rec.big.n, 0)}-ში გამართლდა, ${rec.big.n} შემთხვევიდან.` : ""} ${rec.live < rec.games ? `აქედან ${rec.games - rec.live} მატჩი უკვე ჩატარებული იყო, როცა ეს გათვლა დაემატა, და მხოლოდ მატჩამდე ცნობილი მონაცემებით არის დათვლილი.` : ""}</p>` : ""}</div>`;
}
function tsGameHtml(g, d) {
  const r = d.tstats[g.game_id]; if (!r) return "";
  const a = esc(scTeam(d, g.away_team_id).abbreviation), h = esc(scTeam(d, g.home_team_id).abbreviation), fin = !!r.actual, s = r.sim || {}, p = (x) => pct(x, 0);
  const cells = (t, k) => `<td class="num sc-our">${num(r.stats[t][k])}</td><td class="num">${num(r.average?.[t]?.[k])}</td>${fin ? `<td class="num"><b>${r.actual[t]?.[k] ?? "–"}</b></td>` : ""}`;
  const col = (t) => `<th class="num">${t}: ველით</th><th class="num">საშუალო</th>${fin ? `<th class="num">შედეგი</th>` : ""}`;
  return `<h3>🎲 ვირტუალური თამაში</h3><p class="sc-p">ეს მატჩი კომპიუტერმა ${num(s.n, 0)}-ჯერ გაითამაშა, ყოველი შეტევა ცალკე: დაკარგვა, საჯარიმო, ორიანი თუ სამიანი, ჩავარდა თუ არა, ვინ მოხსნა. აი, რამდენ შემთხვევაში რა მოხდა:</p>
    <div class="table-wrap sc-w"><table><tbody>
      <tr><td>${a} იგებს / ${h} იგებს</td><td class="num"><b>${p(1 - s.home_win)} / ${p(s.home_win)}</b></td></tr>
      <tr><td>მატჩი 5 ან ნაკლები ქულით წყდება</td><td class="num"><b>${p(s.close5)}</b></td></tr>
      <tr><td>15 ან მეტი ქულით იგებს ${a} / ${h}</td><td class="num"><b>${p(s.away15)} / ${p(s.home15)}</b></td></tr>
      <tr><td>შესვენებაზე უკან მყოფი გუნდი ბოლოს იგებს</td><td class="num"><b>${p(s.comeback)}</b></td></tr>
      <tr><td>დამატებითი დრო</td><td class="num"><b>${p(s.overtime)}</b></td></tr>
      ${s.line_total != null ? `<tr><td>${a} იგებს და ტოტალი ${num(s.line_total)}-ზე მეტია / ნაკლებია</td><td class="num"><b>${p(s.away_over)} / ${p(s.away_under)}</b></td></tr>
      <tr><td>${h} იგებს და ტოტალი ${num(s.line_total)}-ზე მეტია / ნაკლებია</td><td class="num"><b>${p(s.home_over)} / ${p(s.home_under)}</b></td></tr>` : ""}</tbody></table></div>
    <h3>📊 გუნდების სტატისტიკა</h3><div class="table-wrap sc-w"><table><thead><tr><th></th>${col(a)}${col(h)}</tr></thead><tbody>
      ${TS_STATS.map(([k, l]) => `<tr><td>${l}</td>${cells("away", k)}${cells("home", k)}</tr>`).join("")}</tbody></table></div>
    ${fin ? "" : tsLinkHtml(r, a, h)}
    <h3>შეამოწმე ნებისმიერი ხაზი</h3><div class="ts-calc"><select id="ts-t" aria-label="გუნდი"><option value="away">${a}</option><option value="home">${h}</option></select><select id="ts-k" aria-label="მაჩვენებელი">${TS_STATS.map(([k, l]) => `<option value="${k}"${k === "reb" ? " selected" : ""}>${l}</option>`).join("")}</select><input id="ts-l" type="number" step="0.5" min="0" inputmode="decimal" aria-label="ხაზი"></div><p class="sc-p" id="ts-out"></p>`;
}
function tsBind(g, d) {
  const r = d.tstats[g.game_id], $t = document.getElementById("ts-t"), $k = document.getElementById("ts-k"), $l = document.getElementById("ts-l"), $o = document.getElementById("ts-out"); if (!r || !$t) return;
  const show = () => { const x = $l.value === "" ? null : tsLine(r, $t.value, $k.value, Number($l.value)); if (!x) { $o.textContent = "ჩაწერე ხაზი."; return; }
    const odd = (p) => (p > 0.01 ? ((1 - x.push) / p).toFixed(2) : "–");
    $o.innerHTML = `მეტი: <b>${pct(x.over, 0)}</b>, ფსონი მაშინ ღირს, თუ კოეფიციენტი ${odd(x.over)}-ზე მაღალია.<br>ნაკლები: <b>${pct(x.under, 0)}</b>, ფსონი მაშინ ღირს, თუ კოეფიციენტი ${odd(x.under)}-ზე მაღალია.${x.push > 0.005 ? `<br>ზუსტად ${Number($l.value)}: ${pct(x.push, 0)}, მაშინ ფსონი ბრუნდება.` : ""}`; };
  const start = () => { $l.value = (Math.floor(r.stats[$t.value][$k.value]) + 0.5).toFixed(1); show(); };
  $t.onchange = $k.onchange = start; $l.oninput = show; start();
}
if (typeof module !== "undefined") module.exports = { TS_STATS, tsOver, tsLine, tsUnusual, tsRecord, tsLinks };
