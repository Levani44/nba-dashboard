"use strict";
/* Data layer: reads Supabase REST directly (publishable key, read-only RLS) and computes the same
   views the old local /api server produced. Writes go only through dash_* RPCs with the shared code. */
const CFG = window.NBA_CONFIG;
const H = { apikey: CFG.key, Authorization: `Bearer ${CFG.key}` };
const TTL = 120000;
const _cache = new Map();

function qs(params) {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params || {})) (Array.isArray(v) ? v : [v]).forEach((x) => u.append(k, x));
  return u.toString();
}

/* paging needs a unique order, else rows can be skipped or doubled between pages: always end with the primary key */
const PK = { player_game_stats: ["game_id", "player_id"], daily_reports: ["report_date"], watchlist: ["player_id"], notify_marks: ["alert_id"], espn_predictor: ["game_id", "snap_key"], game_context: ["game_id", "team_id"], team_game_extra: ["game_id", "team_id"] };
function pkOrder(table, order) {
  const have = new Set((order || "").split(",").map((o) => o.split(".")[0]));
  return [order, ...(PK[table] || ["id"]).filter((c) => !have.has(c)).map((c) => c + ".asc")].filter(Boolean).join(",");
}
async function sb(table, params = {}, { page = 1000, all = true } = {}) {
  params = { ...params, order: pkOrder(table, params.order) };
  const out = [];
  for (let off = 0; ; off += page) {
    const r = await fetch(`${CFG.url}/rest/v1/${table}?${qs(params)}`, {
      headers: { ...H, "Range-Unit": "items", Range: `${off}-${off + page - 1}` },
    });
    if (!r.ok) throw new Error(`${table}: ${r.status} ${(await r.text()).slice(0, 200)}`);
    const rows = await r.json();
    out.push(...rows);
    if (!all || rows.length < page) return out;
  }
}

async function sbCount(table, params = {}) {
  const r = await fetch(`${CFG.url}/rest/v1/${table}?${qs({ select: "*", ...params })}`, {
    method: "HEAD", headers: { ...H, Prefer: "count=exact", Range: "0-0" },
  });
  return Number((r.headers.get("content-range") || "*/0").split("/")[1]) || 0;
}

async function rpc(fn, args) {
  const r = await fetch(`${CFG.url}/rest/v1/rpc/${fn}`, {
    method: "POST", headers: { ...H, "Content-Type": "application/json" }, body: JSON.stringify(args),
  });
  const txt = await r.text();
  if (!r.ok) { let m = txt; try { m = JSON.parse(txt).message || txt; } catch (_) {} throw new Error(m); }
  return txt ? JSON.parse(txt) : null;
}

function cached(key, fn, ttl = TTL) {
  const hit = _cache.get(key);
  if (hit && Date.now() - hit.t < ttl) return hit.v;
  const v = fn();
  _cache.set(key, { t: Date.now(), v });
  v.catch(() => _cache.delete(key));
  return v;
}
function clearCache() { _cache.clear(); }

const etDate = (iso) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
const byId = (rows) => Object.fromEntries(rows.map((r) => [r.id, r]));

const teams = () => cached("teams", async () => (_teamIdx = byId(await sb("teams", { select: "id,abbreviation,display_name,logo_url" }))), 3600000);
/* sync indexes for Georgian tip-off times (Levan 2026-12-08: every date in Georgian time, "09.12 04:30") */
const _pteam = {}, _tip = {}, _gtip = {};
const players = () => cached("players", async () => { const r = byId(await sb("players", { select: "id,full_name,team_id,position,jersey,headshot_url" }));
  for (const id in r) _pteam[id] = r[id].team_id; return r; }, 600000);
/* ISO tip-off of a team's game on a US (ET) date, by team id or player id */
const tipOf = (team, etD) => (team && etD ? _tip[team + "|" + String(etD).slice(0, 10)] || null : null);
const tipOfPlayer = (pid, etD) => tipOf(_pteam[pid], etD);
const tipOfGame = (gid) => _gtip[gid] || null;
/* "TOR" next to a player's name in the bet tables (Levan 2026-12-28); teamId = the team at the time of the bet */
let _teamIdx = {};
const teamAbbr = (pid, teamId) => _teamIdx[teamId || _pteam[pid]]?.abbreviation || "";
/* final games each team has played this season: {team_id: n} (Levan: "18/22" = player's games / team's games) */
/* team game number of every final game: {team_id: {game_id|game_date: n}} (Levan 2026-12-05: show "№21 · №22 · №23" on last-N values) */
const teamGameNo = async () => { const c = {}, o = {};
  for (const g of await games()) if (g.is_final) for (const tm of [g.home_team_id, g.away_team_id]) { const n = (c[tm] = (c[tm] || 0) + 1), m = (o[tm] ||= {}); m[g.id] = n; m[g.game_date] = n; }
  return o; };
const teamGP = async () => { const c = {}; for (const g of await games()) if (g.is_final) { c[g.home_team_id] = (c[g.home_team_id] || 0) + 1; c[g.away_team_id] = (c[g.away_team_id] || 0) + 1; } return c; };
const games = () => cached("games", async () => (await sb("games", { select: "*", order: "game_date.asc" })).map((g) => {
  const et = etDate(g.game_date); _tip[g.home_team_id + "|" + et] = _tip[g.away_team_id + "|" + et] = _gtip[g.id] = g.game_date;
  return { ...g, et_date: et }; }));
const stats = () => cached("stats", () => sb("player_game_stats", {
  select: "game_id,player_id,team_id,starter,did_not_play,dnp_reason,minutes,points,rebounds,assists,steals,blocks,turnovers,fgm,fga,fg3m,fg3a,ftm,fta,plus_minus",
}));
const todayET = () => etDate(new Date().toISOString());
/* "09.12 04:30" in Georgian time */
const geTipStr = (iso) => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tbilisi", day: "2-digit", month: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(iso)).map((x) => [x.type, x.value])); return `${p.day}.${p.month} ${p.hour}:${p.minute}`; };
/* market player prop lines from today on (informational only) */
const propLines = () => cached("props", () => sb("player_prop_lines", {
  select: "game_id,game_date,player_id,player_name,stat,line,over_odds,under_odds,provider,fetched_at",
  game_date: `gte.${todayET()}`, source: "eq.espn", order: "game_date.asc,provider.asc",
}));
/* second source (The Odds API: FanDuel, BetMGM, Caesars; points only): {player_id: {stat: {game_date: [rows]}}} */
const altLines = () => cached("altlines", async () => {
  const out = {};
  for (const r of await sb("player_prop_lines", {
    select: "game_date,player_id,stat,line,over_odds,under_odds,provider,fetched_at",
    game_date: `gte.${todayET()}`, source: "neq.espn", order: "provider.asc",
  })) if (r.player_id) (((out[r.player_id] ||= {})[r.stat] ||= {})[r.game_date] ||= []).push(r);
  return out;
}).catch(() => ({}));
const altFor = (alt, row) => (row && alt[row.player_id]?.[row.stat]?.[row.game_date]) || [];
/* the other books' lines for the player's nearest date (used when DraftKings has not posted yet) */
const altNext = (alt, pid, stat) => { const d = alt[pid]?.[stat] || {}; const k = Object.keys(d).sort()[0]; return k ? d[k] : []; };
/* {player_id: {stat: row}}: the player's nearest game; a missing table or outage must not break other pages */
const nextLines = () => cached("nextlines", async () => {
  const out = {};
  for (const r of await propLines()) if (r.player_id) (out[r.player_id] ||= {})[r.stat] ||= r;
  return out;
}).catch(() => ({}));
const watchSet = () => cached("watch", async () => new Set((await sb("watchlist", { select: "player_id", active: "eq.true" })).map((w) => w.player_id)), 30000);

