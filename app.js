"use strict";
const $ = (s, el = document) => el.querySelector(s);
const view = $("#view");
/* Levan reads decimal (European) odds: "-110" -> "1.91", "+150" -> "2.50" (DB keeps the books' American odds) */
const decOdds = (o) => { const s = String(o ?? "").trim().toUpperCase(), v = s === "EVEN" || s === "EV" ? 100 : Number(s);
  return !s ? "" : !isFinite(v) || Math.abs(v) < 100 ? s : (1 + (v > 0 ? v / 100 : 100 / -v)).toFixed(2); };
/* Levan 2026-12-22: brain texts read robotic. Same mechanical fixes as common/plain_ka.py fix_plain(), applied on
   display so old stored texts read plainly too. Only Georgian strings; numbers never change (0.60 next to "შანს" -> 60%). */
const PK_ENDS = "(?:ისკენ|ისთვის|ისა|ის|ზეა|ზეც|ზე|ით|ად|მა|ში|თან|ია|ც|ს|ა)";
const PK_BOOK = { "წიგნებში": "ბუკმეკერებთან", "წიგნების": "ბუკმეკერების", "წიგნები": "ბუკმეკერები", "წიგნში": "ბუკმეკერთან", "წიგნზე": "ბუკმეკერთან", "წიგნის": "ბუკმეკერის", "წიგნი": "ბუკმეკერი" };
const PK_ROLES = { statistician: "სტატისტიკოსი", reporter: "რეპორტიორი", market: "ბაზრის ანალიტიკოსი", skeptic: "სკეპტიკოსი", boss: "ბოსი" };
/* the code's fixed phrases, rewritten as plain reasons (they also follow "ფსონი არ დაიდო, რადგან ...") */
const PK_PHRASES = [
  [/^ფსონი არ არის: (.+?)\.?$/, (m, x) => `ფსონი არ არის, რადგან ${x}.`],
  [/არგუმენტები ერთმანეთს ეწინააღმდეგება, ფსონი არ იდება/g, "მეტის და ნაკლების არგუმენტები ერთმანეთს აბალანსებს"],
  [/ტვინმა უპირატესობა ვერ დაინახა/g, "ტვინის შანსი ბუკმეკერის შანსზე მაღალი არ აღმოჩნდა"],
  [/ბაზრის ხაზი ჯერ არ დევს(?!,)/g, "ბუკმეკერებს ამ მატჩზე ხაზი ჯერ არ დაუდიათ"],
  [/ბაზრის ხაზი ჯერ არ დევს, ფსონზე მერე ვიფიქრებთ/g, "ბუკმეკერებს ამ მატჩზე ხაზი ჯერ არ დაუდიათ, ფსონზე ხაზის გამოჩენის შემდეგ ვიფიქრებთ"],
  [/საიმედოობა დაბალია/g, "ტვინი თავის შეფასებაში საკმარისად დარწმუნებული არ არის"],
  [/გამოტოვების შანსი (\d+%)/g, (m, p) => `დიდი ალბათობით (${p}) ამ მატჩს გამოტოვებს`],
  [/მნიშვნელოვანი არაფერია გასარკვევი/g, "ახალი ამბავი არ არის, არჩევანი უცვლელია"],
  [/გასარკვევი აღარაფერი დარჩა, გადაწყვეტილება უცვლელია/g, "ახალი ამბავი არ არის, არჩევანი უცვლელია"],
  [/ბოლო წუთებში შეიცვალა: /g, "მატჩის წინ შემადგენლობა შეიცვალა: "],
  [/\. ახალი ანალიზი ვეღარ მოესწრო, ფსონი არ არის/g, ". ტვინმა ამის გათვალისწინება მატჩამდე ვეღარ მოასწრო"],
];
const PK_EN = [["over", "მეტ", "მეტი"], ["under", "ნაკლებ", "ნაკლები"]].map(([en, stem, bare]) => [
  new RegExp(`(?<![A-Za-z])${en}-(${PK_ENDS})(?![ა-ჰ])`, "gi"), stem, new RegExp(`(?<![A-Za-z])${en}-(?=[ა-ჰ])`, "gi"),
  new RegExp(`(?<![A-Za-z])${en}(?![A-Za-z\\-])`, "gi"), bare]);
const PK_FG3 = new RegExp(`(?<![A-Za-z])(?:fg3m|3pm)-(${PK_ENDS})(?![ა-ჰ])`, "gi");
const PK_ROLE_RE = Object.entries(PK_ROLES).map(([en, ka]) => [new RegExp(`(?<![A-Za-z])${en}-(ისა|ის|მა|თან|ს)`, "gi"), ka.slice(0, -1)]);
function plainKa(t) {
  if (!/[ა-ჰ]/.test(t)) return t;
  for (const [re, to] of PK_PHRASES) t = t.replace(re, to);
  for (const [r1, stem, r2, r3, bare] of PK_EN) t = t.replace(r1, (m, e) => stem + e).replace(r2, stem + "ის ").replace(r3, bare);
  t = t.replace(/(?<![A-Za-z])skip(?![A-Za-z])/gi, "ფსონის გარეშე")
    .replace(PK_FG3, (m, e) => "სამქულიან" + e)
    .replace(/(?<![A-Za-z])(fg3m|3pm)(?![A-Za-z])/gi, "სამქულიანი");
  for (const [re, ka] of PK_ROLE_RE) t = t.replace(re, (m, e) => ka + e);
  return t.replace(/#(\d{1,2})\/30/g, (m, n) => `30 გუნდიდან ${n === "1" ? "პირველი" : "მე-" + n}`)
    .replace(/ხედვ/g, "გათვლ")
    .replace(/(?<![ა-ჰ])ბლოუაუტ(ი|ის|ზე)(?![ა-ჰ])/g, (m, e) => "დიდი სხვაობით მოგ" + { "ი": "ება", "ის": "ების", "ზე": "ებაზე" }[e])
    .replace(/(?<![ა-ჰ])(წიგნებში|წიგნების|წიგნები|წიგნში|წიგნზე|წიგნის|წიგნი)(?![ა-ჰ])/g, (m, w) => PK_BOOK[w])
    .replace(/(შანს[ა-ჰ]*\s+(?:(?:დაახლოებით|მხოლოდ|არის|მეტზე|ნაკლებზე)\s+)*)0[.,](\d{1,3})(?![\d%])/g,
      (m, pre, d) => `${pre}${d.length <= 2 ? parseInt(d.padEnd(2, "0").slice(0, 2), 10) : Math.round(parseInt(d, 10) / 10)}%`)
    .replace(/\s*(?:->|=>)\s*/g, ", ამიტომ ")
    .replace(/\s*(…|\.\.\.)\s*$/, ".").replace(/\s{2,}/g, " ");
}
/* any text shown (incl. old brain texts): American odds -> decimal, "მინუტი/მინ." -> "წუთი" */
const fixTxt = (t) => t.replace(/(?<![\w.,/:\-])([+-])(\d{3,4})(?!\d|%|[.,]\d)/g, (m, sg, d) => decOdds(sg + d))
  .replace(/მინუტ/g, "წუთ").replace(/(?<![ა-ჰ])მინ\.?(?![ა-ჰ])/g, "წუთი")
  /* Levan 2026-12-18: basketball says "სროლა" (shot attempt), not "დარტყმა"; "ხმაური" (noise) means nothing to him */
  .replace(/დარტყმ/g, "სროლ").replace(/ხმაური/g, "შემთხვევითობა").replace(/ხმაურ/g, "შემთხვევითობ")
  .replace(/ქაღალდის ფსონ/g, "სატესტო ფსონ").replace(/ქაღალდზე/g, "სატესტოდ (ფულის გარეშე)")
  .replace(/^[\s\S]*$/, (x) => plainKa(x));
const esc = (v) => fixTxt(String(v ?? "")).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = (v, d = 1) => (v === null || v === undefined || v === "" ? "–" : Number(v).toFixed(d).replace(/\.0$/, d ? ".0" : ""));
const api = (path) => window.NBA.api(path);

const STAT_KA = { points: "ქულები", rebounds: "მოხსნები", assists: "პასები", blocks: "ბლოკები", fg3m: "სამქულიანები", minutes: "წუთები" };
const LINE_STAT_KA = { ...STAT_KA, steals: "მოპარვები" };
/* other books' lines next to DraftKings: "FanDuel 24.5 · BetMGM 25.5" (odds on hover), highlighted if different */
const altLinesHtml = (alt, main) => (alt && alt.length ? `<span class="altl">${alt.map((x) => `<span title="${esc(x.provider + ": " + oddsTitle(x))}" class="${main != null && Number(x.line) !== Number(main) ? "diff" : ""}">${esc(x.provider)} ${num(x.line)}</span>`).join(" · ")}</span>` : "");
const oddsTitle = (r) => (r.over_odds || r.under_odds ? `მეტი ${decOdds(r.over_odds) || "–"} / ნაკლები ${decOdds(r.under_odds) || "–"}` : "");
const VERDICT = {
  real_change: ["რეალური ცვლილება", "good"], noise: ["შემთხვევითი რყევა", "mute"], unclear: ["გაურკვეველი", "warn"],
};
const STATUS = { new: ["ახალი", "info"], investigating: ["კვლევაშია", "warn"], concluded: ["დასრულებული", "good"], closed: ["დახურული", "mute"] };
const RUN = { ok: "good", warning: "warn", failed: "bad", running: "info" };
const AGENT_KA = { final_check: "ბოლო შემოწმება", brain_chat: "ჩატი", availability: "ტრავმები",
  collector: "შემგროვებელი", game_predict: "ქულების პროგნოზი", integrity: "მონაცემთა აუდიტორი", validator: "ვალიდატორი", signals: "სიგნალები", researcher: "მკვლევარი",
  reporter: "რეპორტიორი", tracker: "დამკვირვებელი", predictor: "პროგნოზისტი", evaluator: "შემფასებელი", odds: "ბაზრის ხაზები", report_numeric: "რიცხვითი ანგარიში", strategies: "სტრატეგიები", orchestrator: "ორკესტრატორი",
};
/* DATES (Levan 2026-12-08): always Georgian time (Asia/Tbilisi), written "09.12 04:30". DB game dates are US dates:
   a US evening game is the NEXT day in Georgia, so a US date is shown via that team's tip-off, never as is. */
const TZ = "Asia/Tbilisi";
const geParts = (d) => Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
  .formatToParts(d).map((p) => [p.type, p.value]));
const geTip = (s) => { if (!s) return "–"; const p = geParts(new Date(s)); return `${p.day}.${p.month} ${p.hour}:${p.minute}`; };
const geDM = (s) => { if (!s) return "–"; const p = geParts(new Date(s)); return `${p.day}.${p.month}`; };
const geHM = (s) => { const p = geParts(new Date(s)); return `${p.hour}:${p.minute}`; };
const dmOf = (d) => `${String(d).slice(8, 10)}.${String(d).slice(5, 7)}`;
const fmtDate = geTip;
/* US slate date -> Georgian date of that night's games (most tip off after midnight here) */
const slateDM = (d) => { const n = new Date(d + "T12:00:00Z"); n.setUTCDate(n.getUTCDate() + 1); return dmOf(n.toISOString()); };
/* a US slate date -> the Georgian night it is played in: "08→09.12 ღამე" */
const fmtDay = (s) => { const n = new Date(s + "T12:00:00Z"); n.setUTCDate(n.getUTCDate() + 1); const a = dmOf(s), b = dmOf(n.toISOString());
  return `${a.slice(3) === b.slice(3) ? a.slice(0, 2) : a}→${b} ღამე`; };
/* any date we show: timestamp -> "dd.mm HH:MM"; a US game date of a player/team -> that game's Georgian tip-off; else dd.mm */
const gameWhen = (d, { player, team, game } = {}) => {
  if (!d && !game) return "–";
  const iso = (game && NBA.tipOfGame(game)) || (d && String(d).includes("T") ? d : null) || (player && NBA.tipOfPlayer(player, d)) || (team && NBA.tipOf(team, d));
  return iso ? geTip(iso) : slateDM(d);   // no game found: that US night = next day in Georgia
};
/* availability: games he played / team's games (Levan 2026-12-04: a 3-game average must not look like a steady role)
   green = plays regularly (80%+ and 6+ games), amber = irregular (50-80%), red = rarely / just back (<50% or <6 games) */
const availCls = (gp, tgp) => { if (gp == null || !tgp) return null; const r = gp / tgp; return gp >= 6 && r >= 0.8 ? "good" : gp >= 6 && r >= 0.5 ? "warn" : "bad"; };
const availTip = { good: "მუდმივად თამაშობს", warn: "არასტაბილურად თამაშობს", bad: "იშვიათად თამაშობს ან ახლა დაბრუნდა" };
const availPill = (gp, tgp) => { const c = availCls(gp, tgp); return c ? `<span class="pill ${c} avail" title="${availTip[c]}: ითამაშა ${gp} / გუნდის ${tgp} თამაში">${gp}/${tgp} თამაში</span>` : ""; };
const fewGames = (n) => (n != null && n < 10 ? ` <small class="few" title="საშუალო ითვლება მხოლოდ ${n} თამაშით">მხოლოდ ${n} თამაში</small>` : "");
const isSteady = (a) => availCls(a.mins?.gp, a.team_gp) === "good";
const sigDate = geDM;
/* the player's team next to his name wherever a bet is listed (Levan 2026-12-28) */
const inTeam = (pid, teamId) => { const a = window.NBA.teamAbbr(pid, teamId); return a ? ` <small class="muted">${esc(a)}</small>` : ""; };
const pill = (txt, cls) => `<span class="pill ${cls}">${esc(txt)}</span>`;
/* recent average compared with the market line */
const vsLine = (avg, line) => {
  if (avg === null || avg === undefined) return "";
  const a = Number(avg), l = Number(line);
  return a > l ? pill("▲ ხაზზე მაღლა", "good") : a < l ? pill("▼ ხაზზე დაბლა", "bad") : pill("ხაზზე", "mute");
};
const teamTag = (t) => t ? `<span class="team">${t.logo_url || t.logo ? `<img src="${esc(t.logo_url || t.logo)}" alt="" loading="lazy">` : ""}${esc(t.abbreviation || t.abbr || "")}</span>` : "";

/* tiny markdown: headings, bullets, bold */
function md(src) {
  const lines = String(src || "").split(/\r?\n/);
  let html = "", inList = false;
  const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  for (const ln of lines) {
    const h = ln.match(/^(#{1,3})\s+(.*)/), li = ln.match(/^\s*[-*]\s+(.*)/);
    if (!li && inList) { html += "</ul>"; inList = false; }
    if (h) html += `<h${h[1].length + 1}>${inline(h[2])}</h${h[1].length + 1}>`;
    else if (li) { if (!inList) { html += "<ul>"; inList = true; } html += `<li>${inline(li[1])}</li>`; }
    else if (ln.trim()) html += `<p>${inline(ln)}</p>`;
  }
  return html + (inList ? "</ul>" : "");
}

/* ---------------- Overview ---------------- */
async function overview() {
  const d = await api("/api/overview");
  const k = d.kpi;
  $("#nav-alerts").textContent = k.alerts_new || ""; $("#nav-watch").textContent = d.watch.active || "";
  $("#updated").textContent = d.last_update ? "ბოლო განახლება: " + fmtDate(d.last_update) : "";
  const kpi = (label, value, hint = "", cls = "") => `<div class="card kpi ${cls}"><div class="label">${label}</div><div class="value">${value}</div><div class="hint">${hint}</div></div>`;
  const st = d.standings;
  view.innerHTML = `
    <div class="head"><div><h1>მიმოხილვა</h1><p class="sub">სეზონის მდგომარეობა და დღევანდელი ანგარიში</p></div></div>
    <div class="grid kpis">
      ${kpi("დასრულებული მატჩები", k.games_final, `${k.validated} შემოწმებული`)}
      ${kpi("დღეს მატჩები", k.today_games, "ET დროით")}
      ${kpi("მოთამაშეები", k.players, `${k.stat_rows.toLocaleString()} სტატ. ხაზი`)}
      ${kpi("სიგნალები კვლევისთვის", k.alerts_new, `${k.alerts_concluded} დასრულებული`, "accent")}
      ${kpi("მონაცემთა პრობლემები", k.open_issues, k.open_issues ? "ნახე სისტემაში" : "ყველაფერი რიგზეა")}
    </div>${integrityBar(d.integrity, d.late)}
    <div class="grid cols-2">
      <div class="card report">${d.report ? `<div class="toolbar" style="justify-content:space-between;margin-bottom:6px">
          <span class="muted">${esc(d.report.report_date)}</span>${pill(d.report.details?.source === "claude" ? "Claude ანგარიში" : "ავტომატური", d.report.details?.source === "claude" ? "info" : "mute")}</div>
          ${md(d.report.summary)}` : `<div class="empty">ანგარიში ჯერ არ არის</div>`}</div>
      <div class="grid" style="align-content:start">
        ${d.watch.active || d.watch.feed.length ? `<div class="card"><div class="toolbar" style="justify-content:space-between"><h2 style="margin:0">👁 ჩემი დაკვირვებები</h2><a class="linkbtn" href="#/watch">${d.watch.active} მონიშნული სიგნალი →</a></div>
          ${d.watch.feed.length ? `<div class="feed mt">${d.watch.feed.map(obsLine).join("")}</div>` : `<p class="muted" style="margin:8px 0 0">ბოლო 3 დღეში საყურადღებო არაფერი მომხდარა.</p>`}</div>` : ""}
        ${injuryCard(d.injuries)}
        <div class="card"><h2>აგენტები</h2><div class="agents">
          ${d.agents.map((a) => `<div class="agent"><div><b>${esc(AGENT_KA[a.agent] || a.agent)}</b><small>${esc(a.message || "")}</small></div>
            <div style="text-align:right">${pill(a.status, RUN[a.status] || "mute")}<br><small class="muted">${fmtDate(a.finished_at || a.started_at)}</small></div></div>`).join("")}
        </div></div>
        <div class="card"><h2>ცხრილი (მოგება–წაგება)</h2><div class="table-wrap" style="max-height:420px"><table>
          <thead><tr><th>#</th><th>გუნდი</th><th class="num">W</th><th class="num">L</th><th class="num">%</th></tr></thead>
          <tbody>${st.map((r, i) => `<tr><td class="muted">${i + 1}</td><td>${teamTag(r)}</td><td class="num">${r.w}</td><td class="num">${r.l}</td><td class="num">${(r.pct * 100).toFixed(0)}</td></tr>`).join("")}</tbody>
        </table></div></div>
      </div>
    </div>`;
  view.querySelectorAll("tr[data-player]").forEach((tr) => (tr.onclick = () => openPlayer(tr.dataset.player)));
}

/* ---------------- Games ---------------- */
async function gamesView(params) {
  const d = await api("/api/games" + (params.date ? `?date=${encodeURIComponent(params.date)}` : ""));
  const i = d.dates.indexOf(d.date);
  const prev = d.dates[i - 1], next = d.dates[i + 1];
  const card = (g) => {
    const final = g.is_final, hw = final && g.home_score > g.away_score, aw = final && g.away_score > g.home_score;
    const row = (t, s, win, lose) => `<div class="row ${lose ? "lose" : ""}"><span class="team"><img src="${esc(t.logo_url)}" alt="" loading="lazy"><span><b>${esc(t.abbreviation)}</b> <span class="muted">${esc(t.display_name)}</span></span></span><span class="score">${s ?? ""}</span></div>`;
    const state = final ? pill("დასრულდა", "mute") + otTag(g.periods) : g.status === "STATUS_IN_PROGRESS" ? pill("მიმდინარე", "bad") : pill(geHM(g.game_date), "info");
    return `<div class="card game ${final ? "click" : ""}" ${final ? `data-game="${esc(g.id)}"` : ""}>
      ${row(g.away, g.away_score, aw, hw)}${row(g.home, g.home_score, hw, aw)}
      <div class="meta"><span>${g.top ? `⭐ ${esc(g.top.name)} (${esc(g.top.team)}) ${g.top.points} ქ.` : "სტუმარი / მასპინძელი"}</span>${state}</div></div>`;
  };
  view.innerHTML = `
    <div class="head"><div><h1>მატჩები</h1><p class="sub">${d.date ? fmtDay(d.date) : ""} · ${d.games.length} მატჩი</p></div>
      <div class="datebar">
        <button class="btn icon" ${prev ? `data-go="${prev}"` : "disabled"}>←</button>
        <input type="date" id="gdate" value="${esc(d.date || "")}" min="${esc(d.dates[0] || "")}" max="${esc(d.dates.at(-1) || "")}">
        <button class="btn icon" ${next ? `data-go="${next}"` : "disabled"}>→</button>
      </div></div>
    ${d.games.length ? `<div class="grid games">${d.games.map(card).join("")}</div>` : `<div class="card empty">ამ დღეს მატჩი არ არის</div>`}`;
  view.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => (location.hash = `#/games?date=${b.dataset.go}`)));
  $("#gdate").onchange = (e) => (location.hash = `#/games?date=${e.target.value}`);
  view.querySelectorAll("[data-game]").forEach((c) => (c.onclick = () => openGame(c.dataset.game)));
}

async function openGame(id) {
  modal(`<div class="loading">იტვირთება…</div>`);
  const d = await api(`/api/game/${id}`);
  const side = (s) => `<div class="card mt"><h2>${teamTag(s.team)}</h2><div class="table-wrap"><table>
    <thead><tr><th>მოთამაშე</th><th class="num">PTS</th><th class="num">MIN</th><th class="num">REB</th><th class="num">AST</th><th class="num">STL</th><th class="num">BLK</th><th class="num">TO</th><th class="num">FG</th><th class="num">3PT</th><th class="num">FT</th><th class="num">+/-</th></tr></thead>
    <tbody>${s.rows.map((r) => r.did_not_play
      ? `<tr class="dnp click" data-player="${esc(r.player_id)}"><td>${esc(r.name)}</td><td colspan="11">DNP${r.dnp_reason ? " – " + esc(r.dnp_reason) : ""}</td></tr>`
      : `<tr class="click" data-player="${esc(r.player_id)}"><td>${r.starter ? "<b>" + esc(r.name) + "</b>" : esc(r.name)}</td><td class="num"><b>${r.points}</b></td><td class="num">${num(r.minutes, 0)}</td><td class="num">${r.rebounds}</td><td class="num">${r.assists}</td><td class="num">${r.steals}</td><td class="num">${r.blocks}</td><td class="num">${r.turnovers}</td><td class="num">${r.fgm}-${r.fga}</td><td class="num">${r.fg3m}-${r.fg3a}</td><td class="num">${r.ftm}-${r.fta}</td><td class="num">${r.plus_minus > 0 ? "+" : ""}${r.plus_minus ?? ""}</td></tr>`).join("")}</tbody></table></div></div>`;
  modal(`<div class="box-head">
      <div class="t"><img src="${esc(d.away.team.logo_url)}" alt=""><div>${esc(d.away.team.abbreviation)}</div></div>
      <div class="s">${d.away.score} – ${d.home.score}</div>
      <div class="t"><img src="${esc(d.home.team.logo_url)}" alt=""><div>${esc(d.home.team.abbreviation)}</div></div></div>
    <p class="sub" style="text-align:center">${fmtDate(d.game.game_date)} ${d.game.validated ? pill("✓ შემოწმებული", "good") : ""}</p>
    ${side(d.away)}${side(d.home)}<p class="muted">სახელი მუქად = სასტარტო შემადგენლობა. დააჭირე მოთამაშეს პროფილისთვის.</p>`);
  $("#modal-body").querySelectorAll("[data-player]").forEach((r) => (r.onclick = () => openPlayer(r.dataset.player)));
}

