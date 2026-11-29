/**
 * 2027 NBA mock draft: draft order from the 3-2-1 lottery and the standings, then AI teams pick
 * from the board by talent, with a nudge toward positions their real roster lacks.
 * Each team uses its own picks (traded picks aren't modelled).
 */
import { posKind, type RosterPlayer } from './perfectSeason';

export interface DraftSlot {
  pick: number;
  round: 1 | 2;
  team: string;
  /** Where the team sat in the standings (0 = worst record). */
  standing: number;
}

/** All 30 teams, worst record first. */
export function standingsOrder(teams: { a: string; t: string; w: number; l: number }[]): string[] {
  return [...teams]
    .sort((a, b) => a.w / Math.max(1, a.w + a.l) - b.w / Math.max(1, b.w + b.l) || b.l - a.l || a.t.localeCompare(b.t))
    .map((t) => t.a);
}

/**
 * 60 picks. Round 1: the 16 lottery picks in lottery order, then the other 14 teams worst-first.
 * Round 2: the lottery order reversed (lottery No. 16 picks 31st), then the other 14 worst-first.
 */
export function buildDraftOrder(standings: string[], lotteryOrder: number[]): DraftSlot[] {
  const rest = standings.slice(16).map((team, i) => ({ team, standing: 16 + i }));
  const lottery = lotteryOrder.map((slot) => ({ team: standings[slot], standing: slot }));
  const r1 = [...lottery, ...rest];
  const r2 = [...[...lottery].reverse(), ...rest];
  return [
    ...r1.map((x, i) => ({ ...x, pick: i + 1, round: 1 as const })),
    ...r2.map((x, i) => ({ ...x, pick: 31 + i, round: 2 as const })),
  ];
}

export type Need = Record<'G' | 'F' | 'C', number>;

/** How thin a team is at each position, relative to the league (0 = fine, up to ~3 = big need). */
export function teamNeeds(rosters: Record<string, RosterPlayer[]>): Record<string, Need> {
  const depth = (roster: RosterPlayer[], kind: 'G' | 'F' | 'C', n: number) => {
    const best = roster.filter((p) => posKind(p.p) === kind).map((p) => p.o).sort((a, b) => b - a).slice(0, n);
    while (best.length < n) best.push(60);
    return best.reduce((s, x) => s + x, 0) / n;
  };
  const values = Object.fromEntries(
    Object.entries(rosters).map(([a, r]) => [a, { G: depth(r, 'G', 2), F: depth(r, 'F', 2), C: depth(r, 'C', 1) }]),
  );
  const teams = Object.values(values);
  const avg = (k: 'G' | 'F' | 'C') => teams.reduce((s, v) => s + v[k], 0) / Math.max(1, teams.length);
  const league = { G: avg('G'), F: avg('F'), C: avg('C') };
  return Object.fromEntries(
    Object.entries(values).map(([a, v]) => [
      a,
      {
        G: Math.max(0, Math.min(3, (league.G - v.G) / 2)),
        F: Math.max(0, Math.min(3, (league.F - v.F) / 2)),
        C: Math.max(0, Math.min(3, (league.C - v.C) / 2)),
      },
    ]),
  );
}

/**
 * An AI pick: the best player on the board, give or take a couple of spots, leaning toward a
 * position the team needs. Returns the index (into `available`) of the pick.
 */
export function aiPick(
  available: { boardIndex: number; p: string }[],
  need: Need | undefined,
  rnd: () => number,
): number {
  let best = 0;
  let bestScore = -Infinity;
  available.slice(0, 12).forEach((prospect, i) => {
    const kind = posKind(prospect.p);
    const score = -prospect.boardIndex + rnd() * 2.5 + (need ? need[kind] : 0) * 0.8;
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best;
}
