/**
 * The living league: AI front offices that age, develop and retire players, let unhappy stars
 * walk, and trade with each other, so the league looks different after a few seasons.
 * Every notable move is written to `league.moves`.
 */
import type { Franchise, FreeAgent, League, LeagueMove, LeagueTeam, Player } from '../types/game';
import { strategyLabel } from '../data/league';
import { FIRST_NAMES, LAST_NAMES, buildNameRegistry, personNameKey } from '../data/names';
import { uid } from '../data/scenarios';
import { hashString } from '../lib/visuals/hash';
import { CAP_LIMIT, MIN_SALARY, NON_TAXPAYER_MLE } from './cap';
import { evaluateTradeForTeam } from './league';
import { getTeamRoster, setTeamRoster, syncTeamsFromRosters } from './leagueWorld';
import { developOnePlayer } from './offseason';
import { playerTraits } from './personality';

const MAX_MOVES = 160;
/** AI rosters are topped up to this size with minimum-salary depth after the offseason. */
const MIN_AI_ROSTER = 13;

const fullName = (p: { firstName: string; lastName: string }) => `${p.firstName} ${p.lastName}`;
const seeded = (key: string) => (hashString(key) % 10_000) / 10_000;

export function addMoves(league: League, moves: LeagueMove[]): League {
  if (!moves.length) return league;
  return { ...league, moves: [...moves, ...(league.moves ?? [])].slice(0, MAX_MOVES) };
}

/** Moves from one season, newest first. */
export function movesForSeason(league: League | null | undefined, season: number): LeagueMove[] {
  return (league?.moves ?? []).filter((m) => m.season === season);
}

function aiTeams(league: League): LeagueTeam[] {
  return league.teams.filter((t) => !t.isUser);
}

function retires(p: Player, season: number): boolean {
  const roll = seeded(`${p.id}|retire|${season}`);
  if (p.age >= 38) return true;
  if (p.age >= 36) return roll < (p.overall >= 80 ? 0.35 : 0.75);
  if (p.age >= 34) return p.overall < 72 && roll < 0.6;
  return false;
}

/**
 * New season for every AI roster: players age and develop (same curve as your own roster), old
 * players retire. Notable retirements make the move log.
 */
export function developAndRetireLeague(league: League, franchise: Franchise | null, season: number): League {
  let next = league;
  const moves: LeagueMove[] = [];
  for (const team of aiTeams(league)) {
    const roster = getTeamRoster(next, team, franchise);
    const kept: Player[] = [];
    for (const p of roster) {
      if (retires(p, season)) {
        if (p.overall >= 76) {
          moves.push({ season, kind: 'retirement', text: `${fullName(p)} retires after his last season with the ${team.fullName}.` });
        }
        continue;
      }
      kept.push(developOnePlayer(p, season));
    }
    next = setTeamRoster(next, team, kept);
  }
  return addMoves(syncTeamsFromRosters(next, franchise), moves);
}

/**
 * Should an expiring star leave instead of re-signing? Personality decides: ring chasers leave
 * losing teams, mercenaries test the market, loyal players stay.
 */
export function starWalks(p: Player, team: LeagueTeam, season: number): boolean {
  const traits = playerTraits(p);
  if (traits.includes('loyal')) return false;
  const losing = team.strategy === 'tank' || team.strategy === 'rebuild';
  const roll = seeded(`${p.id}|walk|${season}`);
  if (traits.includes('ring_chaser') && (losing || team.strategy === 'developing')) return roll < 0.7;
  if (traits.includes('mercenary')) return roll < 0.4;
  if (losing && p.age >= 27) return roll < 0.45;
  return roll < 0.06;
}

