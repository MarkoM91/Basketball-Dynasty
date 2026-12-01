/**
 * The GM job market. Every finished season goes into your career record. Ownership can fire you
 * (never in your first season with a team), and getting fired isn't the end: other teams call.
 * Winning brings better offers, including from teams you didn't ask to leave for.
 */
import type { CareerSeason, Franchise, GmCareer, JobMarket, JobOffer, League, LeagueTeam, TeamStrategy, WindowStatus } from '../types/game';
import { LEAGUE_CALENDAR_YEAR } from '../data/leagueWorld';
import { strategyLabel } from '../data/league';
import { uid } from '../data/scenarios';
import { hashString } from '../lib/visuals/hash';
import { buildTeamCoach } from './coaches';
import { addMoves } from './livingLeague';
import { getTeamRoster, syncTeamsFromRosters, syncUserRosterToLeague } from './leagueWorld';

/** Job security at or below this at season's end gets you fired. */
export const FIRING_LINE = 20;

const teamRecord = (t: LeagueTeam) => ({ wins: t.regularWins ?? t.wins, losses: t.regularLosses ?? t.losses });

function careerOf(franchise: Franchise): GmCareer {
  return franchise.career ?? { seasons: [], firings: 0 };
}

/** Add the season that just ended to the career record (once). */
export function recordCareerSeason(franchise: Franchise): GmCareer {
  const career = careerOf(franchise);
  const team = `${franchise.city} ${franchise.name}`;
  if (career.seasons.some((s) => s.season === franchise.season && s.team === team)) return career;
  const record = franchise.regularSeasonRecord ?? franchise.record;
  const season: CareerSeason = {
    season: franchise.season,
    team,
    wins: record.wins,
    losses: record.losses,
    result: franchise.playoffs?.userResult ?? 'Missed playoffs',
  };
  return { ...career, seasons: [...career.seasons, season] };
}

const RESULT_POINTS: [RegExp, number][] = [
  [/^Champions/, 14],
  [/Finals loss/, 8],
  [/Semifinals|Conference/, 4],
  [/Quarterfinals/, 2],
  [/exit/, 1],
  [/Missed/i, -3],
];

/** 0–100: what front offices think of you. Recent seasons count most. */
export function reputation(career: GmCareer): number {
  let score = 50;
  const recent = career.seasons.slice(-5);
  recent.forEach((s, i) => {
    const weight = 0.6 + (0.4 * (i + 1)) / recent.length;
    const games = Math.max(1, s.wins + s.losses);
    score += ((s.wins / games - 0.5) * 30 + (RESULT_POINTS.find(([re]) => re.test(s.result))?.[1] ?? 0)) * weight;
  });
  score += career.seasons.filter((s) => s.result === 'Champions').length * 4;
  score -= career.firings * 7;
  return Math.max(5, Math.min(99, Math.round(score)));
}

export function reputationLabel(rep: number): string {
  if (rep >= 85) return 'Elite executive';
  if (rep >= 70) return 'In demand';
  if (rep >= 55) return 'Respected';
  if (rep >= 40) return 'Unproven';
  return 'Damaged';
}

const PITCH: Record<TeamStrategy, string> = {
  tank: 'Full rebuild. Collect young talent and picks; the owner will be patient for two seasons.',
  rebuild: 'Rebuild around the young core. Show progress, not wins, in year one.',
  developing: 'Develop the young players and get back to the play-in within two seasons.',
  retool: 'Retool on the fly. Ownership expects a playoff push next season.',
  playin: 'Turn a play-in team into a real playoff team.',
  contend: 'Win now. A second-round exit will be seen as a failure.',
  all_in: 'Championship or bust. The roster is built to win this year.',
};
const SECURITY: Record<TeamStrategy, number> = { tank: 78, rebuild: 74, developing: 70, retool: 66, playin: 64, contend: 60, all_in: 56 };
const WINDOW: Record<TeamStrategy, WindowStatus> = {
  tank: 'Deep Rebuild', rebuild: 'Early Rebuild', developing: 'Developing Core', retool: 'Expensive Mediocrity',
  playin: 'Play-In Team', contend: 'Rising Contender', all_in: 'Title Contender',
};

function offerFor(team: LeagueTeam, league: League, franchise: Franchise): JobOffer {
  const roster = getTeamRoster(league, team, franchise);
  const best = [...roster].sort((a, b) => b.overall - a.overall)[0];
  const r = teamRecord(team);
  return {
    teamId: team.id,
    teamName: team.fullName,
    record: `${r.wins}-${r.losses}`,
    strategy: team.strategy,
    bestPlayer: best ? `${best.firstName} ${best.lastName} (${best.overall})` : '—',
    pitch: PITCH[team.strategy],
    security: SECURITY[team.strategy],
  };
}

/**
 * Season's end: update the career record, then decide whether ownership fires you and which
 * teams want you. Returns the franchise with `career` and (maybe) `jobMarket` set.
 */