/* signals marked for observation: {alert_id: {id, active}}; a missing table must not break other pages */
const trackedMap = () => cached("tracked", async () => Object.fromEntries((await sb("tracked_signals", { select: "id,alert_id,active" })).map((r) => [r.alert_id, r])), 30000).catch(() => ({}));
const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
/* notable automatic observations on tracked signals, newest first (same event on several stats of a player shown once) */
async function watchFeed(limit = 30, days = 7) {
  const rows = await sb("tracked_observations", { select: "*", notable: "eq.true", obs_date: `gte.${daysAgo(days)}`, order: "obs_date.desc,id.desc", limit: 200 }, { all: false });
  const seen = new Set();
  return rows.filter((o) => { const k = o.kind === "game" || o.kind === "missed" || o.kind === "status" ? o.id : `${o.player_id}|${o.dedupe_key}`; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, limit);
}

/* ---------- views ---------- */
async function apiOverview() {
  const [gs, t, p] = await Promise.all([games(), teams(), players()]);
  const final = gs.filter((g) => g.is_final);
  const rec = {};
  for (const g of final) {
    if (g.home_score == null || g.away_score == null) continue;
    const [w, l] = g.home_score > g.away_score ? [g.home_team_id, g.away_team_id] : [g.away_team_id, g.home_team_id];
    (rec[w] ||= [0, 0])[0]++; (rec[l] ||= [0, 0])[1]++;
  }
  const standings = Object.entries(rec).filter(([id]) => t[id]).map(([id, [w, l]]) => ({
    team_id: id, abbr: t[id].abbreviation, name: t[id].display_name, logo: t[id].logo_url, w, l, pct: w + l ? w / (w + l) : 0,
  })).sort((a, b) => b.pct - a.pct || b.w - a.w);
  const today = etDate(new Date().toISOString());
  const [report, runs, statRows, alertsNew, alertsDone, issues, integ] = await Promise.all([
    sb("daily_reports", { select: "*", order: "report_date.desc", limit: 1 }, { all: false }),
    sb("agent_runs", { select: "*", order: "id.desc", limit: 60 }, { all: false }),
    sbCount("player_game_stats"), sbCount("alerts", { status: "eq.new", window_games: "eq.3" }),
    sbCount("alerts", { status: "eq.concluded", window_games: "eq.3" }), sbCount("data_issues", { resolved: "eq.false" }),
    sb("agent_runs", { select: "status,started_at,finished_at,details", agent: "eq.integrity", order: "id.desc", limit: 1 }, { all: false }).catch(() => []),
  ]);
  const [feed, tracked, av, avRun] = await Promise.all([watchFeed(6, 3).catch(() => []), trackedMap(), availability(),
    sb("agent_runs", { select: "finished_at", agent: "eq.availability", status: "eq.ok", order: "id.desc", limit: 1 }, { all: false }).catch(() => [])]);
  const soon = Date.now() + 36 * 36e5, injuries = { checked: avRun[0]?.finished_at || null, rows: Object.values(av)
    .filter((r) => +r.usual_minutes >= 20 && new Date(r.game_date) < soon).sort((a, b) => b.miss_prob - a.miss_prob || b.usual_minutes - a.usual_minutes)
    .map((r) => ({ ...r, name: p[r.player_id]?.full_name || r.player_id, team: t[r.team_id] })) };
  const latest = {};
  for (const r of runs) latest[r.agent] ||= r;
  return {
    kpi: {
      games_final: final.length, validated: final.filter((g) => g.validated).length, players: Object.keys(p).length,
      stat_rows: statRows, alerts_new: alertsNew, alerts_concluded: alertsDone, open_issues: issues,
      today_games: gs.filter((g) => g.et_date === today).length,
    },
    watch: { feed, active: Object.values(tracked).filter((r) => r.active).length, players: p },
    injuries, integrity: integ[0] || null, late: gs.filter((g) => !g.is_final && !/POSTPONED|CANCEL/.test(g.status || "") && Date.now() - new Date(g.game_date) > 4 * 36e5).length,
    report: report[0] || null, agents: Object.values(latest), standings, last_update: runs[0]?.finished_at,
  };
}

async function apiGames(q) {
  const [gs, t, p, st] = await Promise.all([games(), teams(), players(), stats()]);
  const dates = [...new Set(gs.map((g) => g.et_date))].sort();
  let d = q.date;
  if (!d) { const f = gs.filter((g) => g.is_final).map((g) => g.et_date); d = f.at(-1) || dates.at(-1); }
  const top = {};
  for (const s of st) if (s.points != null && (!top[s.game_id] || s.points > top[s.game_id].points)) top[s.game_id] = s;
  const pick = (id) => ({ abbreviation: t[id]?.abbreviation, display_name: t[id]?.display_name, logo_url: t[id]?.logo_url });
  return {
    date: d, dates,
    games: gs.filter((g) => g.et_date === d).map((g) => {
      const ts = top[g.id];
      return { ...g, home: pick(g.home_team_id), away: pick(g.away_team_id),
        top: ts ? { name: p[ts.player_id]?.full_name, points: ts.points, team: t[ts.team_id]?.abbreviation } : null };
    }),
  };
}

async function apiGame(id) {
  const [gs, t, p] = await Promise.all([games(), teams(), players()]);
  const g = gs.find((x) => x.id === id);
  if (!g) throw new Error("not found");
  const rows = (await sb("player_game_stats", { select: "*", game_id: `eq.${id}` })).map((r) => ({ ...r, name: p[r.player_id]?.full_name }));
  const side = (k) => {
    const tid = g[`${k}_team_id`];
    return { team: t[tid], score: g[`${k}_score`], rows: rows.filter((r) => r.team_id === tid)
      .sort((a, b) => (a.did_not_play - b.did_not_play) || ((+b.minutes || 0) - (+a.minutes || 0))) };
  };
  return { game: g, home: side("home"), away: side("away") };
}

const SUMS = ["minutes", "points", "rebounds", "assists", "steals", "blocks", "turnovers", "fgm", "fga", "fg3m", "fg3a", "ftm", "fta"];
function seasonTable() {
  return cached("season", async () => {
    const [st, p, t] = await Promise.all([stats(), players(), teams()]);
    const agg = {};
    for (const s of st) {
      if (s.did_not_play || !s.minutes) continue;
      const a = (agg[s.player_id] ||= { gp: 0, team_id: s.team_id, ...Object.fromEntries(SUMS.map((k) => [k, 0])) });
      a.gp++; a.team_id = s.team_id;
      for (const k of SUMS) a[k] += Number(s[k]) || 0;
    }
    const r1 = (x) => Math.round(x * 10) / 10;
    return Object.entries(agg).map(([id, a]) => {
      const pl = p[id] || {}, tid = pl.team_id || a.team_id;
      const row = { id, name: pl.full_name, team: t[tid]?.abbreviation, team_id: tid, pos: pl.position, headshot: pl.headshot_url, gp: a.gp };
      for (const k of ["minutes", "points", "rebounds", "assists", "steals", "blocks", "turnovers", "fg3m"]) row[k] = r1(a[k] / a.gp);
      row.fg_pct = a.fga ? r1((a.fgm / a.fga) * 100) : null;
      row.fg3_pct = a.fg3a ? r1((a.fg3m / a.fg3a) * 100) : null;
      row.ft_pct = a.fta ? r1((a.ftm / a.fta) * 100) : null;
      return row;
    });
  });
}

async function apiPlayers() {
  const [rows, w] = await Promise.all([seasonTable(), watchSet()]);
  return { players: rows.map((r) => ({ ...r, watch: w.has(r.id) })) };
}

async function apiPlayer(id) {
  const [p, gs, t, rows, w] = await Promise.all([players(), games(), teams(), seasonTable(), watchSet()]);
  const pl = p[id];
  if (!pl) throw new Error("not found");
  const gmap = byId(gs);
  const own = await sb("player_game_stats", { select: "*", player_id: `eq.${id}` });
  const log = own.filter((s) => gmap[s.game_id]).map((s) => {
    const g = gmap[s.game_id], home = s.team_id === g.home_team_id;
    const opp = home ? g.away_team_id : g.home_team_id;
    const [my, th] = home ? [g.home_score, g.away_score] : [g.away_score, g.home_score];
    return { ...s, date: g.et_date, tip: g.game_date, opp: t[opp]?.abbreviation, home, periods: g.periods, result: g.is_final ? ((my || 0) > (th || 0) ? "W" : "L") : "", score: `${my}-${th}` };
  }).sort((a, b) => a.date.localeCompare(b.date));
  const [av, inj, alerts] = await Promise.all([
    availability(),
    sb("injuries", { select: "*", player_id: `eq.${id}`, order: "reported_at.desc", limit: 3 }, { all: false }),
    sb("alerts", { select: "*", player_id: `eq.${id}`, order: "created_at.desc", limit: 10 }, { all: false }),
  ]);
  const avg = rows.find((r) => r.id === id);
  const last5 = log.filter((r) => !r.did_not_play && +r.minutes > 0).slice(-5);
  const lastAvg = (k) => (last5.length ? last5.reduce((s, r) => s + (Number(r[k]) || 0), 0) / last5.length : null);
  const alt = await altLines();
  const lines = Object.values((await nextLines())[id] || {}).sort((a, b) => statRank(a.stat) - statRank(b.stat))
    .map((r) => ({ ...r, last5: lastAvg(r.stat), season: avg?.[r.stat] ?? null, alt: altFor(alt, r) }));
  const tgp = await teamGP();
  return { player: { ...pl, team: t[pl.team_id] || {} }, avg, lines, log, injuries: inj, avail: av[id] || null, team_gp: tgp[pl.team_id] || null,
    alerts: (await decorateAlerts(alerts)).sort(alertOrder), watch: w.has(id) };
}

/* points always first, then a fixed stat order; inside a stat: ★ players, then most minutes */
const STAT_ORDER = ["points", "rebounds", "assists", "fg3m", "blocks", "steals", "minutes"];
const statRank = (s) => { const i = STAT_ORDER.indexOf(s); return i < 0 ? 99 : i; };
const alertOrder = (a, b) => (statRank(a.stat) - statRank(b.stat)) || (b.watch - a.watch) || ((+b.details?.minutes_baseline || 0) - (+a.details?.minutes_baseline || 0));

/* why an alerted player has no market line: injury, next game not today, or the book skipped him */
async function noLineReasons(rows, p, lines) {
  const missing = [...new Set(rows.filter((a) => !lines[a.player_id]?.[a.stat]).map((a) => a.player_id))];
  if (!missing.length) return {};
  const [av, gs, props, inj] = await Promise.all([
    availability(), games(), propLines().catch(() => []),
    sb("injuries", { select: "player_id,status,short_comment,fetched_at", player_id: `in.(${missing.join(",")})`, order: "fetched_at.desc" }).catch(() => []),
  ]);
  const today = todayET(), fresh = Date.now() - 36 * 3600000;
  const gamesWithLines = new Set(props.map((r) => r.game_id).filter(Boolean));
  const latestInj = {};
  for (const r of inj) if (!(r.player_id in latestInj)) latestInj[r.player_id] = r;
  const out = {};
  for (const id of missing) {
    const team = p[id]?.team_id, i = latestInj[id];
    if (i && new Date(i.fetched_at) > fresh && /out|doubtful/i.test(i.status || "")) {
      if (av[id]) { out[id] = { kind: "injury", text: `ტრავმა, გამოტოვების შანსი ${av[id].pct}%, ბაზარი ხაზს არ დებს`, title: i.short_comment || "" }; continue; }
    }
    const g = gs.find((x) => !x.is_final && x.et_date >= today && (x.home_team_id === team || x.away_team_id === team));
    if (!g) out[id] = { kind: "nogame", text: "უახლოესი მატჩი არ ჩანს" };
    else if (g.et_date > today) out[id] = { kind: "later", text: `შემდეგი მატჩი ${geTipStr(g.game_date)}, ხაზი მატჩის დღეს გამოჩნდება` };
    else if (gamesWithLines.has(g.id)) out[id] = { kind: "skipped", text: "დღეს თამაშობს, მაგრამ ბუკმეკერმა ამ სტატისტიკაზე ხაზი არ დადო" };
    else out[id] = { kind: "pending", text: "დღეს თამაშობს, ხაზი ჯერ არ დადებულა" };
  }
  return out;
}

/* after the signal window: team games he also missed (max 3 later final games) and his status for the
   team's next game (from the current ESPN injury report). Levan 2026-12-02: show why, also for the next game */
/* chance of missing the next game (agents/availability.py): {player_id: row}, only games not started */
const availability = () => cached("availability", async () => {
  const out = {};
  for (const r of await sb("player_availability", { select: "*", game_date: `gt.${new Date().toISOString()}`, order: "game_date.asc" }).catch(() => []))
    if (r.category !== "none") out[r.player_id] ||= { ...r, pct: Math.round(r.miss_prob * 100) };
  return out;
});
/* chance that a player plays his next game, by name, ready for the cards (filled before the watch and bets pages are drawn) */
let _play = {};
async function loadPlay() {
  const [av, p] = await Promise.all([availability(), players()]);
  _play = Object.fromEntries(Object.values(av).map((a) => [p[a.player_id]?.full_name, { play: 1 - a.miss_prob, n: a.sample_n, missed: a.sample_missed, status: a.status }]));
}
const playChance = (name) => _play[name] || null;
async function afterWindow(rows, p) {
  if (!rows.length) return {};
  const pids = [...new Set(rows.map((a) => a.player_id))];
  const [gs, av, inj] = await Promise.all([games(), availability(),
    sb("injuries", { select: "player_id,status,short_comment,reported_at,fetched_at", player_id: `in.(${pids.join(",")})`, order: "reported_at.asc" }).catch(() => [])]);
  const gById = Object.fromEntries(gs.map((g) => [g.id, g]));
  const injBy = {};
  for (const i of inj) (injBy[i.player_id] ||= []).push(i);
  const plays = (g, team) => g.home_team_id === team || g.away_team_id === team;
  const later = {}, gids = new Set();
  for (const a of rows) {
    const team = a.details?.team_id || p[a.player_id]?.team_id, last = gById[a.last_game_id];
    if (!team || !last) continue;
    later[a.id] = gs.filter((g) => g.is_final && g.game_date > last.game_date && plays(g, team)).slice(0, 3);
    later[a.id].forEach((g) => gids.add(g.id));
  }
  const st = gids.size ? await sb("player_game_stats", { select: "player_id,game_id,did_not_play,dnp_reason,minutes",
    player_id: `in.(${pids.join(",")})`, game_id: `in.(${[...gids].join(",")})` }).catch(() => null) : [];
  const row = {};
  for (const r of st || []) row[`${r.player_id}|${r.game_id}`] = r;
  /* only a report filed before tip-off (max 7 days old) can explain a missed game */
  const injReason = (pid, tip) => {
    const t1 = +new Date(tip);
    const b = (injBy[pid] || []).filter((i) => i.reported_at && +new Date(i.reported_at) <= t1 && t1 - new Date(i.reported_at) <= 7 * 864e5);
    const i = b[b.length - 1];
    return i ? (i.short_comment ? `${i.status}: ${i.short_comment}` : i.status) : null;
  };
  const out = {};
  for (const a of rows) {
    const team = a.details?.team_id || p[a.player_id]?.team_id, last = gById[a.last_game_id];
    if (!team || !last) continue;
    const res = { later: [], next: null };
    if (st) for (const g of later[a.id] || []) {
      const r = row[`${a.player_id}|${g.id}`];
      if (r && !r.did_not_play && (+r.minutes || 0) > 0) continue;
      res.later.push({ date: g.game_date, reason: r?.dnp_reason || injReason(a.player_id, g.game_date) });
    }
    const m = av[a.player_id];
    if (m && m.game_date > last.game_date) res.next = { date: m.game_date, kind: m.pct >= 90 ? "out" : "q", pct: m.pct, cat: m.category, reason: m.reason ? `${m.status}: ${m.reason}` : null };
    if (res.later.length || res.next) out[a.id] = res;
  }
  return out;
}

/* minutes per player: season average and the average of his last 5 / last 3 played games
   (Levan 2026-12-03: filter signals by season minutes, see on the card whether his role changed) */
async function minutesInfo(pids) {
  if (!pids.length) return {};
  const [gs, ...parts] = await Promise.all([games(), ...Array.from({ length: Math.ceil(pids.length / 80) }, (_, i) =>
    sb("player_game_stats", { select: "player_id,game_id,minutes,did_not_play", player_id: `in.(${pids.slice(i * 80, i * 80 + 80).join(",")})` }))]);
  const date = Object.fromEntries(gs.map((g) => [g.id, g.game_date])), by = {};
  for (const r of parts.flat()) if (!r.did_not_play && +r.minutes > 0) (by[r.player_id] ||= []).push([date[r.game_id] || "", +r.minutes]);
  const avg = (a) => (a.length ? Math.round((a.reduce((x, y) => x + y[1], 0) / a.length) * 10) / 10 : null);
  const out = {};
  for (const [id, a] of Object.entries(by)) {
    a.sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0));
    out[id] = { season: avg(a), last5: avg(a.slice(-5)), last3: avg(a.slice(-3)), gp: a.length };
  }
  return out;
}