function depthPlayer(team: LeagueTeam, used: Set<string>, salt: number): Player {
  const positions: Player['position'][] = ['PG', 'SG', 'SF', 'PF', 'C'];
  let firstName = FIRST_NAMES[salt % FIRST_NAMES.length];
  let lastName = LAST_NAMES[(salt * 7) % LAST_NAMES.length];
  for (let i = 1; used.has(personNameKey(firstName, lastName)) && i < 500; i++) {
    firstName = FIRST_NAMES[(salt + i * 13) % FIRST_NAMES.length];
    lastName = LAST_NAMES[(salt * 7 + i * 31) % LAST_NAMES.length];
  }
  used.add(personNameKey(firstName, lastName));
  const overall = 64 + (salt % 6);
  return {
    id: uid('pl'),
    firstName,
    lastName,
    age: 23 + (salt % 9),
    position: positions[salt % positions.length],
    overall,
    potential: overall + (salt % 4),
    contract: { yearsRemaining: 1, annualSalary: MIN_SALARY, isMax: false, isExpiring: true, signedVia: 'minimum' },
    morale: 'Stable',
    role: 'Bench',
    tradeValue: 'Low',
    devTrend: 'Stable',
    injuryRisk: 'Low',
    systemFit: 'Fair',
    gmNote: `Minimum-salary depth signing by the ${team.fullName}.`,
    workEthic: 'Average',
    minutesPerGame: 6,
  };
}

/** Top up thin AI rosters (after retirements and departures) with minimum-salary depth. */
export function fillAiRosters(league: League, franchise: Franchise | null): League {
  const used = buildNameRegistry(Object.values(league.rosters ?? {}));
  let next = league;
  for (const team of aiTeams(league)) {
    const roster = getTeamRoster(next, team, franchise);
    if (roster.length >= MIN_AI_ROSTER) continue;
    const added = Array.from({ length: MIN_AI_ROSTER - roster.length }, (_, i) =>
      depthPlayer(team, used, hashString(`${team.id}|${league.season}|${i}`)),
    );
    next = setTeamRoster(next, team, [...roster, ...added]);
  }
  return syncTeamsFromRosters(next, franchise);
}

const isSeller = (t: LeagueTeam) => t.strategy === 'tank' || t.strategy === 'rebuild' || t.strategy === 'retool';
const isBuyer = (t: LeagueTeam) => t.strategy === 'all_in' || t.strategy === 'contend' || t.strategy === 'playin';

function pick<T>(items: T[], rnd: () => number): T | undefined {
  return items.length ? items[Math.floor(rnd() * items.length)] : undefined;
}

/**
 * A star leaves a losing team for a contender: the seller gets the buyer's best young player
 * plus salary to make the money work.
 */
function tryStarTrade(league: League, franchise: Franchise | null, rnd: () => number): { league: League; text: string } | null {
  const seller = pick(aiTeams(league).filter(isSeller), rnd);
  const buyer = pick(aiTeams(league).filter(isBuyer), rnd);
  if (!seller || !buyer || seller.id === buyer.id) return null;
  const sellerRoster = getTeamRoster(league, seller, franchise);
  const buyerRoster = getTeamRoster(league, buyer, franchise);
  const star = [...sellerRoster]
    .filter((p) => p.overall >= 80 && p.age >= 25 && !p.injured)
    .sort((a, b) => b.overall - a.overall)[0];
  if (!star) return null;

  const keep = new Set([...buyerRoster].sort((a, b) => b.overall - a.overall).slice(0, 2).map((p) => p.id));
  const young = [...buyerRoster]
    .filter((p) => !keep.has(p.id) && p.age <= 25 && p.potential >= 76 && !p.injured)
    .sort((a, b) => b.potential - a.potential)[0];
  if (!young) return null;
  const pkg = [young];
  let salary = young.contract.annualSalary;
  const fillers = [...buyerRoster]
    .filter((p) => !keep.has(p.id) && p.id !== young.id && !p.injured)
    .sort((a, b) => b.contract.annualSalary - a.contract.annualSalary);
  for (const f of fillers) {
    if (salary >= star.contract.annualSalary * 0.8 || pkg.length >= 3) break;
    pkg.push(f);
    salary += f.contract.annualSalary;
  }
  if (salary < star.contract.annualSalary * 0.75) return null;

  const sellerEval = evaluateTradeForTeam(seller, pkg, [], [star], []);
  const buyerEval = evaluateTradeForTeam(buyer, [star], [], pkg, []);
  if (sellerEval.score < 48 || buyerEval.score < 50) return null;

  const ids = new Set(pkg.map((p) => p.id));
  let next = setTeamRoster(league, seller, sellerRoster.filter((p) => p.id !== star.id).concat(pkg));
  next = setTeamRoster(next, buyer, buyerRoster.filter((p) => !ids.has(p.id)).concat(star));
  const names = pkg.map(fullName);
  const sent = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
  return {
    league: next,
    text: `Blockbuster: the ${buyer.fullName} (${strategyLabel(buyer.strategy).toLowerCase()}) land ${fullName(star)} (${star.overall}) from the ${seller.fullName} for ${sent}.`,
  };
}