/* ---------------- Players ---------------- */
const pstate = { q: "", team: "", sort: "points", dir: -1, minGp: 3, watch: false };
let pcache = null;
async function playersView() {
  const d = pcache || (pcache = await api("/api/players"));
  const teams = [...new Set(d.players.map((p) => p.team).filter(Boolean))].sort();
  view.innerHTML = `
    <div class="head"><div><h1>მოთამაშეები</h1><p class="sub">სეზონის საშუალოები თითო თამაშზე</p></div>
      <div class="toolbar">
        <input type="search" id="pq" placeholder="მოძებნე მოთამაშე…" value="${esc(pstate.q)}">
        <select id="pteam"><option value="">ყველა გუნდი</option>${teams.map((t) => `<option ${t === pstate.team ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>
        <select id="pgp">${[1, 3, 5, 8].map((n) => `<option value="${n}" ${n === pstate.minGp ? "selected" : ""}>≥${n} თამაში</option>`).join("")}</select>
        <button class="chip ${pstate.watch ? "on" : ""}" id="pwatch">★ ჩემი სია</button>
      </div></div>
    <div class="card"><div class="table-wrap" id="ptable"></div></div>`;
  const cols = [["name", "მოთამაშე"], ["team", "გუნდი"], ["gp", "GP", 1], ["points", "PTS", 1], ["minutes", "MIN", 1], ["rebounds", "REB", 1], ["assists", "AST", 1],
    ["steals", "STL", 1], ["blocks", "BLK", 1], ["fg3m", "3PM", 1], ["fg_pct", "FG%", 1], ["fg3_pct", "3P%", 1], ["ft_pct", "FT%", 1]];
  const render = () => {
    const q = pstate.q.toLowerCase();
    let rows = d.players.filter((p) => p.gp >= pstate.minGp && (!pstate.team || p.team === pstate.team) && (!q || (p.name || "").toLowerCase().includes(q)) && (!pstate.watch || p.watch));
    rows.sort((a, b) => { const x = a[pstate.sort], y = b[pstate.sort]; return (typeof x === "string" ? String(x).localeCompare(y) : (x ?? -1) - (y ?? -1)) * pstate.dir; });
    $("#ptable").innerHTML = rows.length ? `<table><thead><tr><th></th>${cols.map(([k, l, n]) => `<th class="sort ${n ? "num" : ""} ${pstate.sort === k ? "sorted" : ""}" data-k="${k}">${l}${pstate.sort === k ? (pstate.dir < 0 ? " ↓" : " ↑") : ""}</th>`).join("")}</tr></thead>
      <tbody>${rows.slice(0, 300).map((p) => `<tr class="click" data-player="${esc(p.id)}"><td><button class="star ${p.watch ? "on" : ""}" data-star="${esc(p.id)}" title="ჩემს სიაში">★</button></td>
        <td><div class="who"><img class="avatar" src="${esc(p.headshot || "")}" alt="" loading="lazy" onerror="this.style.visibility='hidden'"><div><b>${esc(p.name)}</b><small>${esc(p.pos || "")}</small></div></div></td>
        <td>${esc(p.team || "")}</td>${cols.slice(2).map(([k]) => `<td class="num">${k === "gp" ? p.gp : num(p[k])}</td>`).join("")}</tr>`).join("")}</tbody></table>`
      : `<div class="empty">ვერაფერი მოიძებნა</div>`;
    $("#ptable").querySelectorAll("th.sort").forEach((th) => (th.onclick = () => { const k = th.dataset.k; pstate.dir = pstate.sort === k ? -pstate.dir : (k === "name" || k === "team" ? 1 : -1); pstate.sort = k; render(); }));
    $("#ptable").querySelectorAll("tr[data-player]").forEach((tr) => (tr.onclick = (e) => { if (!e.target.closest(".star")) openPlayer(tr.dataset.player); }));
    $("#ptable").querySelectorAll("[data-star]").forEach((b) => (b.onclick = async () => { const p = d.players.find((x) => x.id === b.dataset.star); if (await toggleWatch(p.id, !p.watch)) { p.watch = !p.watch; render(); } }));
  };
  $("#pq").oninput = (e) => { pstate.q = e.target.value; render(); };
  $("#pteam").onchange = (e) => { pstate.team = e.target.value; render(); };
  $("#pgp").onchange = (e) => { pstate.minGp = +e.target.value; render(); };
  $("#pwatch").onclick = (e) => { pstate.watch = !pstate.watch; e.target.classList.toggle("on", pstate.watch); render(); };
  render();
}

async function toggleWatch(id, active) {
  if (!(await requireAuth())) return false;
  try { await window.NBA.setWatch(id, active); } catch (e) { toast("შეცდომა: " + e.message); return false; }
  pcache = null;
  toast(active ? "★ დაემატა ჩემს სიაში" : "ამოიშალა სიიდან");
  return true;
}

/* overtime marker: periods 5 -> "OT", 6 -> "2OT" ... (empty for regulation / unknown) */
function otText(periods) { const n = Number(periods) - 4; return n > 0 ? (n === 1 ? "OT" : `${n}OT`) : ""; }
function otTag(periods) {
  const t = otText(periods);
  return t ? ` <small class="ot" title="ოვერტაიმი: ${Number(periods) - 4} დამატებითი პერიოდი (5-5 წუთი), ამიტომ ციფრები შეიძლება გაბერილი იყოს">${t}</small>` : "";
}

function barChart(log, key, avg) {
  // showMin: under each bar, also show the minutes played in that game (not needed on the minutes chart itself)
  const showMin = key !== "minutes";
  const W = 760, H = showMin ? 180 : 170, P = 22, PB = showMin ? 32 : 22, n = log.length;
  if (!n) return "";
  const max = Math.max(1, ...log.map((r) => Number(r[key]) || 0), avg || 0);
  const bw = Math.min(42, (W - P * 2) / n - 6);
  const x = (i) => P + i * ((W - P * 2) / n) + 3;
  const y = (v) => H - PB - (v / max) * (H - P - PB);
  const mins = (r) => (r.did_not_play || r.minutes == null ? "" : `${Math.round(Number(r.minutes))}min`);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="height:${H}px">
    ${log.map((r, i) => { const v = r.did_not_play ? 0 : Number(r[key]) || 0, m = mins(r), ot = otText(r.periods); return `<rect class="bar ${r.did_not_play ? "dnp" : ""}" x="${x(i)}" y="${y(v)}" width="${bw}" height="${H - PB - y(v)}" rx="4"><title>${esc(geTip(r.tip))} vs ${esc(r.opp)}: ${v}${m ? " · " + m : ""}${ot ? " · " + ot : ""}</title></rect>
      <text x="${x(i) + bw / 2}" y="${y(v) - 4}" text-anchor="middle">${r.did_not_play ? "" : v}</text>
      ${ot ? `<text class="ot" x="${x(i) + bw / 2}" y="${Math.max(8, y(v) - 15)}" text-anchor="middle"><title>ოვერტაიმი</title>${ot}</text>` : ""}
      <text x="${x(i) + bw / 2}" y="${H - PB + 13}" text-anchor="middle">${esc(r.opp || "")}</text>
      ${showMin ? `<text class="min" x="${x(i) + bw / 2}" y="${H - 7}" text-anchor="middle">${r.did_not_play ? "DNP" : m}</text>` : ""}`; }).join("")}
    ${avg ? `<line class="avg" x1="${P}" x2="${W - P}" y1="${y(avg)}" y2="${y(avg)}"/>` : ""}
  </svg>`;
}

async function openPlayer(id) {
  modal(`<div class="loading">იტვირთება…</div>`);
  const d = await api(`/api/player/${id}`);
  const p = d.player, a = d.avg || {};
  let key = "points";
  const drawChart = () => { $("#pchart").innerHTML = barChart(d.log, key, a[key]); };
  modal(`<div class="prof"><img class="avatar lg" src="${esc(p.headshot_url || "")}" alt="" onerror="this.style.visibility='hidden'">
      <div><h1>${esc(p.full_name)} <button class="star ${d.watch ? "on" : ""}" id="pstar" title="ჩემს სიაში">★</button></h1>
      <div class="muted">${teamTag(p.team)} · ${esc(p.position || "")} ${p.jersey ? "· #" + esc(p.jersey) : ""}</div>
      ${d.avail ? `<div class="mt">${missPill(d.avail)} <span class="muted">${esc(AVAIL_KA[d.avail.category] || "")}, ${esc(geTip(d.avail.game_date))}</span></div>` : ""}
      ${d.avail?.reason ? `<div class="mt"><span class="muted">${esc(d.avail.reason)}</span></div>` : ""}</div></div>
    <div class="statline">${[["თამაში", d.team_gp ? `<span class="${"av-" + (availCls(a.gp ?? 0, d.team_gp) || "")}" title="${esc(availTip[availCls(a.gp ?? 0, d.team_gp)] || "")}">${a.gp ?? 0}/${d.team_gp}</span>` : a.gp], ["PTS", num(a.points)], ["MIN", num(a.minutes)], ["REB", num(a.rebounds)], ["AST", num(a.assists)], ["STL", num(a.steals)], ["BLK", num(a.blocks)], ["3PM", num(a.fg3m)], ["FG%", num(a.fg_pct)], ["3P%", num(a.fg3_pct)]]
      .map(([l, v]) => `<div><b>${v ?? "–"}</b><small>${l}</small></div>`).join("")}</div>
    ${d.lines.length ? `<h2>ბაზრის ხაზები <small class="muted" style="font-weight:400">${esc(d.lines[0].provider)} · ${esc(gameWhen(d.lines[0].game_date, { team: d.player.team_id }))}</small></h2><div class="table-wrap mb"><table>
      <thead><tr><th>სტატისტიკა</th><th class="num">ხაზი</th><th class="num">ბოლო 5-ის საშუალო</th><th class="num">სეზონის საშუალო</th><th></th></tr></thead>
      <tbody>${d.lines.map((r) => `<tr><td>${esc(LINE_STAT_KA[r.stat] || r.stat)}</td><td class="num" title="${esc(oddsTitle(r))}"><b>${num(r.line)}</b>${r.alt?.length ? `<br>${altLinesHtml(r.alt, r.line)}` : ""}</td><td class="num">${num(r.last5)}</td><td class="num">${num(r.season)}</td><td>${vsLine(r.last5, r.line)}</td></tr>`).join("")}</tbody></table></div>` : ""}
    <div id="pcross"></div>
    <div class="toolbar" style="justify-content:space-between"><h2 style="margin:0">ფორმა თამაშების მიხედვით</h2>
      <div class="chips" id="pkeys">${Object.entries(STAT_KA).map(([k, l]) => `<button class="chip ${k === key ? "on" : ""}" data-k="${k}">${l}</button>`).join("")}</div></div>
    <div id="pchart" class="mt"></div><p class="muted" style="margin:4px 0 0">წყვეტილი ხაზი = სეზონის საშუალო</p>
    ${d.alerts.length ? `<h2 class="mt">სიგნალები</h2>${d.alerts.map(alertCard).join("")}` : ""}
    <h2 class="mt">თამაშების ჟურნალი</h2><div class="table-wrap"><table>
      <thead><tr><th>თარიღი</th><th>მეტოქე</th><th>შედეგი</th><th class="num">PTS</th><th class="num">MIN</th><th class="num">REB</th><th class="num">AST</th><th class="num">BLK</th><th class="num">FG</th><th class="num">3PT</th><th class="num">+/-</th></tr></thead>
      <tbody>${[...d.log].reverse().map((r) => `<tr class="${r.did_not_play ? "dnp" : ""}"><td>${esc(geTip(r.tip))}</td><td>${r.home ? "" : "@ "}${esc(r.opp)}</td><td>${r.result ? pill(r.result + " " + r.score, r.result === "W" ? "good" : "bad") : ""}${otTag(r.periods)}</td>
        ${r.did_not_play ? `<td colspan="8" class="muted">DNP ${esc(r.dnp_reason || "")}</td>` : `<td class="num"><b>${r.points}</b></td><td class="num">${num(r.minutes, 0)}</td><td class="num">${r.rebounds}</td><td class="num">${r.assists}</td><td class="num">${r.blocks}</td><td class="num">${r.fgm}-${r.fga}</td><td class="num">${r.fg3m}-${r.fg3a}</td><td class="num">${r.plus_minus > 0 ? "+" : ""}${r.plus_minus ?? ""}</td>`}</tr>`).join("")}</tbody></table></div>`);
  drawChart();
  $("#pkeys").querySelectorAll("[data-k]").forEach((b) => (b.onclick = () => { key = b.dataset.k; $("#pkeys").querySelectorAll(".chip").forEach((c) => c.classList.toggle("on", c === b)); drawChart(); }));
  $("#pstar").onclick = async (e) => { if (await toggleWatch(p.id, !d.watch)) { d.watch = !d.watch; e.target.classList.toggle("on", d.watch); } };
  bindAlertActions($("#modal-body"), () => openPlayer(id));
  const slot = $("#pcross");  // a slow or failed read must not hold the window
  window.NBA.crossViews(id).then((x) => { slot.innerHTML = crossHtml(x); }).catch((e) => console.warn("crossViews", e));
}

/* 🔗 every section's view of his next game, side by side (Levan 2026-12-28); data: crossViews() in data.js */
const arrow = (d) => (d > 0 ? `<b class="up">▲ მეტი</b>` : d < 0 ? `<b class="down">▼ ნაკლები</b>` : "");
function crossHtml(x) {
  if (!x?.rows.length) return "";
  const dash = `<span class="muted">–</span>`, other = (l, r) => (l != null && r.line != null && +l !== r.line ? ` <small class="muted">ხაზი ${num(l)}</small>` : "");
  const brain = (r) => { const b = r.brain; if (!b) return dash;
    const st = STAGE_KA[b.state]; return `${b.side ? arrow(b.side) : `<span class="muted">არცერთი მხარე</span>`}${other(b.line, r)}${b.prob != null ? ` <small class="muted">შანსი ${Math.round(b.prob * 100)}%</small>` : ""}${st ? `<br>${pill(st[0], st[1])}` : ""}`; };
  const tests = (r) => (r.tests.length ? r.tests.map((s) => `<div>${esc(STRAT[s.strategy]?.[0] || s.strategy)}: ${arrow(s.side)}${other(s.line, r)}</div>`).join("") : dash);
  const row = (r) => `<tr><td><b>${esc(LINE_STAT_KA[r.stat] || STAT_KA[r.stat] || r.stat)}</b>${r.split ? `<br><span class="pill warn" title="განყოფილებები სხვადასხვა მხარეს ირჩევს">აზრი იყოფა</span>` : ""}</td>
    <td class="num">${r.line == null ? dash : `<b>${num(r.line)}</b>`}</td>
    <td class="num">${r.pred ? `<b>${num(r.pred.value)}</b>${r.pred.side ? `<br>${arrow(r.pred.side)}` : ""}` : dash}</td><td>${brain(r)}</td><td>${tests(r)}</td><td>${r.ciq ? `${arrow(r.ciq.side)}${other(r.ciq.line, r)}` : dash}</td></tr>`;
  const lu = x.rows.map((r) => r.pred).find((q) => q?.lineup), s = x.score;
  return `<h2>რას ამბობს თითოეული განყოფილება <small class="muted" style="font-weight:400">${esc(geTip(x.tip))}</small></h2>
    ${s ? `<p class="muted" style="margin:4px 0">ქულების პროგნოზი: <b>${esc(s.away)} ${num(s.our_away_pts, 0)} : ${num(s.our_home_pts, 0)} ${esc(s.home)}</b></p>` : ""}
    ${lu ? `<p class="muted" style="margin:4px 0">დადასტურებული შემადგენლობით ${lu.starts ? "სასტარტოშია" : "სკამიდან იწყებს"}, ამიტომ მოსალოდნელი წუთები ${lu.lineup > 0 ? "გაიზარდა" : "შემცირდა"} ${num(Math.abs(lu.lineup))}-ით.</p>` : ""}
    <div class="table-wrap"><table class="cross"><thead><tr><th>სტატისტიკა</th><th class="num">ხაზი</th><th class="num">პროგნოზი</th><th>ტვინი</th><th>სტრატეგიები</th><th>CourtIQ</th></tr></thead><tbody>${x.rows.map(row).join("")}</tbody></table></div>
    <p class="muted small mb">მხოლოდ შესადარებლად. გასულ თამაშებზე რამდენიმე განყოფილების თანხვედრა მოგების შანსს არ ზრდიდა.</p>`;
}

/* ---------------- "საინტერესო" block (predictions + market lines pages, Levan 2026-12-06) ----------------
   one small table per stat (points first), best 5 shown, the rest behind "+N მეტი" */
const PICK_STATS = ["points", "rebounds", "assists", "fg3m", "blocks", "steals"];
const sgn = (v, d = 1) => (v > 0 ? "+" : "") + num(v, d);
function pickReason(r, p) {
  if (r.k === "model") return `<span class="pill ${r.dir > 0 ? "good" : "bad"}" title="მოდელის მოლოდინი ${num(p.pred?.predicted)} · ხაზი ${num(p.line)}">🤖 მოდელი ${sgn(r.d)}</span>`;
  if (r.k === "form") return `<span class="pill ${r.dir > 0 ? "good" : "bad"}" title="ბოლო 5 თამაშის საშუალო ${num(p.avg5)} · ხაზი ${num(p.line)}">🔥 ფორმა ${sgn(r.d)}</span>`;
  if (r.k === "books") return `<span class="pill warn" title="ბუკმეიკერები განსხვავდება: ${esc(r.low.join(", "))} ${num(r.lo)} · ${esc(r.high.join(", "))} ${num(r.hi)}">📚 ${num(r.lo)}–${num(r.hi)}</span>`;
  if (r.k === "signal") return `<a class="pill ${r.dir > 0 ? "good" : "bad"}" href="#/alerts" title="აქტიური სიგნალი (ბოლო 3): საშუალო ${num(r.from)} → ბოლო 3 ${num(r.to)}">${r.dir > 0 ? "📈" : "📉"} სიგნალი ${num(r.from)}→${num(r.to)}</a>`;
  return "";
}
function pickRow(p, teams, showModel) {
  const tm = teams[p.team_id], g = p.game;
  const opp = g && tm ? (g.home_team_id === p.team_id ? `vs ${teams[g.away_team_id]?.abbreviation || ""}` : `@ ${teams[g.home_team_id]?.abbreviation || ""}`) : "";
  const side = p.dir > 0 ? pill("▲ მეტი", "good") : p.dir < 0 ? pill("▼ ნაკლები", "bad") : `<span class="pill mute" title="მიზეზები სხვადასხვა მხარეს მიუთითებს ან მხოლოდ ბუკმეიკერები განსხვავდება">?</span>`;
  const l5 = p.games5.length ? p.games5.map((x) => `${num(x.v, 0)} <small class="minl">${x.min}min</small>`).join(" · ") : "–";
  const act = p.actual != null && p.line != null ? (() => { const hit = p.dir ? Math.sign(+p.actual - p.line) === p.dir : null;
    return `<span class="pill ${hit == null ? "mute" : hit ? "good" : "bad"}" title="ფაქტი მატჩის შემდეგ${hit == null ? "" : hit ? ": მხარე გამართლდა" : ": მხარე არ გამართლდა"}">${num(p.actual, 0)}</span>`; })() : "";
  return `<tr class="click" data-player="${esc(p.id)}">
    <td><b>${esc(p.name || "")}</b>${p.watch ? ' <span title="ჩემს სიაშია">★</span>' : ""}${p.injury ? " " + `<span class="pill warn" title="${esc(p.injury.short_comment || "")}">🩹 ${esc(p.injury.status)}</span>` : ""}
      <br><small class="muted">${esc(tm?.abbreviation || "")} ${esc(opp)}${g && !g.is_final ? " · " + geTip(g.game_date) : ""}</small></td>
    <td class="num"><b>${num(p.line)}</b>${p.alt?.length ? `<br>${altLinesHtml(p.alt, p.x_main)}` : ""}</td>
    ${showModel ? `<td class="num">${p.pred?.predicted != null ? `<b>${num(p.pred.predicted)}</b>` : "–"}</td>` : ""}
    <td class="l5">${l5}${p.avg5 != null ? `<br><small class="muted">საშ. ${num(p.avg5)}</small>` : ""}</td>
    <td class="why">${p.reasons.map((r) => pickReason(r, p)).join(" ")}${p.agree ? ' <span class="pill info" title="რამდენიმე მიზეზი ერთ მხარეს მიუთითებს">✔ ერთ მხარეს</span>' : ""}</td>
    <td>${side}${act ? `<br>${act}` : ""}</td></tr>`;
}
function picksBlock(picks, teams, { showModel = true, note = "" } = {}) {
  if (!picks?.length) return `<div class="card picks"><h2>⭐ საინტერესო</h2><p class="muted">ამ დღისთვის გამორჩეული არაფერია: მოდელი, ფორმა და ბუკმეიკერები ხაზთან ახლოსაა.</p></div>`;
  const by = {};
  for (const p of picks) (by[p.stat] ||= []).push({ ...p, x_main: p.line });
  const sec = (stat) => { const rows = by[stat]; if (!rows?.length) return "";
    const head = `<thead><tr><th>მოთამაშე</th><th class="num">ხაზი</th>${showModel ? `<th class="num">მოდელი</th>` : ""}<th>ბოლო 5</th><th>რატომ</th><th>მხარე</th></tr></thead>`;
    return `<div class="pick-sec"><h3>${esc(LINE_STAT_KA[stat] || stat)} <small class="muted">${rows.length}</small></h3><div class="table-wrap"><table class="picks-t">${head}
      <tbody>${rows.slice(0, 5).map((p) => pickRow(p, teams, showModel)).join("")}</tbody>
      ${rows.length > 5 ? `<tbody class="more" hidden>${rows.slice(5).map((p) => pickRow(p, teams, showModel)).join("")}</tbody>` : ""}</table></div>
      ${rows.length > 5 ? `<button class="linkbtn more-btn">+${rows.length - 5} მეტი</button>` : ""}</div>`; };
  return `<div class="card picks"><h2>⭐ საინტერესო <small class="muted" style="font-weight:400">${picks.length}</small></h2>
    <p class="muted small">${note}🤖 მოდელი / 🔥 ბოლო 5-ის ფორმა ხაზიდან შორსაა · 📚 ბუკმეიკერების ხაზები განსხვავდება · 📈📉 აქტიური სიგნალი · ✔ რამდენიმე მიზეზი ერთ მხარეს. მიმდინარე სიგნალები და ტრავმები მხოლოდ მომავალ მატჩებზე გამოიყენება. მხოლოდ ინფორმაციისთვის.</p>
    ${PICK_STATS.map(sec).join("")}</div>`;
}
function bindPicks(root) {
  root.querySelectorAll(".pick-sec .more-btn").forEach((b) => (b.onclick = () => {
    const t = b.closest(".pick-sec").querySelector("tbody.more"); t.hidden = !t.hidden;
    b.textContent = t.hidden ? `+${t.rows.length} მეტი` : "ნაკლების ჩვენება"; }));
}

/* ---------------- Predictions ---------------- */
async function predictionsView(params) {
  const d = await api("/api/predictions" + (params.date ? `?date=${encodeURIComponent(params.date)}` : ""));
  const live = Object.keys(d.accuracy.live).length > 0;
  const acc = live ? d.accuracy.live : d.accuracy.backtest;
  const i = d.dates.indexOf(d.date), prev = d.dates[i - 1], next = d.dates[i + 1];
  const keys = [["points", "PTS"], ["minutes", "MIN"], ["rebounds", "REB"], ["assists", "AST"], ["fg3m", "3PM"]];
  const accCard = (k, l) => { const a = acc[k]; if (!a) return ""; const better = a.improvement_pct > 0;
    return `<div class="card kpi"><div class="label">${STAT_KA[k] || l}</div><div class="value">±${num(a.mae, 2)}</div>
      <div class="hint">საშუალოსთან ±${num(a.naive_mae, 2)} · <span class="pill ${better ? "good" : "bad"}">${a.improvement_pct > 0 ? "+" : ""}${num(a.improvement_pct)}%</span></div>
      <div class="hint">დიაპაზონში: ${num(a.in_range_pct, 0)}% · n=${a.n}</div></div>`; };
  const cell = (st) => { if (!st) return `<td class="num muted">–</td>`;
    const act = st.actual !== null && st.actual !== undefined;
    const m = st.market, diff = m ? Number(st.predicted) - Number(m.line) : null;
    const lineTxt = m ? `<br><small class="pline ${Math.abs(diff) < 0.5 ? "muted" : diff > 0 ? "up" : "down"}" title="${esc(`${m.provider} ხაზი ${num(m.line)} · ${oddsTitle(m)} · მოდელი ${diff > 0 ? "+" : ""}${num(diff, 1)}`)}">ხაზი ${num(m.line)} ${Math.abs(diff) < 0.5 ? "≈" : diff > 0 ? "▲" : "▼"}</small>` : "";
    return `<td class="num" title="დიაპაზონი ${num(st.low)}–${num(st.high)} · სეზონის საშუალო ${num(st.naive)}"><b>${num(st.predicted)}</b>${lineTxt}
      ${act ? `<br><span class="pill ${st.in_range ? "good" : "bad"}">${num(st.actual, 0)}</span>` : `<br><small class="muted">${num(st.low, 0)}–${num(st.high, 0)}</small>`}</td>`; };
  const game = (G, idx) => { const g = G.game, final = g.is_final;
    const team = (tid) => G.players.filter((p) => p.team_id === tid);
    const tbl = (t, rows) => `<h2 class="mt">${teamTag(t)}</h2><div class="table-wrap"><table>
      <thead><tr><th>მოთამაშე</th>${keys.map(([, l]) => `<th class="num">${l}</th>`).join("")}</tr></thead>
      <tbody>${rows.map((p) => `<tr class="click" data-player="${esc(p.id)}"><td><b>${esc(p.name)}</b>${p.avail ? " " + missPill(p.avail) : p.injury && p.started ? " " + pill("🩹 " + p.injury, "warn") : ""}</td>${keys.map(([k]) => cell(p.stats[k])).join("")}</tr>`).join("")}</tbody></table></div>`;
    return `<details class="card mt" ${final && idx > 1 ? "" : "open"}><summary style="cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:10px">
        <span class="team">${teamTag(G.away)} <span class="muted">@</span> ${teamTag(G.home)}</span>
        <span>${final ? pill(`${g.away_score}–${g.home_score} დასრულდა`, "mute") : pill(geHM(g.game_date), "info")}</span></summary>
      ${tbl(G.away, team(g.away_team_id))}${tbl(G.home, team(g.home_team_id))}</details>`; };
  view.innerHTML = `
    <div class="head"><div><h1>პროგნოზები</h1><p class="sub" title="მოსალოდნელი წუთები × წუთში შედეგი × მეტოქის დაცვა × თამაშის ტემპი. წუთებს მოდელი სეზონის თამაშებიდან სწავლობს და ითვალისწინებს, ვინ აკლია ან ბრუნდება. ქულებს 2-ქულიანი, 3-ქულიანი და საჯარიმო სროლებიდან ითვლის. ეს წესი 2026 წლის 25 დეკემბრიდან მოქმედებს.">მოდელი: წუთები, სროლები, მეტოქე და ვინ აკლია · ${d.date ? fmtDay(d.date) : ""} · ${d.games.length} მატჩი</p></div>
      <div class="datebar"><button class="btn icon" ${prev ? `data-go="${prev}"` : "disabled"}>←</button>
        <select id="pdate">${d.dates.map((x) => `<option ${x === d.date ? "selected" : ""}>${x}</option>`).join("")}</select>
        <button class="btn icon" ${next ? `data-go="${next}"` : "disabled"}>→</button></div></div>
    <div class="card legend">
      <b>როგორ წავიკითხოთ:</b> თითო უჯრაში <b>მსხვილი</b> = მოდელის მოლოდინი ამ მატჩისთვის ·
      <span class="up">ხაზი 19.5 ▲</span> / <span class="down">▼</span> = ბაზრის (DraftKings) ხაზი და მოდელი მასზე მაღლა თუ დაბლა ფიქრობს (≈ = ნახევარ ქულაზე ნაკლები სხვაობა) ·
      <span class="muted">13–24</span> = დიაპაზონი, სადაც შედეგი ~3 მატჩიდან 2-ში უნდა მოხვდეს · მატჩის შემდეგ ჩნდება ფაქტი: <span class="pill good">21</span> დიაპაზონში მოხვდა, <span class="pill bad">30</span> ვერ მოხვდა.
      მაუსი უჯრაზე = სეზონის საშუალო და კოეფიციენტები. სახელზე დაჭერა = მოთამაშის პროფილი.
      ${acc.points ? `<div class="honest">⚠️ <b>გულწრფელად:</b> baseline_v1 ჯერ თითქმის ისეთივე ზუსტია, როგორც უბრალოდ სეზონის საშუალო (ქულები ±${num(acc.points.mae, 1)} vs ±${num(acc.points.naive_mae, 1)}, ${acc.points.improvement_pct > 0 ? "+" : ""}${num(acc.points.improvement_pct)}%). ორიენტირად გამოიყენე, არა ფსონის მიზეზად. ფსონების ცალკე მოდელი „სტრატეგიების“ გვერდზეა.</div>` : ""}
    </div>
    ${d.date !== d.today ? `<div class="card notice">ℹ️ ამაღამინდელი (${esc(fmtDay(d.today))}) პროგნოზები ჯერ არ არის. ისინი ყოველდღე <b>15:00-ზე</b> ავტომატური გაშვების შემდეგ ჩნდება. ქვემოთ ბოლო ხელმისაწვდომი ღამეა (${esc(fmtDay(d.date))}).</div>` : ""}
    ${d.games.length ? `${picksBlock(d.picks, d.teams)}
      <details class="card mt fulltbl"><summary>📋 სრული ცხრილი <small class="muted">${d.games.length} მატჩი · ${d.games.reduce((n, G) => n + G.players.length, 0)} მოთამაშე</small></summary>${d.games.map(game).join("")}</details>`
      : `<div class="card empty">პროგნოზები ჯერ არ არის. ისინი ყოველდღე 15:00-ზე (თბილისის დროით) ჩნდება.</div>`}
    <h2 class="mt" style="margin-top:28px">სიზუსტე ${live ? "(რეალური პროგნოზები)" : "(backtest: წარსული მატჩები, მხოლოდ მანამდე არსებული მონაცემით)"}</h2>
    <div class="grid kpis">${keys.map(([k, l]) => accCard(k, l)).join("")}</div>
    <p class="muted" style="margin-top:4px">±ცდომილება = საშუალოდ რამდენით სცდება. „საშუალოსთან“ = თუ უბრალოდ სეზონის საშუალოს ვიტყოდით. მწვანე % = მოდელი ჯობია. ცხრილში: მსხვილი = პროგნოზი, შემდეგ ბაზრის ხაზი, ქვემოთ დიაპაზონი ან ფაქტი (მწვანე = დიაპაზონში მოხვდა).</p>`;
  view.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => (location.hash = `#/predictions?date=${b.dataset.go}`)));
  $("#pdate").onchange = (e) => (location.hash = `#/predictions?date=${e.target.value}`);
  view.querySelectorAll("tr[data-player]").forEach((tr) => (tr.onclick = () => openPlayer(tr.dataset.player)));
  bindPicks(view);
}

/* ---------------- Market lines ---------------- */
async function linesView(params) {
  const d = await api("/api/lines" + (params.date ? `?date=${encodeURIComponent(params.date)}` : ""));
  const cell = (st) => (st ? `<td class="num" title="${esc(oddsTitle(st))}"><b>${num(st.line)}</b>${st.alt?.length ? `<br>${altLinesHtml(st.alt, st.line)}` : ""}${st.last5 != null ? `<br><small class="${Number(st.last5) > Number(st.line) ? "up" : Number(st.last5) < Number(st.line) ? "down" : "muted"}">${num(st.last5)}</small>` : ""}</td>` : `<td class="num muted">–</td>`);
  const table = (rows) => `<div class="table-wrap"><table><thead><tr><th>მოთამაშე</th>${d.stats.map((s) => `<th class="num">${esc(LINE_STAT_KA[s] || s)}</th>`).join("")}</tr></thead>
    <tbody>${rows.map((p) => `<tr ${p.id ? `class="click" data-player="${esc(p.id)}"` : ""}><td><b>${esc(p.name)}</b></td>${d.stats.map((s) => cell(p.stats[s])).join("")}</tr>`).join("")}</tbody></table></div>`;
  const game = (G) => {
    if (!G.game) return `<div class="card mt"><h2>სხვა</h2>${table(G.players)}</div>`;
    const g = G.game, of = (tid) => G.players.filter((p) => p.team_id === tid), rest = G.players.filter((p) => p.team_id !== g.away_team_id && p.team_id !== g.home_team_id);
    return `<div class="card mt"><div class="toolbar" style="justify-content:space-between"><span class="team">${teamTag(G.away)} <span class="muted">@</span> ${teamTag(G.home)}</span>${pill(geHM(g.game_date), "info")}</div>
      <h2 class="mt">${teamTag(G.away)}</h2>${table(of(g.away_team_id))}<h2 class="mt">${teamTag(G.home)}</h2>${table(of(g.home_team_id))}${rest.length ? `<h2 class="mt">სხვა</h2>${table(rest)}` : ""}</div>`;
  };
  view.innerHTML = `
    <div class="head"><div><h1>ბაზრის ხაზები</h1><p class="sub">${d.date ? `${fmtDay(d.date)} · ${d.games.length} მატჩი · ${esc(d.providers.join(", "))}` : "მომავალი მატჩები"}</p></div>
      ${d.dates.length > 1 ? `<div class="datebar"><select id="ldate">${d.dates.map((x) => `<option ${x === d.date ? "selected" : ""}>${x}</option>`).join("")}</select></div>` : ""}</div>
    ${d.games.length ? `${d.date !== d.today ? `<div class="card notice">ℹ️ დღევანდელი (${esc(d.today)}, აშშ დროით) ხაზები არ არის. ქვემოთ უახლოესი დღეა.</div>` : ""}${picksBlock(d.picks, d.teams)}
      <details class="card mt fulltbl"><summary>📋 სრული ცხრილი <small class="muted">${d.games.length} მატჩი · ${d.games.reduce((n, G) => n + G.players.length, 0)} მოთამაშე</small></summary>${d.games.map(game).join("")}</details>
      <p class="muted" style="margin-top:10px">მსხვილი = ბაზრის ხაზი, ქვემოთ = მატჩამდე ბოლო 5 თამაშის საშუალო (მწვანე = ხაზზე მაღლა, წითელი = დაბლა). მხოლოდ ინფორმაციისთვის. განახლდა: ${fmtDate(d.fetched)}</p>`
      : `<div class="card empty">ხაზები ჯერ არ არის. ისინი ყოველდღე 15:00-ზე (თბილისის დროით) ჩნდება.</div>`}`;
  const sel = $("#ldate"); if (sel) sel.onchange = (e) => (location.hash = `#/lines?date=${e.target.value}`);
  view.querySelectorAll("tr[data-player]").forEach((tr) => (tr.onclick = () => openPlayer(tr.dataset.player)));
  bindPicks(view);
}

/* ---------------- Alerts ---------------- */
// why a player missed a game (box-score DNP reason or injury report): short Georgian label
const BODY_KA = { knee: "მუხლი", ankle: "კოჭი", calf: "წვივი", back: "ზურგი", foot: "ტერფი", hamstring: "ბარძაყის უკანა კუნთი",
  thigh: "ბარძაყი", quad: "ბარძაყის კუნთი", quadriceps: "ბარძაყის კუნთი", hip: "მენჯი", groin: "საზარდული", shoulder: "მხარი",
  wrist: "მაჯა", hand: "ხელი", finger: "თითი", thumb: "ცერი", elbow: "იდაყვი", achilles: "აქილევსი", concussion: "ტვინის შერყევა",
  toe: "ფეხის თითი", neck: "კისერი", knees: "მუხლები", heel: "ქუსლი", shin: "წვივი", rib: "ნეკნი", ribs: "ნეკნები",
  oblique: "გვერდის კუნთი", abdomen: "მუცელი", chest: "მკერდი", face: "სახე", nose: "ცხვირი", eye: "თვალი", head: "თავი",
  illness: "ავადმყოფობა", rest: "დასვენება", personal: "პირადი მიზეზი", suspension: "დისკვალიფიკაცია", leg: "ფეხი", arm: "ხელი", lower: "", left: "", right: "" };
function missShort(reason) {
  const r = (reason || "").trim(), lo = r.toLowerCase();
  if (!r) return "მიზეზი უცნობია";
  if (/coach/.test(lo)) return "მწვრთნელის გადაწყვეტილება";
  if (/^rest$|\brest\b|load management/.test(lo)) return "დასვენება";
  if (/injury management/.test(lo)) return "ტრავმის კონტროლი (" + (BODY_KA[(lo.match(/\((\w+)/) || [])[1]] || "ტრავმა") + ")";
  if (/personal/.test(lo)) return "პირადი მიზეზი";
  if (/illness|sick/.test(lo)) return "ავადმყოფობა";
  if (/suspen/.test(lo)) return "დისკვალიფიკაცია";
  if (/g league|g-league/.test(lo)) return "G ლიგაშია";
  if (/not with (the )?team|away from (the )?team/.test(lo)) return "გუნდთან არ არის";
  if (/surgery/.test(lo)) return "ოპერაცია";
  const part = (r.match(/\(([^)]+)\)/) || [])[1];
  if (part) {
    const ka = part.toLowerCase().split(/[\s,/]+/).map((w) => BODY_KA[w] ?? null);
    const known = ka.filter((x) => x);
    return "ტრავმა: " + (known.length && !ka.includes(null) ? known.join(" ") : part);
  }
  if (/inj|sore|strain|sprain/.test(lo)) return "ტრავმა";
  return r.length > 40 ? r.slice(0, 40) + "…" : r;
}
const missReason = (m) => missShort(m.reason);
// OUT/? marker with an instant tooltip (hover on PC, tap on phone): date · short reason, then ESPN's own text
function missTag(label, date, reason, cls = "") {
  const full = (reason || "").trim();
  const tip = `${date ? shortDay(date) + " · " : ""}${missShort(full)}${full && missShort(full) !== full ? "\n" + full : ""}`;
  return `<span class="miss ${cls}" tabindex="0" data-tip="${esc(tip)}">${label}</span>`;
}
// last-N values with OUT markers, then games missed after the window and his status for the next game
function slotsHtml(det, a, isMin) {
  const gn = (sl) => { const n = a?.gno && (a.gno[sl.miss ? sl.miss.game_id : sl.g] || a.gno[sl.d]); return n ? `<small class="gno" title="გუნდის ${n}-ე თამაში">№${n}</small> ` : ""; };
  const s = alertSlots(det).map((sl) => gn(sl) + (sl.miss ? missTag("OUT", sl.miss.date, sl.miss.reason)
    : num(sl.v, 0) + (!isMin && sl.m != null ? ` <small class="minl">${num(sl.m, 0)}min</small>` : "") + otTag(a?.ot?.[sl.g]))).join(" · ");
  const af = a && a.after;
  if (!s || !af) return s;
  const parts = [...af.later.map((m) => missTag("OUT", m.date, m.reason)),
    ...(af.next ? [`<small class="muted" style="font-weight:400">${esc(shortDay(af.next.date))}:</small> ` + missTag(af.next.kind === "out" ? "OUT" : af.next.pct + "%", af.next.date, af.next.reason, af.next.kind === "out" ? "" : "q")] : [])];
  return s + ` <span class="after"><small class="muted" style="font-weight:400">| შემდეგ:</small> ${parts.join(" · ")}</span>`;
}
// played values + missed team games, in date order (old alerts have no missed_games)
function alertSlots(det) {
  const vals = det.last_values || [], dates = det.last_game_dates || [], gids = det.last_game_ids || [];
  const slots = vals.map((v, i) => ({ v, m: det.minutes_last ? det.minutes_last[i] : null, d: dates[i] || "", g: gids[i] }));
  (det.missed_games || []).forEach((m) => slots.push({ miss: m, d: m.date || "" }));
  return slots.sort((x, y) => (x.d < y.d ? -1 : x.d > y.d ? 1 : 0));
}
const AVAIL_KA = { out_game: "ამ მატჩს გამოტოვებს", out_long: "ხანგრძლივად გარეთაა", out_soon: "ჯერ გარეთაა, დაბრუნება ახლოა", out_past: "წინა მატჩი გამოტოვა, ამაზე ჯერ უცნობია", doubtful: "თითქმის არ ითამაშებს",
  questionable: "საეჭვოა", probable: "სავარაუდოდ ითამაშებს", available: "ითამაშებს", exit: "ბოლო მატჩიდან ტრავმით გავიდა", dtd_past: "წინა მატჩზე იყო სიაში", dtd_other: "ტრავმების სიაშია", none_missed: "ბოლო მატჩი გამოტოვა" };