/* what our models say about each player's NEXT game: {player_id: {stat: {pred, bets}}}
   pred = baseline_v1 projection (predictions table), bets = today's+ paper-bet decisions (strategies, no control) */
async function modelInfo(pids) {
  pids = [...new Set(pids.filter(Boolean))];
  if (!pids.length) return {};
  const today = todayET(), gm = byId(await games());
  const [preds, bets] = await Promise.all([
    sb("predictions", { select: "game_id,player_id,stat,predicted,low,high,naive", player_id: `in.(${pids.join(",")})`, actual: "is.null" }).catch(() => []),
    sb("paper_bets", { select: "strategy,game_id,game_date,player_id,stat,side,line,odds,implied_prob,fair_prob,model_prob,edge,expected,placed,skip_reasons",
      mode: "eq.live", player_id: `in.(${pids.join(",")})`, game_date: `gte.${today}`, strategy: "neq.control" }).catch(() => []),
  ]);
  const out = {};
  for (const r of preds) {
    const g = gm[r.game_id];
    if (!g || g.is_final || g.et_date < today) continue;
    const cur = (out[r.player_id] ||= {})[r.stat];
    if (!cur?.pred || g.game_date < cur.pred.game_date) ((out[r.player_id][r.stat] ||= {}).pred = { ...r, game_date: g.game_date });
  }
  for (const b of bets) (((out[b.player_id] ||= {})[b.stat] ||= {}).bets ||= []).push(b);
  return out;
}

/* overtime games: game_id -> periods played (5 = OT, 6 = 2OT ...) */
const otGames = async () => Object.fromEntries((await games()).filter((g) => g.periods > 4).map((g) => [g.id, g.periods]));

async function decorateAlerts(rows) {
  const [p, t, w, lines, tr, alt, mdl, ot, tgp, tgn] = await Promise.all([players(), teams(), watchSet(), nextLines(), trackedMap(), altLines(), modelInfo(rows.map((a) => a.player_id)), otGames(), teamGP(), teamGameNo().catch(() => ({}))]);
  const ids = rows.map((a) => a.id);
  const [comments, why, aft, mins] = await Promise.all([
    ids.length ? sb("alert_comments", { select: "*", alert_id: `in.(${ids.join(",")})`, order: "created_at.asc" }) : [],
    noLineReasons(rows, p, lines).catch(() => ({})),
    afterWindow(rows, p).catch(() => ({})),
    minutesInfo([...new Set(rows.map((a) => a.player_id))]).catch(() => ({})),
  ]);
  const byAlert = {};
  for (const c of comments) (byAlert[c.alert_id] ||= []).push(c);
  return rows.map((a) => {
    const pl = p[a.player_id] || {}, det = a.details || {};
    return { ...a, name: pl.full_name || det.player_name, team: t[det.team_id || pl.team_id]?.abbreviation,
      headshot: pl.headshot_url, priority: det.priority, watch: w.has(a.player_id), comments: byAlert[a.id] || [],
      prop: lines[a.player_id]?.[a.stat] || null, alt: lines[a.player_id]?.[a.stat] ? altFor(alt, lines[a.player_id][a.stat]) : altNext(alt, a.player_id, a.stat), noLine: why[a.player_id] || null, after: aft[a.id] || null,
      model: mdl[a.player_id]?.[a.stat] || null, ot, tracked: !!tr[a.id]?.active, everTracked: !!tr[a.id], mins: mins[a.player_id] || null,
      team_gp: tgp[pl.team_id || det.team_id] || null, gno: tgn[det.team_id || pl.team_id] || null };
  });
}