/** A contender swaps a young piece for a seller's proven veteran. */
function tryVeteranTrade(league: League, franchise: Franchise | null, rnd: () => number): { league: League; text: string } | null {
  const seller = pick(aiTeams(league).filter(isSeller), rnd);
  const buyer = pick(aiTeams(league).filter(isBuyer), rnd);
  if (!seller || !buyer || seller.id === buyer.id) return null;
  const sellerRoster = getTeamRoster(league, seller, franchise);
  const buyerRoster = getTeamRoster(league, buyer, franchise);
  const outgoing = sellerRoster.find((p) => p.overall >= 74 && p.overall < 84 && p.age >= 27 && !p.injured);
  const incoming = buyerRoster.find(
    (p) => p.age <= 25 && p.potential >= 74 && !p.injured && Math.abs(p.contract.annualSalary - (outgoing?.contract.annualSalary ?? 0)) < 12_000_000,
  );
  if (!outgoing || !incoming) return null;
  if (evaluateTradeForTeam(seller, [incoming], [], [outgoing], []).score < 50) return null;
  if (evaluateTradeForTeam(buyer, [outgoing], [], [incoming], []).score < 50) return null;
  let next = setTeamRoster(league, seller, sellerRoster.filter((p) => p.id !== outgoing.id).concat(incoming));
  next = setTeamRoster(next, buyer, buyerRoster.filter((p) => p.id !== incoming.id).concat(outgoing));
  return {
    league: next,
    text: `The ${buyer.fullName} trade ${fullName(incoming)} to the ${seller.fullName} for veteran ${fullName(outgoing)} (${outgoing.overall}).`,
  };
}

/** Run up to `attempts` AI-to-AI trade attempts; returns the league and the headlines. */
export function aiTradeRound(
  league: League,
  franchise: Franchise | null,
  attempts: number,
  when: { season: number; week?: number },
  rnd: () => number = Math.random,
): { league: League; headlines: string[] } {
  let next = league;
  const headlines: string[] = [];
  const touched = new Set<string>();
  for (let i = 0; i < attempts; i++) {
    const result = rnd() < 0.45 ? tryStarTrade(next, franchise, rnd) : tryVeteranTrade(next, franchise, rnd);
    if (!result) continue;
    // One trade per team per round keeps the news readable.
    const teams = next.teams.filter((t) => result.text.includes(t.fullName)).map((t) => t.id);
    if (teams.some((id) => touched.has(id))) continue;
    teams.forEach((id) => touched.add(id));
    next = result.league;
    headlines.push(result.text);
  }
  if (!headlines.length) return { league, headlines };
  next = syncTeamsFromRosters(next, franchise);
  next = addMoves(next, headlines.map((text) => ({ season: when.season, week: when.week, kind: 'trade' as const, text })));
  return { league: next, headlines };
}

/**
 * Weekly AI trading: quiet early, busier in the four weeks before the deadline, none after it.
 */
