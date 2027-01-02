"use strict";
/* 🔁 "პატერნები" (#/patterns), Levan 2027-01-02: "Tatum is out, Paul George gets more points: count everything like that and give a
   signal when it happens again". Written by agents/patterns.py (table pattern_signals, learn_reports kind patterns). Information, no bets. */
const PT_ST = { points: "ქულა", rebounds: "მოხსნა", assists: "პასი", fg3m: "სამქულიანი", minutes: "წუთი" }, PT_ORDER = ["points", "rebounds", "assists", "fg3m", "minutes"];
const PT_TAG = { both: ["ჩვენი რიცხვიც ამ მხარესაა", "good"], against: ["ჩვენი რიცხვი მეორე მხარესაა", "bad"], priced: ["ხაზში უკვე ჩადებულია", "mute"], past_line: ["ხაზს სცდება", "info"], no_line: ["ხაზი არ არის", "mute"] };
const PT_RANK = ["both", "past_line", "priced", "against", "no_line"];
/* pure: rows -> one entry per player + game, best first. minutes never stand alone: they explain the other numbers */
function ptCards(rows) {
  const by = {};
  for (const r of rows.filter((x) => x.main && ["active", "if"].includes(x.state))) (by[`${r.game_id}|${r.player_id}`] ||= []).push(r);
  const rank = (r) => PT_RANK.indexOf(r.verdict);
  return Object.entries(by).map(([key, l]) => {
    l.sort((a, b) => PT_ORDER.indexOf(a.stat) - PT_ORDER.indexOf(b.stat));
    const s = l.filter((r) => r.stat !== "minutes"), good = s.filter((r) => r.verdict === "both" && !r.details.few);
    const group = !s.length ? "rest" : good.some((r) => r.state === "active") ? "strong" : good.length ? "if" : "rest";
    return { key, game_id: l[0].game_id, player_id: l[0].player_id, rows: l, group, score: Math.max(0, ...(good.length ? good : s).map((r) => Number(r.score) - rank(r) / 100)) };
  }).filter((c) => c.rows.some((r) => r.stat !== "minutes")).sort((a, b) => b.score - a.score);
}
/* pure: the situation in words */
function ptWhen(r) {
  const who = (r.details.about_names || []).join(", ");
  if (r.kind === "role") return r.about === "start" ? "დღეს სასტარტო ხუთეულშია" : "დღეს სკამიდან შედის";
  if (r.kind === "two_out") return `ერთდროულად აკლიათ: ${who}`;
  return r.state === "if" ? `თუ ${who} არ ითამაშებს (შანსი ${Math.round(r.chance * 100)}%)` : `${who} არ თამაშობს`;
}
/* pure: what happened before, this season when there are 3+ games, otherwise only the count over all seasons */
function ptPast(r) {
  const d = r.details, n = (v) => Number(v).toFixed(1), up = r.side === "over", role = r.kind === "role", st = PT_ST[r.stat];
  const here = role ? (r.about === "start" ? "როცა იწყებდა" : "როცა სკამიდან შედიოდა") : "ასეთ დროს", other = role ? (r.about === "start" ? "სკამიდან" : "სასტარტოში") : "სხვა დროს";
  const season = d.n_season >= 1 && d.n_season_other >= 1 ? `ამ სეზონში ${here} ${d.n_season} მატჩში საშუალოდ ${n(d.avg_season)} ${st} ჰქონდა, ${other} კი ${n(d.avg_season_other)}. ` : "";
  const odd = season && (up ? d.avg_season <= d.avg_season_other : d.avg_season >= d.avg_season_other) ? "ანუ ამ სეზონში ეს ჯერ არ ჩანს. " : "";
  return `${season}${odd}${d.n_season < r.n ? "წინა სეზონებიანად სულ" : "სულ"} ${r.n}-დან ${r.same}-ჯერ ჩვეულებრივზე ${up ? "მეტი" : "ნაკლები"} ჰქონდა.`;
}
if (typeof module !== "undefined") module.exports = { ptCards, ptWhen, ptPast };