async function apiAlerts(q) {
  const params = { select: "*", order: "created_at.desc" };
  /* "ახალი" also keeps signals sent to research, so a pressed button never makes a signal vanish */
  if (q.status === "new") params.status = "in.(new,investigating)";
  else if (q.status && q.status !== "all") params.status = `eq.${q.status}`;
  params.window_games = `eq.${+q.window || 3}`;
  const rows = await decorateAlerts(await sb("alerts", params));
  rows.sort(alertOrder);
  return { alerts: rows };
}

/* marked signals + what happened in the games after the signal (computed daily by agents/tracker.py) */
/* every bet the brain placed (paper_bets brain / brain_lean / brain_early / brain_doubt): a permanent archive, Levan 2026-12-18.
   source = details.source; older rows: 👁 if the player+stat is (or was) one of his marked signals, else 💡 */
async function brainBetLog() {
  const [bets, tr, p] = await Promise.all([
    sb("paper_bets", { select: "id,strategy,game_id,game_date,player_id,player_name,team_id,stat,side,line,odds,implied_prob,model_prob,placed,skip_reasons,result,actual,actual_minutes,profit,details,created_at",
      mode: "eq.live", strategy: "in.(brain,brain_lean,brain_early,brain_doubt)", order: "game_date.desc,id.desc" }),
    sb("tracked_signals", { select: "player_id,stat" }).catch(() => []), players()]);
  const mine = new Set(tr.map((t) => t.player_id + "|" + t.stat));
  return bets.map((b) => ({ ...b, name: p[b.player_id]?.full_name || b.player_name || b.player_id, headshot: p[b.player_id]?.headshot_url,
    source: b.details?.source || (mine.has(b.player_id + "|" + b.stat) ? "signal" : "proposal") }));
}

/* what the brain wrote about the bets still ahead (only the few fields bets.js needs, the full answers are big) */
async function betInfo(bets) {
  if (!bets.length) return;
  const f = "id,player_id,outlook,line,next_game_date,waiting_on:result->waiting_on,plan:result->plan,open_mates:result->open_mates,risks:result->risks,conflict:result->>conflict,expects_starter:result->expects_starter,mates:result->inputs->mates,stage:result->stage,bet:result->bet,prob:result->prob,readiness:result->>readiness", from = bets.map((b) => b.game_date).sort()[0];
  const [pr, an, tr] = await Promise.all([sb("brain_proposals", { select: f + ",stat", status: "eq.ok", next_game_date: `gte.${from}`, order: "id.desc" }).catch(() => []),
    sb("tracked_analysis", { select: f + ",tracked_id", status: "eq.ok", next_game_date: `gte.${from}`, order: "id.desc" }).catch(() => []),
    sb("tracked_signals", { select: "id,stat" }).catch(() => [])]);
  const stat = Object.fromEntries(tr.map((r) => [r.id, r.stat])), sig = an.map((x) => ({ ...x, stat: stat[x.tracked_id] }));
  for (const b of bets) {
    const l = (b.source === "signal" ? [...sig, ...pr] : [...pr, ...sig]).filter((x) => x.player_id === b.player_id && x.stat === b.stat && x.next_game_date === b.game_date);
    b.info = l.find((x) => x.outlook === b.side && Number(x.line) === Number(b.line)) || l.find((x) => x.outlook === b.side) || null;
  }
}

/* 💬 the agents' questions of the last 3 days and what the talks were worth (agents/board.py); never stops a page */
async function talks() {
  const since = new Date(Date.now() - 3 * 864e5).toISOString();
  const [questions, rep] = await Promise.all([sb("board_questions", { select: "id,game_id,game_date,kind,text,state,answer,talks", game_date: `gte.${since}`, order: "game_date.desc,id.desc" }).catch(() => []),
    learnReport("talk")]);
  return { questions, report: rep?.payload || null };
}
const learnReport = (kind) => sb("learn_reports", { select: "day,kind,payload", kind: `eq.${kind}`, order: "day.desc,kind.asc", limit: 1 }, { all: false }).then((r) => r[0] || null).catch(() => null);

/* 🏦 tonight's lines at bet365 and Cloudbet (sites.js): { at(player, stat, date) } ; never stops a page */
async function siteLines() {
  const today = todayET();
  const [b365, own] = await Promise.all([
    sb("player_prop_lines", { select: "id,game_id,game_date,player_id,stat,line,over_odds,under_odds,fetched_at", provider: "eq.bet365 (OP)", game_date: `gte.${today}` }).catch(() => []),
    sb("site_lines", { select: "id,game_id,game_date,player_id,stat,book,line,over_dec,under_dec,url,fetched_at", game_date: `gte.${today}` }).catch(() => [])]);
  const dec = (o) => { const v = Number(o); return !o || !isFinite(v) || Math.abs(v) < 100 ? null : 1 + (v > 0 ? v / 100 : 100 / -v); };
  const rows = [...b365.map((r) => ({ ...r, book: "bet365", over: dec(r.over_odds), under: dec(r.under_odds) })), ...own.map((r) => ({ ...r, over: r.over_dec, under: r.under_dec }))];
  const by = {}, books = {};
  for (const r of rows) {
    (by[[r.player_id, r.stat, r.game_date].join("|")] ||= []).push({ book: r.book, line: r.line, over: r.over, under: r.under, at: r.fetched_at, url: r.url });
    (books[r.game_id] ||= new Set()).add(r.book);
  }
  const game = Object.fromEntries(rows.map((r) => [`${r.player_id}|${r.game_date}`, r.game_id]));
  return { at: (player, stat, date, gameId) => { const g = gameId || game[`${player}|${date}`];
    return g ? { quotes: by[[player, stat, date].join("|")] || [], games: [...(books[g] || [])], tip: tipOfGame(g) } : null; } };
}

/* 🎯 #/bets (bets.js): the brain's bets, the bets on teams, and the open bets of the rule-based strategies and CourtIQ */
async function betsPage() {
  const [gs, t, p] = await Promise.all([games(), teams(), players()]);   // first: they fill the tip-off index
  const [bets, spreads, totals, auto, ciq, parlays, reviews, talk] = await Promise.all([brainBetLog(),
    sb("game_paper_bets", { select: "*", mode: "eq.live", order: "game_date.asc" }).catch(() => []),
    sb("game_total_bets", { select: "*", mode: "eq.live", order: "game_date.asc" }).catch(() => []),
    sb("paper_bets", { select: "id,strategy,game_id,game_date,player_id,player_name,team_id,stat,side,line,odds", mode: "eq.live", placed: "eq.true", result: "is.null",
      strategy: "not.in.(control,brain,brain_lean,brain_early,brain_doubt,brain_t_analysis,brain_t_20min,brain_t_change,brain_talk)", order: "game_date.asc" }).catch(() => []),
    apiCourtiq().then((d) => d.picks.filter((r) => !r.result)).catch(() => []),
    sb("parlay_bets", { select: "*", order: "game_date.desc" }).catch(() => null),
    sb("learn_reports", { select: "day,kind,payload", kind: "eq.night_review", order: "day.desc" }).catch(() => []), talks()]);
  await loadPlay().catch(() => {});
  const sites = await siteLines();
  for (const b of bets) if (!b.result && b.game_date >= todayET()) b.sites = sites.at(b.player_id, b.stat, b.game_date, b.game_id);
  await betInfo(bets.filter((b) => !b.result && b.game_date >= todayET()));
  const team = [...spreads, ...totals].filter((b) => b.result !== "void").map((b) => ({ ...b, et_date: etDate(b.game_date) }));
  const named = (b) => ({ ...b, name: p[b.player_id]?.full_name || b.player_name, team: b.ciq ? b.team : t[b.team_id || p[b.player_id]?.team_id]?.abbreviation || "" });
  return { today: todayET(), bets, parlays, talk, reviews: Object.fromEntries(reviews.map((r) => [r.day, r.payload?.sections || []])), team, teams: t, games: byId(gs), auto: [...auto, ...ciq.map((r) => ({ ...r, ciq: true, stat: CIQ_TO_STAT[r.stat] || r.stat }))].map(named) };
}
/* the analysis behind one bet, made for that bet's game: { t } = a marked signal's card, { x } = a proposal's card, null = none */
async function betCard(b) {
  const same = (l) => l.find((x) => x.outlook === b.side && Number(x.line) === Number(b.line)) || l.find((x) => x.outlook === b.side) || l.find((x) => x.outlook) || null;
  const extras = async (id) => { const [m, tg] = await Promise.all([
    sb("notify_marks", { select: "alert_id", active: "eq.true", alert_id: `eq.${id}` }).catch(() => []),
    sb("tg_messages", { select: "id,alert_id,game_id,kind,body,status,created_at", alert_id: `eq.${id}`, order: "id.asc" }).catch(() => [])]); return { notify: !!m.length, tg }; };
  const proposal = async () => {
    const x = same(await sb("brain_proposals", { select: "*", status: "eq.ok", player_id: `eq.${b.player_id}`, stat: `eq.${b.stat}`, next_game_date: `eq.${b.game_date}`, order: "id.desc" }));
    if (!x) return null;
    const pl = (await players())[b.player_id] || {};
    return { x: { ...x, ...(await extras(x.alert_id)), name: pl.full_name || b.name, headshot: pl.headshot_url } };
  };
  const signal = async () => {
    const tr = await sb("tracked_signals", { select: "*", player_id: `eq.${b.player_id}`, stat: `eq.${b.stat}` });
    if (!tr.length) return null;
    const ans = await sb("tracked_analysis", { select: "*", tracked_id: `in.(${tr.map((r) => r.id).join(",")})`, status: "eq.ok", next_game_date: `eq.${b.game_date}`, order: "analysis_date.desc,id.desc" }), an = same(ans);
    if (!an) return null;
    // two marked signals can lead to the same bet: the others stay reachable from the card
    const rest = tr.filter((r) => r.id !== an.tracked_id).map((r) => ans.find((x) => x.tracked_id === r.id && x.outlook === an.outlook && Number(x.line) === Number(an.line))).filter(Boolean);
    const [t, ...more] = await Promise.all([an, ...rest].map((x) => card(tr.find((r) => r.id === x.tracked_id), x)));
    return { t, more };
  };
  const card = async (r, an) => {
    const [alerts, obs, ot, reqs, ex] = await Promise.all([sb("alerts", { select: "*", id: `eq.${r.alert_id}` }).then(decorateAlerts),
      sb("tracked_observations", { select: "*", tracked_id: `eq.${r.id}`, order: "obs_date.desc,id.desc" }).catch(() => []), otGames(),
      sb("brain_requests", { select: "tracked_id", status: "eq.pending", tracked_id: `eq.${r.id}` }).catch(() => []), extras(r.alert_id)]);
    return { ...r, ...ex, alert: alerts[0] || null, obs, ot, analysis: an, detect: an, deepPending: !!reqs.length };
  };
  return b.source === "signal" ? (await signal()) || proposal() : (await proposal()) || signal();
}