// chance of missing the next game (agents/availability.py)
const missPill = (m) => (m ? `<span class="pill ${m.pct >= 60 ? "bad" : m.pct >= 20 ? "warn" : "mute"}" title="${esc(`${AVAIL_KA[m.category] || ""} · ${geTip(m.game_date)}${m.reason ? " · " + m.reason : ""}${m.sample_n ? ` · სეზონში ასეთი ${m.sample_n} შემთხვევიდან ${m.sample_missed} გამოტოვა` : ""}`)}">🩹 გამოტოვებს ${m.pct}%</span>` : "");
function injuryCard(x) {
  if (!x) return "";
  return `<div class="card"><h2 style="margin:0">🩹 გამოტოვების შანსი</h2><p class="muted" style="margin:4px 0 8px">უახლოესი მატჩები, 20+ წუთიანი მოთამაშეები${x.checked ? ` · ბოლოს შემოწმდა ${geTip(x.checked)}` : ""}</p>
    ${x.rows.length ? `<div class="table-wrap" style="max-height:360px"><table><tbody>${x.rows.map((r) => `<tr class="click" data-player="${esc(r.player_id)}"><td><b>${esc(r.name)}</b><br><small class="muted">${esc(r.team?.abbreviation || "")} · ${geTip(r.game_date)} · ${num(r.usual_minutes, 0)} წუთი</small></td><td>${missPill(r)}<br><small class="muted">${esc(AVAIL_KA[r.category] || "")}</small></td></tr>`).join("")}</tbody></table></div>` : `<p class="muted" style="margin:0">ტრავმების სიაში არავინაა.</p>`}</div>`;
}
// text line under the values: games missed after the signal window + the next game's status
function afterLine(af) {
  if (!af) return "";
  const out = [];
  if (af.later.length) out.push(`⚠️ სიგნალის შემდეგაც გამოტოვა: ${af.later.map((m) => esc(shortDay(m.date)) + ` (${esc(missShort(m.reason))})`).join(", ")}`);
  if (af.next) out.push(`${af.next.kind === "out" ? "🚫" : "❓"} შემდეგ მატჩს (${esc(shortDay(af.next.date))}) გამოტოვების შანსი <b>${af.next.pct}%</b>: ${esc(AVAIL_KA[af.next.cat] || "")}${af.next.reason ? `, ${esc(missShort(af.next.reason))}` : ""}`);
  return out.map((t) => `<div class="missed${af.next && t.startsWith("❓") ? " q" : ""}" title="${esc(af.next && !t.startsWith("⚠️") ? af.next.reason || "" : "")}">${t}</div>`).join("");
}
// season / last-5 / last-3 average minutes; a recent average >15% off the season one is highlighted
function minsLine(m) {
  if (!m || m.season == null) return "";
  const cls = (x) => (x == null ? "" : x > m.season * 1.15 ? "good" : x < m.season * 0.85 ? "bad" : "");
  return `<div class="mins" title="საშუალო წუთები: მთელი სეზონი (${m.gp} თამაში), ბოლო 5 და ბოლო 3 ნათამაშები მატჩი">⏱ წუთები: სეზონი <b>${num(m.season, 0)}</b>
    · ბოლო 5: <b class="${cls(m.last5)}">${num(m.last5, 0)}</b> · ბოლო 3: <b class="${cls(m.last3)}">${num(m.last3, 0)}</b></div>`;
}
/* "what does our model think": baseline_v1 projection for the next game vs the line, plus the strategies' paper-bet decision */
function modelBlock(a) {
  const m = a.model;
  if (!m) return "";
  const pr = m.pred, line = a.prop && pr && a.prop.game_id === pr.game_id ? Number(a.prop.line) : null;
  let html = "";
  if (pr) {
    const diff = line != null ? Number(pr.predicted) - line : null;
    const verdict = diff == null ? "" : Math.abs(diff) < 0.5 ? pill("≈ ხაზთან ახლოს", "mute")
      : diff > 0 ? pill(`▲ ხაზზე მაღლა +${num(diff, 1)}`, "good") : pill(`▼ ხაზზე დაბლა ${num(diff, 1)}`, "bad");
    html += `<div class="mline model" title="მოსალოდნელი წუთები × წუთში შედეგი × მეტოქის დაცვა × თამაშის ტემპი. წუთებს მოდელი სეზონის თამაშებიდან სწავლობს და ითვალისწინებს, ვინ აკლია ან ბრუნდება. ქულებს 2-ქულიანი, 3-ქულიანი და საჯარიმო სროლებიდან ითვლის. ეს წესი 2026 წლის 25 დეკემბრიდან მოქმედებს.">🤖 მოდელი (შემდეგი თამაში): <b>${num(pr.predicted)}</b>
      <span class="muted">დიაპაზონი ${num(pr.low, 0)}–${num(pr.high, 0)} · სეზონის საშუალო ${num(pr.naive)}</span> ${verdict}</div>`;
  }
  for (const b of m.bets || []) {
    const st = STRAT[b.strategy]?.[0] || b.strategy;
    const probs = b.model_prob != null ? ` · შანსი ${pct(b.model_prob, 0)} <span class="muted">(ბაზარი ${pct(b.implied_prob, 0)})</span>${b.edge != null ? ` · edge <b class="${b.edge > 0 ? "up" : "down"}">${b.edge > 0 ? "+" : ""}${pct(b.edge, 1)}</b>` : ""}` : "";
    html += `<div class="mline model bet">📊 ${esc(st)}: ${b.placed ? `სატესტო ფსონი <b>${esc(SIDE_KA[b.side] || b.side)} ${num(b.line)}</b>${probs}`
      : `<span class="muted">ფსონი არ დაიდო${b.side ? ` (${esc(SIDE_KA[b.side] || b.side)} ${num(b.line)})` : ""}: ${esc((b.skip_reasons || []).map((x) => x.text).join("; ") || "–")}</span>${probs}`}</div>`;
  }
  return html;
}

function alertCard(a) {
  const det = a.details || {};
  const up = a.rule === "above_avg_streak";
  const v = VERDICT[a.verdict], s = STATUS[a.status] || [a.status, "mute"];
  return `<div class="card alert">
    <div class="top"><div class="who">${a.headshot ? `<img class="avatar" src="${esc(a.headshot)}" alt="" loading="lazy">` : ""}
      <div><b class="click" data-player="${esc(a.player_id)}" style="cursor:pointer">${esc(a.name || det.player_name)}</b>${a.watch ? ' <span class="star on">★</span>' : ""}<small>${esc(a.team || "")} · ${esc(STAT_KA[a.stat] || a.stat)} · <span title="სიგნალი პირველად გამოჩნდა">📅 ${esc(sigDate(a.created_at))}-დან</span>${a.mins?.gp != null && a.team_gp ? ` ${availPill(a.mins.gp, a.team_gp)}` : ""}</small></div></div>
      <div style="text-align:right">${v ? pill(v[0], v[1]) : pill(s[0], s[1])}</div></div>
    <div class="change"><span class="pill ${up ? "good" : "bad"}">${up ? "▲ მატება" : "▼ კლება"}</span>
      <span class="muted" title="საშუალო ბოლო ${a.window_games || 3} თამაშამდე"><small>საშუალო</small> ${num(a.season_avg)}${a.stat !== "minutes" && det.minutes_baseline != null ? ` <small class="minl">${num(det.minutes_baseline, 0)}min</small>` : ""}${fewGames(det.games_in_baseline)}</span><span class="arrow">→</span><b><small class="muted" title="ბოლო ${a.window_games || 3} თამაში, ძველიდან ახლისკენ" style="font-size:12px;font-weight:400">ბოლო ${a.window_games || 3}:</small> ${slotsHtml(det, a, a.stat === "minutes")}</b></div>
    ${(det.missed_games || []).length ? `<div class="missed">⚠️ გუნდის ბოლო ${det.team_games_in_window || a.window_games} თამაშიდან ${det.missed_games.length} გამოტოვა: ${det.missed_games.map((m) => esc(gameWhen(m.date, { player: a.player_id })) + ` (${esc(missReason(m))})`).join(", ")}</div>` : ""}
    ${afterLine(a.after)}
    ${minsLine(a.mins)}
    <div class="facts"><span>⏱ წუთი: ${num(det.minutes_baseline)} → ${(det.minutes_last || []).map((x) => num(x, 0)).join("/")}</span>
      <span>🎯 FGA: ${num(det.fga_baseline)} → ${(det.fga_last || []).join("/")}</span>${det.priority != null ? `<span>⚡ ${num(det.priority, 0)}</span>` : ""}</div>
    ${a.prop ? `<div class="mline" title="${esc(oddsTitle(a.prop))}">ბაზრის ხაზი: <b>${num(a.prop.line)}</b> <span class="muted">(${esc(a.prop.provider)} · ${esc(gameWhen(a.prop.game_date, { player: a.player_id }))})</span>${a.alt?.length ? ` ${altLinesHtml(a.alt, a.prop.line)}` : ""}
      ${a.recent_avg != null ? `<span class="muted">ბოლო ${a.window_games || 3}-ის საშუალო ${num(a.recent_avg)}</span> ${vsLine(a.recent_avg, a.prop.line)}` : ""}</div>` : a.alt?.length ? `<div class="mline">ბაზრის ხაზი: ${altLinesHtml(a.alt)} <span class="muted">(${esc(gameWhen(a.alt[0].game_date, { player: a.player_id }))}, DraftKings ჯერ არ დაუდია)</span>
      ${a.recent_avg != null ? `<span class="muted">ბოლო ${a.window_games || 3}-ის საშუალო ${num(a.recent_avg)}</span> ${vsLine(a.recent_avg, a.alt[0].line)}` : ""}</div>` : a.noLine ? `<div class="mline nol ${a.noLine.kind}" title="${esc(a.noLine.title || "")}">ბაზრის ხაზი: <span class="muted">${a.noLine.kind === "injury" ? "🩹 " : ""}${esc(a.noLine.text)}</span></div>` : ""}
    ${modelBlock(a)}
    ${a.conclusion ? `<p>${esc(a.conclusion)}</p>` : ""}
    <div class="actions">${Object.entries(STATUS).map(([k, [l]]) => `<button class="chip sm ${a.status === k ? "on" : ""}" data-status="${k}" data-alert="${a.id}">${l}</button>`).join("")}
      <button class="chip sm track ${a.tracked ? "on" : ""}" data-track="${a.id}" data-on="${a.tracked ? 1 : 0}" title="${a.tracked ? "მონიშნულია: შემდეგ თამაშებს ვადევნებ თვალს. დააჭირე მოსახსნელად" : "მონიშნე: ცალკე გვერდზე გამოჩნდება, რა მოხდა შემდეგ თამაშებში"}">👁 ${a.tracked ? "ვაკვირდები" : "დაკვირვება"}</button></div>
    <div class="comments">${(a.comments || []).map((c) => `<div class="cmt"><b>${esc(c.author)}</b> <small class="muted">${fmtDate(c.created_at)}</small><div>${esc(c.body)}</div></div>`).join("")}
      <form class="cform" data-alert="${a.id}" data-auto="${a.everTracked ? 0 : 1}"><input name="body" placeholder="კომენტარი…" maxlength="2000" autocomplete="off"><button class="btn sm">➤</button></form></div></div>`;
}

function bindAlertActions(root, rerender) {
  root.querySelectorAll("[data-status]").forEach((b) => (b.onclick = async () => {
    if (!(await requireAuth())) return;
    try {
      await window.NBA.setAlertStatus(+b.dataset.alert, b.dataset.status);
      // "კვლევა" = the watch brain researches it: mark the signal for observation too
      if (b.dataset.status === "investigating") { await window.NBA.trackSignal(+b.dataset.alert, true, null); toast("🔬 კვლევაზე გადავიდა: ჩანს „დაკვირვებაში“, ანალიზი 15:00-ზე"); }
      else toast("სტატუსი შეიცვალა");
      rerender();
    }
    catch (e) { toast("შეცდომა: " + e.message); }
  }));
  root.querySelectorAll("form.cform").forEach((f) => (f.onsubmit = async (e) => {
    e.preventDefault();
    const body = f.elements.body.value.trim();
    if (!body || !(await requireAuth())) return;
    try {
      await window.NBA.addComment(+f.dataset.alert, body);
      // a comment on a signal that was never marked also marks it for observation
      if (f.dataset.auto === "1") { await window.NBA.trackSignal(+f.dataset.alert, true, body); toast("👁 სიგნალი მოინიშნა დაკვირვებისთვის"); }
      rerender();
    } catch (err) { toast("შეცდომა: " + err.message); }
  }));
  root.querySelectorAll("[data-track]").forEach((b) => (b.onclick = async () => {
    if (!(await requireAuth())) return;
    const on = b.dataset.on !== "1";
    try { await window.NBA.trackSignal(+b.dataset.track, on, null); toast(on ? "👁 მოინიშნა. ნახე გვერდზე „დაკვირვება“" : "დაკვირვება მოიხსნა"); rerender(); }
    catch (e) { toast("შეცდომა: " + e.message); }
  }));
}

let astate = "new", awin = 3;
// combinable filters (kept in localStorage): direction, only players who played every game of the window, season minutes
const AF_KEY = "nba.alertFilters";
let af = Object.assign({ dir: "all", full: false, min: 0, steady: false }, JSON.parse(localStorage.getItem(AF_KEY) || "{}"));
let alertsData = null;
const afPass = (a) => (af.dir === "all" || (af.dir === "up") === (a.rule === "above_avg_streak"))
  && (!af.full || !((a.details || {}).missed_games || []).length)
  && (!af.steady || isSteady(a))
  && (!af.min || (a.mins && a.mins.season >= af.min));
async function alertsView() {
  alertsData = await api(`/api/alerts?status=${astate}&window=${awin}`);
  renderAlerts();
}
function renderAlerts() {
  const d = alertsData;
  const wins = [5, 3, 2, 1];
  const chips = [["new", "ახალი"], ["investigating", "კვლევაშია"], ["concluded", "დასრულებული"], ["closed", "დახურული"], ["all", "ყველა"]];
  const dirs = [["all", "ორივე"], ["up", "▲ მაღლა"], ["down", "▼ დაბლა"]];
  const mins = [[0, "ყველა წუთი"], [20, "20+ წუთი"], [25, "25+ წუთი"]];
  const shown = d.alerts.filter(afPass);
  const filtered = af.dir !== "all" || af.full || af.min || af.steady;
  view.innerHTML = `
    <div class="head"><div><h1>სიგნალები</h1><p class="sub">ბოლო ${awin === 1 ? "თამაში" : awin + " თამაში"} ადრინდელ საშუალოზე მკვეთრად მაღლა ან დაბლა. ★ = ჩემი სია</p></div>
      <div class="toolbar"><div class="chips">${wins.map((n) => `<button class="chip ${n === awin ? "on" : ""}" data-w="${n}">ბოლო ${n}</button>`).join("")}</div>
      <div class="chips">${chips.map(([k, l]) => `<button class="chip ${k === astate ? "on" : ""}" data-s="${k}">${l}</button>`).join("")}</div></div></div>
    <div class="toolbar afilters">
      <div class="chips">${dirs.map(([k, l]) => `<button class="chip sm ${af.dir === k ? "on" : ""}" data-dir="${k}">${l}</button>`).join("")}</div>
      <div class="chips"><button class="chip sm ${af.full ? "on" : ""}" data-full title="მხოლოდ ის, ვინც ბოლო ${awin} მატჩიდან არცერთი არ გამოტოვა (OUT-ის გარეშე)">გამოტოვების გარეშე</button><button class="chip sm ${af.steady ? "on" : ""}" data-steady title="მხოლოდ ის, ვინც გუნდის თამაშების 80%+ ითამაშა და მინიმუმ 6 თამაში აქვს (მწვანე ნიშანი)">მხოლოდ მუდმივი</button></div>
      <div class="chips" title="სეზონის საშუალო წუთები">${mins.map(([k, l]) => `<button class="chip sm ${af.min === k ? "on" : ""}" data-min="${k}">${l}</button>`).join("")}</div>
      <span class="muted"><small>${filtered ? `ნაჩვენებია ${shown.length} / ${d.alerts.length}` : `სულ ${d.alerts.length}`}</small></span></div>
    ${shown.length ? `<div class="grid alerts">${shown.map(alertCard).join("")}</div>` : `<div class="card empty">${d.alerts.length ? "ამ ფილტრებით სიგნალი არ არის" : "სიგნალი არ არის"}</div>`}`;
  const setF = (k, v) => { af[k] = v; localStorage.setItem(AF_KEY, JSON.stringify(af)); renderAlerts(); };
  view.querySelectorAll("[data-s]").forEach((b) => (b.onclick = () => { astate = b.dataset.s; alertsView(); }));
  view.querySelectorAll("[data-w]").forEach((b) => (b.onclick = () => { awin = +b.dataset.w; alertsView(); }));
  view.querySelectorAll("[data-dir]").forEach((b) => (b.onclick = () => setF("dir", b.dataset.dir)));
  view.querySelectorAll("[data-full]").forEach((b) => (b.onclick = () => setF("full", !af.full)));
  view.querySelectorAll("[data-steady]").forEach((b) => (b.onclick = () => setF("steady", !af.steady)));
  view.querySelectorAll("[data-min]").forEach((b) => (b.onclick = () => setF("min", +b.dataset.min)));
  bindAlertActions(view, alertsView);
  view.querySelectorAll("[data-player]").forEach((b) => (b.onclick = () => openPlayer(b.dataset.player)));
}

/* ---------------- Watch (marked signals) ---------------- */
const TRACK = { waiting: ["ელოდება შემდეგ თამაშს", "mute"], early: ["ჯერ ადრეა", "info"], confirmed: ["სიგნალი დადასტურდა", "good"],
  reversed: ["შემობრუნდა ნორმაზე", "warn"], mixed: ["შერეული სურათი", "mute"], finished: ["დაკვირვება დასრულდა", "mute"] };
const OBS_ICON = { game: "🏀", missed: "🚫", status: "📌", line_move: "📉", line_vs_form: "⚖️", injury: "🩹", new_signal: "📈" };
const VS_SIGNAL = { cont: ["გრძელდება", "bad"], normal: ["ნორმა", "mute"], opposite: ["პირიქით", "good"] };
const shortDay = (s, opt) => (s ? (String(s).includes("T") ? geTip(s) : opt ? gameWhen(s, opt) : dmOf(s)) : "");
const obsLine = (o) => `<div class="obs ${o.notable ? "nb" : ""}"><span class="ic">${OBS_ICON[o.kind] || "•"}</span><span><small class="muted">${esc(o.kind === "game" || o.kind === "missed" ? gameWhen(o.obs_date, { player: o.player_id }) : dmOf(o.obs_date))}</small> ${esc(o.text_ka)}</span></div>`;
/* watch brain: Python-detected changes + Claude's cause / outlook (agents/watch_brain.py) */
const DUR = { temporary: ["დროებითი", "warn"], lasting: ["მუდმივი", "info"], unclear: ["გაურკვეველი", "mute"] };
const GRADE = { won: ["✓ გამართლდა", "good"], lost: ["✗ არ გამართლდა", "bad"], push: ["ზუსტად ხაზზე", "mute"], dnp: ["არ ითამაშა", "mute"] };
const CONF = { low: "დაბალი", medium: "საშუალო", high: "მაღალი" };
const fmtTok = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e3 ? Math.round(n / 1e3) + "k" : String(n || 0));
/* daily proof that stored numbers equal ESPN's (agents/integrity.py) */
function integrityBar(r, late) {
  const x = r?.details || {}, old = !r || Date.now() - new Date(r.finished_at || r.started_at) > 30 * 36e5;
  const bad = !r || r.status !== "ok" || old;
  const n = (x.games_fixed || 0) + (x.rows_fixed || 0) + (x.bets_fixed || 0) + (x.predictions_fixed || 0);
  const txt = !r ? "მონაცემები ჯერ არ შემოწმებულა" : r.status === "failed" ? "ბოლო შემოწმება ვერ შესრულდა" : old ? "შემოწმება 30 საათზე ძველია"
    : `ESPN-თან შედარებულია ${x.rows_checked || 0} ჩანაწერი${n ? `, გასწორდა ${n}` : ""}${x.open_issues?.length ? `, ღიაა ${x.open_issues.length} პრობლემა` : ", ყველაფერი ემთხვევა"}`;
  return `<div class="card" style="margin:0 0 14px;padding:10px 14px">${pill(bad ? "⚠ მონაცემები" : "✓ მონაცემები", bad ? "bad" : "good")} ${txt}${r ? ` <small class="muted">${fmtDate(r.finished_at || r.started_at)}</small>` : ""}${late ? ` ${pill(`${late} მატჩის შედეგი ჯერ არ ჩატვირთულა`, "warn")}` : ""}</div>`;
}
/* where the decision stands (agents/stages.py, Levan 2026-12-19): forecast until the 🖐 decision (23:00-00:30, the bet he can
   make by hand) and the 🤖 final one (15-30 min before tip) */
const STAGE_KA = { prelim: ["🕒 წინასწარი ვარაუდი", "mute"], confident: ["🎯 არჩეულია, რჩება ბოლო შემოწმება", "good"], waiting: ["⏳ ცნობას ელოდება", "warn"],
  doubtful: ["⚠️ საეჭვოა, ფსონი არ არის", "mute"], recheck: ["🔄 თავიდან ფიქრობს", "warn"], final_yes: ["🤖 საბოლოო ფსონი", "good"], final_no: ["🤖 საბოლოო: ფსონი არ არის", "mute"] };
const sideLine = (b) => `${b.side === "over" ? "▲ მეტი" : "▼ ნაკლები"} ${num(b.line)}`;
const stagePill = (r) => { const s = r?.stage?.state === "doubtful" && r.stage.kind === "doubt" ? ["⚠️ საეჭვოა, სატესტო ფსონი ცალკე ჯგუფში იდება", "warn"] : STAGE_KA[r?.stage?.state]; return s ? pill(s[0], s[1]) : ""; };
function handLine(r) {
  const h = r?.early;
  if (!h) return "";
  return h.placed ? `<div class="sthand">🖐 <b>ხელით დასადები: ${sideLine(h)}</b>${h.odds ? ` <span class="hodds">${esc(decOdds(h.odds))}</span>` : ""} <small class="muted">${esc(geTip(h.at) || "")}</small></div>`
    : `<div class="sthand no">🖐 ხელით დასადები არ არის${h.why_not && h.why_not !== r.stage?.text ? `: ${esc(h.why_not)}` : ""}</div>`;
}
function planTxt(p) {
  const c = Object.entries(p.if || {}).map(([n, v]) => `${n} ${v === "out" ? "არ ითამაშებს" : "ითამაშებს"}`).join(" და ");
  return `თუ ${esc(c)} → <b>${p.outlook === "skip" ? "ფსონი არ არის" : SIDE_KA[p.outlook]}</b>${p.why ? ` <span class="muted">${esc(p.why)}</span>` : ""}`;
}
function stageBox(r, mini = false) {
  const s = r?.stage;
  if (!s) return "";
  const log = (s.log || []).slice().reverse();
  return `<div class="stage ${esc(s.state)}"><div>${stagePill(r)} <span>${esc(s.text || "")}${s.state === "confident" ? ". ფსონი მატჩამდე დაახლოებით 30 წუთით ადრე დაიდება, როცა სასტარტო ხუთეულები ცნობილი გახდება." : ""}</span></div>${handLine(r)}
    ${r.plan?.length && ["waiting", "prelim"].includes(s.state) ? `<ul class="plan">${r.plan.map((p) => `<li>${planTxt(p)}</li>`).join("")}</ul>` : ""}
    ${mini ? "" : `${s.lineup?.starters?.length ? `<p class="muted">🏀 ხუთეული${s.lineup.confirmed ? "" : " (ჯერ სავარაუდო)"}: ${esc(s.lineup.starters.join(", "))}</p>` : ""}
      ${log.length > 1 ? `<details class="obslog"><summary>როგორ იცვლებოდა (${log.length})</summary>${log.map((x) => `<div><small class="muted">${esc(geTip(x.at) || "")}</small> ${esc((STAGE_KA[x.state] || [x.state])[0])}${SIDE_KA[x.outlook] ? ` · ${SIDE_KA[x.outlook]}` : ""} · ${esc(x.text || "")}</div>`).join("")}</details>` : ""}
      <small class="muted">ბოლო შემოწმება: ${esc(geTip(s.checked_at) || "")}</small>`}</div>`;
}
/* 0 = nothing is awaited and the brain has a bet, 1 = waits for news, 2 = no bet / not analysed yet (Levan 2026-12-19) */
const readyGroup = (r) => ({ confident: 0, final_yes: 0, prelim: 0, waiting: 1, recheck: 1 }[r?.stage?.state] ?? 2);
/* 🔔 Telegram: the news came, the brain thought again and still bets -> one message (agents/notify.py) */
const TG_KA = { sent: "გაიგზავნა", failed: "ვერ გაიგზავნა", no_bot: "Telegram ჯერ დაკავშირებული არ არის" };
const bellBtn = (x, id) => `<button class="chip sm ${x.notify ? "on" : ""}" data-bell="${id}" data-on="${x.notify ? 1 : 0}" title="როცა ცნობა მოვა და ტვინი ფსონს მაინც დადებს, Telegram-ზე მოგწერს">${x.notify ? "🔔 მომწერს Telegram-ზე" : "🔕 მომწერე, როცა გაირკვება"}</button>`;
const tgLog = (x) => (x.tg?.length ? `<details class="obslog"><summary>📨 Telegram (${x.tg.length})</summary>${x.tg.map((m) => `<div><small class="muted">${esc(geTip(m.created_at))} · ${TG_KA[m.status] || ""}</small><br>${esc(m.body).replace(/\n/g, "<br>")}</div>`).join("")}</details>` : "");
/* 🔎 why he was on the other side of this line before, and is tonight the same (agents/line_cases.py + the brain's words) */
const STAT1_KA = { points: "ქულა", rebounds: "მოხსნა", assists: "პასი", blocks: "ბლოკი", fg3m: "სამქულიანი", steals: "ჩაჭრა" };
const CAUSE_KA = { less_time: "ნაკლები დრო ჰქონდა", normal_time_low_output: "ჩვეულებრივი დრო, ცუდი თამაში", more_time: "მეტი დრო ჰქონდა", normal_time: "ჩვეულებრივი დრო" };
/* 🧩 the facts behind the call: why each happened and whether the cause is still there (Levan 2026-12-19) */
function whyChain(r) {
  const H = { yes: ["მიზეზი ისევ ძალაშია", "good"], no: ["მიზეზი აღარ არის", "bad"], unknown: ["უცნობია", "mute"] };
  return r?.why_chain?.length ? `<div class="stage"><div class="fbh">🧩 რატომ მოხდა და ახლა როგორ არის</div><ul class="plan">${r.why_chain.map((x) => `<li style="margin-bottom:8px"><b>${esc(x.fact)}</b> ${pill(...H[x.holds] || H.unknown)}<br><span class="muted">რატომ:</span> ${esc(x.why)}${x.then_now ? `<br><span class="muted">მაშინ და ახლა:</span> ${esc(x.then_now)}` : ""}</li>`).join("")}</ul></div>` : "";
}
function lineBox(r, stat) {
  const c = r?.line_cases;
  if (!c || c.error || c.line == null) return "";
  const V = { supports: ["არჩევანს ამაგრებს", "good"], against: ["არჩევანის საწინააღმდეგოა", "bad"], mixed: ["ორივე მხარეს ამბობს", "mute"] }[r.line_check_verdict];
  const part = (k, g) => (g.n ? `<li><b>${k} ${num(c.line)}: ${g.n} თამაში</b>, საშუალოდ ${num(g.avg_minutes, 0)} წუთი და ${num(g.avg_value)} ${esc(STAT1_KA[stat] || STAT_KA[stat] || stat)}${g.got_less_time ? `. ${g.got_less_time}-ში ჩვეულებრივზე ნაკლები დრო ჰქონდა` : g.got_more_time ? `. ${g.got_more_time}-ში ჩვეულებრივზე მეტი დრო ჰქონდა` : ""}</li>` : "");
  const like = (c.like_tonight || []).filter((l) => l.n).map((l) => { const i = Object.entries(l.if || {}).map(([n, v]) => `${n} ${v === "out" ? "არ თამაშობდა" : "თამაშობდა"}`).join(", ");
    return `<li>დღევანდელის ${l.match === "exact" ? "მსგავსი" : "თითქმის მსგავსი"} შემადგენლობით${i ? ` (${esc(i)})` : ""}: ${l.n} თამაში, ▲ ${l.over} / ▼ ${l.under}, საშუალოდ ${num(l.avg_value)} ${esc(STAT1_KA[stat] || "")} და ${num(l.avg_minutes, 0)} წუთი</li>`; }).join("");
  const rows = [...(c.under.last_games || []).map((g) => [g, "▼", "down"]), ...(c.over.last_games || []).map((g) => [g, "▲", "up"])].sort((a, b) => b[0].date_ge.split(".").reverse().join("").localeCompare(a[0].date_ge.split(".").reverse().join("")));
  return `<div class="stage linechk"><div class="fbh">🔎 ამ ხაზზე ადრე რა ხდებოდა ${V ? pill(V[0], V[1]) : ""}</div>${r.line_check ? `<p style="margin:6px 0">${esc(r.line_check)}</p>` : ""}
    <ul class="plan">${part("ნაკლები", c.under)}${part("მეტი", c.over)}${like}</ul>
    <details class="obslog"><summary>თამაშები: რატომ და ვინ აკლდა</summary><div class="table-wrap"><table><thead><tr><th>თამაში</th><th class="num">${esc(STAT_KA[stat] || stat)}</th><th class="num">წუთი</th><th>მიზეზი</th><th>ვინ აკლდა</th></tr></thead><tbody>
      ${rows.map(([g, m, cl]) => `<tr><td>${esc(g.date_ge)} ${esc(g.opp)}</td><td class="num ${cl}">${m} ${num(g.value, 0)}</td><td class="num">${num(g.minutes, 0)}</td><td>${CAUSE_KA[g.cause] || ""}</td><td>${esc((g.key_teammates_out || []).join(", ")) || '<span class="muted">არავინ</span>'}</td></tr>`).join("")}</tbody></table></div></details></div>`;
}
/* 💬 small chat with the brain on the full card */
const chatBox = (alertId) => `<div class="chatbox" data-chat="${alertId}"><div class="fbh">💬 ჰკითხე ტვინს</div><div class="chatlog"><p class="muted">იტვირთება…</p></div>
  <form class="chatform"><textarea name="body" rows="2" maxlength="2000" placeholder="მაგ.: თუ Pritchard ითამაშებს, რა შეიცვლება?"></textarea>
  <div class="chatbar"><label class="muted"><input type="checkbox" name="opus"> უფრო ღრმად იფიქროს (Opus)</label><button class="btn sm">➤ გაგზავნა</button></div></form></div>`;