export function seasonEndCareer(franchise: Franchise, league: League | null): Franchise {
  if (!league) return franchise;
  let career = recordCareerSeason(franchise);
  const team = `${franchise.city} ${franchise.name}`;
  const seasonsHere = career.seasons.filter((s) => s.team === team).length;
  const fired = franchise.jobSecurity <= FIRING_LINE && (seasonsHere >= 2 || franchise.jobSecurity <= 10);
  if (fired) career = { ...career, firings: career.firings + 1 };
  const rep = reputation(career);
  const last = career.seasons[career.seasons.length - 1];
  const winPct = last ? last.wins / Math.max(1, last.wins + last.losses) : 0;

  const others = league.teams.filter((t) => !t.isUser).sort((a, b) => a.strength - b.strength);
  const roll = (t: LeagueTeam) => (hashString(`${t.id}|job|${franchise.season}`) % 1000) / 1000;
  let candidates: LeagueTeam[] = [];
  if (fired) {
    // Struggling teams always have an opening; better jobs need a better reputation.
    const reach = rep >= 65 ? 20 : rep >= 45 ? 14 : 9;
    candidates = others.slice(0, reach).filter((t) => roll(t) < 0.45);
    if (!candidates.length) candidates = others.slice(0, 3);
    candidates = candidates.slice(0, rep >= 60 ? 3 : 2);
  } else if (rep >= 62 && (last?.result === 'Champions' || last?.result === 'Finals loss' || winPct >= 0.62)) {
    // Success: a richer or stronger franchise comes calling.
    candidates = others
      .slice(Math.floor(others.length / 3))
      .filter((t) => roll(t) < (rep >= 80 ? 0.22 : 0.12) || (t.market === 'Large' && roll(t) < 0.3))
      .slice(0, 2);
  }

  const jobMarket: JobMarket | undefined = fired || candidates.length
    ? { season: franchise.season, status: fired ? 'fired' : 'courted', offers: candidates.map((t) => offerFor(t, league, franchise)) }
    : undefined;

  const memory = fired
    ? [{ id: uid('mem'), season: franchise.season, week: franchise.week, text: `Fired by the ${team} after ${seasonsHere} season${seasonsHere === 1 ? '' : 's'}.`, type: 'firing' as const }, ...franchise.memory]
    : franchise.memory;
  return { ...franchise, career, jobMarket, memory };
}

function ownPicks(city: string, name: string): Franchise['draftPicks'] {
  const team = `${city} ${name}`;
  return [0, 1, 2, 3].flatMap((y) => [
    ...(y > 0 ? [{ year: LEAGUE_CALENDAR_YEAR + y, round: 1 as const, originalTeam: team }] : [{ year: LEAGUE_CALENDAR_YEAR, round: 1 as const, originalTeam: team }]),
    { year: LEAGUE_CALENDAR_YEAR + y, round: 2 as const, originalTeam: team },
  ]);
}

/**
 * Take a job: your old team becomes AI-run (with the roster you built), and you take over the new
 * team's real roster, picks, coach and owner. The league keeps going around you.
 */
export function acceptJob(franchise: Franchise, league: League, teamId: string): { franchise: Franchise; league: League } | null {
  const offer = franchise.jobMarket?.offers.find((o) => o.teamId === teamId);
  const team = league.teams.find((t) => t.id === teamId);
  if (!offer || !team) return null;
  const oldTeam = `${franchise.city} ${franchise.name}`;
  let nextLeague = syncUserRosterToLeague(league, franchise);
  const roster = getTeamRoster(nextLeague, team, null);
  nextLeague = { ...nextLeague, teams: nextLeague.teams.map((t) => ({ ...t, isUser: t.id === team.id })) };
  const record = teamRecord(team);

  const next: Franchise = {
    ...franchise,
    leagueTeamId: team.id,
    city: team.city,
    name: team.name,
    market: team.market,
    roster,
    record,
    regularSeasonRecord: record,
    draftPicks: ownPicks(team.city, team.name),
    draftStash: [],
    coach: buildTeamCoach(team.city, team.name),
    ownership: {
      goal: offer.pitch,
      evaluation: 'New GM hire. Year one sets the tone.',
      risk: 'Miss the owner\'s goal two years running and the seat gets hot.',
      confidence: 55,
      patience: 60,
    },
    jobSecurity: offer.security,
    window: WINDOW[team.strategy],
    fanMood: 'Stable',
    lockerRoom: 'Stable',
    starHappiness: 'Stable',
    starHappinessReason: undefined,
    strategyIdentity: `New regime: ${strategyLabel(team.strategy).toLowerCase()} team`,
    scenarioId: null,
    scenarioShaped: true,
    careerBeatsSeen: [],
    tradeOffers: [],
    tradeBlock: { playerIds: [], pickKeys: [] },
    submittedProposals: [],
    tradeNegotiation: null,
    pendingCounter: null,
    pendingEvents: [],
    ghosts: [],
    gameLog: [],
    rfaOffers: [],
    startingFive: [],
    pendingFreeAgents: [],
    restTonight: [],
    teamScoring: undefined,
    seasonReview: {
      grade: '—',
      ownershipVerdict: `You're the new GM of the ${team.fullName}.`,
      offseasonPriority: offer.pitch,
    },
    jobMarket: { ...franchise.jobMarket!, resolved: true },
    memory: [
      { id: uid('mem'), season: franchise.season, week: franchise.week, text: `Left the ${oldTeam} to become GM of the ${team.fullName}.`, type: 'milestone' },
      ...franchise.memory,
    ],
  };

  nextLeague = syncTeamsFromRosters(nextLeague, next);
  nextLeague = addMoves(nextLeague, [{ season: franchise.season, kind: 'gm', text: `The ${team.fullName} hire a new general manager: you, formerly of the ${oldTeam}.` }]);
  return { franchise: next, league: nextLeague };
}