async function apiWatch(q) {
  const archived = q.archived === "1";
  await loadPlay().catch(() => {});
  const rows = await sb("tracked_signals", { select: "*", active: `eq.${!archived}`, order: "created_at.desc" });
  if (!rows.length) return { archived, items: [], feed: archived ? [] : await watchFeed().catch(() => []), players: await players() };
  const [alerts, obs, feed, p, ot, an, brainRuns, reqs, props, marks, tg] = await Promise.all([
    sb("alerts", { select: "*", id: `in.(${rows.map((r) => r.alert_id).join(",")})` }).then(decorateAlerts),
    sb("tracked_observations", { select: "*", tracked_id: `in.(${rows.map((r) => r.id).join(",")})`, order: "obs_date.desc,id.desc" }),
    archived ? [] : watchFeed().catch(() => []), players(), otGames(),
    /* watch brain (agents/watch_brain.py); a missing table must not break the page */
    sb("tracked_analysis", { select: "*", tracked_id: `in.(${rows.map((r) => r.id).join(",")})`, order: "analysis_date.desc" }).catch(() => []),
    sb("agent_runs", { select: "started_at,status,details", agent: "eq.watch_brain", started_at: `gte.${daysAgo(30)}`, order: "id.desc" }, { all: false }).catch(() => []),
    sb("brain_requests", { select: "tracked_id,status,created_at", status: "eq.pending" }).catch(() => []),
    sb("brain_proposals", { select: "*", status: "eq.ok", proposal_date: `gte.${daysAgo(3)}`, order: "proposal_date.desc,score.desc" }).catch(() => []),
    sb("notify_marks", { select: "alert_id", active: "eq.true", order: "alert_id.asc" }, { all: false }).catch(() => []),
    sb("tg_messages", { select: "id,alert_id,game_id,kind,body,status,created_at", created_at: `gte.${daysAgo(3)}`, order: "id.asc" }).catch(() => []),
  ]);
  const sites = archived ? null : await siteLines(), siteOf = (player, x) => (sites && x?.next_game_date ? sites.at(player, x.stat, x.next_game_date) : null);
  const bell = new Set(marks.map((m) => m.alert_id)), msgs = (id) => tg.filter((m) => m.alert_id === id);
  const am = byId(alerts), byT = {}, anT = {};
  for (const o of obs) (byT[o.tracked_id] ||= []).push(o);
  for (const x of an) (anT[x.tracked_id] ||= []).push(x);
  const items = rows.map((r) => {
    const list = anT[r.id] || [];
    return { ...r, notify: bell.has(r.alert_id), tg: msgs(r.alert_id), alert: am[r.alert_id] || null, obs: byT[r.id] || [], ot,
      sites: siteOf(r.player_id, { stat: r.stat, next_game_date: list.find((x) => x.status === "ok")?.next_game_date }),
      analysis: list.find((x) => x.status === "ok") || null, detect: list[0] || null,
      deepPending: reqs.some((q) => q.tracked_id === r.id) };
  }).sort((a, b) => (statRank(a.stat) - statRank(b.stat)) || b.created_at.localeCompare(a.created_at));
  const tok = (rs) => rs.reduce((s, r) => s + (+r.details?.tokens || 0), 0), usd = (rs) => rs.reduce((s, r) => s + (+r.details?.cost_usd || 0), 0);
  const today = new Date().toISOString().slice(0, 10), todayRuns = brainRuns.filter((r) => (r.started_at || "").slice(0, 10) === today);
  const brain = { runs: brainRuns.length, last: brainRuns[0] || null, tokens_today: tok(todayRuns), tokens_30d: tok(brainRuns), usd_today: usd(todayRuns), usd_30d: usd(brainRuns),
    analysed_30d: brainRuns.reduce((s, r) => s + (+r.details?.analysed || 0), 0),
    record: brainRuns.find((r) => r.details?.record && r.details.record.won != null)?.details.record || null };
  const proposals = props.map((x) => ({ ...x, sites: siteOf(x.player_id, x), notify: bell.has(x.alert_id), tg: msgs(x.alert_id), name: p[x.player_id]?.full_name || x.player_id, headshot: p[x.player_id]?.headshot_url }));
  return { archived, items, feed, players: p, brain, proposals };
}

async function apiStrategies(q) {
  const mode = q.mode === "backtest" ? "backtest" : "live";
  const [bets, t] = await Promise.all([
    cached("bets_" + mode, () => sb("paper_bets", { select: "*", mode: `eq.${mode}`, order: "game_date.asc,id.asc" }), 60000),
    teams(),
  ]);
  const today = etDate(new Date().toISOString());
  return { mode, today, bets, teams: t };
}

async function apiSystem() {
  const [runs, issues, reports, sig, res] = await Promise.all([
    sb("agent_runs", { select: "*", order: "id.desc", limit: 40 }, { all: false }),
    sb("data_issues", { select: "*", order: "created_at.desc", limit: 50 }, { all: false }),
    sb("daily_reports", { select: "report_date,summary,details", order: "report_date.desc", limit: 14 }, { all: false }),
    sb("agent_runs", { select: "details", agent: "eq.signals", status: "eq.ok", order: "id.desc", limit: 1 }, { all: false }),
    sb("agent_runs", { select: "agent", agent: "eq.researcher", order: "id.desc", limit: 1 }, { all: false }),
  ]);
  return { runs, issues, reports, config: { signals: sig[0]?.details?.config || {}, research: { auto: false, max_alerts_per_run: 5, last: res[0] } } };
}

async function apiPredictions(q) {
  const [gs, t, p, av] = await Promise.all([games(), teams(), players(), availability()]);
  const predGames = new Set((await cached("predgames", () => sb("predictions", { select: "game_id", stat: "eq.points" }))).map((r) => r.game_id));
  const dates = [...new Set(gs.filter((g) => predGames.has(g.id)).map((g) => g.et_date))].sort();
  let d = q.date;
  if (!d) { const today = etDate(new Date().toISOString()); d = dates.find((x) => x >= today) || dates.at(-1); }
  const day = gs.filter((g) => g.et_date === d && predGames.has(g.id)).sort((a, b) => a.game_date.localeCompare(b.game_date));
  const out = [];
  if (day.length) {
    const rows = await sb("predictions", { select: "game_id,player_id,team_id,stat,predicted,low,high,naive,actual,in_range,features", game_id: `in.(${day.map((g) => g.id).join(",")})` });
    const by = {};
    for (const r of rows) ((by[r.game_id] ||= {})[r.player_id] ||= {})[r.stat] = r;
    /* market line (DraftKings via ESPN, pre-game) next to each projection; an outage must not break the page */
    const lrows = await sb("player_prop_lines", { select: "game_id,player_id,stat,line,over_odds,under_odds,provider",
      game_id: `in.(${day.map((g) => g.id).join(",")})`, source: "eq.espn" }).catch(() => []);
    for (const r of lrows) { const st = by[r.game_id]?.[r.player_id]?.[r.stat]; if (st && !st.market) st.market = r; }
    for (const g of day) {
      const plist = Object.entries(by[g.id] || {}).map(([pid, st]) => {
        const f = st.minutes || Object.values(st)[0];
        return { id: pid, name: p[pid]?.full_name, team_id: f.team_id, headshot: p[pid]?.headshot_url, injury: f.features?.injury, avail: av[pid]?.game_id === g.id ? av[pid] : null, started: g.is_final || new Date(g.game_date) < new Date(), stats: st };
      }).sort((a, b) => (+(b.stats.points?.predicted) || 0) - (+(a.stats.points?.predicted) || 0));
      out.push({ game: g, home: t[g.home_team_id], away: t[g.away_team_id], players: plist });
    }
  }
  /* "საინტერესო" block on top: model / form / books / signal vs the line */
  const alt = await altLines();
  const items = [];
  for (const G of out) for (const pl of G.players) for (const [stat, st] of Object.entries(pl.stats))
    items.push({ id: pl.id, name: pl.name, team_id: pl.team_id, game: G.game, stat, line: st.market || null,
      alt: altFor(alt, { player_id: pl.id, stat, game_date: G.game.et_date }), pred: st, actual: st.actual, in_range: st.in_range });
  const picks = await interestingPicks(items).catch((e) => { console.warn("picks", e); return []; });
  const ev = await sb("agent_runs", { select: "details", agent: "eq.evaluator", status: "eq.ok", order: "id.desc", limit: 1 }, { all: false });
  const acc = ev[0]?.details || {};
  return { date: d, dates, today: etDate(new Date().toISOString()), games: out, picks, teams: t, accuracy: { live: acc.accuracy_live || {}, backtest: acc.accuracy_backtest || {} } };
}

