/**
 * Build the All-time pools for the 82-0 Challenge: for every team name and decade, the best
 * players by their peak season with that team in that decade, rated on the game's scale.
 *
 * Input: a season-by-season NBA player stats CSV with Basketball-Reference style columns
 * (SeasonStart = the year the season ended, PlayerName, Pos, Tm, G, MP, PER, WS/48), e.g. the
 * public "NBA players stats since 1950" table (1950–2017). The 2020s pools come from the current
 * rated rosters in src/data/nbaToolData.ts.
 *
 *   node scripts/build-all-time-data.mjs path/to/stats.csv
 *
 * Rating = 72 + 0.92 × (PER + 40 × WS/48 − 15), capped at 99: a typical rotation season lands in
 * the low 70s, an All-NBA season in the high 80s or 90s, the best seasons ever at 98–99.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const csvPath = process.argv[2];
if (!csvPath) throw new Error('Usage: node scripts/build-all-time-data.mjs path/to/stats.csv');

/** Historical code → current franchise (ESPN abbreviation) and the team's name in that era. */
const CODES = {
  ATL: ['ATL', 'Atlanta Hawks'], STL: ['ATL', 'St. Louis Hawks'],
  BOS: ['BOS', 'Boston Celtics'],
  BRK: ['BKN', 'Brooklyn Nets'], NJN: ['BKN', 'New Jersey Nets'], NYN: ['BKN', 'New York Nets'],
  CHO: ['CHA', 'Charlotte Hornets'], CHH: ['CHA', 'Charlotte Hornets'], CHA: ['CHA', 'Charlotte Bobcats'],
  CHI: ['CHI', 'Chicago Bulls'],
  CLE: ['CLE', 'Cleveland Cavaliers'],
  DAL: ['DAL', 'Dallas Mavericks'],
  DEN: ['DEN', 'Denver Nuggets'],
  DET: ['DET', 'Detroit Pistons'],
  GSW: ['GS', 'Golden State Warriors'], SFW: ['GS', 'San Francisco Warriors'], PHW: ['GS', 'Philadelphia Warriors'],
  HOU: ['HOU', 'Houston Rockets'], SDR: ['HOU', 'San Diego Rockets'],
  IND: ['IND', 'Indiana Pacers'],
  LAC: ['LAC', 'Los Angeles Clippers'], SDC: ['LAC', 'San Diego Clippers'], BUF: ['LAC', 'Buffalo Braves'],
  LAL: ['LAL', 'Los Angeles Lakers'],
  MEM: ['MEM', 'Memphis Grizzlies'], VAN: ['MEM', 'Vancouver Grizzlies'],
  MIA: ['MIA', 'Miami Heat'],
  MIL: ['MIL', 'Milwaukee Bucks'],
  MIN: ['MIN', 'Minnesota Timberwolves'],
  NOP: ['NO', 'New Orleans Pelicans'], NOH: ['NO', 'New Orleans Hornets'], NOK: ['NO', 'New Orleans Hornets'],
  NYK: ['NY', 'New York Knicks'],
  OKC: ['OKC', 'Oklahoma City Thunder'], SEA: ['OKC', 'Seattle SuperSonics'],
  ORL: ['ORL', 'Orlando Magic'],
  PHI: ['PHI', 'Philadelphia 76ers'], SYR: ['PHI', 'Syracuse Nationals'],
  PHO: ['PHX', 'Phoenix Suns'],
  POR: ['POR', 'Portland Trail Blazers'],
  SAC: ['SAC', 'Sacramento Kings'], KCK: ['SAC', 'Kansas City Kings'], KCO: ['SAC', 'Kansas City-Omaha Kings'], CIN: ['SAC', 'Cincinnati Royals'],
  SAS: ['SA', 'San Antonio Spurs'],
  TOR: ['TOR', 'Toronto Raptors'],
  UTA: ['UTAH', 'Utah Jazz'], NOJ: ['UTAH', 'New Orleans Jazz'],
  WAS: ['WSH', 'Washington Wizards'], WSB: ['WSH', 'Washington Bullets'], CAP: ['WSH', 'Capital Bullets'],
  BAL: ['WSH', 'Baltimore Bullets'], CHZ: ['WSH', 'Chicago Zephyrs'], CHP: ['WSH', 'Chicago Packers'],
};
const POOL_SIZE = 12;
const MIN_POOL = 8;