const CHAT_ST = { pending: "⏳ გაგზავნილია, პასუხს დაახლოებით 1-2 წუთში დაწერს", working: "🧠 ფიქრობს და ეძებს…", failed: "ვერ უპასუხა, სცადე თავიდან", waiting_limit: "⛔ Claude-ის ლიმიტი ამოიწურა, უპასუხებს განახლების შემდეგ" };
function bindChat(root) {
  root.querySelectorAll(".chatbox").forEach((box) => {
    const id = +box.dataset.chat, logEl = box.querySelector(".chatlog"), form = box.querySelector("form");
    let timer = null, last = "";
    const load = async () => {
      clearTimeout(timer);
      if (!box.isConnected || $("#modal").hidden) return;
      try {
        const rows = await window.NBA.chatLoad(id), key = JSON.stringify(rows);
        if (key !== last) {
          last = key;
          logEl.innerHTML = rows.length ? rows.map((m) => `<div class="cm ${m.role}"><small class="muted">${esc(m.role === "user" ? m.author || "მე" : "🧠 ტვინი")} · ${esc(geTip(m.created_at) || "")}${m.role === "assistant" && m.opus ? " · Opus" : ""}</small><div>${esc(m.body).replace(/\n/g, "<br>")}</div>
            ${(m.sources || []).length ? `<div class="src">${m.sources.filter((u) => /^https?:\/\//.test(u)).map((u) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(new URL(u).hostname.replace(/^www\./, ""))}</a>`).join(" · ")}</div>` : ""}
            ${m.brain_note ? `<small class="muted">📌 შემდეგ ანალიზში გაითვალისწინებს: ${esc(m.brain_note)}</small>` : ""}${m.role === "user" && CHAT_ST[m.status] ? `<small class="cst">${CHAT_ST[m.status]}</small>` : ""}</div>`).join("")
            : `<p class="muted" style="margin:0">ჰკითხე ამ სიგნალზე ნებისმიერი რამ. ტვინი ყველა მონაცემს ხედავს, ინტერნეტშიც ეძებს და მნიშვნელოვანს შემდეგ ანალიზში გაითვალისწინებს.</p>`;
          logEl.scrollTop = logEl.scrollHeight;
        }
        if (rows.some((m) => m.role === "user" && ["pending", "working"].includes(m.status))) timer = setTimeout(load, 5000);
      } catch (e) { logEl.innerHTML = `<p class="muted">ჩატი ვერ ჩაიტვირთა: ${esc(e.message)}</p>`; }
    };
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      const body = form.body.value.trim();
      if (!body) return;
      if (!(await requireAuth())) return;
      const btn = form.querySelector("button"); btn.disabled = true;
      try { await window.NBA.chatSend(id, body, form.opus.checked); form.body.value = ""; await load(); }
      catch (e) { toast("შეცდომა: " + e.message); }
      btn.disabled = false;
    };
    form.body.onkeydown = (ev) => { if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); form.requestSubmit(); } };
    load();
  });
}
/* what this game taught the brain (agents/lessons.py) */
const lessonLine = (r) => (r?.lesson ? `<p class="review">📚 გაკვეთილი: ${esc(r.lesson)}</p>` : "");
/* a bet that is still to be placed is not a refused bet (Levan 2026-12-31: outside "decided", at the bottom "not placed because ...") */
const notYet = (b) => (/^საბოლოო ფსონი .*დაიდება$/.test(b.why_not || "") ? "მხარე არჩეულია, ფსონი მატჩამდე დაახლოებით 30 წუთით ადრე დაიდება, როცა სასტარტო ხუთეულები ცნობილი გახდება" : /^ველოდები|დაიდება$/.test(b.why_not || "") ? `ფსონი ჯერ არ დადებულა: ${esc(b.why_not)}` : "");
/* the brain's paper bet (agents/brain_bets.py) */
function brainBet(r, dedupe = false) {
  const b = r.bet;
  if (!b) return "";
  const side = b.side ? `${SIDE_KA[b.side]} ${num(b.line)}` : "", p = r.prob ?? b.prob;
  return `<div class="mline model bet">🎯 ${b.placed ? `სატესტო ფსონი <b>${side}</b>${b.odds ? ` <span class="muted">${esc(decOdds(b.odds))}</span>` : ""}${p != null ? ` · ტვინის შანსი ${pct(p, 0)} <span class="muted">(ბაზარი ${pct(b.implied, 0)})</span>` : ""}${b.now ? ` ${pill("ახლა აღარ დადებდა: " + b.now, "warn")}` : b.locked ? ` ${pill("ძალაშია", "good")}` : ""}`
    : `<span class="muted">${!r.stage?.state.startsWith("final") && notYet(b) ? `${side ? `${side}: ` : ""}${notYet(b)}` : `${r.stage && !r.stage.state.startsWith("final") ? "ვარაუდი, საბოლოო ფსონი ჯერ არ დადებულა" : "ფსონი არ დაიდო"}${side ? ` (${side})` : ""}: ${esc(b.why_not || "")}`}</span>`}</div>${r.bet_reason ? `<p><span class="muted">🎯 რატომ:</span> ${esc(r.bet_reason)}</p>` : ""}${r.cancel_if ? `<p class="muted">⛔ გეგმას ცვლის: ${esc(r.cancel_if)}</p>` : ""}`
    + (!dedupe && r.market_view ? `<p><span class="muted">📉 ბაზარი:</span> ${esc(r.market_view)}</p>` : "")
    + (!dedupe && r.logic ? `<p class="muted">🧠 ლოგიკა: ${esc(LOGIC_KA[r.logic] || r.logic)}</p>` : "")
    + (r.against_model_note ? `<p class="muted">${esc(r.against_model_note)}</p>` : "");
}
/* the brain's team (agents/brain_team.py): four analysts argue, the boss (the brain) decides - Levan 2026-12-17 */
const ROLE_KA = { statistician: "📊 სტატისტიკოსი", reporter: "📰 რეპორტიორი", market: "📉 ბაზარი", skeptic: "🤔 სკეპტიკოსი" };
function teamBox(r) {
  const t = r.team;
  if (!t) return "";
  const rows = Object.keys(ROLE_KA).filter((k) => t[k] && !t[k].error).map((k) => {
    const o = t[k], side = o.side === "skip" ? "skip" : `${SIDE_KA[o.side] || o.side}${o.prob != null ? ` ${pct(o.prob, 0)}` : ""}`;
    return `<li><b>${ROLE_KA[k]}</b> ${pill(side, o.side === "over" ? "good" : o.side === "under" ? "warn" : "")} ${esc(o.argument || "")}</li>`;
  }).join("");
  return rows ? `<details class="team"><summary>👥 გუნდის აზრები${r.team_verdict ? ` · <b>ბოსი:</b> ${esc(r.team_verdict)}` : ""}</summary><ul>${rows}</ul></details>` : "";
}
const LOGIC_KA = { teammate_out: "თანაგუნდელი არ თამაშობს", teammate_back: "თანაგუნდელი ბრუნდება", role_change: "როლი შეიცვალა",
  minutes_change: "წუთები შეიცვალა", opponent: "მეტოქე", pace: "ტემპი", rest: "დასვენება", reversion: "საშუალოსკენ დაბრუნება",
  momentum: "ტენდენცია გრძელდება", shooting_luck: "სროლის იღბალი", market_stale: "ხაზი ძველია", own_health: "საკუთარი ჯანმრთელობა",
  blowout: "დიდი ანგარიში", other: "სხვა" };
/* code projection (agents/matchup_model.py): minutes x rate x opponent x pace -> chance vs the bookmaker (Levan 2026-12-09) */
const modelLine = (r) => (r.projection?.text ? `<p class="pmodel">${esc(r.projection.text)}</p>` : "")
  + (r.model_adjust ? `<p><span class="muted">🧠 ტვინის შესწორება მოდელზე:</span> ${esc(r.model_adjust)}</p>` : "");
/* after the game: what happened and which assumption failed (code, no tokens) */
const reviewLine = (rv) => (rv?.text ? `<p class="review ${rv.result === "lost" ? "bad" : rv.result === "won" ? "good" : ""}">${esc(rv.text)}</p>` : "");
/* decimal odds of the side the brain chose (from its stored bet: same side + line), Levan 2026-12-16 */
const sideOdds = (side, line, b) => (b?.odds && b.side === side && (line == null || b.line == null || Number(b.line) === Number(line)) ? decOdds(b.odds) : "");
const factTxt = (v, m) => (v != null ? ` (ფაქტი: ${num(v, 0)}${m != null ? `, ${num(m, 0)} წუთი` : ""})` : "");
function brainBox(t, dedupe = false) {
  const an = t.analysis, r = an?.result || {}, det = t.detect, ch = (det?.changes?.length ? det.changes : an?.changes) || [];
  if (!an && !ch.length && !det) return "";
  const ao = sideOdds(an?.outlook, an?.line, r.bet), aot = ao ? ` · ${ao}` : "";
  const out = an?.outlook === "over" ? pill(`▲ მეტი${an.line != null ? " " + num(an.line) : ""}${aot}`, "good")
    : an?.outlook === "under" ? pill(`▼ ნაკლები${an.line != null ? " " + num(an.line) : ""}${aot}`, "bad") : an ? pill("არ ღირს", "mute") : "";
  const stale = an && det && det.analysis_date > an.analysis_date && det.status !== "skipped";
  const u = an?.usage;
  return `<div class="brain"><h3>🧠 ანალიზი${an ? ` <small class="muted">${esc(geTip(an.updated_at) || shortDay(an.analysis_date))}${an.mode === "deep" ? " · 🔬 ღრმა" : ""}</small>${r.light && !r.team ? ` <small class="muted" title="ამ სიგნალზე მხოლოდ სწრაფი შემოწმება გაკეთდა, სრული გუნდი და Opus საუკეთესო 4 სიგნალს უყურებს">· ⚡ მსუბუქი შემოწმება</small>` : ""}` : ""}
</h3>
    ${ch.length ? `<div class="chgs">${ch.map((c) => `<span class="chg">${esc(c.text_ka)}</span>`).join("")}</div>` : ""}
    ${an && r.triggers?.length ? `<p>🔄 <span class="muted">თავიდან გააანალიზა, რადგან:</span> ${esc(r.triggers.join("; "))}</p>` : ""}
    ${an ? `${r.headline ? `<p class="hl"><b>${esc(r.headline)}</b></p>` : ""}
      ${r.facts ? `<p>${r.verification?.checked ? pill("✓ კოდით შემოწმებული", "good") + " " : ""}<span class="muted">ბოლო თამაშები:</span> ${esc(r.facts)}</p>` : ""}
      ${r.outlook_note ? `<p class="muted">${esc(r.outlook_note)}</p>` : ""}
      ${r.cause ? `<p><span class="muted">რატომ:</span> ${esc(r.cause)}</p>` : ""}
      <div class="outlook">${DUR[r.duration] ? pill(DUR[r.duration][0], DUR[r.duration][1]) : ""}${out}${GRADE[an.grade] ? ` ${pill(GRADE[an.grade][0] + factTxt(an.actual, an.actual_minutes), GRADE[an.grade][1])}` : ""}
        ${an.expected != null ? `<span>მოლოდინი <b>${num(an.expected)}</b> ${esc(STAT_KA[t.stat] || t.stat)}${an.next_game_date ? ` <small class="muted">(${esc(gameWhen(an.next_game_date, { player: t.player_id }))})</small>` : ""}</span>` : ""}
        ${an.confidence ? `<span class="muted">საიმედოობა: ${esc(CONF[an.confidence] || an.confidence)}</span>` : ""}</div>
      ${reviewLine(an.review)}
      ${r.duration_note ? `<p class="muted">${esc(r.duration_note)}</p>` : ""}
      ${r.matchup ? `<p><span class="muted">⚔️ მეტოქე:</span> ${esc(r.matchup)}</p>` : ""}
      ${modelLine(r)}
      ${r.role_next ? `<p><span class="muted">🎯 როლი შემდეგ მატჩში:</span> ${esc(r.role_next)}</p>` : ""}
      ${r.opponent_style ? `<p><span class="muted">🛡 მეტოქის სტილი:</span> ${esc(r.opponent_style)}</p>` : ""}
      ${r.scenarios?.length ? `<div class="scen">${r.scenarios.map((x) => `<span class="chg">${esc(x.name)}${x.probability != null ? ` · ${Math.round(x.probability * 100)}%` : ""}${x.expected != null ? ` · ${num(x.expected)}` : ""}${x.minutes != null ? ` <small class="minl">${num(x.minutes, 0)}min</small>` : ""}</span>`).join("")}</div>` : ""}
      ${r.strategy ? `<p><span class="muted">სტრატეგია:</span> ${esc(r.strategy)}</p>` : ""}
      ${brainBet(r, dedupe)}${dedupe ? "" : teamBox(r)}
      ${r.revisions?.length ? `<details class="obslog"><summary>ადრინდელი აზრი ამ მატჩზე (${r.revisions.length})</summary>${r.revisions.map((x) => `<div><small class="muted">${esc(geTip(x.at))}</small> ${esc(x.outlook ? SIDE_KA[x.outlook] || "არ ღირს" : "")} ${x.line != null ? num(x.line) : ""} · ${esc(x.headline || "")}</div>`).join("")}</details>` : ""}
      ${r.watch_for?.length ? `<ul class="wf">${r.watch_for.map((w) => `<li>👀 ${esc(w)}</li>`).join("")}</ul>` : ""}
      ${r.comment_check ? `<p class="cc">📝 ${esc(r.comment_check)}</p>` : ""}
      ${r.sources?.length ? `<div class="src">${r.sources.slice(0, 6).map((x) => /^https?:\/\//.test(x.url || "") ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title || x.url)}</a>` : `<span>${esc(x.title || "")}</span>`).join(" · ")}</div>` : ""}
      <small class="muted">${u ? `${fmtTok(u.total)} ტოკენი${u.web_searches ? ` · ${u.web_searches} ძებნა` : ""} · ${Math.round((u.seconds || 0) / 60) || "<1"} წუთი` : ""}${stale ? " · ახალი მონაცემი მოვიდა, ანალიზი განახლდება" : ""}</small>`
    : `<p class="muted">${det?.status === "no_claude" ? "Claude ვერ მოიძებნა ამ კომპიუტერზე, ჩანს მხოლოდ ავტომატური ცვლილებები." : det?.status === "failed" ? "ბოლო ანალიზი ვერ შესრულდა, ხვალ ისევ სცდის." : "ანალიზი შემდეგ 15:00-ის გაშვებაზე გამოჩნდება."}</p>`}</div>`;
}
/* ---- signal card v2 (Levan 2026-12-17: "clear, concrete, modern, easy"): the decision first, then why, then the team,
   then the form; every older block is still there, folded below ---- */
function heroBox(c) {
  // c: { outlook, line, bet, grade, actual, actual_minutes, expected, confidence, date, player, stat, r }
  const r = c.r || {}, b = c.bet || {}, side = c.outlook === "over" || c.outlook === "under";
  const statKa = STAT_KA[c.stat] || c.stat || "", o = sideOdds(c.outlook, c.line, b);
  const big = side ? `<span class="hpick ${c.outlook}">${c.outlook === "over" ? "▲ მეტი" : "▼ ნაკლები"} ${num(c.line)}</span> <span class="hstat">${esc(statKa)}</span>${o ? ` <span class="hodds">${esc(o)}</span>` : ""}`
    : `<span class="hpick none">${c.outlook ? "ფსონი არ ღირს" : "ანალიზი ჯერ არ არის"}</span>`;
  const status = GRADE[c.grade] && c.grade !== "no_call" ? pill(GRADE[c.grade][0] + factTxt(c.actual, c.actual_minutes), GRADE[c.grade][1])
    : b.placed ? `<span title="ტვინის სატესტო ფსონი">${pill(b.lean ? "🎯 საცდელი ფსონი დაიდო" : r.stage ? "🤖 საბოლოო სატესტო ფსონი დაიდო" : "🎯 სატესტო ფსონი დაიდო", "good")}</span>` : r.stage ? stagePill(r) : side && b.why_not ? pill("ფსონი არ დაიდო, რადგან " + b.why_not, "mute") : "";
  const prob = r.prob ?? b.prob, conf = CONF[c.confidence];
  const tiles = [
    prob != null ? [pct(prob, 0), "ტვინის შანსი", prob >= 0.6 ? "good" : prob < 0.5 ? "bad" : ""] : null,
    r.similar?.n ? [`${r.similar.won} <small>/ ${r.similar.n}</small>`, `გამართლდა, როცა შანსი იყო ${esc(r.similar.band)}`, ""] : null,
    c.expected != null ? [`${num(c.expected)}${c.line != null ? ` <small>/ ${num(c.line)}</small>` : ""}`, "მოლოდინი / ხაზი", ""] : null,
    conf ? [conf, "საიმედოობა", c.confidence === "high" ? "good" : c.confidence === "low" ? "warn" : ""] : null,
    r.logic ? [esc(LOGIC_KA[r.logic] || r.logic), "მთავარი ლოგიკა", "", true] : null,
  ].filter(Boolean);
  const verdict = r.team_verdict || r.forecast?.verdict || "";
  return `<div class="hero ${side ? c.outlook : "none"}">
    <div class="hrow"><div>${big}<div class="hwhen">${c.date ? `🗓 ${esc(gameWhen(c.date, { player: c.player }))}` : ""}</div></div><div class="hstatus">${status}</div></div>
    ${tiles.length ? `<div class="htiles">${tiles.map(([v, l, cls, small]) => `<div class="htile ${cls}"><b class="${small ? "sm" : ""}">${v}</b><span>${l}</span></div>`).join("")}</div>` : ""}
    ${verdict && !c.brief ? `<p class="hverdict">${r.team_verdict ? "👔 <b>ბოსი:</b> " : "⇒ "}${esc(verdict)}</p>` : ""}</div>`;
}
/* everything the new block says in short, in full: folded, nothing was removed (Levan 2026-12-31) */
const bossLine = (r) => { const v = r?.team_verdict || r?.forecast?.verdict; return v ? `<p class="hverdict">${r.team_verdict ? "👔 <b>ბოსი:</b> " : "⇒ "}${esc(sideWords(v, r.outlook))}</p>` : ""; };
function posArgs(o) {   // o: { r, outlook, name, player, date, grade }
  const iso = o.date ? (String(o.date).includes("T") ? o.date : window.NBA.tipOfPlayer(o.player, o.date)) : null, tip = iso ? +new Date(iso) : null;
  return { r: o.r, outlook: o.outlook, line: o.line, name: o.name, play: window.NBA.playChance, tip, now: Date.now(), graded: !!GRADE[o.grade], dec: sideOdds(o.outlook, o.line, o.r?.bet),
    at: (min) => (tip ? geTip(new Date(tip - min * 60000).toISOString()).split(" ").pop() : `მატჩამდე ${min} წუთი`) };
}
function whyBox(r) {
  if (!r) return "";
  const sk = r.team?.skeptic;
  const rows = [
    r.bet_reason && !(["over", "under"].includes(r.outlook) && !["doubtful", "final_no"].includes(r.stage?.state)) ? ["⚖️", "რატომ არ არის ფსონი", [r.stage?.text, r.bet_reason].filter(Boolean).join(". ")]
      : r.bet_reason ? (/^(მთავარი )?(საწინააღმდეგო|წინააღმდეგ)/.test(r.bet_reason) ? ["⚠️", "საწინააღმდეგო არგუმენტი", r.bet_reason] : ["✅", "მთავარი არგუმენტი", proPart(r.bet_reason) || r.bet_reason]) : null,
    sk && !sk.error && sk.argument ? sk.side === r.outlook ? ["🧐", "სკეპტიკოსიც ამ მხარესაა", sk.argument] : ["⚠️", "სკეპტიკოსის კონტრარგუმენტი", sk.argument] : r.cancel_if ? ["⚠️", "გეგმას ცვლის", r.cancel_if] : null,
    r.market_view ? ["📉", "ბაზარი", r.market_view] : null,
  ].filter(Boolean);
  return rows.length ? `<div class="why3">${rows.map(([i, k, v]) => `<div class="wrow"><span class="wi">${i}</span><div><small>${k}</small>${esc(v)}</div></div>`).join("")}</div>` : "";
}
function teamTiles(r) {
  const mine = isSide(r?.outlook) ? r.outlook : null;
  const t = r?.team;
  if (!t) return "";
  const ks = Object.keys(ROLE_KA).filter((k) => t[k] && !t[k].error);
  if (!ks.length) return "";
  return `<div class="tteam">${ks.map((k) => { const o = t[k], sd = o.side === "over" ? "▲" : o.side === "under" ? "▼" : "–";
    return `<details class="ttile ${o.side}"><summary><span class="tr">${ROLE_KA[k]}</span><b>${sd}${o.prob != null ? ` ${pct(o.prob, 0)}` : ""}</b>${mine ? `<small class="muted">${o.side === mine ? "✅ ფსონის მომხრეა" : isSide(o.side) ? "⚠️ საწინააღმდეგო მხარესაა" : "• არ დადებდა"}</small>` : ""}</summary><p>${esc(o.argument || "")}</p></details>`; }).join("")}</div>`;
}
/* ---- 🏀 game + opponent summary (Levan 2026-12-23: "nothing about the opponent, what game it will be, how many points
   each team scores, how they play, how much they allow"). Built by code from stored data only, plain full sentences,
   each says what it means for this player's next game. Filled after the card opens (window.NBA.gameSummary). ---- */
const ordKa = (n) => (n === 1 ? "პირველი" : `მე-${n}`);
const n1 = (v) => (v == null ? "–" : Number(v) % 1 === 0 ? String(Number(v)) : Number(v).toFixed(1));
const STAT_DAT = { points: "ქულას", rebounds: "მოხსნას", assists: "პასს", blocks: "ბლოკს", fg3m: "სამქულიანს", steals: "ჩაჭრას" };
const PUSH = (d) => (d > 0 ? "ეს მეტისკენ სწევს" : d < 0 ? "ეს ნაკლებისკენ სწევს" : "ეს თითქმის არაფერს ცვლის");
function mlProb(a, b) { const da = decOdds(a), db = decOdds(b); if (!da || !db) return null; const pa = 1 / da, pb = 1 / db; return pa / (pa + pb); }
function gameBoxHtml(s, c) {
  // s: NBA.gameSummary(), c: { r, stat, outlook, name }
  if (!s) return "";
  const r = c.r || {}, pj = r.projection || {}, stat = c.stat, own = s.own, opp = s.opp, lg = s.league || {}, out = [];
  const name = c.name || "მოთამაშე", nT = lg.n || 30, pros = [], cons = [], tag = (d, txt) => (d > 0 ? pros : d < 0 ? cons : []).push(txt);
  let kind = [];
  // scoring helps points/threes/assists; misses (lower scoring) mean a few more rebounds
  const scoreDir = { points: 1, fg3m: 1, assists: 1, rebounds: -1 }[stat] || 0;
  const L = s.line;
  if (L && L.total != null) {
    const T = +L.total, oi = own.home ? L.home_implied : L.away_implied, pi = own.home ? L.away_implied : L.home_implied, d = lg.total ? T - lg.total : 0;
    let t = `ბუკმეკერი ამ თამაშში ჯამში ${n1(T)} ქულას ელის: ${own.abbr} დაახლოებით ${n1(+oi)}-ს, ${opp.abbr} კი ${n1(+pi)}-ს.`;
    if (lg.total) { if (d <= -4) { kind.push("დაბალქულიანი"); tag(-scoreDir, "თამაშის დაბალი მოსალოდნელი ჯამი"); } else if (d >= 4) { kind.push("ბევრქულიანი"); tag(scoreDir, "თამაშის მაღალი მოსალოდნელი ჯამი"); } }
    if (lg.total) t += d <= -4 ? ` ეს ლიგის საშუალოზე (${n1(lg.total)}) ნაკლებია, ამიტომ ნაკლებქულიან თამაშს ელიან${scoreDir ? ` და ${PUSH(-scoreDir)}` : ""}.`
      : d >= 4 ? ` ეს ლიგის საშუალოზე (${n1(lg.total)}) მეტია, ამიტომ ბევრქულიან თამაშს ელიან${scoreDir ? ` და ${PUSH(scoreDir)}` : ""}.`
      : ` ეს ლიგის საშუალოსთან (${n1(lg.total)}) ახლოსაა, ამიტომ ჩვეულებრივ თამაშს ელიან.`;
    out.push(["💰", "რამდენ ქულას ელის ბუკმეკერი", t]);
    const hs = L.home_spread != null ? +L.home_spread : null;
    if (hs != null && !isNaN(hs)) {
      const fav = hs < 0 ? s.home : hs > 0 ? s.away : null, m = Math.abs(hs), ph = mlProb(L.home_ml, L.away_ml), pf = ph == null || !fav ? null : fav.home ? ph : 1 - ph;
      let u = fav ? `ფავორიტია ${fav.abbr}, ${n1(m)} ქულით${pf != null ? ` (მოგების შანსი დაახლოებით ${Math.round(pf * 100)}%)` : ""}.` : "ბუკმეკერი გუნდებს თანაბრად აფასებს.";
      const bm = pj.blowout_minutes;
      kind.push(m < 6 ? "თანაბარი" : m < 10 ? "ერთი გუნდის მცირე უპირატესობით" : "ერთი გუნდის დიდი უპირატესობით");
      const bw = (r.forecast?.factors || []).find((f) => /^დიდი სხვაობით/.test(f.k || ""));   // a bench player may gain minutes then: the brain looked at this player
      if (m >= 10) tag(bw ? ({ "+": 1, "-": -1 }[bw.effect] || 0) : -1, "დიდი სხვაობით მოგების რისკი");
      u += m < 6 ? " ამიტომ თამაში ბოლომდე თანაბარი უნდა იყოს და ძირითადი მოთამაშეები ჩვეულ წუთებს ითამაშებენ."
        : m < 10 ? " ამიტომ მცირე შანსია, რომ თამაში ადრე გადაწყდეს და ბოლო წუთებში სათადარიგოები ითამაშონ."
        : ` ამიტომ დიდი სხვაობით მოგების შანსი მაღალია და ძირითადმა მოთამაშეებმა ბოლო მეოთხედში შეიძლება ნაკლები ითამაშონ${bm ? `. ჩვენმა მოდელმა ამის გამო ${name}-ის წუთები ${n1(Math.abs(bm))}-ით ${bm < 0 ? "შეამცირა" : "გაზარდა"}` : ""}.`;
      const ex = s.espn?.stats || {}, eA = ex["awayTeam.teamExpectedPts"], eH = ex["awayTeam.oppExpectedPts"];
      if (eA != null && eH != null) {
        const eo = own.home ? eH : eA, ep = own.home ? eA : eH, gap = Math.abs(eo - +oi) + Math.abs(ep - +pi);
        u += ` ESPN-ის მოდელი ${own.abbr}-ს ${n1(Math.round(eo * 10) / 10)} ქულას აძლევს, ${opp.abbr}-ს ${n1(Math.round(ep * 10) / 10)}-ს, ${gap < 4 ? "ანუ ბუკმეკერს თითქმის ეთანხმება" : "ანუ ბუკმეკერისგან განსხვავდება, ამიტომ ეს შედეგი ნაკლებად გარკვეულია"}.`;
      }
      out.push(["⚖️", "ვინ არის ფავორიტი", u]);
    }
  }
  if (opp.pts != null) {
    const dr = opp.opp_rank, strong = dr && dr <= 10, weak = dr && dr > nT - 10;
    let o = `${opp.abbr} სეზონში საშუალოდ ${n1(opp.pts)} ქულას აგდებს და ${n1(opp.opp)}-ს უშვებს, დაცვით ${nT} გუნდიდან ${ordKa(dr)}${opp.pace_rank ? `, ტემპით ${ordKa(opp.pace_rank)}` : ""}.`;
    if (opp.opp10 != null && opp.gp > 10) o += ` ბოლო 10 თამაშში ${n1(opp.opp10)}-ს უშვებს${Math.abs(opp.opp10 - opp.opp) >= 3 ? `, ანუ ბოლო დროს ${opp.opp10 > opp.opp ? "უფრო მეტს" : "უფრო ნაკლებს"}` : ""}.`;
    if (["points", "fg3m", "assists"].includes(stat)) tag(strong ? -1 : weak ? 1 : 0, `${opp.abbr}-ის ${strong ? "ძლიერი" : "სუსტი"} დაცვა`);
    o += strong ? ` ეს ძლიერი დაცვაა, ამიტომ ${stat === "points" || stat === "fg3m" || stat === "assists" ? "ქულის ჩაგდება გაუჭირდებათ და ეს ნაკლებისკენ სწევს" : "გუნდის ქულებს ამცირებს"}.`
      : weak ? ` ეს სუსტი დაცვაა, ამიტომ ${stat === "points" || stat === "fg3m" || stat === "assists" ? "ქულის ჩაგდება გაუადვილდებათ და ეს მეტისკენ სწევს" : "გუნდის ქულებს ზრდის"}.` : " ეს საშუალო დაცვაა, ამიტომ მარტო ეს ბევრს არ ცვლის.";
    if (own.pts != null) o += ` ${own.abbr} თავად საშუალოდ ${n1(own.pts)} ქულას აგდებს${own.pts10 != null && own.gp > 10 ? `, ბოლო 10 თამაშში ${n1(own.pts10)}-ს` : ""}.`;
    out.push(["🛡", `როგორ თამაშობს ${opp.abbr}`, o]);
  }
  // 🚑 who is missing (player_availability: official NBA report + this season's history of such statuses)
  const absent = (sd) => (sd.avail || []).filter((x) => x.miss_prob >= 0.6 && (x.usual_minutes || 0) >= 10).sort((a, b) => b.usual_minutes - a.usual_minutes);
  const doubt = (sd) => (sd.avail || []).filter((x) => x.miss_prob >= 0.15 && x.miss_prob < 0.6 && (x.usual_minutes || 0) >= 10).sort((a, b) => b.usual_minutes - a.usual_minutes);
  if ((own.avail || []).length || (opp.avail || []).length) {
    const lst = (a) => a.map((x) => `${x.name} (ჩვეულებრივ ${n1(Math.round(x.usual_minutes))} წუთი)`).join(", ");
    const lost = (sd) => absent(sd).reduce((s2, x) => s2 + x.usual_minutes, 0);
    const parts = [own, opp].map((sd) => { const ab = absent(sd), db2 = doubt(sd);
      return [ab.length ? `${sd.abbr}-ს არ ჰყავს ${lst(ab)}.` : `${sd.abbr}-ს ძირითადი მოთამაშეები ყველა ჰყავს.`,
        db2.length ? `საეჭვოა ${db2.map((x) => `${x.name} (ითამაშებს დაახლოებით ${Math.round((1 - x.miss_prob) * 100)}% შანსით)`).join(", ")}.` : ""].filter(Boolean).join(" "); });
    const lo = lost(opp), lw = lost(own);
    let so = "";
    if (lo >= 40 && ["points", "fg3m", "assists", "rebounds"].includes(stat)) { so = ` მეტოქეს ${Math.round(lo)} წუთის მოთამაშეები აკლია, ამიტომ ის დასუსტებულია და ${PUSH(1)}.`; tag(1, `${opp.abbr}-ის დაკლებული შემადგენლობა`); }
    if (lw >= 40) so += ` ${own.abbr}-ს ${Math.round(lw)} წუთის მოთამაშეები აკლია, ამიტომ ${name}-ს მეტი დრო და სროლა შეიძლება ხვდეს და ${PUSH(1)}.`, tag(1, `${own.abbr}-ის დაკლებული შემადგენლობა (მეტი დრო მისთვის)`);
    out.push(["🚑", "ვინ არ თამაშობს", parts.join(" ") + so]);
  }
  const df = pj.defense;
  if (df && df.allowed != null && STAT_DAT[stat]) {
    const f = pj.def_factor, d = f == null ? 0 : f < 0.98 ? -1 : f > 1.02 ? 1 : 0, l10 = df.allowed_last10;
    tag(d, `${df.opp || opp.abbr}-ის დაცვა მის პოზიციაზე`);
    let x = `${df.opp || opp.abbr} ${name}-ის პოზიციის მოთამაშეებს საშუალოდ ${n1(df.allowed)} ${STAT_DAT[stat]} უშვებს (ლიგაში საშუალოდ ${n1(Math.round(df.league_allowed * 10) / 10)}), ამიტომ ${PUSH(d)}`;
    if (f != null && d) x += `: მოდელი მოლოდინს ${Math.round(Math.abs(1 - f) * 100)}%-ით ${f < 1 ? "ამცირებს" : "ზრდის"}`;
    x += ".";
    if (l10 != null && df.league_allowed && Math.sign(l10 - df.league_allowed) !== Math.sign(df.allowed - df.league_allowed) && Math.abs(l10 - df.league_allowed) > 0.05 * df.league_allowed)
      x += ` თუმცა ბოლო 10 თამაშში ${n1(l10)}-ს უშვებს, ანუ ${l10 > df.league_allowed ? "ლიგის საშუალოზე მეტს" : "ლიგის საშუალოზე ნაკლებს"}, ამიტომ ეს არგუმენტი სუსტია.`;
    else if (l10 != null) x += ` ბოლო 10 თამაშში ${n1(l10)}-ს უშვებს.`;
    out.push(["🎯", `რას უშვებს ${df.opp || opp.abbr} მის პოზიციაზე`, x]);
  }
  const pc = pj.pace;
  if (pc && pc.game != null) {
    const pf = pj.pace_factor, d = pf == null ? 0 : pf > 1.01 ? 1 : pf < 0.99 ? -1 : 0;
    tag(d, d > 0 ? "ჩქარი ტემპი" : "ნელი ტემპი");
    out.push(["⏱", "თამაშის ტემპი", `ამ თამაშში დაახლოებით ${n1(pc.game)} შეტევას ელიან თითო გუნდზე (${own.abbr} ჩვეულებრივ ${n1(pc.own)}, ${opp.abbr} ${n1(pc.opp)}). ${d > 0 ? `შეტევა ჩვეულებრივზე მეტი იქნება, ამიტომ ${name}-ს მეტი შანსი ექნება და ${PUSH(1)}.` : d < 0 ? `შეტევა ჩვეულებრივზე ნაკლები იქნება, ამიტომ ${name}-ს ნაკლები შანსი ექნება და ${PUSH(-1)}.` : "ეს მისი გუნდის ჩვეულებრივ ტემპს ჰგავს, ამიტომ თითქმის არაფერს ცვლის."}`]);
  }
  const rest = (sd) => { const c2 = sd.ctx; if (!c2) return null;
    const bits = [c2.b2b ? `${sd.abbr} ზედიზედ მეორე დღეს თამაშობს` : c2.rest_days != null ? `${sd.abbr}-ს ${c2.rest_days} დღე ჰქონდა დასვენება` : null,
      !sd.home && c2.road_trip_game >= 2 ? `გასვლაზე ზედიზედ ${ordKa(c2.road_trip_game)} თამაშია` : null,
      c2.games_last_7_days >= 4 ? `ბოლო 7 დღეში ${c2.games_last_7_days} თამაში აქვს` : null].filter(Boolean);
    return bits.length ? bits.join(", ") : null; };
  const ro = rest(own), rp = rest(opp);
  if (ro || rp) {
    const tiredO = own.ctx?.b2b || own.ctx?.games_last_7_days >= 4, tiredP = opp.ctx?.b2b || opp.ctx?.games_last_7_days >= 4;
    tag(tiredO && !tiredP ? -1 : tiredP && !tiredO ? 1 : 0, tiredO ? `${own.abbr}-ის დაღლა` : "მეტოქის დაღლა");
    out.push(["🔋", "დასვენება", `${[ro, rp].filter(Boolean).join(". ")}. ${tiredO && !tiredP ? `${own.abbr} უფრო დაღლილი იქნება, ამიტომ ${PUSH(-1)}.` : tiredP && !tiredO ? `მეტოქე უფრო დაღლილი იქნება, ამიტომ ${PUSH(1)}.` : tiredO && tiredP ? "ორივე გუნდი დაღლილია, ამიტომ ეს ერთმანეთს აბალანსებს." : "ორივე გუნდი დასვენებულია, ამიტომ ეს არაფერს ცვლის."}`]);
  }
  const two = (v) => (v == null ? "–" : String(Math.round(v * 100) / 100));
  const list = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " და " + a[a.length - 1]);
  let concl = kind.length ? `მოკლედ, ${list(kind)} თამაში იქნება.` : "";
  if (pros.length) concl += ` მეტისკენ სწევს ${list(pros)}.`;
  if (cons.length) concl += ` ნაკლებისკენ სწევს ${list(cons)}.`;
  if (pj.expected != null && pj.expected_neutral != null && ["over", "under"].includes(c.outlook)) {
    const dd = pj.expected - pj.expected_neutral, good = c.outlook === "over" ? dd > 0 : dd < 0, tiny = Math.abs(dd) < 0.03 * Math.max(1, pj.expected_neutral);
    concl += ` ჩვენი მოდელი მეტოქის და ტემპის გათვალისწინებით ${name}-ის მოლოდინს ${two(pj.expected_neutral)}-დან ${two(pj.expected)}-მდე ცვლის, ამიტომ თამაშის პირობები ${tiny ? "არჩეულ ფსონზე თითქმის არ მოქმედებს" : good ? "არჩეულ ფსონს ეხმარება" : "არჩეულ ფსონს ოდნავ ხელს უშლის"}.`;
  }
  concl = concl.trim();
  if (!out.length && !concl) return "";
  return `<div class="gbox"><div class="fbh">🏀 თამაში და მეტოქე <small class="muted">${esc(s.home.abbr)} – ${esc(s.away.abbr)}${s.tip ? ` · ${esc(geTip(s.tip))}` : ""}</small></div>
    ${concl ? `<p class="gconcl"><b>⇒</b> ${esc(sideWords(concl, c.outlook))}</p>` : ""}
    <div class="why3">${out.map(([i, k, v]) => `<div class="wrow"><span class="wi">${i}</span><div><small>${esc(k)}</small>${esc(sideWords(v, c.outlook))}</div></div>`).join("")}</div></div>`;
}
/* 🔢 the chances on one card, explained (Levan saw 60% on the card and other numbers elsewhere, 2026-12-23) */
function chancesBox(r, outlook) {
  const pj = r?.projection, ln = pj?.line, b = r?.bet || {}, side = ["over", "under"].includes(outlook) ? outlook : null;
  if (!side || r.prob == null) return "";
  const code = ln ? (side === "over" ? ln.p_over : ln.p_under) : null, book = ln?.book_over != null ? (side === "over" ? ln.book_over : 1 - ln.book_over) : null;
  const sk = SIDE_KA[side], bits = [`ტვინის შანსი ${pct(r.prob, 0)} Claude-ის საბოლოო აზრია, რომ ${sk} იქნება.`];
  if (code != null) bits.push(`კოდის მოდელი, რომელიც მხოლოდ რიცხვებს ითვლის (წუთები, სროლები, მეტოქე, ტემპი), ${pct(code, 0)}-ს აძლევს${pj.expected != null ? `, მოლოდინი ${String(Math.round(pj.expected * 100) / 100)}` : ""}.`);
  if (book != null) bits.push(`ბუკმეკერის კოეფიციენტიდან, მარჟის გარეშე, ${pct(book, 0)} გამოდის.`);
  if (code != null && Math.abs(r.prob - code) >= 0.08) bits.push(`ტვინი კოდზე ${Math.round(Math.abs(r.prob - code) * 100)}%-ით ${r.prob > code ? "მეტს" : "ნაკლებს"} ფიქრობს, რადგან შემადგენლობას, ახალ ამბებს და ბოლო ფორმას უფრო მეტ წონას აძლევს. ასეთი დიდი სხვაობისას ტვინის არგუმენტები ზემოთ გადაამოწმე.`);
  if (b.model_prob != null && Math.abs(b.model_prob - r.prob) >= 0.05) bits.push(`სატესტო ფსონის ჩანაწერში ${pct(b.model_prob, 0)} წერია: ეს ტვინის მოლოდინია, რომელიც ძლიერად არის მიახლოებული ბუკმეკერის შანსთან, რადგან ტვინის სიზუსტე ჯერ საკმარის თამაშზე არ შემოწმებულა. ფსონის გადაწყვეტილებას ეს არ ცვლის.`);
  return `<div class="gbox chances"><div class="fbh">🔢 რას ნიშნავს შანსები</div><p>${bits.map(esc).join(" ")}</p></div>`;
}
/* ---- ⚠️ what could still change before this game, with real chances (Levan 2026-12-23/25: "if Cade returns" is not
   enough, how likely is it, what does it change, when do we know). Code part from player_availability (official NBA
   report + this season's history of the same status); the brain's own r.risks (if any) come first. Settled things are
   not risks: they are listed apart, with the return date when it matters for later games. ---- */
const sameTeamFx = (stat) => (stat === "minutes" ? "წუთები შეიძლება შეუმცირდეს" : "წუთები და სროლები შეიძლება შეუმცირდეს");
function risksHtml(s, c) {
  const r = c.r || {}, name = c.name || "მოთამაშე", stat = c.stat, scoring = ["points", "fg3m", "assists", "rebounds"].includes(stat);
  if (!s) return "";
  const tipMs = s.tip ? new Date(s.tip).getTime() : null, played = tipMs && Date.now() > tipMs;
  if (played || s.final) return "";
  const lock = tipMs ? geTip(new Date(tipMs - 30 * 60000).toISOString()) : null;
  const when = `ოფიციალურ ტრავმების სიას მატჩამდე რეგულარულად ვამოწმებთ, საბოლოო შემოწმება კი მატჩამდე 30 წუთით ადრეა${lock ? ` (${lock})` : ""}`;
  const basis = (x) => `NBA-ის სიაში ${x.status && x.status !== "Not on the report" ? `წერია „${x.status}“` : "არ არის"}${x.sample_n ? `, ამ სეზონში ასეთ შემთხვევაში ${x.sample_n}-დან ${x.sample_missed ?? "?"}-მა გამოტოვა` : ""}`;
  const all = [...(s.own.avail || []).map((x) => ({ ...x, mine: true })), ...(s.opp.avail || []).map((x) => ({ ...x, mine: false }))];
  const ci = String(r.cancel_if || ""), named = (x) => x.name && ci.includes(x.name.split(" ").slice(-1)[0]);
  const risks = [], settled = [];
  const noDot = (x) => String(x || "").trim().replace(/[.。]+$/, "");
  const brainR = (Array.isArray(r.risks) ? r.risks : []).filter((rk) => rk && rk.what), brainTxt = brainR.map((rk) => rk.what).join(" ");
  for (const rk of brainR) risks.push(`${noDot(rk.what)}${rk.chance_pct != null ? `, შანსი დაახლოებით ${Math.round(rk.chance_pct)}%` : ""}.${rk.basis ? ` ${noDot(rk.basis)}.` : ""}${rk.effect ? ` ${rk.effect}` : ""}${rk.check ? ` ${rk.check}` : ""}`);
  const self = all.find((x) => x.player_id === c.player);
  if (self && self.miss_prob >= 0.05 && self.miss_prob < 0.9) risks.push(`${name} თვითონ შეიძლება არ ითამაშოს: შანსი დაახლოებით ${Math.round(self.miss_prob * 100)}% (${basis(self)}). თუ არ ითამაშებს, ფსონი უქმდება და თანხა ბრუნდება.`);
  for (const x of all.filter((y) => y.player_id !== c.player && (y.usual_minutes || 0) >= 15).sort((a, b) => b.usual_minutes - a.usual_minutes)) {
    const team = x.mine ? s.own.abbr : s.opp.abbr, mins = `ჩვეულებრივ ${Math.round(x.usual_minutes)} წუთი`;
    const onRep = x.status && x.status !== "Not on the report";
    if ((onRep ? x.miss_prob >= 0.1 : x.miss_prob >= 0.25) && x.miss_prob < 0.9 && !brainTxt.includes(x.name.split(" ").slice(-1)[0])) {
      const play = Math.round((1 - x.miss_prob) * 100);
      const fx = x.mine ? `თუ ითამაშებს, ${name}-ს ${sameTeamFx(stat)}, ამიტომ ეს ნაკლებისკენ სწევს.` : scoring ? `თუ ითამაშებს, ${team} უფრო ძლიერი იქნება, ამიტომ ეს ოდნავ ნაკლებისკენ სწევს.` : `თუ ითამაშებს, ${team} უფრო ძლიერი იქნება.`;
      risks.push(`${x.name} (${team}, ${mins}) საეჭვოა: ითამაშებს დაახლოებით ${play}% შანსით (${basis(x)}). ${fx}`);
    } else if (x.miss_prob >= 0.9 && (named(x) || x.mine)) {
      const back = x.return_date && String(x.return_date).slice(0, 10) > String(s.tip).slice(0, 10) ? ` ESPN-ის შეფასებით დაბრუნება ${x.return_date.slice(8, 10)}.${x.return_date.slice(5, 7)}-ს არის მოსალოდნელი, მაშინ ${x.mine ? `${name}-ს წუთები შეიძლება შეუმცირდეს და ეს სიგნალი შესუსტდეს` : `${team} გაძლიერდება`}.` : "";
      settled.push(`${x.name} (${team}, ${mins}) ამაღამ არ თამაშობს (${basis(x)}), ამიტომ ეს რისკი აღარ არის.${back}`);
    } else if (x.miss_prob < 0.1 && named(x)) settled.push(`${x.name} (${team}) ოფიციალურ სიაში ${x.status && x.status !== "Not on the report" ? `„${x.status}“-ად წერია` : "არ არის"} და ითამაშებს დაახლოებით ${Math.round((1 - x.miss_prob) * 100)}% შანსით.`);
  }
  if (!risks.length && !settled.length) return "";
  return `<div class="gbox risks"><div class="fbh">⚠️ რა შეიძლება შეიცვალოს მატჩამდე</div>
    ${risks.length ? `<div class="why3">${risks.map((t2) => `<div class="wrow"><span class="wi">⚠️</span><div>${esc(sideWords(t2, c.outlook))}</div></div>`).join("")}</div>` : `<p class="muted">ოფიციალურ სიაში ამ მატჩისთვის საეჭვო მნიშვნელოვანი მოთამაშე არ არის, ამიტომ შემადგენლობის მხრივ დიდ ცვლილებას არ ველით.</p>`}
    ${risks.length ? `<p class="muted">⏰ ${esc(when)}.</p>` : ""}
    ${settled.length ? `<div class="why3">${settled.map((t2) => `<div class="wrow"><span class="wi">✅</span><div><small>უკვე გარკვეულია</small>${esc(t2)}</div></div>`).join("")}</div>` : ""}</div>`;
}
function fillGameBox(root, c) {
  const el = root.querySelector(".gamebox");
  if (!el || !c.player || !c.date) { if (el) el.remove(); return; }
  window.NBA.gameSummary(c.player, c.date).then((s) => { el.innerHTML = (risksHtml(s, c) || "") + (gameBoxHtml(s, c) || ""); })
    .catch((e) => { el.innerHTML = `<p class="muted">თამაშის მონაცემი ვერ ჩაიტვირთა: ${esc(e.message)}</p>`; });
}
const GAMEBOX_SLOT = `<div class="gamebox"><p class="muted">🏀 თამაში და მეტოქე იტვირთება…</p></div>`;
/* ---- compact watch page (Levan 2026-12-16: page was too cluttered) ----
   key info first (player, stat, brain pick: side + line + decimal odds, result), everything else in folded sections */
const wOpen = new Set();   // folded sections the user opened, kept across re-renders
const sec = (title, body) => (body ? `<div class="sec">${title ? `<h3>${title}</h3>` : ""}${body}</div>` : "");
const fold = (key, title, body, open) => body ? `<details class="fold" data-k="${esc(key)}" ${open || wOpen.has(key) ? "open" : ""}><summary>${title}</summary><div class="fbody">${body}</div></details>` : "";
/* the brain's call for the next game as one pill: ▲ მეტი 13.5 · 1.85 */
function pickPill(outlook, line, bet, none = "არ ღირს") {
  const o = sideOdds(outlook, line, bet), ot = o ? ` · ${o}` : "", l = line != null ? " " + num(line) : "";
  return outlook === "over" ? pill(`▲ მეტი${l}${ot}`, "good") : outlook === "under" ? pill(`▼ ნაკლები${l}${ot}`, "bad") : pill(none, "mute");
}
/* last games after the signal as small chips: №? value 30min ▲ */
function gameChips(t, isMin, max = 5) {
  const games = (t.follow_up?.games || []).slice(-max);
  return games.map((g) => g.dnp ? `<span class="gchip">${missTag("OUT", g.date, g.reason)}</span>`
    : `<span class="gchip ${g.result === "over" ? "ov" : g.result === "under" ? "un" : ""}" title="${esc(gameWhen(g.date, { player: t.player_id }))} ${g.home ? "" : "@ "}${esc(g.opp || "")}${g.line != null ? ` · ხაზი ${num(g.line)}` : ""}"><b>${num(g.value, 0)}</b>${!isMin && g.minutes != null ? ` <small class="minl">${num(g.minutes, 0)}min</small>` : ""}${g.result === "over" ? " ▲" : g.result === "under" ? " ▼" : ""}</span>`).join("");
}
const noSide = (c) => (verdict(c) ? "<!-- no side: only the conclusion on top -->" : "");
const PTOP = `<div class="ptop"><p class="muted">იტვირთება…</p></div>`;
/* with a conclusion on top the rest is folded (nothing was removed); without one the card stays as it was */
const foldIf = (on, key, title, html) => (on ? `<div class="folds v2">${fold(key, title, html)}</div>` : html);
const chatFold = (k, id) => `<div class="folds v2">${fold(k + "c", "💬 ჰკითხე ტვინს", chatBox(id))}</div>`;
/* the long blocks: open as before when there is no short block (no bet, old analyses), folded under it otherwise */
function detailBlocks(r, outlook, stat, pos, k, game) {
  const g = game ? GAMEBOX_SLOT + chancesBox(r, outlook) : "";
  if (!pos) return `${whyBox(r)}${g}${whyChain(r)}${lineBox(r, stat)}${teamTiles(r)}`;
  return `<div class="folds v2">${fold(k + "a", "⚖️ მთავარი არგუმენტები და გუნდის აზრები", bossLine(r) + whyBox(r) + teamTiles(r))}${fold(k + "y", "🧩 რატომ მოხდა და ამ ხაზზე ადრე რა ხდებოდა", whyChain(r) + lineBox(r, stat))}${fold(k + "t", "🏀 თამაში, მეტოქე, რისკები და შანსები სრულად", g)}</div>`;
}
function watchFull(t, opt = {}) {
  const a = t.alert || {}, det = a.details || {}, f = t.follow_up || {}, games = f.games || [];
  const up = t.rule === "above_avg_streak", st = TRACK[t.auto_status] || [t.auto_status, "mute"];
  const isMin = t.stat === "minutes", an = t.analysis, r = an?.result || {}, k = `w${t.id}`;
  const nb = t.obs.filter((o) => o.notable && o.kind !== "game" && o.kind !== "missed");
  const lineNow = f.next_line || (a.prop ? { line: a.prop.line, date: a.prop.game_date } : null);
  const cmts = a.comments || [];
  const pa = an ? posArgs({ r, outlook: an.outlook, line: an.line, name: a.name || det.player_name, player: t.player_id, date: an.next_game_date, grade: an.grade }) : null, pos = pa ? positionBox(pa) || noSide(pa) : "";
  const followTbl = games.length ? `<div class="table-wrap"><table class="follow"><thead><tr><th>თარიღი</th><th>მეტოქე</th><th class="num">${esc(STAT_KA[t.stat] || t.stat)}</th><th class="num">ბაზრის ხაზი</th><th>ხაზთან</th><th>სიგნალთან</th></tr></thead>
      <tbody>${games.map((g) => `<tr><td>${esc(gameWhen(g.date, { player: t.player_id }))}</td><td>${g.home ? "" : "@ "}${esc(g.opp)}</td>${g.dnp
        ? `<td colspan="4">${missTag("OUT", g.date, g.reason)} <small class="muted">${esc(missReason(g))}</small></td>`
        : `<td class="num"><b>${num(g.value, 0)}</b>${!isMin && g.minutes != null ? ` <small class="minl">${num(g.minutes, 0)}min</small>` : ""}${otTag(t.ot?.[g.game_id])}</td><td class="num">${g.line != null ? num(g.line) : `<span class="muted">–</span>`}</td>
          <td>${g.result ? pill(g.result === "over" ? "▲ მეტი" : g.result === "under" ? "▼ ნაკლები" : "ზუსტად", g.result === "over" ? "good" : g.result === "under" ? "bad" : "mute") : ""}</td>
          <td>${g.vs_signal ? pill(VS_SIGNAL[g.vs_signal][0], g.vs_signal === "cont" ? (up ? "good" : "bad") : g.vs_signal === "opposite" ? (up ? "bad" : "good") : "mute") : ""}</td>`}</tr>`).join("")}</tbody></table></div>
      ${!isMin && f.avg_minutes != null ? `<div class="facts"><span>⏱ წუთი: ${num(f.avg_minutes)}${f.minutes_baseline ? ` (ჩვეულებრივ ${num(f.minutes_baseline)})` : ""}</span></div>` : ""}` : "";
  const mline = lineNow || t.line_at_mark != null ? `<div class="mline">ბაზრის ხაზი: ${t.line_at_mark != null ? `<span class="muted">მონიშვნისას</span> <b>${num(t.line_at_mark)}</b>` : ""}${t.line_at_mark != null && lineNow ? ` <span class="arrow">→</span> ` : ""}${lineNow ? `<span class="muted">შემდეგი მატჩი (${esc(gameWhen(lineNow.date, { player: t.player_id }))})</span> <b>${num(lineNow.line)}</b>` : ""}</div>` : "";
  return `<div class="alert watch wc wfull">
    <div class="top"><div class="who">${a.headshot ? `<img class="avatar" src="${esc(a.headshot)}" alt="" loading="lazy">` : ""}
      <div><b class="click" data-player="${esc(t.player_id)}" style="cursor:pointer">${esc(a.name || det.player_name || t.player_id)}</b><small>${esc(a.team || "")} · <b class="statn">${esc(STAT_KA[t.stat] || t.stat)}</b>${a.mins?.gp != null && a.team_gp ? ` ${availPill(a.mins.gp, a.team_gp)}` : ""}</small></div></div>
      <div style="text-align:right">${pill(st[0], st[1])}</div></div>
    ${pos ? verdictBox(pa) : PTOP}
    ${heroBox({ brief: !!pos, outlook: an?.outlook, line: an?.line, bet: r.bet, grade: an?.grade, actual: an?.actual, actual_minutes: an?.actual_minutes,
      expected: an?.expected, confidence: an?.confidence, date: an?.next_game_date, player: t.player_id, stat: t.stat, r })}
    ${an && !GRADE[an.grade] ? siteRow(t.sites, an.outlook, an.line) : ""}
    ${!an ? `<p class="muted">${t.auto_status === "finished" ? "დაკვირვება დასრულდა, ტვინი აღარ აანალიზებს" : "ტვინის ანალიზი ჯერ არ არის"}</p>` : ""}
    ${pos || stageBox(r) + tgLog(t) + detailBlocks(r, an?.outlook, t.stat, "", k, !!an)}
    ${lessonLine(r)}${opt.why || ""}
    ${pos ? "" : chatBox(t.alert_id)}
    ${foldIf(pos, k + "p", "📈 ფორმა და გრაფიკი", `${pos ? PTOP : ""}<div class="formbox"><div class="fbh">📊 ფორმა</div>
    <div class="change sm"><span class="pill ${up ? "good" : "bad"}">${up ? "▲" : "▼"}</span>
      <span class="muted"><small>საშუალო</small> ${num(t.baseline)}${!isMin && (det.minutes_baseline ?? f.minutes_baseline) != null ? ` <small class="minl">${num(det.minutes_baseline ?? f.minutes_baseline, 0)}min</small>` : ""}${fewGames(det.games_in_baseline)}</span><span class="arrow">→</span><span><small class="muted">სიგნალი (ბოლო ${t.window_games || 3}):</small> ${slotsHtml(det, a, isMin) || (t.signal_values || []).map((v) => num(v, 0)).join(" · ")}</span></div>
    ${games.length ? `<div class="after"><small class="muted">სიგნალის შემდეგ (${f.played}, საშ. <b>${num(f.avg)}</b>${f.over + f.under ? `, ხაზზე ▲${f.over}/▼${f.under}` : ""}):</small> ${gameChips(t, isMin)}</div>` : ""}
    ${afterLine(a.after ? { later: [], next: a.after.next } : null)}
    ${mline}</div>`)}
    ${t.note ? `<div class="note">📝 ${esc(t.note)}</div>` : ""}
    ${cmts.length ? `<div class="note">💬 <b>${esc(cmts[cmts.length - 1].author)}:</b> ${esc(cmts[cmts.length - 1].body)}</div>` : ""}
    ${foldIf(pos, k + "z", "📚 სრული ანალიზი: ყველა დეტალი", `${pos ? stageBox(r) + tgLog(t) + detailBlocks(r, an?.outlook, t.stat, pos, k, !!an) : ""}
    <div class="folds v2">
      ${an ? fold(k + "f", `🔮 რა მოქმედებს შემდეგ მატჩზე${r.forecast?.factors?.length ? ` (${r.forecast.factors.length})` : ""}`, forecastBlock(r, an.next_game_date, t.player_id, an.outlook)) : ""}
      ${fold(k + "b", `🧠 სრული ანალიზი`, tConcl(t) + brainBox(t, true))}
      ${fold(k + "g", `🏀 თამაშები სიგნალის შემდეგ${games.length ? ` (${games.length})` : ""} · ინფო`, `<p class="muted"><span title="სიგნალი პირველად გამოჩნდა">📅 სიგნალი ${esc(sigDate(a.created_at))}${a.created_at ? ` (${Math.max(0, Math.floor((Date.now() - new Date(a.created_at)) / 864e5))} დღის წინ)` : ""}</span> · ${up ? "▲ მატება" : "▼ კლება"} · მონიშნა ${esc(t.added_by || "")} ${fmtDate(t.created_at)}</p>${a.conclusion && a.status === "concluded" ? `<p>${esc(a.conclusion)}</p>` : ""}` + (followTbl || `<p class="muted">${f.evaluated_at ? "სიგნალის შემდეგ გუნდს ჯერ არ უთამაშია." : "პირველი შედეგები ყოველდღიური 15:00-ის გაშვების შემდეგ გამოჩნდება."}</p>`))}
      ${t.obs.length ? fold(k + "o", `📓 შენიშვნები${nb.length ? ` · ${nb.length} საყურადღებო` : ""} · ჟურნალი (${t.obs.length})`, `${nb.length ? `<div class="feed">${nb.slice(0, 6).map(obsLine).join("")}</div><h3>სრული ჟურნალი</h3>` : ""}<div class="feed">${t.obs.map(obsLine).join("")}</div>`) : ""}
      ${fold(k + "m", `💬 კომენტარები (${cmts.length})`, `<div class="comments">${cmts.map((c) => `<div class="cmt"><b>${esc(c.author)}</b> <small class="muted">${fmtDate(c.created_at)}</small><div>${esc(c.body)}</div></div>`).join("")}
        <form class="cform" data-alert="${t.alert_id}" data-auto="0"><input name="body" placeholder="კომენტარი…" maxlength="2000" autocomplete="off"><button class="btn sm">➤</button></form></div>`, cmts.length > 0)}
    </div>`)}${pos ? chatFold(k, t.alert_id) : ""}
    <div class="actions">${t.active && t.auto_status !== "finished" ? bellBtn(t, t.alert_id) + `<button class="chip sm deepbtn" data-deep="${t.id}" ${t.deepPending ? "disabled" : ""} title="სრული კვლევა: მეტოქის სტილი, ვინ დაიცავს, სასტარტოები, სცენარები. ~120-150k ტოკენი">${t.deepPending ? "⏳ ღრმა ანალიზი რიგშია" : "🔬 ღრმა ანალიზი"}</button>` : ""}
      <button class="chip sm" data-track="${t.alert_id}" data-on="${t.active ? 1 : 0}">${t.active ? "✕ შეწყვეტა" : "↩ განახლება"}</button></div></div>`;
}
/* signals the brain picked and analysed on its own (agents/watch_brain.py scout). route = which of the three free searches
   over all lines found him, late = a search after somebody dropped out in the night (agents/scout_pool.py, 26.12) */
const ROUTE = { form: ["📈", "ფორმა", "ბოლო 3 მატჩში თავის საშუალოს შორდება"], situation: ["🔀", "სიტუაცია", "მის გარშემო რაღაც შეიცვალა"],
  number: ["🔢", "ჩვენი რიცხვი", "ჩვენი გათვლა, სეზონის საშუალო და ბოლო 5 მატჩი ხაზის ერთ მხარესაა"], late: ["🌙", "ღამის სიახლე", "23:00-ის შემდეგ თანაგუნდელი გამოაკლდა"] };
const routeTag = (w) => (ROUTE[w?.route] ? ` · <span title="${esc(ROUTE[w.route][2])}">${ROUTE[w.route][0]} ${ROUTE[w.route][1]}</span>` : "");
function routeBox(w) {
  const t = ROUTE[w?.route];
  if (!t) return "";
  return `<div class="gbox"><div class="fbh">${t[0]} როგორ იპოვა: ${t[1]}</div><p>${esc(t[2])}.${w.reason ? ` ${esc(w.reason)}` : ""}</p>${
    w.situations?.length ? `<p class="muted">რა ხდება მის გარშემო: ${esc(w.situations.join("; "))}.</p>` : ""}${
    w.minutes_gain ? `<p class="muted">ამის გამო მის წუთებს დაახლოებით ${esc(num(w.minutes_gain))}-ით მეტს ველით.</p>` : ""}${
    w.boss === "opus" ? `<p class="muted">ღამის ორი საუკეთესოდან ერთ-ერთია, ამიტომ საბოლოო გადაწყვეტილება Opus-მა მიიღო.</p>` : ""}</div>`;
}
function proposalFull(x, opt = {}) {
  const r = x.result || {}, k = `p${x.alert_id}_${x.proposal_date}`;
  const pa = posArgs({ r, outlook: x.outlook, line: x.line, name: x.name, player: x.player_id, date: x.next_game_date || x.proposal_date, grade: x.grade }), pos = positionBox(pa) || noSide(pa);
  const why = x.why_picked && !x.why_picked.route ? `<p class="muted">რატომ აირჩია: ფორმა ხაზს ${esc(x.why_picked.gap_pct)}%-ით შორდება${x.why_picked.minutes_change_pct >= 10 ? `, წუთები ${esc(x.why_picked.minutes_change_pct)}%-ით შეიცვალა` : ""}${x.why_picked.model_edge_pct != null ? `, მოდელის შანსი ბუკმეკერისას ${x.why_picked.model_edge_pct > 0 ? "+" : ""}${esc(x.why_picked.model_edge_pct)}%-ით სცდება` : ""}</p>` : "";
  const body = `<div class="brain">${why}
      ${r.outlook_note ? `<p class="muted">${esc(r.outlook_note)}</p>` : ""}
      ${r.cause ? `<p><span class="muted">რატომ:</span> ${esc(r.cause)}</p>` : ""}
      ${r.matchup ? `<p><span class="muted">⚔️ მეტოქე:</span> ${esc(r.matchup)}</p>` : ""}
      ${modelLine(r)}
      ${r.role_next ? `<p><span class="muted">🎯 როლი:</span> ${esc(r.role_next)}</p>` : ""}
      <div class="outlook">${x.confidence ? `<span class="muted">საიმედოობა: ${esc(CONF[x.confidence] || x.confidence)}</span>` : ""}</div>
      ${r.strategy ? `<p><span class="muted">სტრატეგია:</span> ${esc(r.strategy)}</p>` : ""}
      ${brainBet(r, true)}
      <small class="muted">${x.usage ? `${fmtTok(x.usage.total)} ტოკენი` : ""}</small></div>`;
  return `<div class="alert watch wc wfull"><div class="top"><div class="who">${x.headshot ? `<img class="avatar" src="${esc(x.headshot)}" alt="" loading="lazy">` : ""}
      <div><b class="click" data-player="${esc(x.player_id)}" style="cursor:pointer">${esc(x.name)}</b><small><b class="statn">${esc(STAT_KA[x.stat] || x.stat)}</b> · ${esc(window.NBA.teamAbbr(x.player_id))} · ${esc(shortDay(x.proposal_date))}${routeTag(x.why_picked)}</small></div></div></div>
    ${pos ? verdictBox(pa) : PTOP}
    ${heroBox({ brief: !!pos, outlook: x.outlook, line: x.line, bet: r.bet, grade: x.grade, actual: x.actual, actual_minutes: x.actual_minutes,
      expected: x.expected, confidence: x.confidence, date: x.next_game_date || x.proposal_date, player: x.player_id, stat: x.stat, r })}
    ${GRADE[x.grade] ? "" : siteRow(x.sites, x.outlook, x.line)}
    ${pos || stageBox(r) + tgLog(x) + routeBox(x.why_picked) + detailBlocks(r, x.outlook, x.stat, "", k, true)}
    ${lessonLine(r)}${opt.why || ""}
    ${pos ? "" : chatBox(x.alert_id)}
    ${reviewLine(x.review) ? `<div class="brain slim">${reviewLine(x.review)}</div>` : ""}
    ${pos ? foldIf(true, k + "p", "📈 ფორმა და გრაფიკი", PTOP) : ""}
    ${foldIf(pos, k + "z", "📚 სრული ანალიზი: ყველა დეტალი", `${pos ? stageBox(r) + tgLog(x) + routeBox(x.why_picked) + detailBlocks(r, x.outlook, x.stat, pos, k, true) : ""}
    <div class="folds v2">
      ${fold(k + "f", `🔮 რა მოქმედებს შემდეგ მატჩზე${r.forecast?.factors?.length ? ` (${r.forecast.factors.length})` : ""}`, forecastBlock(r, x.next_game_date || x.proposal_date, x.player_id, x.outlook))}
      ${fold(k + "b", "🧠 დეტალები · სრული ანალიზი", pConcl(x) + (r.headline ? `<p class="hl">${esc(r.headline)}</p>` : "") + body)}
    </div>`)}${pos ? chatFold(k, x.alert_id) : ""}
    <div class="actions">${GRADE[x.grade] ? "" : bellBtn(x, x.alert_id)}<button class="chip sm" data-track="${x.alert_id}" data-on="0">👁 დაკვირვებაში დამატება</button></div></div>`;
}


/* "📌 conclusion for the next game": one plain sentence from the brain's stored call (no extra tokens), Levan 2026-12-17 */
/* whole sentences only (Levan 2026-12-18: "sentences are cut in the middle"): never cut inside a sentence */
const cut2 = (x) => String(x || "").trim();
const cut = (x, n) => { x = String(x || "").trim(); return x.length > n ? x.slice(0, n).replace(/\s+\S*$/, "") + "…" : x; };
/* the "for" half of the brain's bet reason, without its label ("under-ის სასარგებლოდ:", "მომხრე:") */
const proPart = (x) => cut2(String(x || "").split(/[.;]\s*(?=(?:მთავარი |ყველაზე ძლიერი )?წინააღმდეგ)/)[0].replace(/^[^:]{0,45}:\s*/, ""), 150);
function conclusion(c) {
  // c: { outlook, line, bet, grade, actual, actual_minutes, date, player, stat, betReason, cancelIf, finished }
  const b = c.bet || {}, side = c.outlook === "over" || c.outlook === "under";
  const tip = c.date ? (window.NBA.tipOfPlayer(c.player, c.date) || null) : null;
  const when = c.date ? gameWhen(c.date, { player: c.player }) : "";
  const played = tip ? Date.now() > new Date(tip).getTime() + 3 * 36e5 : false;
  const statKa = STAT_KA[c.stat] || c.stat || "";
  if (c.finished && !c.outlook) return `<div class="concl mute">📌 დაკვირვება დასრულდა, ახალ მატჩზე დასკვნა აღარ კეთდება.</div>`;
  if (!c.outlook) return `<div class="concl mute">📌 დასკვნა ჯერ არ არის: ტვინი შემდეგ განახლებაზე გააანალიზებს.</div>`;
  const o = sideOdds(c.outlook, c.line, b);
  const pickTxt = side ? `${c.outlook === "over" ? "▲ მეტი" : "▼ ნაკლები"} ${num(c.line)} ${esc(statKa)}${o ? ` (${o})` : ""}` : "";
  let head, cls;
  if (GRADE[c.grade] && c.grade !== "no_call") {
    head = side ? `${when}: ვაკვირდებოდით ${pickTxt}. ${GRADE[c.grade][0]}${factTxt(c.actual, c.actual_minutes)}` : `${when}: ფსონს არ ვაკვირდებოდით${factTxt(c.actual, c.actual_minutes)}`;
    cls = side ? GRADE[c.grade][1] : "mute";
  } else if (side) {
    head = `${when}: ${played ? "ვაკვირდებოდით" : "ვაკვირდებით"} ${pickTxt}`; cls = c.outlook === "over" ? "good" : "bad";
  } else {
    head = `${when}: ამ მატჩზე ფსონს ${played ? "არ ვაკვირდებოდით" : "არ ვაკვირდებით"}`; cls = "mute";
  }
  const lean = !side && b.placed && b.lean && b.side;
  const betTxt = side ? (b.placed ? `🎯 სატესტო ფსონი დაიდო${b.tier === "low" ? " (დაბალი საიმედოობა)" : ""}` : b.why_not ? (!played && notYet(b)) || `ფსონი არ დაიდო, რადგან ${esc(b.why_not)}` : "")
    : lean ? `🧪 საცდელი ფსონი დაიდო: ${b.side === "over" ? "▲ მეტი" : "▼ ნაკლები"} ${num(b.line)}${b.odds ? ` (${decOdds(b.odds)})` : ""}, ტვინის აზრით უპირატესობა მცირეა`
    : (b.why_not ? `მიზეზი: ${esc(b.why_not)}` : "");
  const lowWhy = (String(c.betReason || "").split(/წინააღმდეგ\S*:?\s*/)[1] || "").replace(/^არგუმენტი\s+(?:(?:ის არის|ისაა), რომ\s+)?/, "");
  const why = (side && c.betReason ? `<div>რატომ: ${esc(proPart(c.betReason))}</div>` : "") + (b.placed && (c.prob ?? b.prob) != null ? `<div>${edgeTxt(b, c.prob)}</div>` : "")
    + (b.tier === "low" && lowWhy ? `<div class="muted">„დაბალი საიმედოობა“ = ტვინი დარწმუნებული არ არის, რადგან: ${esc(lowWhy)}</div>` : "");
  const cancel = side && c.cancelIf && !played ? `<div class="muted">⛔ ${/\S\s+თუ\s/.test(c.cancelIf) && !/^თუ\s/.test(c.cancelIf) ? "" : "გეგმა იცვლება, თუ "}${esc(String(c.cancelIf).replace(/^თუ\s+/, ""))}</div>` : "";
  const wait = played && !GRADE[c.grade] ? `<div class="muted">⏳ მატჩი გავიდა, შედეგი მალე ჩაიტვირთება</div>` : "";
  return `<div class="concl ${cls}"><b>📌 ${head}</b>${betTxt ? `<div class="cb">${betTxt}</div>` : ""}${why}${cancel}${wait}</div>`;
}
const tConcl = (t) => { const an = t.analysis, r = an?.result || {}; return conclusion({ outlook: an?.outlook, line: an?.line, bet: r.bet, grade: an?.grade, actual: an?.actual, actual_minutes: an?.actual_minutes,
  date: an?.next_game_date, player: t.player_id, stat: t.stat, betReason: r.bet_reason, cancelIf: r.cancel_if, finished: t.auto_status === "finished", prob: r.prob }); };
const pConcl = (x) => { const r = x.result || {}; return conclusion({ outlook: x.outlook, line: x.line, bet: r.bet, grade: x.grade, actual: x.actual, actual_minutes: x.actual_minutes,
  date: x.next_game_date || x.proposal_date, player: x.player_id, stat: x.stat, betReason: r.bet_reason, cancelIf: r.cancel_if, prob: r.prob }); };
/* why a bet is "low": the numbers behind it (calibrated chance vs the bookmaker's, edge vs the 2% value bar) — Levan 2026-12-17 */
const MIN_EDGE = 0.02;
function edgeTxt(b, own) {
  const p = own ?? b?.prob;
  if (!b || p == null || b.implied == null) return "";
  const e = p - b.implied;
  // 2026-12-18: no +2% bar any more (the brain decides), so no "(ზღვარი +2%)"; one chance = the brain's own
  return `<span class="edge ${e > 0 ? "ok" : "no"}" title="ტვინის შანსი vs ბუკმეკერის კოეფიციენტიდან გამოთვლილი შანსი">ტვინი ${pct(p, 0)} · ბაზარი ${pct(b.implied, 0)} · სხვაობა ${e > 0 ? "+" : ""}${(e * 100).toFixed(1)}%</span>`;
}
/* list on top of the page: every side the brain is watching for an upcoming game */
function todayBets(items, props) {
  const rows = [];
  items.forEach((t) => { const an = t.analysis, b = an?.result?.bet; if (!an || GRADE[an.grade]) return;
    if (["over", "under"].includes(an.outlook)) rows.push({ key: "w" + t.id, name: t.alert?.name, stat: t.stat, outlook: an.outlook, line: an.line, bet: b, r: an.result, date: an.next_game_date, player: t.player_id, src: "" });
    else if (b?.lean && b.placed && b.side) rows.push({ key: "w" + t.id, name: t.alert?.name, stat: t.stat, outlook: b.side, line: b.line, bet: b, date: an.next_game_date, player: t.player_id, src: "🧪" }); });
  // a proposal he has marked since lives on as his signal: one decision per player and stat, not two that may disagree
  const mine = new Set(items.filter((t) => t.active !== false).map((t) => t.player_id + "|" + t.stat));
  (props || []).forEach((x) => { if (!mine.has(x.player_id + "|" + x.stat) && ["over", "under"].includes(x.outlook) && !GRADE[x.grade]) rows.push({ key: `p${x.alert_id}_${x.proposal_date}`, name: x.name, stat: x.stat, outlook: x.outlook, line: x.line, bet: x.result?.bet, r: x.result, date: x.next_game_date || x.proposal_date, player: x.player_id, src: "💡" }); });
  // one bet = one row, also when he marked two signals on the same player and stat (Sam Hauser, Levan 2026-12-28)
  const one = {}; rows.forEach((r) => { const k = [r.player, r.date, r.stat, r.outlook, Number(r.line)].join("|"); if (one[k]) one[k].sib.push(r.key); else one[k] = { ...r, sib: [r.key] }; });
  const up = Object.values(one).map((r) => ({ ...r, tip: window.NBA.tipOfPlayer(r.player, r.date) })).filter((r) => !r.tip || Date.now() < new Date(r.tip).getTime() + 3 * 36e5)
    .sort((a, b) => readyGroup(a.r) - readyGroup(b.r) || String(a.tip || a.date).localeCompare(String(b.tip || b.date)) || statRank(a.stat) - statRank(b.stat));
  if (!up.length) return `<div class="card tbets"><h2>📌 ფსონები, რომლებსაც ვაკვირდებით</h2><p class="muted" style="margin:0">მომავალ მატჩებზე ტვინს ჯერ არჩევანი არ აქვს. დღისით მხოლოდ მონაცემები გროვდება, ანალიზი 23:00-ზე კეთდება.</p></div>`;
  return `<div class="card tbets"><h2>📌 ფსონები, რომლებსაც ვაკვირდებით <small class="muted" style="font-weight:400">მომავალი მატჩები · 💡 = ტვინის შეთავაზება · 🧪 = საცდელი (ტვინის აზრით არ ღირს)</small></h2>
    <div class="table-wrap"><table><thead><tr><th>მატჩი</th><th>მოთამაშე</th><th>სტატისტიკა</th><th>ფსონი</th><th>სტატუსი</th><th>რიცხვებში</th></tr></thead><tbody>
    ${up.map((r, i) => { const o = sideOdds(r.outlook, r.line, r.bet), gr = readyGroup(r.r);
      return `${!i || readyGroup(up[i - 1].r) !== gr ? `<tr class="grow g${gr}"><td colspan="6">${W_GROUPS[gr][0]} <small class="muted">${W_GROUPS[gr][1]}</small></td></tr>` : ""}<tr class="click" data-open="${esc(r.key)}"${r.sib.length > 1 ? ` data-sib="${esc(r.sib.join(","))}"` : ""}><td>${esc(gameWhen(r.date, { player: r.player }))}</td><td><b>${esc(r.name || "")}</b>${inTeam(r.player)} ${r.src}${r.sib.length > 1 ? ` <small class="muted">${r.sib.length} სიგნალი</small>` : ""}</td><td>${esc(STAT_KA[r.stat] || r.stat)}</td>
      <td>${pill(`${r.outlook === "over" ? "▲ მეტი" : "▼ ნაკლები"} ${num(r.line)}${o ? ` · ${o}` : ""}`, r.outlook === "over" ? "good" : "bad")}</td><td>${r.r?.stage ? `${stagePill(r.r)}${handLine(r.r)}` : r.bet?.placed ? (r.src === "🧪" ? "🧪 საცდელი" : r.bet?.tier === "low" ? "🎯 დაიდო <small class=\"muted\">(დაბალი)</small>" : "🎯 დაიდო") : `<small class="muted">${esc(r.bet?.why_not || "არა")}</small>`}</td><td>${edgeTxt(r.bet)}</td></tr>`; }).join("")}
    </tbody></table></div></div>`;
}

/* 🔮 the brain's own forecast for the next game, factor by factor (Levan 2026-12-17: weigh everything, show it clearly).
   Older analyses have no 'forecast' yet: their matchup / role / model lines are shown the same way */
/* towards OUR side (position.js), not towards more / less */
const FD = { 1: ["✅", "good", "ამყარებს ფსონს"], [-1]: ["⚠️", "bad", "ასუსტებს ფსონს"], 0: ["•", "mute", "არაფერს ცვლის"] }, FD_ORD = { 1: 0, [-1]: 1, 0: 2 };
const FX = { "+": ["▲", "good"], "-": ["▼", "bad"], "0": ["•", "mute"] };
function forecastBlock(r, date, player, side) {
  if (!r) return "";
  let fs = r.forecast?.factors || [], verdict = r.forecast?.verdict;
  if (!fs.length) fs = [["მეტოქე", r.matchup], ["როლი და წუთები", r.role_next], ["მოდელი", r.projection?.text], ["შესწორება", r.model_adjust], ["ხანგრძლივობა", r.duration_note]]
    .filter((x) => x[1]).map(([k, text]) => ({ k, text, effect: "0" }));
  if (!fs.length && !verdict) return "";
  return `<div class="fcast"><div class="fh">🔮 პროგნოზი${date ? `: ${esc(gameWhen(date, { player }))}` : ""}</div>
    ${isSide(side) && fs.some((x) => factorDir(x, side)) ? fs.slice().sort((a, b) => FD_ORD[factorDir(a, side)] - FD_ORD[factorDir(b, side)] || (b.weight || 1) - (a.weight || 1)).map((x) => { const e = FD[factorDir(x, side)]; return `<div class="fr"><span class="fe ${e[1]}">${e[0]}</span><span><b>${esc(x.k)}</b> <span class="fw fe ${e[1]}">${e[2]}</span>: ${esc(sideWords(x.text, side))}</span></div>`; }).join("")
      : fs.map((x) => { const e = FX[x.effect] || FX["0"]; return `<div class="fr"><span class="fe ${e[1]}">${x.effect === "0" ? e[0] : e[0].repeat(x.weight || 1)}</span><span><b>${esc(x.k)}:</b> ${esc(x.text)}</span></div>`; }).join("")}
    ${verdict ? `<div class="fv">⇒ ${esc(verdict)}</div>` : ""}</div>`;
}

/* 📈 how the average moved game by game (Levan 2026-12-17, inside the opened card): bars = each game (red minutes under),
   solid line = season average up to that game, orange line = average of the last N games, dashed = market line now */
function avgChart(log, stat, win, sigDay, line) {
  const g = (log || []).filter((r) => !r.did_not_play && +r.minutes > 0 && r[stat] != null);
  if (g.length < 3) return `<p class="muted">ამ სეზონში ჯერ ცოტა თამაშია დიაგრამისთვის.</p>`;
  const v = g.map((r) => Number(r[stat]) || 0), n = v.length, N = win || 3;
  const cum = v.map((_, i) => v.slice(0, i + 1).reduce((a, b) => a + b, 0) / (i + 1));
  const roll = v.map((_, i) => (i + 1 >= N ? v.slice(i + 1 - N, i + 1).reduce((a, b) => a + b, 0) / N : null));
  const W = 900, H = 230, L = 30, R = 10, T = 12, B = 42, hi = Math.max(...v, line || 0, 1) * 1.1;
  const bw = (W - L - R) / n, x = (i) => L + bw * i + bw / 2, y = (val) => T + (H - T - B) * (1 - val / hi);
  const path = (arr) => arr.map((val, i) => (val == null ? "" : `${arr[i - 1] == null ? "M" : "L"}${x(i).toFixed(1)},${y(val).toFixed(1)}`)).join("");
  const si = sigDay ? g.findIndex((r) => String(r.date) >= String(sigDay).slice(0, 10)) : -1;
  const ticks = [0, hi / 2, hi].map((t) => `<text x="${L - 4}" y="${y(t) + 3}" text-anchor="end">${num(t, 0)}</text>`).join("");
  return `<svg class="chart avgc" viewBox="0 0 ${W} ${H}" style="width:100%;height:auto">${ticks}
    ${v.map((val, i) => `<rect class="bar" x="${(x(i) - bw * 0.35).toFixed(1)}" width="${(bw * 0.7).toFixed(1)}" y="${y(val).toFixed(1)}" height="${(y(0) - y(val)).toFixed(1)}" opacity=".35"><title>${esc(dmOf(g[i].date))} ${g[i].home ? "" : "@"}${esc(g[i].opp || "")}: ${num(val, 0)} (${num(g[i].minutes, 0)} წუთი) · სეზონის საშ. ${num(cum[i])}${roll[i] != null ? ` · ბოლო ${N}: ${num(roll[i])}` : ""}</title></rect>
      <text x="${x(i).toFixed(1)}" y="${H - B + 12}" text-anchor="middle">${num(val, 0)}</text><text class="min" x="${x(i).toFixed(1)}" y="${H - B + 22}" text-anchor="middle">${num(g[i].minutes, 0)}min</text>
      ${i % Math.ceil(n / 12) === 0 ? `<text x="${x(i).toFixed(1)}" y="${H - 6}" text-anchor="middle">${esc(dmOf(g[i].date))}</text>` : ""}`).join("")}
    ${line != null ? `<line x1="${L}" x2="${W - R}" y1="${y(line)}" y2="${y(line)}" stroke="var(--warn)" stroke-dasharray="5 4"/><text x="${W - R}" y="${y(line) - 3}" text-anchor="end" style="fill:var(--warn)">ხაზი ${num(line)}</text>` : ""}
    ${si > 0 ? `<line x1="${(x(si) - bw / 2).toFixed(1)}" x2="${(x(si) - bw / 2).toFixed(1)}" y1="${T}" y2="${H - B}" stroke="var(--muted)" stroke-dasharray="2 3"/><text x="${(x(si) - bw / 2 + 3).toFixed(1)}" y="${T + 8}">სიგნალი</text>` : ""}
    <path d="${path(cum)}" fill="none" stroke="var(--info)" stroke-width="2.4"/>
    <path d="${path(roll)}" fill="none" stroke="var(--accent)" stroke-width="2"/>
    ${[cum, roll].map((arr, k) => arr.map((val, i) => (val == null ? "" : `<circle cx="${x(i).toFixed(1)}" cy="${y(val).toFixed(1)}" r="2.2" fill="${k ? "var(--accent)" : "var(--info)"}"/>`)).join("")).join("")}
  </svg><div class="avgleg"><span><i style="background:var(--info)"></i>სეზონის საშუალო (იმ თამაშამდე) ${num(cum[n - 1])}</span><span><i style="background:var(--accent)"></i>ბოლო ${N} თამაშის საშუალო ${num(roll[n - 1])}</span>${line != null ? `<span><i style="background:var(--warn)"></i>ბაზრის ხაზი ${num(line)}</span>` : ""}<span class="muted">სვეტი = თამაშის შედეგი, ქვემოთ წითლად წუთები</span></div>`;
}
/* player's season numbers + "form by game" chart with stat buttons, same as the player page (Levan 2026-12-17: wanted on the signal card too) */
function playerTop(d, key, avg) {
  const a = d.avg || {};
  return `<div class="statline">${[["თამაში", d.team_gp ? `<span class="${"av-" + (availCls(a.gp ?? 0, d.team_gp) || "")}" title="${esc(availTip[availCls(a.gp ?? 0, d.team_gp)] || "")}">${a.gp ?? 0}/${d.team_gp}</span>` : a.gp], ["PTS", num(a.points)], ["MIN", num(a.minutes)], ["REB", num(a.rebounds)], ["AST", num(a.assists)], ["STL", num(a.steals)], ["BLK", num(a.blocks)], ["3PM", num(a.fg3m)], ["FG%", num(a.fg_pct)], ["3P%", num(a.fg3_pct)]]
      .map(([l, v]) => `<div><b>${v ?? "–"}</b><small>${l}</small></div>`).join("")}</div>
    <div class="toolbar" style="justify-content:space-between"><h3 style="margin:0">ფორმა თამაშების მიხედვით</h3>
      <div class="chips pkeys">${Object.entries(STAT_KA).map(([k, l]) => `<button class="chip ${k === key ? "on" : ""}" data-k="${k}">${l}</button>`).join("")}${avg ? `<button class="chip ${key === "__avg" ? "on" : ""}" data-k="__avg" title="როგორ იცვლებოდა საშუალო თამაშიდან თამაშამდე">📈 საშუალო (${esc(STAT_KA[avg.stat] || avg.stat)})</button>` : ""}</div></div>
    <div class="pchart mt"></div><p class="muted pnote" style="margin:4px 0 0">წყვეტილი ხაზი = სეზონის საშუალო</p>`;
}
function fillPlayerTop(root, d, stat, avg) {
  // avg = { stat, win, sigDay, line }: adds the "📈 საშუალო" button (the average-over-time chart, Levan 2026-12-18: moved up here)
  const box = root.querySelector(".ptop");
  if (!box) return;
  let key = STAT_KA[stat] ? stat : "points";
  box.innerHTML = playerTop(d, key, avg);
  const draw = () => {
    box.querySelector(".pchart").innerHTML = key === "__avg" ? avgChart(d.log, avg.stat, avg.win || 3, avg.sigDay, avg.line) : barChart(d.log, key, (d.avg || {})[key]);
    box.querySelector(".pnote").hidden = key === "__avg";
  };
  draw();
  box.querySelectorAll(".pkeys [data-k]").forEach((b) => (b.onclick = () => { key = b.dataset.k; box.querySelectorAll(".pkeys .chip").forEach((c) => c.classList.toggle("on", c === b)); draw(); }));
}
async function fillAvgChart(root, t) {
  try {
    const d = await api(`/api/player/${t.player_id}`);
    const f = t.follow_up || {}, a = t.alert || {};
    const line = f.next_line?.line ?? a.prop?.line ?? t.analysis?.line ?? null;
    fillPlayerTop(root, d, t.stat, { stat: t.stat, win: t.window_games || 3, sigDay: a.details?.window_start || a.created_at, line });
  } catch (e) { const pt = root.querySelector(".ptop"); if (pt) pt.innerHTML = `<p class="muted">დიაგრამა ვერ ჩაიტვირთა: ${esc(e.message)}</p>`; }
}
/* small card on the page: only the most important; click opens the full card (Levan 2026-12-16) */
function miniCard(o) {
  return `<div class="card alert watch wmini" data-open="${esc(o.key)}" title="დააჭირე სრული ინფორმაციისთვის">
    <div class="top"><div class="who">${o.headshot ? `<img class="avatar" src="${esc(o.headshot)}" alt="" loading="lazy">` : ""}
      <div><b>${esc(o.name)}</b><small>${o.sub}</small></div></div><div style="text-align:right">${o.status || ""}</div></div>
    ${o.pick ? `<div class="pick">${o.pick}</div>` : ""}
    ${o.stage || ""}
    ${o.hl ? `<p class="hl">${esc(o.hl)}</p>` : ""}
    ${o.fc || ""}
    ${o.concl || ""}
    ${o.extra || ""}
    <div class="more">სრულად ›</div></div>`;
}
/* one glance: the conclusion, the 23:00 hand bet, the strongest argument for and against; the rest opens on click (Levan 2026-12-31: too much text) */
const miniPos = (c) => { const v = verdictBox(c, { small: true }), x = position(c);
  if (v && c.outlook === "skip") return v;
  return x && (v || c.graded) ? `${v}${c.graded ? "" : handLine(c.r)}${x.pros[0] ? `<p class="hl">✅ <b>${esc(x.pros[0].k)}:</b> ${esc(x.pros[0].text)}</p>` : ""}${x.cons[0] ? `<p class="hl">⚠️ <b>${esc(x.cons[0].k)}:</b> ${esc(x.cons[0].text)}</p>` : ""}` : ""; };
function watchMini(t) {
  /* the old (pre-2026-12-16) card's short info, without the long brain texts / table / journal (those open on click) */
  const a = t.alert || {}, det = a.details || {}, f = t.follow_up || {}, games = f.games || [], an = t.analysis, r = an?.result || {};
  const up = t.rule === "above_avg_streak", st = TRACK[t.auto_status] || [t.auto_status, "mute"], isMin = t.stat === "minutes";
  const lineNow = f.next_line || (a.prop ? { line: a.prop.line, date: a.prop.game_date } : null), nc = (a.comments || []).length;
  const pa = an ? posArgs({ r, outlook: an.outlook, line: an.line, name: a.name || det.player_name, player: t.player_id, date: an.next_game_date, grade: an.grade }) : null, short = pa ? miniPos(pa) : "";
  return `<div class="card alert watch wmini" data-open="w${t.id}" title="დააჭირე სრული ინფორმაციისთვის">
    <div class="top"><div class="who">${a.headshot ? `<img class="avatar" src="${esc(a.headshot)}" alt="" loading="lazy">` : ""}
      <div><b>${esc(a.name || det.player_name || t.player_id)}</b><small>${esc(a.team || "")} · ${esc(STAT_KA[t.stat] || t.stat)} · <span title="სიგნალი პირველად გამოჩნდა">📅 სიგნალი ${esc(sigDate(a.created_at))}${a.created_at ? ` (${Math.max(0, Math.floor((Date.now() - new Date(a.created_at)) / 864e5))} დღის წინ)` : ""}</span>${a.mins?.gp != null && a.team_gp ? ` ${availPill(a.mins.gp, a.team_gp)}` : ""} · მონიშნა ${esc(t.added_by || "")} ${fmtDate(t.created_at)}</small></div></div>
      <div style="text-align:right">${pill(st[0], st[1])}</div></div>
    <div class="change"><span class="pill ${up ? "good" : "bad"}">${up ? "▲ მატება" : "▼ კლება"}</span>
      <span class="muted"><small>საშუალო</small> ${num(t.baseline)}${!isMin && (det.minutes_baseline ?? f.minutes_baseline) != null ? ` <small class="minl">${num(det.minutes_baseline ?? f.minutes_baseline, 0)}min</small>` : ""}${fewGames(det.games_in_baseline)}</span><span class="arrow">→</span><b><small class="muted" style="font-size:12px;font-weight:400">სიგნალი (ბოლო ${t.window_games || 3}):</small> ${slotsHtml(det, a, isMin) || (t.signal_values || []).map((v) => num(v, 0)).join(" · ")}</b></div>
    ${afterLine(a.after ? { later: [], next: a.after.next } : null)}
    ${t.note ? `<div class="note">📝 ${esc(t.note)}</div>` : ""}
    ${games.length ? `<div class="after"><small class="muted">სიგნალის შემდეგ:</small> ${gameChips(t, isMin, 5)}</div>
      <div class="facts"><span>📊 ${f.played} თამაშის საშუალო: <b>${num(f.avg)}</b> (სიგნალამდე ${num(t.baseline)})</span>
        ${!isMin && f.avg_minutes != null ? `<span>⏱ წუთი: ${num(f.avg_minutes)}${f.minutes_baseline ? ` (ჩვეულებრივ ${num(f.minutes_baseline)})` : ""}</span>` : ""}
        ${f.over + f.under ? `<span>🎯 ხაზზე მეტი ${f.over} / ნაკლები ${f.under}</span>` : ""}</div>` : ""}
    ${lineNow || t.line_at_mark != null ? `<div class="mline">ბაზრის ხაზი: ${t.line_at_mark != null ? `<span class="muted">მონიშვნისას</span> <b>${num(t.line_at_mark)}</b>` : ""}${t.line_at_mark != null && lineNow ? ` <span class="arrow">→</span> ` : ""}${lineNow ? `<span class="muted">შემდეგი მატჩი (${esc(gameWhen(lineNow.date, { player: t.player_id }))})</span> <b>${num(lineNow.line)}</b>` : ""}</div>` : ""}
    ${an ? `<div class="pick">${pickPill(an.outlook, an.line, r.bet)}${GRADE[an.grade] ? ` ${pill(GRADE[an.grade][0] + factTxt(an.actual, an.actual_minutes), GRADE[an.grade][1])}` : ""}${an.expected != null ? `<span>მოლოდინი <b>${num(an.expected)}</b></span>` : ""}</div>` : ""}
    ${an && !GRADE[an.grade] ? siteRow(t.sites, an.outlook, an.line) : ""}
    ${short || (an && !GRADE[an.grade] ? stageBox(r, true) : "")}
    ${r.headline && !short ? `<p class="hl">${esc(r.headline)}</p>` : ""}
    ${an && !short ? forecastBlock(r, an.next_game_date, t.player_id, an.outlook) : ""}
    ${short ? "" : tConcl(t)}
    <div class="more">${nc ? `💬 ${nc} · ` : ""}${t.obs.length ? `📓 ${t.obs.length} · ` : ""}სრულად ›</div></div>`;
}
function proposalMini(x) {
  const r = x.result || {};
  const short = miniPos(posArgs({ r, outlook: x.outlook, line: x.line, name: x.name, player: x.player_id, date: x.next_game_date || x.proposal_date, grade: x.grade }));
  return miniCard({ key: `p${x.alert_id}_${x.proposal_date}`, headshot: x.headshot, name: x.name,
    sub: `<b class="statn">${esc(STAT_KA[x.stat] || x.stat)}</b> · ${esc(shortDay(x.proposal_date))}${routeTag(x.why_picked)}`,
    pick: `${pickPill(x.outlook, x.line, r.bet)}${GRADE[x.grade] ? ` ${pill(GRADE[x.grade][0] + factTxt(x.actual, x.actual_minutes), GRADE[x.grade][1])}` : ""}${x.expected != null ? `<span>მოლოდინი <b>${num(x.expected)}</b></span>` : ""}`,
    stage: (GRADE[x.grade] ? "" : siteRow(x.sites, x.outlook, x.line)) + (short || (GRADE[x.grade] ? "" : stageBox(r, true))),
    hl: short ? "" : r.headline,
    fc: short ? "" : forecastBlock(r, x.next_game_date || x.proposal_date, x.player_id, x.outlook),
    concl: short ? "" : pConcl(x) });
}
/* groups on "my watch" tab: brain has a side → no call yet / skip → finished */
const wGroup = (t) => (t.auto_status === "finished" || !t.active ? 3 : GRADE[t.analysis?.grade] ? 2 : readyGroup(t.analysis?.result));
const W_GROUPS = [["🎯 მხარე არჩეულია", "კონკრეტულ ამბავს არ ველოდებით, რჩება ბოლო შემოწმება მატჩამდე 30 წუთით ადრე"], ["⏳ ცნობას ველოდებით", "ვიღაცის თამაშზეა დამოკიდებული"], ["⏸ ფსონი არ არის", "საეჭვოა, არ ღირს ან ანალიზი ჯერ არ არის"], ["✓ დასრულებული", "10 თამაში გავიდა, მხოლოდ ისტორია"]];
let warch = false, wtab = localStorage.getItem("wtab") || "mine";
async function watchView() {
  const d = await api(`/api/watch?archived=${warch ? 1 : 0}`);
  if (!warch) $("#nav-watch").textContent = d.items.length || "";
  const tab = warch ? "arch" : wtab;
  const items = d.items.slice().sort((a, b) => wGroup(a) - wGroup(b) || (statRank(a.stat) - statRank(b.stat)));
  const tabs = [["mine", `👁 ჩემი${d.items.length && !warch ? ` (${d.items.length})` : ""}`], ["prop", `💡 შეთავაზებები${d.proposals?.length ? ` (${d.proposals.length})` : ""}`], ["feed", `🧠 შენიშვნები${d.feed?.length ? ` (${d.feed.length})` : ""}`], ["arch", "🗄 არქივი"]];
  const grid = (list) => `<div class="grid watchgrid">${list.map(watchMini).join("")}</div>`;
  let body;
  if (tab === "mine" || tab === "arch") {
    body = !items.length ? `<div class="card empty">${warch ? "არქივი ცარიელია" : "ჯერ არაფერია მონიშნული. გვერდზე „სიგნალები“ დააჭირე ღილაკს „👁 დაკვირვება“ ან დაწერე კომენტარი, და სიგნალი აქ გამოჩნდება."}</div>`
      : warch ? grid(items) + `<div class="betlog" data-src="all"></div>` : todayBets(items, d.proposals) + `<div class="betlog" data-src="all"></div>` + W_GROUPS.map((g, i) => { const l = items.filter((t) => wGroup(t) === i); return l.length ? `<h2 class="wgh">${g[0]} <small class="muted">${l.length} · ${g[1]}</small></h2>${grid(l)}` : ""; }).join("");
  } else if (tab === "prop") {
    body = d.proposals?.length ? `<p class="muted" style="margin:0 0 10px">ტვინმა თვითონ აარჩია, ბოლო 3 დღე. მოგწონს? დაამატე დაკვირვებაში.</p><div class="grid watchgrid">${d.proposals.map(proposalMini).join("")}</div>` : `<div class="card empty">შეთავაზებები ჯერ არ არის</div>`;
    body += `<div class="betlog" data-src="proposal"></div>`;
  } else {
    body = d.feed?.length ? `<div class="card"><p class="muted" style="margin:0 0 8px">ბოლო 7 დღე, ყველა მონიშნული მოთამაშე</p><div class="feed">${d.feed.map(obsLine).join("")}</div></div>` : `<div class="card empty">ბოლო 7 დღეში შენიშვნები არ არის</div>`;
  }
  view.innerHTML = `
    <div class="head"><div><h1>დაკვირვება</h1><p class="sub">მონიშნული სიგნალები, ტვინის არჩევანი და რა მოხდა მათ შემდეგ.${!warch && d.brain?.runs ? ` <small>🧠 დღეს ${fmtTok(d.brain.tokens_today)} ტოკენი · 30 დღეში ${fmtTok(d.brain.tokens_30d)} (${d.brain.analysed_30d} ანალიზი)${d.brain.record && d.brain.record.won + d.brain.record.lost ? ` · ✓ ${d.brain.record.won} / ✗ ${d.brain.record.lost}` : ""}</small>` : ""}</p></div>
      <div class="toolbar"><div class="chips">${tabs.map(([id, l]) => `<button class="chip ${tab === id ? "on" : ""}" data-wtab="${id}">${l}</button>`).join("")}</div>
</div></div>
    ${body}`;
  view.querySelectorAll("[data-wtab]").forEach((b) => (b.onclick = () => {
    const id = b.dataset.wtab; warch = id === "arch";
    if (!warch) { wtab = id; localStorage.setItem("wtab", id); }
    watchView();
  }));
  const full = {};
  d.items.forEach((t) => { full["w" + t.id] = () => watchFull(t); full["w" + t.id].t = t; });
  (d.proposals || []).forEach((x) => { const pk = `p${x.alert_id}_${x.proposal_date}`; full[pk] = () => proposalFull(x); full[pk].px = x; });
  view.querySelectorAll("[data-open]").forEach((c) => (c.onclick = () => openWatch(c.dataset.open, full, undefined, (c.dataset.sib || "").split(",").filter(Boolean))));
  if (wReopen && full[wReopen]) openWatch(wReopen, full);
  wReopen = null;
  const logs = view.querySelectorAll(".betlog");
  if (logs.length) window.NBA.brainBetLog().then((bets) => logs.forEach((el) => (el.innerHTML = betLog(bets, el.dataset.src))))
    .catch((e) => logs.forEach((el) => (el.innerHTML = `<div class="card muted">ფსონების არქივი ვერ ჩაიტვირთა: ${esc(e.message)}</div>`)));
}
/* 🗂 permanent archive of the brain's test bets (Levan 2026-12-18: "what we bet and what won" must never disappear) */
const RES_KA = { won: ["✓ მოიგო", "good"], lost: ["✗ წააგო", "bad"], push: ["= ფრე", "mute"], void: ["– გაუქმდა (არ ითამაშა)", "mute"] };
function betLog(bets, src) {
  const list = bets.filter((b) => (src === "all" || b.source === src) && b.placed);
  const title = src === "all" ? "🗂 ყველა სატესტო ფსონი <small class=\"muted\" style=\"font-weight:400\">👁 = ჩემი სიგნალი · 💡 = ტვინის შეთავაზება</small>" : src === "signal" ? "🗂 ჩემი სიგნალების სატესტო ფსონები" : "🗂 ტვინის შეთავაზებების სატესტო ფსონები";
  if (!list.length) return `<div class="card mt"><h2>${title}</h2><p class="muted" style="margin:0">ჯერ ფსონი არ დადებულა.</p></div>`;
  const force = list.filter((b) => b.strategy !== "brain_early");   // 🖐 23:00 copies of the same picks are counted apart below
  const done = force.filter((b) => b.result === "won" || b.result === "lost"), w = done.filter((b) => b.result === "won").length;
  const units = force.reduce((a, b) => a + (+b.profit || 0), 0), open = force.filter((b) => !b.result).length;
  // 🖐 his bet / 🤖 the final one / before 19.12 one bet that was never changed: counted apart, they are often the same pick
  const kind = (b) => (b.strategy === "brain_early" ? "🖐" : b.details?.stage ? "🤖" : "");
  const part = (k) => { const l = list.filter((b) => kind(b) === k), d = l.filter((b) => b.result === "won" || b.result === "lost"), v = d.filter((b) => b.result === "won").length, u = l.reduce((a, b) => a + (+b.profit || 0), 0);
    return l.length ? `✓ ${v} / ✗ ${d.length - v} · <span class="${u >= 0 ? "up" : "down"}">${u >= 0 ? "+" : ""}${u.toFixed(2)} ერთ.</span>` : "ჯერ არ არის"; };
  const kinds = `<p class="muted" style="margin:0 0 10px">🖐 ხელით დასადები (23:00-00:30): ${part("🖐")} &nbsp;·&nbsp; 🤖 საბოლოო (მატჩამდე 15-30 წუთი): ${part("🤖")} &nbsp;·&nbsp; ძველი წესით (19.12-მდე): ${part("")}</p>`;
  return `<div class="card mt"><h2>${title} <small class="muted" style="font-weight:400">ფულის გარეშე, 1 ერთეული თითოზე · ✓ ${w} / ✗ ${done.length - w}${done.length ? ` (${Math.round(100 * w / done.length)}%)` : ""} · <span class="${units >= 0 ? "up" : "down"}">${units >= 0 ? "+" : ""}${units.toFixed(2)} ერთ.</span>${open ? ` · ${open} ელოდება შედეგს` : ""}</small></h2>${kinds}
    <div class="table-wrap"><table><thead><tr><th>მატჩი</th><th>მოთამაშე</th><th>სტატისტიკა</th><th>ფსონი</th><th class="num">კოეფ.</th><th class="num">ტვინის შანსი</th><th class="num">ფაქტი</th><th>შედეგი</th><th class="num">ერთ.</th></tr></thead><tbody>
    ${list.map((b) => { const r = RES_KA[b.result], p = b.details?.brain_prob ?? b.model_prob;
      return `<tr><td>${esc(gameWhen(b.game_date, { player: b.player_id }))}</td><td>${src === "all" ? (b.source === "signal" ? "👁 " : "💡 ") : ""}${kind(b)} <b>${esc(b.name)}</b>${inTeam(b.player_id, b.team_id)}${b.strategy === "brain_lean" ? " 🧪" : b.strategy === "brain_doubt" ? ' <small class="muted">(საეჭვო)</small>' : b.details?.tier === "low" ? ' <small class="muted">(დაბალი)</small>' : ""}</td><td>${esc(STAT_KA[b.stat] || b.stat)}</td>
        <td>${pill(`${b.side === "over" ? "▲ მეტი" : "▼ ნაკლები"} ${num(b.line)}`, b.side === "over" ? "good" : "bad")}</td><td class="num">${esc(decOdds(b.odds))}</td><td class="num">${p != null ? pct(p, 0) : "–"}</td>
        <td class="num">${b.actual != null ? `<b>${num(b.actual, 0)}</b>${b.actual_minutes != null ? ` <small class="minl">${num(b.actual_minutes, 0)}min</small>` : ""}` : "–"}</td><td>${r ? pill(r[0], r[1]) : '<span class="muted">⏳ ელოდება</span>'}</td><td class="num ${+b.profit > 0 ? "up" : +b.profit < 0 ? "down" : ""}">${b.profit != null ? (+b.profit > 0 ? "+" : "") + (+b.profit).toFixed(2) : ""}</td></tr>`; }).join("")}
    </tbody></table></div></div>`;
}
/* full card in the modal; after an action the page reloads and the same card opens again */
let wReopen = null;
function openWatch(key, full, again = () => { wReopen = key; $("#modal").hidden = true; watchView(); }, sib = []) {
  if (!full[key]) return;
  modal((sib.length > 1 ? `<div class="chips sibs"><small class="muted">ამ ფსონზე ${sib.length} სიგნალი გაქვს მონიშნული:</small>${sib.map((k) => { const t = full[k].t; return `<button class="chip sm ${k === key ? "on" : ""}" data-sibk="${esc(k)}">${t ? `${t.rule === "above_avg_streak" ? "▲ მატება" : "▼ კლება"}, მონიშნული ${esc(geDM(t.created_at))}` : "💡 შეთავაზება"}</button>`; }).join("")}</div>` : "") + full[key]());
  $("#modal-body").querySelectorAll("[data-sibk]").forEach((b) => (b.onclick = () => openWatch(b.dataset.sibk, full, again, sib)));
  if (full[key].t) fillAvgChart($("#modal-body"), full[key].t);
  { const t = full[key].t, x = full[key].px, an = t?.analysis;
    fillGameBox($("#modal-body"), t ? { player: t.player_id, date: an?.next_game_date, r: an?.result || {}, stat: t.stat, outlook: an?.outlook, name: t.alert?.name }
      : { player: x.player_id, date: x.next_game_date || x.proposal_date, r: x.result || {}, stat: x.stat, outlook: x.outlook, name: x.name }); }
  if (full[key].px) { const x = full[key].px, root = $("#modal-body");
    api(`/api/player/${x.player_id}`).then((d) => fillPlayerTop(root, d, x.stat, { stat: x.stat, win: 3, sigDay: null, line: x.line })).catch((e) => { const pt = root.querySelector(".ptop"); if (pt) pt.innerHTML = `<p class="muted">${esc(e.message)}</p>`; }); }
  const mb = $("#modal-body");
  mb.querySelectorAll("details.fold").forEach((el) => el.addEventListener("toggle", () => { el.open ? wOpen.add(el.dataset.k) : wOpen.delete(el.dataset.k); }));
  bindAlertActions(mb, again);
  bindChat(mb);
  mb.querySelectorAll("[data-bell]").forEach((b) => (b.onclick = async () => {
    if (!(await requireAuth())) return;
    const on = b.dataset.on !== "1";
    try { await window.NBA.notifySet(+b.dataset.bell, on); window.NBA.clearCache(); toast(on ? "🔔 მოგწერს, როცა გაირკვება და ფსონი იდება" : "🔕 გამოირთო"); again(); }
    catch (e) { toast("შეცდომა: " + e.message); }
  }));
  mb.querySelectorAll("[data-deep]").forEach((b) => (b.onclick = async () => {
    if (!(await requireAuth())) return;
    try { await window.NBA.brainRequest(+b.dataset.deep); toast("🔬 რიგშია: გაკეთდება შემდეგ განახლებაზე (ყოველ 2 საათში 17:00-01:00, ან 15:00)"); again(); }
    catch (e) { toast("შეცდომა: " + e.message); }
  }));
  mb.querySelectorAll("[data-player]").forEach((b) => (b.onclick = () => openPlayer(b.dataset.player)));
}

/* ---------------- Strategies (paper bets) ---------------- */
const STRAT = {
  reversion: ["საშუალოსკენ დაბრუნება", "სტაბილური მოთამაშე ბოლო 3 თამაშში საშუალოს ცდება → ფსონი საშუალოსკენ. ტვინი ჯერ მიზეზს ეძებს: წუთები, სასტარტო/სკამი, ტრავმა, გამოტოვებული თამაში, თანაგუნდელი, ტრეიდი. მიზეზის შემთხვევაში ფსონი არ იდება."],
  momentum: ["ფორმის გაგრძელება", "იგივე სერიები, მაგრამ მხოლოდ როცა წუთები ან როლი ნამდვილად შეიცვალა → ფსონი, რომ ახალი დონე გაგრძელდება."],
  value: ["მოდელის ფასი", "ყველა ხაზი: წუთში საშუალო × მოსალოდნელი წუთები. დღეში 10 ყველაზე დიდი განსხვავება ბაზართან."],
  fibonacci: ["ფიბონაჩის დონეები", "ტრეიდინგის ფიბონაჩის დონეები მოთამაშის ბოლო 12 ნათამაშებ მატჩზე: მინიმუმი–მაქსიმუმი → 0.382–0.618 „ოქროს ზონა“. ხაზი ზონის ქვემოთაა → „მეტი“, ზემოთაა → „ნაკლები“, ზონაშია → ფსონი არ იდება. მოდელის ფილტრი არ აქვს: ვამოწმებთ თვითონ იდეას."],
  compensation: ["კომპენსაცია", "ცალკე სტრატეგია: მოთამაშე გუნდის ბოლო 2 თამაშში ზედიზედ საშუალოზე 25%+ ზემოთ იყო → „ნაკლები“, 25%+ ქვემოთ → „მეტი“ (თითქოს საშუალო უნდა დაბალანსდეს). ფილტრის გარეშე: ვამოწმებთ თვითონ იდეას. ბექტესტში მინუსში იყო."],
  compensation_inj: ["კომპენსაცია + თანაგუნდელი", "იგივე სერია, მაგრამ ფსონი მხოლოდ მაშინ, როცა სერია მთავარი თანაგუნდელის (25+ წუთი) არყოფნისას იყო და ის შემდეგ თამაშში ბრუნდება. მხოლოდ ქულები. ბექტესტი: ცხელი → ნაკლები 24–13 (65%)."],
  brain: ["ტვინი", "ტვინის საკუთარი ფსონი (სატესტო, ფულის გარეშე) მონიშნულ და თვითონ არჩეულ სიგნალებზე. 19.12-დან ეს საბოლოო ფსონია: იდება მატჩამდე 15-30 წუთით ადრე, როცა ტრავმები და ხუთეული ცნობილია."],
  brain_early: ["ტვინი: 🖐 ხელით დასადები", "იგივე სიგნალები, ოღონდ გადაწყვეტილება 23:00-00:30-ზე, სანამ დაიძინებ. მერე აღარ იცვლება. ცალკე ითვლება, რომ ვნახოთ, რამდენს გვაკლებს ადრე დადება."],
  brain_doubt: ["ტვინი: საეჭვო", "როცა ტვინის არგუმენტები ერთმანეთს აბალანსებს ან ეწინააღმდეგება, სატესტო ფსონი მაინც იდება, ოღონდ ცალკე ჯგუფში (25.12-დან). 26.12-დან მატჩამდე დაახლოებით 20 წუთით ადრე იდება, რომ ბოლო ამბები გაითვალისწინოს. ცალკე ითვლება, რომ ვნახოთ, საეჭვო გამოძახებები იგებს თუ არა."],
  brain_t_analysis: ["დროის ტესტი: ანალიზისას", "ტვინის ყოველი არჩევანი, დადებული ანალიზისთანავე და მერე აღარ იცვლება (26.12-დან). შედარებისთვის: როდის ჯობია დადება."],
  brain_t_20min: ["დროის ტესტი: 20 წუთით ადრე", "იგივე არჩევანი, დადებული მატჩამდე 20 წუთით ან ნაკლებით ადრე, იმ დროის გადაწყვეტილებით (26.12-დან)."],
  brain_talk: ["ტვინი: საუბრის შემდეგ", "იგივე არჩევანი, ოღონდ მას შემდეგ, რაც აგენტებმა ერთმანეთს ჰკითხეს, რა არ ემთხვევა გუნდისა და მოთამაშის რიცხვებს. ცალკე სატესტო ფსონია, მთავარ ფსონს არ ცვლის და ჯამში არ ითვლება. აქ მხოლოდ ის არჩევანი ხვდება, რომელზეც კითხვა გაჩნდა"],
  brain_t_change: ["დროის ტესტი: ცვლილებისთანავე", "როცა ახალი ამბავი ტვინის არჩევანს ცვლის, ფსონი ცვლილებისთანავე იდება ახალ არჩევანზე (26.12-დან)."],
  brain_lean: ["ტვინი: საცდელი", "როცა ტვინი ამბობს „არ ღირს“, მაინც იდება ფსონი იმ მხარეს, საითაც მისი მოლოდინი ხაზს სცდება (17.12-დან). ცალკე ითვლება, რომ ვნახოთ, „არ ღირს“ მართლა არ ღირს თუ არა."],
  books_compare: ["ბუკმეკერების შედარება", "Pinnacle, Novig და ProphetX ერთად გვაჩვენებს, რა იქნებოდა სამართლიანი კოეფიციენტი. ფსონი იდება, როცა DraftKings, bet365 ან 1xBet იმავე ხაზზე ამაზე 5-12%-ით მეტს იხდის. დღეში ერთხელ, 02:30-ზე იდება (28.12-დან). მოთამაშის ფორმას და ტვინის აზრს არ ითვალისწინებს: ვამოწმებთ თვითონ იდეას."],
  control: ["საკონტროლო", "ყველა ქულის „ნაკლები“, მოდელის გარეშე. აჩვენებს, რამდენს აგებს ბრმა ფსონი (ბაზრის საკომისიო)."],
};
const SIDE_KA = { over: "მეტი", under: "ნაკლები" };
const RES = { won: ["მოგება", "good"], lost: ["წაგება", "bad"], push: ["ფრე", "mute"], void: ["არ ითამაშა", "mute"] };
const pct = (v, d = 1) => (v == null || isNaN(v) ? "–" : (v * 100).toFixed(d) + "%");
const units = (v) => (v == null ? "–" : (v > 0 ? "+" : "") + Number(v).toFixed(2));
const sclass = (v) => (v > 0 ? "up" : v < 0 ? "down" : "muted");
function stratStats(rows) {
  const st = (rs) => {
    const s = rs.filter((r) => ["won", "lost", "push"].includes(r.result));
    const won = s.filter((r) => r.result === "won").length, lost = s.filter((r) => r.result === "lost").length;
    const pl = s.reduce((a, r) => a + Number(r.profit || 0), 0);
    const be = s.length ? s.reduce((a, r) => a + Number(r.implied_prob || 0), 0) / s.length : null;
    const ed = rs.filter((r) => r.edge != null);
    return { n: s.length, won, lost, push: s.length - won - lost, open: rs.filter((r) => !r.result).length,
      voids: rs.filter((r) => r.result === "void").length, pl, roi: s.length ? pl / s.length : null,
      hit: won + lost ? won / (won + lost) : null, be, edge: ed.length ? ed.reduce((a, r) => a + Number(r.edge), 0) / ed.length : null };
  };
  return { placed: st(rows.filter((r) => r.placed)), filtered: st(rows.filter((r) => !r.placed)) };
}
function plChart(by, names) {
  const days = [...new Set(Object.values(by).flat().filter((r) => r.placed && r.result && r.result !== "void").map((r) => r.game_date))].sort();
  if (days.length < 2) return "";
  const colors = { reversion: "var(--accent)", momentum: "#f59e0b", value: "#8b5cf6", fibonacci: "#14b8a6", compensation: "#ef4444", compensation_inj: "#22c55e", brain: "#ec4899", brain_early: "#0ea5e9", brain_talk: "#84cc16", brain_lean: "#f472b6", brain_doubt: "#a855f7", brain_t_analysis: "#64748b", brain_t_20min: "#0d9488", brain_t_change: "#d97706", books_compare: "#2563eb", control: "var(--muted)" };
  const series = names.map((k) => { let c = 0; return [k, days.map((d) => (c += (by[k] || []).filter((r) => r.placed && r.game_date === d).reduce((a, r) => a + Number(r.profit || 0), 0)))]; });
  const all = series.flatMap(([, v]) => v).concat([0]), lo = Math.min(...all), hi = Math.max(...all), W = 640, H = 180, P = 28;
  const x = (i) => P + (i * (W - 2 * P)) / (days.length - 1), y = (v) => H - P - ((v - lo) / (hi - lo || 1)) * (H - 2 * P);
  return `<div class="card mt"><h2>ჯამური მოგება/წაგება (ერთეული)</h2><svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto">
    <line x1="${P}" x2="${W - P}" y1="${y(0)}" y2="${y(0)}" stroke="var(--line, #8884)" stroke-dasharray="4 4"/>
    <text x="2" y="${y(0) + 4}" font-size="11" fill="currentColor" opacity=".6">0</text>
    ${Math.abs(y(hi) - y(0)) > 14 ? `<text x="2" y="${y(hi) + 4}" font-size="11" fill="currentColor" opacity=".6">${units(hi)}</text>` : ""}
    ${Math.abs(y(lo) - y(0)) > 14 ? `<text x="2" y="${y(lo) + 4}" font-size="11" fill="currentColor" opacity=".6">${units(lo)}</text>` : ""}
    ${series.map(([k, v]) => `<polyline fill="none" stroke="${colors[k]}" stroke-width="2.2" points="${v.map((p, i) => `${x(i)},${y(p)}`).join(" ")}"/>`).join("")}
    <text x="${P}" y="${H - 6}" font-size="11" fill="currentColor" opacity=".6">${esc(slateDM(days[0]))}</text><text x="${W - P}" y="${H - 6}" text-anchor="end" font-size="11" fill="currentColor" opacity=".6">${esc(slateDM(days.at(-1)))}</text>
  </svg><div class="chips">${names.map((k) => `<span class="muted" style="font-size:12px"><span style="display:inline-block;width:10px;height:3px;background:${colors[k]};vertical-align:middle"></span> ${esc(STRAT[k][0])}</span>`).join(" · ")}</div></div>`;
}
const betCell = (r) => `${esc(LINE_STAT_KA[r.stat] || r.stat)} <b>${SIDE_KA[r.side]} ${num(r.line)}</b> <small class="muted">${esc(decOdds(r.odds))}${r.details?.quotes || r.strategy === "books_compare" ? ` · ${esc(bookName(r.details?.book))}` : ""}</small>`;
/* since 26.12 a strategy bet goes to the best of three books (agents/books.py); details.dk_bet = the same bet at DraftKings */
const bookName = (b) => String(b || "DraftKings").replace(" (OP)", "");
function booksBox(rows) {
  const t = rows.filter((r) => r.placed && r.details?.quotes && r.strategy !== "control");
  if (!t.length) return "";
  const n = {}; t.forEach((r) => { const k = bookName(r.details.book); n[k] = (n[k] || 0) + 1; });
  const dk = (r) => { const b = r.details.dk_bet; if (r.actual == null || +r.actual === +b.line) return 0; return (+r.actual > +b.line) === (b.side === "over") ? Number(decOdds(b.odds)) - 1 : -1; };
  const both = t.filter((r) => ["won", "lost", "push"].includes(r.result) && r.details.dk_bet?.placed), only = t.filter((r) => !r.details.dk_bet?.placed);
  const mine = both.reduce((a, r) => a + Number(r.profit || 0), 0), theirs = both.reduce((a, r) => a + dk(r), 0);
  const od = only.filter((r) => ["won", "lost", "push"].includes(r.result));
  return `<div class="card mt"><h2>სამი ბუკმეიკერი <small class="muted" style="font-weight:400">26.12-დან</small></h2>
    <p class="muted" style="margin:4px 0 8px;font-size:13px">სტრატეგია ჯერ თავის რიცხვს ითვლის, მერე კი ფსონი იმ ბუკმეიკერთან იდება, სადაც ამ რიცხვისთვის ხაზი და კოეფიციენტი ყველაზე ხელსაყრელია.</p>
    <p style="margin:0 0 6px">ფსონები: ${Object.entries(n).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${esc(k)} <b>${v}</b>`).join(" · ")}</p>
    <p style="margin:0 0 6px">${both.length ? `${both.length} დახურულ ფსონზე შედეგი <b class="${sclass(mine)}">${units(mine)}</b> ერთეულია. იგივე ფსონები მხოლოდ DraftKings-თან <b class="${sclass(theirs)}">${units(theirs)}</b> ერთეული იქნებოდა.` : "შედარება DraftKings-თან გამოჩნდება, როცა პირველი ფსონები დაიხურება."}</p>
    ${only.length ? `<p style="margin:0">DraftKings-ით არ დაიდებოდა <b>${only.length}</b> ფსონი${od.length ? `, დახურულების შედეგია <b class="${sclass(od.reduce((a, r) => a + Number(r.profit || 0), 0))}">${units(od.reduce((a, r) => a + Number(r.profit || 0), 0))}</b> ერთეული` : ""}.</p>` : ""}</div>`;
}
const actCell = (r) => (r.actual == null ? (r.result === "void" ? `<span class="miss">OUT</span>` : `<span class="muted">–</span>`) : `<b>${num(r.actual, 0)}</b> <small class="minl">${num(r.actual_minutes, 0)}min</small>`);
const whyCell = (r) => (r.skip_reasons || []).map((x) => esc(x.text)).join("; ") || esc(r.details?.why || "");
/* Fibonacci card: hit % per stat (points first) and per side */
function fibByStat(rows) {
  const part = (label, rs) => { const s = stratStats(rs).placed; return s.n ? `${esc(label)} <b>${s.won}–${s.lost}</b> ${pct(s.hit, 0)}` : ""; };
  const st = ["points", "rebounds", "fg3m", "blocks"].map((k) => part(LINE_STAT_KA[k] || k, rows.filter((r) => r.stat === k))).filter(Boolean);
  const sd = ["over", "under"].map((k) => part(SIDE_KA[k], rows.filter((r) => r.side === k))).filter(Boolean);
  return `<p class="muted" style="margin:10px 0 0;font-size:12.5px">${st.join(" · ")}<br>${sd.join(" · ")}</p>`;
}
const fibCell = (r) => { const d = r.details || {}; return `${esc(d.why || "")}${d.values ? `<br><span style="font-size:11.5px">${d.values.map((v, i) => `${num(v, 0)}<small class="minl">${num(d.minutes?.[i], 0)}min</small>`).join(" ")}</span>` : ""}`; };
let smode = "live", sfilter = "all";
async function strategiesView() {
  const d = await api(`/api/strategies?mode=${smode}`);
  const names = Object.keys(STRAT);
  const by = {}; names.forEach((k) => (by[k] = d.bets.filter((r) => r.strategy === k)));
  const card = (k) => {
    const s = stratStats(by[k]), p = s.placed, f = s.filtered;
    const prog = Math.min(100, Math.round((p.n / 100) * 100));
    return `<div class="card"><div class="toolbar" style="justify-content:space-between"><h2 style="margin:0">${esc(STRAT[k][0])}</h2>${k === "control" ? pill("ეტალონი", "mute") : p.n >= 100 ? pill("საკმარისი მონაცემი", "good") : pill(`${p.n}/100 ფსონი`, "warn")}</div>
      <p class="muted" style="margin:6px 0 10px;font-size:13px">${esc(STRAT[k][1])}</p>
      <div class="grid kpis" style="margin:0;grid-template-columns:repeat(auto-fill,minmax(120px,1fr))">
        <div class="kpi"><div class="label">მოგება–წაგება</div><div class="value">${p.won}–${p.lost}${p.push ? `<small class="muted">–${p.push}</small>` : ""}</div><div class="hint">${p.open} ღია${p.voids ? ` · ${p.voids} არ ითამაშა` : ""}</div></div>
        <div class="kpi"><div class="label">მოგების %</div><div class="value">${pct(p.hit)}</div><div class="hint">საჭიროა ≥ ${pct(p.be)}</div></div>
        <div class="kpi"><div class="label">მოგება (ერთ.)</div><div class="value ${sclass(p.pl)}">${units(p.n ? p.pl : null)}</div><div class="hint">1 ერთეული თითო ფსონზე</div></div>
        <div class="kpi"><div class="label">ROI</div><div class="value ${sclass(p.roi)}">${pct(p.roi)}</div><div class="hint">${p.edge != null ? `საშ. უპირატესობა ${pct(p.edge)}` : "მოდელის გარეშე"}</div></div>
      </div>
      <div style="height:5px;border-radius:3px;background:var(--line, #8883);margin-top:10px"><div style="height:5px;border-radius:3px;width:${prog}%;background:var(--accent)"></div></div>
      ${k === "reversion" && (f.n || f.open) ? `<p style="margin:10px 0 0;font-size:13px">🧠 ტვინმა გაფილტრა <b>${f.n + f.open}</b> შემთხვევა. ${f.n ? `ფსონი რომ დაგვედო: ${f.won}–${f.lost}, ${pct(f.hit)}, <b class="${sclass(f.pl)}">${units(f.pl)}</b> ერთ. ${f.pl < 0 ? "→ ფილტრი გვიცავს ✓" : f.pl > 0 ? "→ ფილტრი ზედმეტად მკაცრია" : ""}` : "შედეგი ჯერ არ არის."}</p>` : ""}
      ${["fibonacci", "compensation", "compensation_inj"].includes(k) && p.n ? fibByStat(by[k]) : ""}
    </div>`;
  };
  const open = d.bets.filter((r) => r.placed && !r.result && r.strategy !== "control").sort((a, b) => names.indexOf(a.strategy) - names.indexOf(b.strategy) || (b.edge || 0) - (a.edge || 0));
  const flt = (r) => sfilter === "all" ? r.strategy !== "control" : sfilter === "filtered" ? !r.placed : r.strategy === sfilter && r.placed;
  const settled = d.bets.filter((r) => r.result && flt(r)).slice(-80).reverse();
  view.innerHTML = `
    <div class="head"><div><h1>სტრატეგიები</h1><p class="sub">სატესტო ფსონები (ფულის გარეშე): რეალური ფული არ იდება. 1 ერთეული თითო ფსონზე. 26.12-დან ავტომატური სტრატეგიები DraftKings-ის, Pinnacle-ის და bet365-ის ხაზებიდან ირჩევს, მანამდე მხოლოდ DraftKings იყო. ყოველდღე 15:00-ზე იდება და მატჩის შემდეგ თვითონ იხურება.</p></div>
      <div class="toolbar"><div class="chips"><button class="chip ${smode === "live" ? "on" : ""}" data-m="live">რეალური დროით</button><button class="chip ${smode === "backtest" ? "on" : ""}" data-m="backtest">ისტორიული ტესტი</button></div></div></div>
    <div class="card notice">ℹ️ ${smode === "backtest" ? "ისტორიული ტესტი: იგივე წესები გაშვებულია წარსულ დღეებზე (6 ნოემბრიდან, როცა ხაზების შენახვა დავიწყეთ), მხოლოდ იმ დღემდე ცნობილი მონაცემებით. " : ""}შედეგს ენდე მხოლოდ 100+ დახურული ფსონის შემდეგ (დაახლ. 2–3 კვირა). მანამდე ცოტა თამაშია და შედეგი შეიძლება შემთხვევითი იყოს. „საჭიროა ≥“ = მოგების %, რომელიც ბაზრის ფასით ნულზე გასასვლელად გჭირდება.</div>
    <div class="grid cols-2 mt">${names.map(card).join("")}</div>
    ${booksBox(d.bets)}
    ${plChart(by, names)}
    <div class="card mt"><h2>დღევანდელი ფსონები <small class="muted" style="font-weight:400">${open.length}</small></h2>${open.length ? `<div class="table-wrap"><table><thead><tr><th>მოთამაშე</th><th>სტრატეგია</th><th>ფსონი</th><th class="num">მოლოდინი</th><th class="num">მოდელი</th><th class="num">ბაზარი</th><th class="num">უპირატ.</th><th>რატომ</th></tr></thead><tbody>
      ${open.map((r) => `<tr class="click" data-player="${esc(r.player_id)}"><td><b>${esc(r.player_name)}</b>${inTeam(r.player_id, r.team_id)} <small class="muted">· ${esc(gameWhen(r.game_date, { game: r.game_id }))}</small></td><td>${esc((STRAT[r.strategy]?.[0] || r.strategy))}</td><td>${betCell(r)}</td><td class="num">${num(r.expected)}</td><td class="num">${pct(r.model_prob, 0)}</td><td class="num">${pct(r.fair_prob, 0)}</td><td class="num up">${pct(r.edge, 1)}</td><td class="muted" style="font-size:12.5px">${r.strategy === "reversion" ? `საშუალო ${num(r.details?.baseline)} → ბოლო: ${(r.details?.values || []).map((v) => num(v, 0)).join(" · ")}` : ["fibonacci", "compensation", "compensation_inj"].includes(r.strategy) ? fibCell(r) : whyCell(r)}</td></tr>`).join("")}</tbody></table></div>` : `<div class="empty">${smode === "live" ? "დღეს ღია ფსონი არ არის. ახლები 15:00-ზე ჩნდება." : "ღია ფსონი არ არის"}</div>`}</div>
    <div class="card mt"><div class="toolbar" style="justify-content:space-between"><h2 style="margin:0">დახურული ფსონები</h2><div class="chips">${[["all", "ყველა"], ...names.filter((k) => k !== "control").map((k) => [k, STRAT[k][0]]), ["filtered", "🧠 გაფილტრული"]].map(([k, l]) => `<button class="chip sm ${k === sfilter ? "on" : ""}" data-f="${k}">${esc(l)}</button>`).join("")}</div></div>
      ${settled.length ? `<div class="table-wrap mt"><table><thead><tr><th>თარიღი</th><th>მოთამაშე</th><th>სტრატეგია</th><th>ფსონი</th><th class="num">შედეგი</th><th></th><th class="num">ერთ.</th><th>${sfilter === "filtered" ? "რატომ გაიფილტრა" : "დეტალი"}</th></tr></thead><tbody>
      ${settled.map((r) => `<tr class="click" data-player="${esc(r.player_id)}"><td class="muted">${esc(gameWhen(r.game_date, { game: r.game_id }))}</td><td><b>${esc(r.player_name)}</b>${inTeam(r.player_id, r.team_id)}</td><td>${esc((STRAT[r.strategy]?.[0] || r.strategy))}</td><td>${betCell(r)}</td><td class="num">${actCell(r)}</td><td>${pill(...RES[r.result])}</td><td class="num ${sclass(r.profit)}">${r.placed ? units(r.profit) : `<span class="muted">(${units(r.profit)})</span>`}</td><td class="muted" style="font-size:12.5px">${whyCell(r) || (r.details?.baseline != null ? `საშუალო ${num(r.details.baseline)}` : "")}</td></tr>`).join("")}</tbody></table></div>` : `<div class="empty">ჯერ არაფერია დახურული</div>`}</div>`;
  view.querySelectorAll("[data-m]").forEach((b) => (b.onclick = () => { smode = b.dataset.m; strategiesView(); }));
  view.querySelectorAll("[data-f]").forEach((b) => (b.onclick = () => { sfilter = b.dataset.f; strategiesView(); }));
  view.querySelectorAll("tr[data-player]").forEach((tr) => (tr.onclick = () => openPlayer(tr.dataset.player)));
}

/* ---------------- System ---------------- */
async function systemView() {
  const d = await api("/api/system");
  const dur = (r) => (r.finished_at && r.started_at ? Math.round((new Date(r.finished_at) - new Date(r.started_at)) / 1000) + " წმ" : "–");
  view.innerHTML = `
    <div class="head"><div><h1>სისტემა</h1><p class="sub">აგენტების გაშვებები, მონაცემთა ხარისხი და პარამეტრები</p></div></div>
    <div class="card usage" id="usagebox"><h2>🧠 Claude-ის მოხმარება · 5-საათიანი ფანჯარა</h2><p class="muted">იტვირთება…</p></div>
    <div class="grid cols-2">
      <div class="card"><h2>აგენტების გაშვებები</h2><div class="table-wrap"><table>
        <thead><tr><th>#</th><th>აგენტი</th><th>სტატუსი</th><th>დრო</th><th class="num">ხანგრძლ.</th><th class="num">ჩანაწ.</th><th>შეტყობინება</th></tr></thead>
        <tbody>${d.runs.map((r) => `<tr><td class="muted">${r.id}</td><td>${esc(AGENT_KA[r.agent] || r.agent)}</td><td>${pill(r.status, RUN[r.status] || "mute")}${r.status === "failed" && d.runs.some((x) => x.agent === r.agent && x.id > r.id && x.status === "ok") ? " " + pill("✓ გამოსწორდა", "good") : ""}</td><td>${fmtDate(r.started_at)}</td><td class="num">${dur(r)}</td><td class="num">${r.rows_written ?? ""}</td><td class="muted">${esc(r.message || "")}</td></tr>`).join("")}</tbody></table></div></div>
      <div class="grid" style="align-content:start">
        <div class="card"><h2>მონაცემთა პრობლემები</h2>${d.issues.length ? `<table><tbody>${d.issues.map((i) => `<tr><td>${pill(i.resolved ? "გადაწყდა" : "ღია", i.resolved ? "good" : "bad")}</td><td>${esc(i.check_name)}</td><td class="muted">${esc(i.message)}</td></tr>`).join("")}</tbody></table>` : `<div class="empty">✓ პრობლემა არ არის</div>`}</div>
        <div class="card" id="linksmap"><h2>🔗 კავშირების რუკა</h2><p class="muted">იტვირთება…</p></div>
        <div class="card"><h2>პარამეტრები</h2>
          <p class="muted" style="margin:0 0 6px">სიგნალები: კლება &lt; ${d.config.signals.below_factor}× · მატება &gt; ${d.config.signals.above_factor}× · ბაზისი ≥ ${d.config.signals.min_baseline_games} თამაში · ≥ ${d.config.signals.min_avg_minutes} წუთი${(d.config.signals.windows || []).length ? " · ფანჯრები: ბოლო " + d.config.signals.windows.join("/") : ""}</p>
          <p class="muted" style="margin:0">Claude კვლევა: ${d.config.research.auto ? pill("ავტომატური", "good") : pill("ხელით (/research)", "mute")} · დღეში მაქს. ${d.config.research.max_alerts_per_run}</p></div>
        <div class="card"><h2>ანგარიშების არქივი</h2>${d.reports.map((r) => `<button class="btn ghost" style="display:block;width:100%" data-rep="${esc(r.report_date)}">📄 ${esc(r.report_date)} <span class="muted">${r.details?.source === "claude" ? "· Claude" : "· ავტომატური"}</span></button>`).join("")}</div>
      </div></div>`;
  view.querySelectorAll("[data-rep]").forEach((b) => (b.onclick = () => { const r = d.reports.find((x) => x.report_date === b.dataset.rep); modal(`<div class="report">${md(r.summary)}</div>`); }));
  window.NBA.learnReport("links_map").then((r) => { const el = $("#linksmap"); if (el) el.innerHTML = linksMapHtml(r?.payload, r?.day); });
  window.NBA.claudeUsage().then((runs) => { const el = $("#usagebox"); if (el) el.innerHTML = usageMeter(runs); })
    .catch((e) => { const el = $("#usagebox"); if (el) el.querySelector("p").textContent = "ვერ ჩაიტვირთა: " + e.message; });
}
/* 5-hour usage meter: weight = list-price equivalent of each call (Opus weighs more than Sonnet, Haiku least), shown as
   units (1 = 0.01), never as money - Levan pays a flat subscription. Limit hits are recorded by watch_brain (details.limit_hit). */
const MODEL_KA = (m) => (/opus/.test(m) ? "Opus" : /sonnet/.test(m) ? "Sonnet" : /haiku/.test(m) ? "Haiku" : m);
const uUnits = (w) => Math.round((w || 0) * 100);
function usageMeter(runs) {
  const H = 36e5, now = Date.now(), calls = runs.filter((r) => (r.details?.cost_usd || 0) > 0 || r.details?.limit_hit);
  const w5 = (t) => calls.filter((r) => { const s = new Date(r.started_at).getTime(); return s <= t && s > t - 5 * H; }).reduce((a, r) => a + (r.details?.cost_usd || 0), 0);
  const last = calls.filter((r) => new Date(r.started_at).getTime() > now - 5 * H);
  const tok = last.reduce((a, r) => a + (r.details?.tokens || 0), 0), wNow = w5(now);
  const bm = {};
  last.forEach((r) => Object.entries(r.details?.by_model || {}).forEach(([m, v]) => { const k = MODEL_KA(m); bm[k] = (bm[k] || 0) + (v.weight || 0); }));
  const bmT = Object.values(bm).reduce((a, b) => a + b, 0);
  const hits = calls.filter((r) => r.details?.limit_hit);
  const cap = hits.length ? Math.min(...hits.map((r) => r.details.limit_hit.window_weight_5h || w5(new Date(r.started_at).getTime())).filter((x) => x > 0)) : null;
  const n = (r) => (r.details?.analysed || 0) + (r.details?.proposals || 0) + (r.agent === "brain_rnd" ? 1 : 0);
  // hourly bars for the last 48h + rolling 5h line
  const hrs = 48, t0 = now - hrs * H, bars = Array(hrs).fill(0);
  calls.forEach((r) => { const i = Math.floor((new Date(r.started_at).getTime() - t0) / H); if (i >= 0 && i < hrs) bars[i] += r.details?.cost_usd || 0; });
  const roll = bars.map((_, i) => w5(t0 + (i + 1) * H));
  const W = 900, Hh = 170, L = 34, B = 22, top = Math.max(...roll, ...bars, cap || 0, 0.01) * 1.1, bw = (W - L - 8) / hrs;
  const y = (v) => 8 + (Hh - 8 - B) * (1 - v / top), x = (i) => L + bw * i;
  const svg = `<svg viewBox="0 0 ${W} ${Hh}" class="uchart">
    ${bars.map((v, i) => (v ? `<rect x="${x(i) + 1}" y="${y(v)}" width="${bw - 2}" height="${Hh - B - y(v)}" rx="2" class="ub"><title>${uUnits(v)} ერთეული</title></rect>` : "")).join("")}
    <path d="${roll.map((v, i) => `${i ? "L" : "M"}${(x(i) + bw / 2).toFixed(1)},${y(v).toFixed(1)}`).join("")}" class="ul"/>
    ${cap ? `<line x1="${L}" x2="${W - 8}" y1="${y(cap)}" y2="${y(cap)}" class="ucap"/><text x="${W - 10}" y="${y(cap) - 4}" text-anchor="end" class="ut">ლიმიტი ≈ ${uUnits(cap)}</text>` : ""}
    ${[0, 12, 24, 36].map((i) => `<text x="${x(i)}" y="${Hh - 6}" class="ut">${geTip(new Date(t0 + i * H).toISOString()) || ""}</text>`).join("")}
    <text x="${L - 4}" y="${y(top / 1.1) + 4}" text-anchor="end" class="ut">${uUnits(top / 1.1)}</text></svg>`;
  const recent = calls.slice(-12).reverse();
  return `<h2>🧠 Claude-ის მოხმარება · 5-საათიანი ფანჯარა</h2>
    <div class="htiles">
      <div class="htile ${cap && wNow > 0.8 * cap ? "bad" : ""}"><b>${uUnits(wNow)}${cap ? ` <small>/ ≈${uUnits(cap)}</small>` : ""}</b><span>ბოლო 5 საათში (ერთეული)</span></div>
      <div class="htile"><b>${fmtTok(tok)}</b><span>ტოკენი ბოლო 5 საათში</span></div>
      <div class="htile"><b>${last.reduce((a, r) => a + n(r), 0)}</b><span>ანალიზი ბოლო 5 საათში</span></div>
      <div class="htile"><b class="sm">${bmT ? Object.entries(bm).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round(100 * v / bmT)}%`).join(" · ") : "–"}</b><span>ვინ რამდენს ხარჯავს</span></div>
    </div>
    ${svg}
    <p class="muted" style="margin:4px 0 8px">სვეტი = ერთ საათში დახარჯული, ხაზი = ბოლო 5 საათის ჯამი. „ერთეული“ = რამდენად მძიმეა გამოძახება: Opus-ის ტოკენი ბევრად მძიმეა, ვიდრე Sonnet-ის, Haiku კიდევ უფრო მსუბუქია. ${cap ? `ლიმიტი დაფიქსირდა ${hits.length}-ჯერ; ხაზი ≈ ${uUnits(cap)} არის ის დონე, სადაც გამოწერამ გააჩერა.` : "ლიმიტი ჯერ არ შეგვხვედრია: როგორც კი შეგვხვდება, აქ ნამდვილი ზღვარი გამოჩნდება."} შენი საკუთარი ჩატის მოხმარება აქ არ ჩანს.</p>
    <div class="table-wrap"><table><thead><tr><th>დრო</th><th>აგენტი</th><th class="num">ანალიზი</th><th class="num">ტოკენი</th><th class="num">ერთეული</th><th>მოდელები</th></tr></thead>
      <tbody>${recent.map((r) => `<tr><td>${esc(geTip(r.started_at) || fmtDate(r.started_at))}</td><td>${esc(AGENT_KA[r.agent] || r.agent)}${r.details?.limit_hit ? " " + pill("⛔ ლიმიტი", "bad") : ""}</td><td class="num">${n(r)}</td><td class="num">${fmtTok(r.details?.tokens || 0)}</td><td class="num">${uUnits(r.details?.cost_usd)}</td>
        <td class="muted">${esc(Object.keys(r.details?.by_model || {}).map(MODEL_KA).join(", "))}</td></tr>`).join("")}</tbody></table></div>`;
}

/* ---------------- auth ---------------- */
function toast(msg) {
  let t = $("#toast");
  if (!t) { t = document.createElement("div"); t.id = "toast"; document.body.appendChild(t); }
  t.textContent = msg; t.classList.add("show");
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 2600);
}
function renderUser() {
  const a = window.NBA.getAuth();
  $("#user").innerHTML = a ? `👤 ${esc(a.name)} <button class="linkbtn" id="logout">გასვლა</button>` : `<button class="linkbtn" id="loginbtn">🔑 შესვლა რედაქტირებისთვის</button>`;
  const lo = $("#logout"), li = $("#loginbtn");
  if (lo) lo.onclick = () => { window.NBA.logout(); renderUser(); toast("გამოხვედი"); };
  if (li) li.onclick = () => requireAuth();
}
function requireAuth() {
  if (window.NBA.getAuth()) return Promise.resolve(true);
  return new Promise((resolve) => {
    const prev = $("#modal").hidden ? null : $("#modal-body").innerHTML;
    modal(`<h1>შესვლა</h1><p class="sub">სტატუსის შეცვლას, კომენტარს, დაკვირვებას და ★ სიას საერთო კოდი სჭირდება. ერთხელ შეიყვანე და ეს ბრაუზერი დაიმახსოვრებს.</p>
      <form id="authf" class="authf"><label>შენი სახელი<input name="uname" required maxlength="40" placeholder="მაგ. ლევანი"></label>
      <label>კოდი<input name="code" required type="password" autocomplete="off"></label>
      <div class="toolbar"><button class="btn primary">შესვლა</button><span id="autherr" class="muted"></span></div></form>`);
    const done = (ok) => { if (prev !== null) modal(prev); else $("#modal").hidden = true; $("#modal-x").onclick = () => ($("#modal").hidden = true); renderUser(); resolve(ok); };
    $("#modal-x").onclick = () => done(false);
    $("#authf").onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target.elements;
      try {
        if (await window.NBA.login(f.uname.value.trim(), f.code.value.trim())) { done(true); toast("✓ შესული ხარ"); }
        else $("#autherr").textContent = "კოდი არასწორია";
      } catch (err) { $("#autherr").textContent = err.message; }
    };
  });
}

/* ---------------- shell ---------------- */
function modal(html) { $("#modal-body").innerHTML = html; $("#modal").hidden = false; }
$("#modal-x").onclick = () => ($("#modal").hidden = true);
$("#modal").onclick = (e) => { if (e.target.id === "modal") $("#modal").hidden = true; };
document.addEventListener("keydown", (e) => { if (e.key === "Escape") $("#modal").hidden = true; });
$("#refresh").onclick = async () => { await api("/api/refresh"); pcache = null; route(); };
renderUser();

/* ---------------- CourtIQ (separate external model) ---------------- */
const CIQ_STAT = { pts: "ქულები", reb: "მოხსნები", ast: "პასები", fg3m: "სამქულიანები", blk: "ბლოკები", stl: "მოპარვები", tov: "დაკარგვები", pra: "ქულა+მოხს.+პას." };
const CIQ_ORDER = ["pts", "reb", "ast", "fg3m", "blk", "stl", "tov", "pra"];
const CIQ_REASON = { status: "ტრავმის სტატუსი", report: "ტრავმების ანგარიში ჯერ არ არის", data: "მონაცემი ძველია", minutes: "წუთები არასტაბილურია", later: "მატჩამდე 24 საათზე მეტია" };
const ciqBet = (r) => `${esc(CIQ_STAT[r.stat] || r.stat)} <b>${SIDE_KA[r.side] || r.side} ${num(r.line)}</b> <small class="muted">${num(r.odds, 2)} · ${esc(r.book || "")}</small>`;
async function courtiqView() {
  const d = await api("/api/courtiq");
  const picks = d.picks, s = stratStats(picks.map((r) => ({ ...r, placed: true, implied_prob: r.odds ? 1 / r.odds : null }))).placed;
  const open = picks.filter((r) => !r.result).sort((a, b) => String(a.tip_off).localeCompare(String(b.tip_off)));
  const done = picks.filter((r) => r.result).reverse();
  const run = d.run?.summary;
  const top = (run?.top || []).slice().sort((a, b) => (b.shortlisted - a.shortlisted) || (b.eligible - a.eligible) || CIQ_ORDER.indexOf(a.stat) - CIQ_ORDER.indexOf(b.stat) || b.ev - a.ev).slice(0, 20);
  view.innerHTML = `
    <div class="head"><div><h1>CourtIQ</h1><p class="sub">ChatGPT-ის მიერ შექმნილი ცალკე მოდელი. საცდელ რეჟიმშია და ჩვენს სტრატეგიებს არ ერევა. დღეში 3 ქაღალდის ფსონს ირჩევს (მაქს. 1 მატჩზე), 1 ერთეული თითოზე, საუკეთესო ფასით. ყოველ საათს 16:00–03:00 ახლდება.</p></div></div>
    <div class="card notice">ℹ️ ისტორიული ტესტი (11.11–11.12): FanDuel-ის ფასით 71 ფსონი, <b class="down">-8.8%</b>. 7 ბუკმეკერიდან საუკეთესო ფასით 74 ფსონი, <b class="up">+14%</b>, მაგრამ ეს შედეგი არამყარია. ყველა ფასზე მოდელი ბაზარზე ოდნავ ნაკლებად ზუსტია. შედეგს ენდე მხოლოდ 100+ დახურული ფსონის შემდეგ.</div>
    <div class="grid kpis mt" style="grid-template-columns:repeat(auto-fill,minmax(140px,1fr))">
      <div class="kpi"><div class="label">მოგება–წაგება</div><div class="value">${s.won}–${s.lost}${s.push ? `<small class="muted">–${s.push}</small>` : ""}</div><div class="hint">${s.open} ღია${s.voids ? ` · ${s.voids} არ ითამაშა` : ""}</div></div>
      <div class="kpi"><div class="label">მოგების %</div><div class="value">${pct(s.hit)}</div><div class="hint">საჭიროა ≥ ${pct(s.be)}</div></div>
      <div class="kpi"><div class="label">მოგება (ერთ.)</div><div class="value ${sclass(s.pl)}">${units(s.n ? s.pl : null)}</div><div class="hint">${s.n}/100 დახურული</div></div>
      <div class="kpi"><div class="label">ROI</div><div class="value ${sclass(s.roi)}">${pct(s.roi)}</div><div class="hint">ბოლო განახლება ${run ? esc(geTip(d.run.run_at)) : "–"}</div></div>
    </div>
    <div class="card mt"><h2>ღია ფსონები <small class="muted" style="font-weight:400">${open.length}</small></h2>${open.length ? `<div class="table-wrap"><table><thead><tr><th>მოთამაშე</th><th>ფსონი</th><th class="num">მოლოდინი</th><th class="num">ალბათობა</th><th class="num">EV</th></tr></thead><tbody>
      ${open.map((r) => `<tr class="click" data-player="${esc(r.player_id)}"><td><b>${esc(r.player_name)}</b> <small class="muted">${esc(r.team)} – ${esc(r.opp)} · ${esc(geTip(r.tip_off))}</small></td><td>${ciqBet(r)}</td><td class="num">${num(r.expected)}</td><td class="num">${pct(r.probability, 0)}</td><td class="num up">${pct(r.ev, 1)}</td></tr>`).join("")}</tbody></table></div>` : `<div class="empty">ღია ფსონი არ არის. ახლები მატჩის დღეს, ტრავმების ანგარიშის შემდეგ ჩნდება.</div>`}</div>
    <div class="card mt"><h2>ბოლო განახლების კანდიდატები</h2>${run ? `<p class="muted" style="font-size:12.5px;margin:4px 0 8px">${run.fixtures} მატჩი · ${run.props} ტოტალი · ${run.books} ბუკმეკერი · ტრავმები: ${run.injury_source === "nba" ? "NBA-ის ოფიციალური ანგარიში" : esc(run.injury_source)}${run.warnings?.length ? ` · ⚠️ ${esc(run.warnings.join("; "))}` : ""}</p>
      ${top.length ? `<div class="table-wrap"><table><thead><tr><th>მოთამაშე</th><th>მხარე</th><th class="num">მოლოდინი</th><th class="num">მოდელი</th><th class="num">ბაზარი</th><th class="num">EV</th><th>სტატუსი</th></tr></thead><tbody>
      ${top.map((r) => `<tr class="click" data-player="${esc(r.pid)}"><td>${r.shortlisted ? "⭐ " : ""}<b>${esc(r.name)}</b> <small class="muted">${esc(r.team)} – ${esc(r.opp)} · ${esc(geTip(r.start))}</small></td><td>${ciqBet(r)}</td><td class="num">${num(r.mu)}</td><td class="num">${pct(r.raw, 0)}</td><td class="num">${pct(r.market, 0)}</td><td class="num ${sclass(r.ev)}">${pct(r.ev, 1)}</td><td class="muted" style="font-size:12.5px">${r.eligible ? "შესაფერისია" : esc(CIQ_REASON[r.reason] || (r.books < 3 ? "3-ზე ნაკლები ბუკმეკერი" : "ზღვარს ვერ აღწევს"))}</td></tr>`).join("")}</tbody></table></div>` : `<div class="empty">კანდიდატი არ არის</div>`}` : `<div class="empty">ჯერ არ გაშვებულა</div>`}</div>
    <div class="card mt"><h2>დახურული ფსონები</h2>${done.length ? `<div class="table-wrap"><table><thead><tr><th>მატჩი</th><th>მოთამაშე</th><th>ფსონი</th><th class="num">შედეგი</th><th></th><th class="num">ერთ.</th></tr></thead><tbody>
      ${done.map((r) => `<tr class="click" data-player="${esc(r.player_id)}"><td class="muted">${esc(geTip(r.tip_off))}</td><td><b>${esc(r.player_name)}</b> <small class="muted">${esc(r.team || "")}</small></td><td>${ciqBet(r)}</td><td class="num">${actCell(r)}</td><td>${pill(...RES[r.result])}</td><td class="num ${sclass(r.profit)}">${units(r.profit)}</td></tr>`).join("")}</tbody></table></div>` : `<div class="empty">ჯერ არაფერია დახურული</div>`}</div>`;
  view.querySelectorAll("tr[data-player]").forEach((tr) => (tr.onclick = () => openPlayer(tr.dataset.player)));
}

const ROUTES = { "": overview, games: gamesView, players: playersView, predictions: predictionsView, lines: linesView, alerts: alertsView, watch: watchView, strategies: strategiesView, courtiq: courtiqView, scores: scoresView, teambets: teamBetsView, bets: betsView, patterns: patternsView, system: systemView };
async function route() {
  const [path, qs] = location.hash.replace(/^#\/?/, "").split("?");
  const params = Object.fromEntries(new URLSearchParams(qs || ""));
  document.querySelectorAll("#nav a").forEach((a) => a.classList.toggle("active", a.dataset.r === path));
  view.innerHTML = `<div class="loading">იტვირთება…</div>`;
  try { await (ROUTES[path] || overview)(params); }
  catch (e) { view.innerHTML = `<div class="card empty">შეცდომა: ${esc(e.message)}</div>`; }
}
window.addEventListener("hashchange", route);
route();
api("/api/overview").then((d) => { $("#nav-alerts").textContent = d.kpi.alerts_new || ""; $("#nav-watch").textContent = d.watch.active || ""; $("#updated").textContent = d.last_update ? "ბოლო განახლება: " + fmtDate(d.last_update) : ""; }).catch(() => {});