async function apiLines(q) {
  const [rows, gs, t, p, played, alt] = await Promise.all([propLines(), games(), teams(), players(), playedGames().catch(() => ({})), altLines()]);
  const now = Date.now();
  const dates = [...new Set(rows.map((r) => r.game_date))].sort();
  const date = q.date && dates.includes(q.date) ? q.date : dates[0] || null;
  const gmap = byId(gs);
  const byGame = {};
  for (const r of rows.filter((x) => x.game_date === date)) {
    const pid = r.player_id || r.player_name;
    const pl = ((byGame[r.game_id || ""] ||= {})[pid] ||= { id: r.player_id, name: r.player_name, team_id: p[r.player_id]?.team_id, stats: {} });
    const recent = recentPlayedBefore(played[r.player_id], gmap[r.game_id], now);
    const last5 = recent.length ? recent.reduce((sum, s) => sum + (Number(s[r.stat]) || 0), 0) / recent.length : null;
    pl.stats[r.stat] = { ...r, last5, alt: altFor(alt, r) };
  }
  const order = (pl) => Number(pl.stats.points?.line ?? -1);
  const out = Object.entries(byGame).map(([gid, gplayers]) => {
    const g = gmap[gid] || null;
    return { game: g, home: g && t[g.home_team_id], away: g && t[g.away_team_id],
      players: Object.values(gplayers).sort((a, b) => order(b) - order(a)) };
  }).sort((a, b) => (a.game?.game_date || "z").localeCompare(b.game?.game_date || "z"));
  /* "საინტერესო" block: same reasons as on the predictions page (model projection joined by game) */
  const gids = out.map((G) => G.game?.id).filter(Boolean);
  const preds = gids.length ? await sb("predictions", { select: "game_id,player_id,stat,predicted,low,high,naive,actual", game_id: `in.(${gids.join(",")})` }).catch(() => []) : [];
  const pm = {};
  for (const r of preds) pm[`${r.game_id}|${r.player_id}|${r.stat}`] = r;
  const items = [];
  for (const G of out) for (const pl of G.players) for (const [stat, r] of Object.entries(pl.stats))
    items.push({ id: pl.id, name: pl.name, team_id: pl.team_id, game: G.game, stat, line: r, alt: r.alt, pred: G.game ? pm[`${G.game.id}|${pl.id}|${stat}`] || null : null });
  const picks = await interestingPicks(items, now, played).catch((e) => { console.warn("picks", e); return []; });
  const dayStats = STAT_ORDER.filter((s) => rows.some((r) => r.game_date === date && r.stat === s));
  const fetched = rows.reduce((m, r) => (r.fetched_at > m ? r.fetched_at : m), "");
  return { date, dates, today: todayET(), games: out, stats: dayStats, fetched, picks, teams: t,
    providers: [...new Set(rows.filter((r) => r.game_date === date).map((r) => r.provider))] };
}

/* ---------- "საინტერესო" (Levan 2026-12-06): rows worth a look on the predictions and market-lines pages ----------
   reasons: model vs line, last-5 form vs line, books disagree, active last-3 signal; players listed Out are dropped.
   T = per-stat step that counts as a notable gap (half a typical line move). */
const INTEREST_T = { points: 2.5, rebounds: 1.5, assists: 1.5, fg3m: 0.8, blocks: 0.6, steals: 0.6 };
/* active last-3 signals: {player_id: {stat: alert}} (newest per stat) */
const activeSignals = () => cached("activesig", async () => {
  const out = {};
  for (const a of await sb("alerts", { select: "id,player_id,stat,season_avg,recent_avg,created_at,status", window_games: "eq.3", status: "in.(new,investigating)", order: "created_at.desc" }))
    ((out[a.player_id] ||= {})[a.stat] ||= a);
  return out;
}, 60000).catch(() => ({}));
/* Keep the full played history: the five must be selected after the per-game cutoff. */
const gameTipMs = (game) => typeof game?.game_date === "string" && game.game_date.includes("T") ? Date.parse(game.game_date) : NaN;
const playedGames = () => cached("playedGames", async () => {
  const [st, gs] = await Promise.all([stats(), games()]);
  const byGame = byId(gs), byPlayer = {};
  for (const s of st) {
    const g = byGame[s.game_id], tip = gameTipMs(g);
    if (g?.is_final && Number.isFinite(tip) && !s.did_not_play && +s.minutes > 0)
      (byPlayer[s.player_id] ||= []).push({ ...s, game_date: g.game_date, tip });
  }
  for (const list of Object.values(byPlayer)) list.sort((a, b) => a.tip - b.tip);
  return byPlayer;
});
function recentPlayedBefore(history, game, now) {
  const cutoff = Math.min(gameTipMs(game), now);
  if (!Number.isFinite(cutoff) || !history) return [];
  return history.filter((s) => s.game_id !== game.id && s.tip < cutoff).slice(-5);
}
const upcomingPick = (game, now) => !game?.is_final && gameTipMs(game) > now;
/* latest injury-report row per player */
async function latestInjuries(pids) {
  if (!pids.length) return {};
  const parts = await Promise.all(Array.from({ length: Math.ceil(pids.length / 80) }, (_, i) =>
    sb("injuries", { select: "player_id,status,short_comment,fetched_at", player_id: `in.(${pids.slice(i * 80, i * 80 + 80).join(",")})`, order: "fetched_at.desc" }).catch(() => [])));
  const out = {}, fresh = Date.now() - 36 * 3600000;
  for (const r of parts.flat()) if (!(r.player_id in out) && new Date(r.fetched_at) > fresh) out[r.player_id] = r;
  return out;
}
/* items: [{id, name, team_id, game, stat, line (DraftKings row or null), alt: [other books], pred (prediction row or null)}] */
async function interestingPicks(items, now = Date.now(), cachedPlayed) {
  items = items.filter((x) => x.id && INTEREST_T[x.stat]);
  const pids = [...new Set(items.filter((x) => upcomingPick(x.game, now)).map((x) => x.id))];
  // These are current state only, not snapshots that can be replayed on an old slate.
  const [played, sig, inj, w] = await Promise.all([
    cachedPlayed ?? playedGames().catch(() => ({})),
    pids.length ? activeSignals() : {},
    pids.length ? latestInjuries(pids) : {},
    pids.length ? watchSet().catch(() => new Set()) : new Set(),
  ]);
  const watchedIds = new Set(Array.from(w, String));
  const out = [];
  for (const x of items) {
    const upcoming = upcomingPick(x.game, now);
    const i = upcoming ? inj[x.id] : null, watching = upcoming && watchedIds.has(String(x.id));
    if (i && /^out$/i.test(i.status || "")) continue;
    const T = INTEREST_T[x.stat], reasons = [];
    let score = 0;
    const lines = [x.line, ...(x.alt || [])].filter((r) => r && r.line != null);
    const line = x.line?.line ?? (lines.length ? lines.map((r) => +r.line).sort((a, b) => a - b)[Math.floor(lines.length / 2)] : null);
    const games5 = recentPlayedBefore(played[x.id], x.game, now)
      .map((s) => ({ v: Number(s[x.stat]) || 0, min: Math.round(+s.minutes), date: s.game_date }));
    const avg5 = games5.length >= 3 ? games5.reduce((a, b) => a + b.v, 0) / games5.length : null;
    const dirs = [];
    if (line != null && x.pred?.predicted != null) {
      const d = +x.pred.predicted - line;
      if (Math.abs(d) >= T) { reasons.push({ k: "model", dir: Math.sign(d), d }); score += Math.abs(d) / T; dirs.push(Math.sign(d)); }
    }
    if (line != null && avg5 != null) {
      const d = avg5 - line;
      if (Math.abs(d) >= 1.5 * T && Math.abs(d) / Math.max(line, 1) >= 0.2) { reasons.push({ k: "form", dir: Math.sign(d), d }); score += 0.6 * Math.abs(d) / T; dirs.push(Math.sign(d)); }
    }
    if (lines.length > 1) {
      const v = lines.map((r) => +r.line), lo = Math.min(...v), hi = Math.max(...v);
      if (hi - lo >= Math.max(1, 0.6 * T)) {
        reasons.push({ k: "books", lo, hi, low: lines.filter((r) => +r.line === lo).map((r) => r.provider), high: lines.filter((r) => +r.line === hi).map((r) => r.provider) });
        score += 0.5 * (hi - lo) / T;
      }
    }
    const s = upcoming ? sig[x.id]?.[x.stat] : null;
    if (s) { const dir = Math.sign(+s.recent_avg - +s.season_avg); reasons.push({ k: "signal", dir, from: s.season_avg, to: s.recent_avg, id: s.id }); score += 1; dirs.push(dir); }
    if (!reasons.length) continue;
    const agree = dirs.length >= 2 && dirs.every((d) => d === dirs[0]);
    if (agree) score += 1;
    if (watching) score += 0.3;
    out.push({ ...x, line, avg5, games5, reasons, score, agree, dir: agree ? dirs[0] : (dirs.length === 1 ? dirs[0] : 0),
      watch: watching, injury: i && !/^active$/i.test(i.status || "") ? i : null });
  }
  return out.sort((a, b) => b.score - a.score || statRank(a.stat) - statRank(b.stat));
}