function parseCsv(text) {
  const rows = [];
  for (const line of text.replace(/\r\n/g, '\n').split('\n')) {
    if (!line) continue;
    const cells = [];
    let cur = '';
    let quoted = false;
    for (const ch of line) {
      if (ch === '"') quoted = !quoted;
      else if (ch === ',' && !quoted) {
        cells.push(cur);
        cur = '';
      } else cur += ch;
    }
    cells.push(cur);
    rows.push(cells);
  }
  const [head, ...body] = rows;
  const keys = head.map((h) => h.trim());
  return body.map((cells) => Object.fromEntries(keys.map((k, i) => [k, cells[i] ?? ''])));
}

const num = (x) => {
  const v = Number(String(x).replace('%', ''));
  return Number.isFinite(v) && String(x).trim() !== '' ? v : null;
};
const posKind = (p) => (p.includes('C') ? 'C' : p.includes('F') ? 'F' : 'G');
const rate = (score) => Math.max(55, Math.min(99, Math.round(72 + 0.92 * (score - 15))));

/** pool key `${name}|${decade}` → player → best season */
const pools = new Map();
for (const r of parseCsv(readFileSync(csvPath, 'utf8'))) {
  const code = r.Tm;
  if (!r.SeasonStart || !CODES[code]) continue;
  const start = Number(r.SeasonStart) - 1; // the CSV labels a season by the year it ended
  if (start < 1960) continue;
  const g = num(r.G) ?? 0;
  const mp = num(r.MP) ?? 0;
  const per = num(r.PER);
  const ws48 = num(r['WS/48']);
  if (g < 30 || mp < 900 || per === null || ws48 === null) continue;
  const [franchise, name] = CODES[code];
  const decade = Math.floor(start / 10) * 10;
  const key = `${name}|${decade}`;
  const player = r.PlayerName.replace(/\*$/, '').trim();
  const o = rate(per + 40 * ws48);
  if (!pools.has(key)) pools.set(key, { franchise, name, decade, players: new Map() });
  const pool = pools.get(key).players;
  const prev = pool.get(player);
  if (!prev || o > prev.o) pool.set(player, { n: player, p: posKind(r.Pos), o, y: start });
}

// 2020s: the current rated rosters.
const tool = readFileSync('src/data/nbaToolData.ts', 'utf8');
const teams = JSON.parse(tool.match(/NBA_TEAMS[^=]*= (\[.*?\]);/)[1]);
const rosters = JSON.parse(tool.match(/NBA_ROSTERS[^=]*= (\{.*\});/)[1]);
for (const t of teams) {
  const players = new Map((rosters[t.a] ?? []).map((p) => [p.n, { n: p.n, p: posKind(p.p), o: p.o, y: 2026 }]));
  pools.set(`${t.t}|2020`, { franchise: t.a, name: t.t, decade: 2020, players });
}

const out = [...pools.values()]
  .map((pool) => ({
    f: pool.franchise,
    t: pool.name,
    d: pool.decade,
    r: [...pool.players.values()].sort((a, b) => b.o - a.o || a.n.localeCompare(b.n)).slice(0, POOL_SIZE),
  }))
  .filter((pool) => pool.r.length >= MIN_POOL)
  .sort((a, b) => a.f.localeCompare(b.f) || a.d - b.d || a.t.localeCompare(b.t));

writeFileSync(
  'src/data/allTimePools.ts',
  `/* Generated by scripts/build-all-time-data.mjs. Do not edit by hand. */
/**
 * All-time pools for the 82-0 Challenge. f: current franchise (ESPN abbreviation), t: team name in
 * that era, d: decade, r: best players by peak season with that team in that decade
 * (n: name, p: G/F/C, o: Basketball Dynasty rating, y: the year that season started).
 * Ratings are Basketball Dynasty's own, from PER and win shares per 48 minutes.
 */
export interface AllTimePlayer { n: string; p: string; o: number; y: number }
export interface AllTimePool { f: string; t: string; d: number; r: AllTimePlayer[] }

export const ALL_TIME_POOLS: AllTimePool[] = ${JSON.stringify(out)};
`,
);
console.log(`Wrote src/data/allTimePools.ts: ${out.length} pools, ${out.reduce((s, p) => s + p.r.length, 0)} players.`);
