"use strict";
/* 🎯 Bets that follow from our own score numbers (#/scores), Levan 2026-12-28: which bet our number leads to in every
   game, at which bookmaker and odds, our chance that it wins, and how often such bets would have won so far.
   Pure functions, no DB and no DOM (tests: test/scorebets.test.cjs). Rules:
   - The side is ours: our number above the line = over / home side, below = under / away side. The line never moves our number.
   - Chance = normal distribution around our number; its width is our own real misses in EARLIER days only.
   - Record of finished games = every game at DraftKings' last line before tip-off (the only book we have for the whole season).
     The other books are counted apart, each at its own line, because their last quotes are from another hour. */
const SB_KINDS = [   // key, group in the record table, period, whose points
  ["total", "total", "full", "game"], ["spread", "spread", "full", "spread"], ["away", "team", "full", "away"], ["home", "team", "full", "home"],
  ["h1_total", "h1_total", "h1", "game"], ["h1_spread", "h1_spread", "h1", "spread"], ["h1_away", "h1_team", "h1", "away"], ["h1_home", "h1_team", "h1", "home"],
  ["q1_total", "q1_total", "q1", "game"], ["q1_spread", "q1_spread", "q1", "spread"], ["q1_away", "q1_team", "q1", "away"], ["q1_home", "q1_team", "q1", "home"]];
const SB_GROUPS = [["total", "ტოტალი"], ["spread", "ფორა"], ["win", "გამარჯვებული"], ["team", "გუნდის ქულები"], ["h1_total", "1-ლი ნახევრის ტოტალი"], ["h1_spread", "1-ლი ნახევრის ფორა"],
  ["h1_team", "გუნდის ქულები 1-ელ ნახევარში"], ["q1_total", "1-ლი მეოთხედის ტოტალი"], ["q1_spread", "1-ლი მეოთხედის ფორა"], ["q1_team", "გუნდის ქულები 1-ელ მეოთხედში"]];
/* 2nd half before the game (2026-12-30): counted in its own rows only. It never enters the best bet of a game, the chances or the other totals,
   because its last line before tip-off is stored only from 2026-12-26 on. */
const SB_EXTRA = [["h2_total", "h2_total", "h2", "game"], ["h2_spread", "h2_spread", "h2", "spread"], ["h2_away", "h2_team", "h2", "away"], ["h2_home", "h2_team", "h2", "home"]];
const SB_EXTRA_GROUPS = [["h2_total", "მე-2 ნახევრის ტოტალი"], ["h2_spread", "მე-2 ნახევრის ფორა"], ["h2_team", "გუნდის ქულები მე-2 ნახევარში"]];
/* the same bets in the seasons 2024-25 and 2025-26 against the lines ESPN keeps (research: team-totals/halves/old.py): bets, share won */
const SB_BEFORE = { total: [2365, 0.526], spread: [2363, 0.505], team: [744, 0.504], h1_total: [746, 0.517], h1_spread: [953, 0.507], h1_team: [410, 0.524], q1_total: [744, 0.53], q1_spread: [953, 0.486] };
const SB_BANDS = [[0.5, "50–55%"], [0.55, "55–60%"], [0.6, "60–65%"], [0.65, "65% და მეტი"]];
const SB_CHECKED = [[0.5, "50–52%"], [0.52, "52–54%"], [0.54, "54% და მეტი"]];   // bands of the checked chance
const SB_MIN = 40;        // games needed before a chance is stated
const SB_FRESH_H = 6;     // an older quote is shown but never chosen: the price has probably moved
/* Checked chance (2026-12-28, shown beside the unchanged one): the stated chance grows with the distance between our number and the line. How much of
   that distance really pays is measured on our own finished bets of EARLIER nights: k = 1 means "all of it", 0 = "nothing".
   k is the value that explains won / lost best. It starts from 0.3 +- 0.15, measured on 4 300 totals and spreads of the seasons
   2024-25 and 2025-26 (2026-12-29, before: from 1), and moves with this season's own bets. */