/* ---------- auth + writes (shared passcode, kept in this browser only) ---------- */
const AUTH_KEY = "nba_dash_auth";
const getAuth = () => { try { return JSON.parse(localStorage.getItem(AUTH_KEY)); } catch (_) { return null; } };
async function login(name, code) {
  const ok = await rpc("dash_check_code", { p_code: code });
  if (!ok) return false;
  localStorage.setItem(AUTH_KEY, JSON.stringify({ name, code }));
  return true;
}
const logout = () => localStorage.removeItem(AUTH_KEY);

async function setAlertStatus(id, status) {
  const a = getAuth();
  await rpc("dash_set_alert_status", { p_code: a.code, p_alert_id: id, p_status: status });
}
async function addComment(id, body) {
  const a = getAuth();
  return rpc("dash_add_comment", { p_code: a.code, p_alert_id: id, p_author: a.name, p_body: body });
}
async function trackSignal(alertId, active, note) {
  const a = getAuth();
  await rpc("dash_track_signal", { p_code: a.code, p_alert_id: alertId, p_active: active, p_note: note || null, p_by: a.name });
  _cache.delete("tracked"); _cache.delete("watch");
}
async function setWatch(pid, active) {
  const a = getAuth();
  await rpc("dash_watchlist_set", { p_code: a.code, p_player_id: pid, p_active: active, p_note: null, p_added_by: a.name });
  _cache.delete("watch");
}

/* 🔗 what every section says about one player's next game (Levan 2026-12-28), read side by side in the player window.
   Information only: on 12 000 past lines "several sections agree" did not come true more often, so nothing is added up here. */
const CIQ_TO_STAT = { pts: "points", reb: "rebounds", ast: "assists", fg3m: "fg3m", blk: "blocks", stl: "steals" };
const sideOf = (x) => (x === "over" ? 1 : x === "under" ? -1 : 0);
/* pure: rows of the tables -> [{stat, line, pred, brain, tests, ciq, split}], points first. Tested in test/crossviews.test.cjs */
function crossRows({ lines = [], preds = [], calls = [], bets = [], ciq = [] }) {
  const by = {}, at = (st) => (by[st] ||= { stat: st, line: null, pred: null, brain: null, tests: [], ciq: null });
  for (const r of preds) if (r.predicted != null) at(r.stat).pred = { value: +r.predicted, lineup: r.features?.lineup_move ?? null, starts: r.features?.starts ?? null };
  for (const c of [...calls].sort((a, b) => String(a.updated_at || a.created_at || "").localeCompare(String(b.updated_at || b.created_at || ""))))
    if (c.stat) at(c.stat).brain = { side: sideOf(c.outlook), outlook: c.outlook, line: c.line, expected: c.expected, prob: c.result?.prob ?? null, state: c.result?.stage?.state || null, placed: !!c.result?.bet?.placed };
  for (const b of bets) at(b.stat).tests.push({ strategy: b.strategy, side: sideOf(b.side), line: b.line });
  for (const c of ciq) { const st = CIQ_TO_STAT[c.stat]; if (st && !at(st).ciq) by[st].ciq = { side: sideOf(c.side), line: c.line, prob: c.probability }; }
  for (const l of lines) if (by[l.stat]) by[l.stat].line = l.line == null ? null : +l.line;
  return Object.values(by).filter((r) => r.brain || r.tests.length || r.ciq || (r.pred && (r.line != null || r.stat === "minutes"))).map((r) => {
    if (r.pred) { const d = r.line == null ? null : r.pred.value - r.line; r.pred.side = d != null && Math.abs(d) >= (INTEREST_T[r.stat] ?? 1) ? Math.sign(d) : 0; }
    const sides = [r.pred?.side, r.brain?.side, ...r.tests.map((x) => x.side), r.ciq?.side].filter(Boolean);
    return { ...r, split: sides.includes(1) && sides.includes(-1) };
  }).sort((a, b) => statRank(a.stat) - statRank(b.stat));
}
async function crossViews(pid) {
  const [p, gs, t] = await Promise.all([players(), games(), teams()]);
  const tm = p[pid]?.team_id, since = new Date(Date.now() - 4 * 3600e3).toISOString();
  const g = tm && gs.filter((x) => !x.is_final && (x.home_team_id === tm || x.away_team_id === tm) && new Date(x.game_date) >= new Date(since)).sort((a, b) => a.game_date.localeCompare(b.game_date))[0];
  if (!g) return null;
  const mine = { game_id: `eq.${g.id}`, player_id: `eq.${pid}` }, call = { player_id: `eq.${pid}`, status: "eq.ok", next_game_date: `eq.${g.et_date}` }, none = () => [];
  const [lines, preds, bets, tr, an, pr, wide, picks, sc] = await Promise.all([
    nextLines().then((r) => Object.values(r[pid] || {}).filter((x) => !x.game_id || x.game_id === g.id)).catch(none),
    sb("predictions", { select: "id,stat,predicted,features", ...mine }).catch(none),
    sb("paper_bets", { select: "id,strategy,stat,side,line", mode: "eq.live", placed: "eq.true", strategy: "in.(reversion,momentum,value,fibonacci,compensation,compensation_inj,books_compare)", ...mine }).catch(none),
    sb("tracked_signals", { select: "id,stat", player_id: `eq.${pid}` }).catch(none),
    sb("tracked_analysis", { select: "id,tracked_id,outlook,line,expected,result,updated_at", ...call }).catch(none),
    sb("brain_proposals", { select: "id,stat,outlook,line,expected,result,created_at", ...call }).catch(none),
    sb("courtiq_wide", { select: "id,stat,side,line,probability", ...mine }).catch(none),
    sb("courtiq_picks", { select: "id,stat,side,line,probability", ...mine }).catch(none),
    sb("game_predictions", { select: "id,our_home_pts,our_away_pts,dk_home_spread,dk_total", game_id: `eq.${g.id}` }).catch(none),
  ]);
  const stat = Object.fromEntries(tr.map((x) => [x.id, x.stat]));
  const rows = crossRows({ lines, preds, bets, ciq: [...picks, ...wide], calls: [...an.map((x) => ({ ...x, stat: stat[x.tracked_id] })), ...pr] });
  const ab = (id) => t[id]?.abbreviation || id;
  return { tip: g.game_date, rows, score: sc[0]?.our_home_pts != null ? { ...sc[0], home: ab(g.home_team_id), away: ab(g.away_team_id) } : null };
}

/* CourtIQ (external ChatGPT-made model, 2026-12-13): own tables, never mixed with paper_bets */
async function apiCourtiq() {
  const [picks, runs, t] = await Promise.all([
    cached("courtiq_picks", () => sb("courtiq_picks", { select: "*", order: "pick_date.asc,id.asc" }), 60000),
    cached("courtiq_runs", () => sb("courtiq_runs", { select: "id,run_at,summary", order: "run_at.desc", limit: 1 }, { all: false }), 60000),
    teams(),
  ]);
  return { picks, run: runs[0] || null, teams: t };
}

/* 🏀 game + opponent summary on watch cards (Levan 2026-12-23: "how many points will each team score, how does the
   opponent play, how much does it allow?"). Only stored data: game_lines (bookmaker), espn_predictor, games scores,
   team_game_extra possessions, game_context rest/travel. Every source may be missing; the card says only what it has. */