const ptOpen = new Set();
function ptRow(r) {
  const [t, c] = PT_TAG[r.verdict] || PT_TAG.no_line, up = r.side === "over", odds = up ? r.over_dec : r.under_dec;
  return `<div class="pt-row"><div class="pt-top"><b>${PT_ST[r.stat]}</b> ${pill(up ? "▲ მეტი" : "▼ ნაკლები", up ? "good" : "bad")} ${r.stat === "minutes" ? "" : pill(t, c)}${r.details.few ? " " + pill("ჯერ ცოტა თამაშია", "warn") : ""}</div>
    <p>${esc(ptPast(r))}</p>
    <p>ველოდებით დაახლოებით <b>${num(r.expected)}</b>${r.line != null ? `, ხაზი ${num(r.line)}${odds ? ` (${up ? "მეტი" : "ნაკლები"} ${Number(odds).toFixed(2)}, ${esc(r.book)})` : ""}${r.our_expected != null ? `, ჩვენი საერთო რიცხვი ${num(r.our_expected)}` : ""}` : ""}. <span class="muted">ასეთი პატერნი 100-დან ${r.repeat_pct}-ჯერ მეორდება.</span></p></div>`;
}
function ptCard(d, c) {
  const p = d.players[c.player_id] || {}, g = d.games[c.game_id], when = {};
  for (const r of c.rows) (when[ptWhen(r)] ||= []).push(r);
  return `<div class="card pt-card"><div class="pt-head"><b class="click" data-player="${esc(c.player_id)}">${esc(p.full_name || "")}</b><small class="muted">${esc(d.teams[g?.away_team_id]?.abbreviation || "")} – ${esc(d.teams[g?.home_team_id]?.abbreviation || "")} · ${geTip(g?.game_date)}</small></div>
    ${Object.entries(when).map(([w, l]) => `<div class="pt-when">🔁 ${esc(w)}</div>${l.map(ptRow).join("")}`).join("")}</div>`;
}
function ptRecord(r) {
  const row = (k, l) => { const x = r?.[k]; return x?.n ? `<tr><td>${l}</td><td class="num">${x.n}</td><td class="num"><b>${Math.round(100 * x.repeated / x.n)}%</b></td><td class="num muted">${x.said_pct}%</td><td class="num">${x.lines ? `${x.won} / ${x.lines}` : "–"}</td><td class="num">${x.lines ? `<span class="${x.units > 0 ? "up" : x.units < 0 ? "down" : ""}">${x.units > 0 ? "+" : ""}${(x.units * 10).toFixed(0)} ლარი</span>` : "–"}</td></tr>` : ""; };
  const body = [["all", "ყველა"], ["verdict:both", "ჩვენი რიცხვიც ამ მხარეს იყო"], ["verdict:against", "ჩვენი რიცხვი მეორე მხარეს იყო"], ["verdict:priced", "ხაზში უკვე ჩადებული იყო"], ["kind:mate_out", "თანაგუნდელი აკლდა"], ["kind:two_out", "რამდენიმე აკლდა ერთად"], ["kind:role", "როლი შეეცვალა"], ["few", "ჯერ ცოტა თამაში იყო"]].map(([k, l]) => row(k, l)).join("");
  return `<div class="card mt"><h2>რამდენჯერ გამართლდა</h2>${body ? `<div class="table-wrap"><table><thead><tr><th></th><th class="num">პატერნი</th><th class="num">გამეორდა</th><th class="num">ველოდით</th><th class="num">ხაზს აჯობა</th><th class="num">10-ლარიანი ფსონებით</th></tr></thead><tbody>${body}</tbody></table></div>` : `<p class="muted">პირველი შედეგები დღევანდელი მატჩების შემდეგ გამოჩნდება. ფსონი არ იდება, მხოლოდ ვითვლით.</p>`}</div>`;
}
async function patternsView() {
  const d = await NBA.patterns(), now = Date.now();
  const cards = ptCards(d.rows.filter((r) => { const g = d.games[r.game_id]; return g && !g.is_final && new Date(g.game_date).getTime() > now; }));
  const sec = (k, title, sub, fold) => { const l = cards.filter((c) => c.group === k); if (!l.length) return "";
    const body = `<div class="grid pt-grid">${l.map((c) => ptCard(d, c)).join("")}</div>`;
    return fold ? `<details class="fold card mt" data-pt="${k}" ${ptOpen.has(k) ? "open" : ""}><summary><b>${title}</b> <small class="muted">${l.length} მოთამაშე. ${sub}</small></summary><div class="fbody">${body}</div></details>`
      : `<h2 class="wgh">${title} <small class="muted">${l.length}</small></h2><p class="muted">${sub}</p>${body}`; };
  view.innerHTML = `<div class="head"><div><h1>პატერნები</h1><p class="sub">რა იცვლება მოთამაშისთვის, როცა კონკრეტული თანაგუნდელი არ თამაშობს ან თვითონ სხვა როლში გამოდის. სიგნალი ჩნდება, როცა იგივე სიტუაცია დღეს მეორდება.</p></div></div>
    <div class="card notice">ℹ️ ბუკმეკერმაც იცის, ვინ არ თამაშობს. ამ სეზონის წარსულ მატჩებზე, როცა ჩვენი რიცხვიც პატერნის მხარეს იყო, 738 ხაზიდან 55% მოვიდა, ანუ დაახლოებით ნულზე გავდიოდით. როცა ჩვენი რიცხვი მეორე მხარეს იყო, 928-დან მხოლოდ 45%. ამიტომ პატერნი მიზეზს გვაჩვენებს, მაგრამ მარტო მისით ფსონი არ ღირს.</div>
    ${sec("strong", "დღეს მეორდება, ჩვენი რიცხვიც ეთანხმება", "ვინ არ თამაშობს, უკვე ცნობილია.")}
    ${sec("if", "შეიძლება გამეორდეს", "თანაგუნდელის თამაში ჯერ გაურკვეველია.")}
    ${cards.length ? "" : `<div class="card empty">მომდევნო მატჩებზე პატერნი ჯერ არ ჩანს. სია 15:00-ზე და შემდეგ ყოველ სიახლეზე ახლდება.</div>`}
    ${sec("rest", "დანარჩენი პატერნები", "ხაზი არ არის, უკვე ჩადებულია, ჩვენი რიცხვი არ ეთანხმება ან ჯერ ცოტა თამაშია.", true)}
    ${ptRecord(d.report)}
    <div class="card mt"><h2>რა შევამოწმეთ</h2><p>4 სეზონის 4 448 მატჩზე დავთვალეთ. მართლა მეორდება ის, რაც თანაგუნდელის არყოფნას ან როლის შეცვლას მოჰყვება. თითქმის არ მეორდება, როგორ თამაშობდა კონკრეტულ მეტოქესთან, სახლში თუ გასვლაზე, ზედიზედ მეორე დღეს, დასვენების შემდეგ ან ძალიან კარგი თუ ცუდი მატჩის შემდეგ, ამიტომ ამაზე სიგნალს არ ვიძლევით.</p></div>`;
  view.querySelectorAll("[data-player]").forEach((b) => (b.onclick = () => openPlayer(b.dataset.player)));
  view.querySelectorAll("[data-pt]").forEach((b) => (b.ontoggle = () => (b.open ? ptOpen.add(b.dataset.pt) : ptOpen.delete(b.dataset.pt))));
}