const SB_KS = Array.from({ length: 31 }, (_, i) => i / 20), SB_K_START = 0.3, SB_K_PRIOR = 0.15;
const sbNum = (v) => (v == null || v === "" || isNaN(v) ? null : Number(v));
const sbDec = (o) => { const s = String(o ?? "").trim().toUpperCase(), v = /^EV(EN)?$/.test(s) ? 100 : sbNum(s); return v == null ? null : Math.abs(v) < 100 ? v : v > 0 ? 1 + v / 100 : 1 + 100 / -v; };
function sbPhi(z) {   // normal distribution function (Abramowitz-Stegun 7.1.26)
  const x = Math.abs(z) / Math.SQRT2, t = 1 / (1 + 0.3275911 * x);
  const e = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return z >= 0 ? (1 + e) / 2 : (1 - e) / 2;
}
const sbOf = (home, away, who) => (home == null || away == null ? null : who === "game" ? home + away : who === "spread" ? home - away : who === "home" ? home : away);
function sbOur(g, k) {
  if (k[2] !== "full") return sbOf(sbNum(g.periods?.[k[2]]?.home), sbNum(g.periods?.[k[2]]?.away), k[3]);
  return k[3] === "game" ? sbNum(g.our_total) : k[3] === "spread" ? sbNum(g.our_margin) : sbNum(k[3] === "home" ? g.our_home_pts : g.our_away_pts);
}
function sbReal(g, k) {
  if (g.final_home == null) return null;
  return k[2] === "full" ? sbOf(+g.final_home, +g.final_away, k[3]) : sbOf(sbNum(g.final_periods?.[k[2]]?.home), sbNum(g.final_periods?.[k[2]]?.away), k[3]);
}
/* chance to end above and below the line; scores are whole numbers, so a whole line can also be a push */
function sbChance(our, thr, sd) {
  const whole = Number.isInteger(thr) ? 0.5 : 0, over = 1 - sbPhi((thr + whole - our) / sd), under = sbPhi((thr - whole - our) / sd);
  return { over: over / (over + under), under: under / (over + under) };
}
/* one bet: q = {book, line, oa, ob, at}; for spreads the line is the home line, so the margin to beat is -line */
function sbBet(g, k, q, sd, kk = null) {
  const our = sbOur(g, k), thr = k[3] === "spread" ? -q.line : q.line;
  if (our == null || q.line == null || our === thr) return null;
  const over = our > thr, odds = over ? q.oa : q.ob;
  if (!(odds > 1)) return null;
  const c = sd ? sbChance(our, thr, sd) : null, p = c ? (over ? c.over : c.under) : null, z = sd ? Math.abs(our - thr) / sd : null, cc = sd && kk != null ? sbChance(thr + kk * (our - thr), thr, sd) : null, real = sbReal(g, k);
  const res = real == null ? null : real === thr ? "push" : (real > thr) === over ? "won" : "lost";
  return { g, key: k[0], group: k[1], period: k[2], who: k[3], book: q.book, line: q.line, at: q.at, over, our, real, odds, p, z, pc: cc ? (over ? cc.over : cc.under) : null, ev: p == null ? null : p * odds - 1,
    result: res, profit: res === "won" ? odds - 1 : res === "lost" ? -1 : 0 };
}
/* all quotes of one game per kind of bet */
function sbQuotes(g, lines, spreads) {
  const out = {}, add = (key, q) => { if (q.line != null && q.oa && q.ob) (out[key] ||= []).push(q); };
  const at = g.details?.line_fetched_at;
  add("total", { book: "DraftKings", line: sbNum(g.dk_total), oa: sbNum(g.dk_over_odds), ob: sbNum(g.dk_under_odds), at });
  add("spread", { book: "DraftKings", line: sbNum(g.dk_home_spread), oa: sbNum(g.details?.home_spread_odds), ob: sbNum(g.details?.away_spread_odds), at });
  for (const l of lines || []) {
    const k = [...SB_KINDS, ...SB_EXTRA].find((x) => x[2] === l.period && (l.market === "spread" ? x[3] === "spread" : l.market === "total" && x[3] === l.scope));
    if (!k || (l.provider === "DraftKings" && (k[0] === "total" || k[0] === "spread"))) continue;
    add(k[0], { book: l.provider, line: sbNum(l.line), oa: sbNum(l.odds_a), ob: sbNum(l.odds_b), at: l.fetched_at });
  }
  const have = new Set((out.spread || []).map((q) => q.book)), last = {};
  for (const s of spreads || []) if (!have.has(s.provider) && (!last[s.provider] || s.fetched_at > last[s.provider].fetched_at)) last[s.provider] = s;
  for (const s of Object.values(last)) add("spread", { book: s.provider, line: sbNum(s.home_spread), oa: sbDec(s.home_spread_odds), ob: sbDec(s.away_spread_odds), at: s.fetched_at });
  return out;
}
/* the winner bet: our likelier winner at the price of that team; its chance is the win chance already on the page */
function sbWin(g) {
  const p = sbNum(g.home_win_prob); if (p == null || p === 0.5) return null;
  const home = p > 0.5, odds = sbNum(home ? g.dk_home_ml : g.dk_away_ml); if (!(odds > 1)) return null;
  const c = home ? p : 1 - p, res = g.final_home == null ? null : (g.final_home > g.final_away) === home ? "won" : "lost";
  return { g, key: "win", group: "win", period: "full", who: "win", book: "DraftKings", over: home, odds, p: c, ev: c * odds - 1, at: g.details?.line_fetched_at, result: res, profit: res === "won" ? odds - 1 : res === "lost" ? -1 : 0 };
}
const sbSum = (bs) => { const w = bs.filter((b) => b.result === "won").length, l = bs.filter((b) => b.result === "lost").length;
  return { n: w + l, w, l, push: bs.filter((b) => b.result === "push").length, profit: bs.reduce((a, b) => a + (b.result ? b.profit : 0), 0), pct: w + l ? w / (w + l) : null }; };