export function weeklyAiTrades(league: League, franchise: Franchise | null, week: number, deadlineWeek: number) {
  if (week >= deadlineWeek) return { league, headlines: [] as string[] };
  const attempts = week >= deadlineWeek - 4 ? 3 : Math.random() < 0.35 ? 1 : 0;
  return aiTradeRound(league, franchise, attempts, { season: league.season, week });
}

/**
 * End of free agency: AI players whose contracts ran out either left (someone signed them) or
 * stay on a one-year deal with their old team. Then thin rosters get minimum-salary depth.
 */
export function settleAiFreeAgency(
  league: League,
  franchise: Franchise | null,
  pool: FreeAgent[],
): League {
  const gone = new Set(pool.filter((fa) => fa.signed && fa.formerTeam).map((fa) => `${fa.formerTeam}|${fa.firstName} ${fa.lastName}`));
  let next = league;
  const moves: LeagueMove[] = [];

  // The market clears: good players still unsigned land with the team that has room (or its
  // mid-level exception), so a star who said he'd leave really does leave.
  for (const fa of pool.filter((x) => !x.signed && x.overall >= 76).sort((a, b) => b.overall - a.overall)) {
    const from = next.teams.find((t) => t.fullName === fa.formerTeam && !t.isUser);
    if (!from) continue;
    const fromRoster = getTeamRoster(next, from, franchise);
    const player = fromRoster.find((p) => fullName(p) === `${fa.firstName} ${fa.lastName}` && (p.contract.yearsRemaining === 0 || p.contract.isExpiring));
    if (!player) continue;
    const walking = (from.strategy === 'tank' || from.strategy === 'rebuild') || starWalks(player, from, league.season);
    if (!walking) continue;
    const dest = aiTeams(next)
      .filter((t) => t.id !== from.id && getTeamRoster(next, t, franchise).length < 17)
      .map((t) => ({ t, room: Math.max(0, CAP_LIMIT - t.payroll) }))
      .sort((a, b) => b.room + b.t.strength * 150_000 - (a.room + a.t.strength * 150_000))[0];
    if (!dest) continue;
    const salary = Math.max(MIN_SALARY, Math.min(fa.askingSalary, Math.max(dest.room, NON_TAXPAYER_MLE)));
    const signed: Player = {
      ...player,
      contract: { yearsRemaining: fa.askingYears || 2, annualSalary: salary, isMax: false, isExpiring: false, birdYears: 1, signedVia: dest.room >= salary ? 'standard' : 'mle' },
      gmNote: `Signed in free agency by the ${dest.t.fullName}.`,
    };
    next = setTeamRoster(next, from, fromRoster.filter((p) => p.id !== player.id));
    next = setTeamRoster(next, dest.t, [...getTeamRoster(next, dest.t, franchise), signed]);
    next = syncTeamsFromRosters(next, franchise);
    gone.add(`${from.fullName}|${fullName(player)}`);
    moves.push({ season: league.season, kind: 'signing', text: `${fullName(player)} (${player.overall}) signs with the ${dest.t.fullName}, leaving the ${from.fullName}.` });
  }

  for (const team of aiTeams(league)) {
    const roster = getTeamRoster(next, team, franchise);
    const kept: Player[] = [];
    for (const p of roster) {
      if (p.contract.yearsRemaining > 0 && !p.contract.isExpiring) {
        kept.push(p);
        continue;
      }
      if (gone.has(`${team.fullName}|${fullName(p)}`)) continue;
      kept.push({
        ...p,
        contract: {
          ...p.contract,
          yearsRemaining: 1,
          isExpiring: true,
          annualSalary: Math.max(MIN_SALARY, Math.round(p.contract.annualSalary * 0.9)),
          birdYears: (p.contract.birdYears ?? 1) + 1,
        },
      });
    }
    next = setTeamRoster(next, team, kept);
  }
  return addMoves(fillAiRosters(syncTeamsFromRosters(next, franchise), franchise), moves);
}
