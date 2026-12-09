"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");

const source = (name) => fs.readFileSync(path.join(__dirname, "..", name), "utf8");
const now = "2026-12-09T03:50:00Z";
class TestDate extends Date {
  constructor(...args) { super(...(args.length ? args : [now])); }
  static now() { return Date.parse(now); }
}
const game = (id, game_date, is_final = true) => ({ id, game_date, is_final, home_team_id: 11, away_team_id: 12 });
const target = game(5, "2026-12-09T00:30:00Z");
const future = game(8, "2026-12-09T04:30:00Z", false);
const games = [
  ...[1, 2, 3, 4].map((id) => game(id, `2026-12-0${id}T00:30:00Z`)),
  target, game(6, "2026-12-08T19:30:00-05:00"), game(7, "2026-12-09T01:30:00Z"),
  future, game(9, "2026-12-08T23:55:00Z", false), game(10, "2026-12-08T23:54:00Z"),
];
const predictions = [
  { game_id: 5, player_id: 101, team_id: 11, stat: "points", predicted: 15, actual: 30 },
  { game_id: 8, player_id: 102, team_id: 11, stat: "points", predicted: 15 },
  { game_id: 8, player_id: 101, team_id: 11, stat: "points", predicted: 15 },
];
const line = (game_id, player_id) => ({ game_id, player_id, game_date: "2026-12-08", stat: "points",
  line: 10, provider: "DraftKings", source: "espn" });

function dashboard({ currentFlags = true } = {}) {
  const tables = {
    games,
    teams: [{ id: 11, abbreviation: "AAA" }, { id: 12, abbreviation: "BBB" }],
    players: [{ id: 101, name: "Historical", team_id: 11 }, { id: 102, name: "Upcoming", team_id: 11 }],
    player_game_stats: games.flatMap((g) => [101, 102].map((player_id) => ({ game_id: g.id, player_id,
      minutes: 30, did_not_play: g.id === 10, points: g.id <= 4 ? 10 : 30 }))),
    predictions,
    player_prop_lines: [line(5, 101), line(8, 101), line(8, 102), line(null, 102)],
    alerts: [101, 102].map((player_id) => ({ player_id, stat: "points", season_avg: 10, recent_avg: 30 })),
    injuries: [{ player_id: 101, status: "Out", fetched_at: now }, { player_id: 102, status: "Questionable", fetched_at: now }],
    watchlist: [{ player_id: "101" }, { player_id: 102 }],
  };
  if (!currentFlags) for (const key of ["alerts", "injuries", "watchlist"]) tables[key] = [];
  const window = { NBA_CONFIG: { url: "https://example.invalid", key: "test" } };
  const context = vm.createContext({ window, URL, URLSearchParams, Date: TestDate, console,
    document: { querySelector: () => null }, localStorage: { getItem: () => null },
    fetch: async (url) => {
      const u = new URL(url);
      let rows = tables[u.pathname.split("/").at(-1)] || [];
      for (const key of ["game_id", "player_id", "source", "stat"]) {
        const value = u.searchParams.get(key);
        if (value?.startsWith("in.(")) rows = rows.filter((r) => value.slice(4, -1).split(",").includes(String(r[key])));
        if (value?.startsWith("eq.")) rows = rows.filter((r) => String(r[key]) === value.slice(3));
        if (value?.startsWith("neq.")) rows = rows.filter((r) => String(r[key]) !== value.slice(4));
      }
      return { ok: true, json: async () => structuredClone(rows) };
    } });
  vm.runInContext(source("data.js"), context);
  return { window, context };
}

function checkOldPick(result) {
  const p = result.picks.find((x) => x.game?.id === 5);
  assert.ok(p, "current Out status must not hide a historical pick");
  assert.equal(p.avg5, 10);
  assert.deepEqual(Array.from(p.games5, (x) => x.v), [10, 10, 10, 10]);
  assert.deepEqual(Array.from(p.reasons, (x) => x.k), ["model"]);
  assert.equal(p.injury, null);
  assert.equal(p.watch, false);
}

test("Predictions keeps pre-tip form and only applies current flags to upcoming games", async () => {
  const { window } = dashboard();
  const result = await window.NBA.api("/api/predictions?date=2026-12-08");
  checkOldPick(result);
  assert.equal(result.picks.find((x) => x.game.id === 5).actual, 30);
  assert.equal(result.picks.some((x) => x.game.id === 8 && String(x.id) === "101"), false);
  const upcoming = result.picks.find((x) => x.game.id === 8);
  assert.equal(upcoming.injury.status, "Questionable");
  assert.equal(upcoming.watch, true);
  assert.ok(upcoming.reasons.some((x) => x.k === "signal"));
});

test("future and same-tip box scores cannot create a historical form reason", async () => {
  const { window } = dashboard({ currentFlags: false });
  checkOldPick(await window.NBA.api("/api/predictions?date=2026-12-08"));
});

test("Market Lines uses the same pre-tip cutoff in its shortlist and full table", async () => {
  const { window } = dashboard();
  const result = await window.NBA.api("/api/lines?date=2026-12-08");
  checkOldPick(result);
  assert.equal(result.games.find((x) => x.game?.id === 5).players[0].stats.points.last5, 10);
  assert.equal(result.games.find((x) => !x.game).players[0].stats.points.last5, null);
  assert.equal(result.picks.some((x) => !x.game), false);
});

test("the shortlist renders the tip in Tbilisi, regardless of the browser zone", () => {
  const { context } = dashboard();
  // Load the real renderers without starting network refreshes or routing.
  vm.runInContext(source("app.js").split("/* ---------------- shell ---------------- */")[0], context);
  const html = vm.runInContext('pickRow({id: 1, game: {game_date: "2026-12-09T00:30:00Z"}, games5: [], reasons: []}, {}, false)', context);
  assert.match(html, /09\.12 04:30/);
  assert.doesNotMatch(html, /00:30/);
});