const sbBand = (p) => { let i = -1; SB_BANDS.forEach(([lo], j) => { if (p >= lo) i = j; }); return i; };
/* the bet with the highest chance of one game (one per game, the winner bet is left out: a high chance there has a low price) */
const sbTop = (bs) => bs.filter((b) => b.p != null && b.key !== "win").sort((a, b) => b.p - a.p || a.key.localeCompare(b.key))[0] || null;

/* everything the page needs. lines: game_period_lines kind=last (full, h1, q1), spreads: The Odds API rows of game_lines */
function sbBuild(preds, lines, spreads, now = Date.now()) {
  const L = {}, S = {};
  for (const l of lines) (L[l.game_id] ||= []).push(l);
  for (const s of spreads) (S[s.game_id] ||= []).push(s);
  const day = (g) => new Date(new Date(g.game_date) - 10 * 36e5).toISOString().slice(0, 10);   // one US game night
  const sum = {}, games = {}, wait = [], seen = [], ll = SB_KS.map((k) => -(((k - SB_K_START) / SB_K_PRIOR) ** 2) / 2); 
  const flush = (d) => { while (wait.length && wait[0].d < d) { const x = wait.shift(), s = (sum[x.gr] ||= { n: 0, q: 0 }); s.n++; s.q += x.e * x.e; }
    while (seen.length && seen[0].d < d) { const b = seen.shift(); SB_KS.forEach((k, i) => { const p = sbPhi(k * b.z); ll[i] += Math.log(b.won ? p : 1 - p); }); } };
  const kNow = () => SB_KS[ll.indexOf(Math.max(...ll))];
  for (const g of [...preds].sort((a, b) => a.game_date.localeCompare(b.game_date) || a.game_id.localeCompare(b.game_id))) {
    const d = day(g); flush(d);
    const kk = kNow(), quotes = sbQuotes(g, L[g.game_id], S[g.game_id]), all = [], dk = [], best = [], fin = g.final_home != null;
    for (const k of SB_KINDS) {
      const s = sum[k[1]], sd = s && s.n >= SB_MIN ? Math.sqrt(s.q / s.n) : null;
      const bs = (quotes[k[0]] || []).map((q) => sbBet(g, k, q, sd, kk)).filter(Boolean);
      all.push(...bs); dk.push(...bs.filter((b) => b.book === "DraftKings"));
      const live = bs.filter((b) => b.book === "DraftKings" || (b.at && now - new Date(b.at) <= SB_FRESH_H * 36e5));
      if (live.length) best.push(live.reduce((a, b) => ((b.ev ?? -9) > (a.ev ?? -9) + 1e-9 ? b : a)));
      const o = sbOur(g, k), r = sbReal(g, k); if (fin && o != null && r != null) wait.push({ d, gr: k[1], e: r - o });
    }
    if (fin) for (const b of dk) if (b.z != null && b.result !== "push") seen.push({ d, z: b.z, won: b.result === "won" });
    const extra = SB_EXTRA.flatMap((k) => (quotes[k[0]] || []).filter((q) => q.book === "DraftKings").map((q) => sbBet(g, k, q, null))).filter(Boolean);
    const win = sbWin(g); if (win) { all.push(win); dk.push(win); best.push(win); }
    games[g.game_id] = { g, all, dk, extra, best: fin ? dk : best, top: sbTop(fin ? dk : best) };
  }
  const done = Object.values(games).filter((x) => x.g.final_home != null);
  const bands = SB_BANDS.map(([, label], i) => ({ label, ...sbSum(done.flatMap((x) => x.dk.filter((b) => b.p != null && b.key !== "win" && sbBand(b.p) === i))) }));
  const checked = SB_CHECKED.map(([lo, label], i) => ({ label, ...sbSum(done.flatMap((x) => x.dk.filter((b) => b.pc != null && b.key !== "win" && b.pc >= lo && b.pc < (SB_CHECKED[i + 1]?.[0] ?? 2)))) }));
  return { games, done, bands, checked, k: kNow() };
}
/* the record table for one part of the games */
function sbRecord(sb, keep) {
  const xs = sb.done.filter((x) => keep(x.g)), dk = xs.flatMap((x) => x.dk);
  const books = {}; for (const b of xs.flatMap((x) => x.all)) if (b.key !== "win") (books[b.book] ||= []).push(b);
  const ex = xs.flatMap((x) => x.extra);
  return { games: xs.length, rows: [...SB_GROUPS.map(([k, label]) => ({ key: k, label, before: SB_BEFORE[k], ...sbSum(dk.filter((b) => b.group === k)) })), ...SB_EXTRA_GROUPS.map(([k, label]) => ({ key: k, label, extra: true, ...sbSum(ex.filter((b) => b.group === k)) }))], top: sbSum(xs.map((x) => x.top).filter(Boolean)),
    all: sbSum(dk), books: Object.entries(books).map(([book, bs]) => ({ book, ...sbSum(bs), spreadOnly: bs.every((b) => b.key === "spread") })) };
}
/* ⏱ half time (game_halftime, agents/halftime.py): misses of the second half and of the winner, stated before the game and at half time.
   preds = finished games, half = {game id: row}. The book's half-time line is compared on the games that have one. */