const teamForm = () => cached("teamForm", async () => {
  const gs = (await games()).filter((g) => g.is_final && g.home_score != null && g.away_score != null);
  const ext = await sb("team_game_extra", { select: "game_id,team_id,possessions", order: "game_id.asc,team_id.asc" }).catch(() => []);
  const pos = {}; for (const x of ext) if (x.possessions != null) (pos[x.team_id] ||= []).push(+x.possessions);
  const by = {};
  for (const g of gs) for (const [tm, f, a] of [[g.home_team_id, g.home_score, g.away_score], [g.away_team_id, g.away_score, g.home_score]]) (by[tm] ||= []).push([+f, +a]);
  const avg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
  const out = {};
  for (const tm in by) { const l = by[tm], l10 = l.slice(-10);
    out[tm] = { gp: l.length, pts: avg(l.map((x) => x[0])), opp: avg(l.map((x) => x[1])), pts10: avg(l10.map((x) => x[0])), opp10: avg(l10.map((x) => x[1])), pace: avg(pos[tm] || []) }; }
  const rank = (k, asc) => { const ids = Object.keys(out).filter((t) => out[t][k] != null).sort((a, b) => (asc ? out[a][k] - out[b][k] : out[b][k] - out[a][k]));
    ids.forEach((t, i) => (out[t][k + "_rank"] = i + 1)); return ids.length; };
  const n = rank("pts", false); rank("opp", true); rank("pace", false);   // 1 = scores most / allows fewest / fastest
  const lg = { total: avg(gs.map((g) => +g.home_score + +g.away_score)), pts: avg(gs.flatMap((g) => [+g.home_score, +g.away_score])), pace: avg(Object.values(pos).flat()), n };
  return { teams: out, league: lg };
}, 600000);
async function gameSummary(pid, etD) {
  const [p, t, gs, tf] = await Promise.all([players(), teams(), games(), teamForm()]);
  const tm = p[pid]?.team_id;
  if (!tm || !etD) return null;
  const day = String(etD).slice(0, 10), mine = (g) => g.home_team_id === tm || g.away_team_id === tm;
  const g = gs.find((x) => mine(x) && etDate(x.game_date) === day) || gs.find((x) => mine(x) && !x.is_final && etDate(x.game_date) >= day);
  if (!g) return null;
  const [ln, ctx, pr, av] = await Promise.all([
    sb("game_lines", { select: "*", game_id: `eq.${g.id}`, order: "fetched_at.desc" }, { page: 1, all: false }).then((r) => r[0] || null).catch(() => null),
    sb("game_context", { select: "*", game_id: `eq.${g.id}`, order: "team_id.asc" }).catch(() => []),
    sb("espn_predictor", { select: "home_win_prob,home_proj_margin,stats,fetched_at", game_id: `eq.${g.id}`, order: "fetched_at.desc" }, { page: 1, all: false }).then((r) => r[0] || null).catch(() => null),
    sb("player_availability", { select: "player_id,team_id,miss_prob,usual_minutes,status,category,sample_n,sample_missed,reason,return_date,reported_at,updated_at", game_id: `eq.${g.id}` }).catch(() => []),
  ]);
  const side = (id, home) => ({ id, abbr: t[id]?.abbreviation || id, name: t[id]?.display_name || id, home, ...(tf.teams[id] || {}), ctx: ctx.find((c) => c.team_id === id) || null,
    avail: av.filter((x) => x.team_id === id).map((x) => ({ ...x, name: p[x.player_id]?.full_name || x.player_id, miss_prob: +x.miss_prob, usual_minutes: x.usual_minutes == null ? null : +x.usual_minutes })) });
  const home = side(g.home_team_id, true), away = side(g.away_team_id, false);
  const own = tm === g.home_team_id ? home : away, opp = own === home ? away : home;
  return { game_id: g.id, tip: g.game_date, final: g.is_final, home, away, own, opp, league: tf.league, line: ln, espn: pr };
}

/* 🏀 "ქულების პროგნოზი" page (scores.js), Levan 2026-12-26: written by agents/game_predict.py on the PC */
async function scores() {
  const [preds, periodTotals, totalBets, spreadBets, t, betLines, bookSpreads, half, tstats] = await Promise.all([
    cached("sc_preds", () => sb("game_predictions", { select: "*" }), 60000),
    cached("sc_per", () => sb("game_period_lines", { select: "id,game_id,period,line", provider: "eq.DraftKings", period: "in.(q1,h1)", scope: "eq.game", market: "eq.total", kind: "eq.last" }), 60000),
    cached("sc_tb", () => sb("game_total_bets", { select: "*", strategy: "in.(q1_under,q4_spread,spread_v2)", order: "game_date.asc" }), 60000),
    cached("sc_sb", () => sb("game_paper_bets", { select: "*", strategy: "eq.spread_margin4", order: "game_date.asc" }), 60000),
    teams(),
    cached("sc_bl", () => sb("game_period_lines", { select: "id,game_id,provider,period,scope,market,line,odds_a,odds_b,fetched_at", kind: "eq.last", market: "in.(total,spread)", period: "in.(full,h1,q1,h2)" }), 60000),
    cached("sc_bs", () => sb("game_lines", { select: "id,game_id,provider,fetched_at,home_spread,home_spread_odds,away_spread_odds", kind: "eq.snap", provider: "neq.DraftKings", game_date: "gte.2026-12-26T06:00:00Z" }), 60000),
    cached("sc_half", () => sb("game_halftime", { select: "*" }), 60000).catch(() => []),
    cached("sc_ts", () => sb("game_team_stats", { select: "id,game_id,mode,stats,average,sim,actual" }), 60000).catch(() => []),
  ]);
  const up = preds.filter((g) => g.final_home == null).map((g) => g.game_id);
  const fullLines = up.length ? await cached("sc_full", () => sb("game_period_lines", { select: "id,game_id,provider,market,line,fetched_at", game_id: `in.(${up.join(",")})`, period: "eq.full", scope: "eq.game", kind: "eq.last" }), 60000) : [];
  return { preds, periodTotals, totalBets, spreadBets, fullLines, teams: t, betLines, half: Object.fromEntries(half.map((x) => [x.game_id, x])), tstats: Object.fromEntries(tstats.map((x) => [x.game_id, x])), bets: sbBuild(preds, betLines, bookSpreads) };
}
/* 🏀 #/teambets (teambets.js): test bets on teams, written by agents/team_bets.py */
async function teamBets() {
  const since = new Date(Date.now() - 6 * 864e5).toISOString();
  const [bets, games, reports, t] = await Promise.all([
    cached("tb_bets", () => sb("team_test_bets", { select: "id,source,game_id,period,market,scope,side,line,odds_dec,provider,our_number,prob,result,actual,profit", mode: "eq.live", game_date: `gte.${since}` }), 60000),
    cached("tb_games", () => sb("team_bet_games", { select: "id,game_id,game_date,home_team_id,away_team_id,brain,brain_at,tree,review", game_date: `gte.${since}` }), 60000),
    cached("tb_rep", () => sb("team_bet_reports", { select: "id,day,payload", order: "day.desc", limit: 1 }, { all: false }), 60000),
    teams(),
  ]);
  const byGame = {}; for (const b of bets) (byGame[b.game_id] ||= []).push(b);
  return { byGame, games, report: reports[0]?.payload || null, teams: t };
}
/* 🔁 #/patterns (patterns.js): repeating patterns that come back tonight, written by agents/patterns.py */
async function patterns() {
  const from = new Date(Date.now() - 36e5 * 24).toISOString().slice(0, 10);
  const [rows, rep, g, p, t] = await Promise.all([
    cached("pt_rows", () => sb("pattern_signals", { select: "*", game_date: `gte.${from}`, state: "in.(active,if)" }), 60000),
    cached("pt_rep", () => sb("learn_reports", { select: "day,kind,payload", kind: "eq.patterns", order: "day.desc", limit: 1 }, { all: false }), 60000),
    games(), players(), teams()]);
  const map = (x) => (Array.isArray(x) ? Object.fromEntries(x.map((v) => [v.id, v])) : x);
  return { rows, report: rep[0]?.payload || null, games: map(g), players: map(p), teams: map(t) };
}
const scoreLines = (gid) => sb("game_period_lines", { select: "*", game_id: `eq.${gid}` });

/* router compatible with the old /api paths */
async function nbaApi(path) {
  const u = new URL(path, "http://local");
  const q = Object.fromEntries(u.searchParams);
  const p = u.pathname;
  await Promise.all([games(), players(), teams()]);   // fills the Georgian tip-off indexes used while rendering
  if (p === "/api/overview") return apiOverview();
  if (p === "/api/games") return apiGames(q);
  if (p.startsWith("/api/game/")) return apiGame(p.split("/").pop());
  if (p === "/api/players") return apiPlayers();
  if (p.startsWith("/api/player/")) return apiPlayer(p.split("/").pop());
  if (p === "/api/alerts") return apiAlerts(q);
  if (p === "/api/system") return apiSystem();
  if (p === "/api/watch") return apiWatch(q);
  if (p === "/api/predictions") return apiPredictions(q);
  if (p === "/api/lines") return apiLines(q);
  if (p === "/api/strategies") return apiStrategies(q);
  if (p === "/api/courtiq") return apiCourtiq();
  if (p === "/api/refresh") { clearCache(); return { ok: true }; }
  throw new Error("unknown " + p);
}

/* "🔬 ღრმა ანალიზი" button: queued, done by the PC at the next prop refresh (every 2h 17:00-01:00) or 15:00 run */
async function brainRequest(trackedId) {
  const a = getAuth();
  await rpc("dash_brain_request", { p_code: a.code, p_tracked_id: trackedId, p_by: a.name });
}
/* Claude usage of the agents (watch_brain, brain_rnd, claude_research) for the 5-hour meter, Levan 2026-12-17 */
async function claudeUsage(days = 3) {
  const since = new Date(Date.now() - days * 864e5).toISOString();
  return sb("agent_runs", { select: "id,agent,started_at,finished_at,status,details", agent: "in.(watch_brain,brain_rnd,claude_research,brain_chat)",
    started_at: `gte.${since}`, order: "id.asc" });
}
/* 💬 chat on a signal / proposal card: the PC answers within about a minute (agents/chat.py), Levan 2026-12-18 */
const chatLoad = (alertId) => sb("brain_chat", { select: "id,role,author,body,status,opus,sources,brain_note,not_before,created_at", alert_id: `eq.${alertId}`, order: "id.asc" });
async function chatSend(alertId, body, opus) {
  const a = getAuth();
  return rpc("dash_chat_send", { p_code: a.code, p_alert_id: alertId, p_author: a.name, p_body: body, p_opus: !!opus });
}
/* 🔔 Telegram marks (agents/notify.py), Levan 2026-12-19 */
async function notifySet(alertId, active) {
  const a = getAuth();
  await rpc("dash_notify_set", { p_code: a.code, p_alert_id: alertId, p_active: active, p_by: a.name });
}
window.NBA = { learnReport, playChance, betsPage, betCard, teamAbbr, crossViews, scores, teamBets, patterns, scoreLines, gameSummary, notifySet, chatLoad, chatSend, claudeUsage, brainBetLog, tipOf, tipOfPlayer, tipOfGame, api: nbaApi, getAuth, login, logout, setAlertStatus, addComment, setWatch, trackSignal, brainRequest, clearCache };