function sbHalf(preds, half) {
  const T = [], M = [], w = { n: 0, pre: 0, at: 0 };
  for (const g of preds) {
    const x = half[g.game_id], r = g.final_periods?.h2, p = g.periods?.h2; if (g.final_home == null || !x || !r || !p) continue;
    const rt = +r.home + +r.away, rm = r.home - r.away, lt = sbNum(x.line_h2_total), ls = sbNum(x.line_h2_spread);
    T.push([Math.abs(+p.home + +p.away - rt), Math.abs(+x.our_h2_home + +x.our_h2_away - rt), lt == null ? null : Math.abs(lt - rt)]);
    M.push([Math.abs(p.home - p.away - rm), Math.abs(x.our_h2_home - x.our_h2_away - rm), ls == null ? null : Math.abs(-ls - rm)]);
    const home = g.final_home > g.final_away; w.n++; w.pre += (g.home_win_prob > 0.5) === home ? 1 : 0; w.at += (x.home_win_prob > 0.5) === home ? 1 : 0;
  }
  const av = (a, i) => (a.length ? a.reduce((s, x) => s + x[i], 0) / a.length : null);
  const row = (a) => { const b = a.filter((x) => x[2] != null); return { n: a.length, pre: av(a, 0), at: av(a, 1), nBook: b.length, atB: av(b, 1), book: av(b, 2) }; };
  return { total: row(T), margin: row(M), win: { n: w.n, pre: w.n ? w.pre / w.n : null, at: w.n ? w.at / w.n : null } };
}
if (typeof module !== "undefined") module.exports = { sbBuild, sbRecord, sbChance, sbPhi, sbDec, sbBet, sbQuotes, sbSum, sbBand, SB_KINDS, sbHalf };
