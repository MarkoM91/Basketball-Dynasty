/**
 * 82-0 Challenge: spin six random NBA teams (today's rosters, or a franchise in a random decade in
 * All-time mode), take one real player from each, then play an 82-game season against the real
 * 2026-27 rosters. Daily mode gives everyone the same six spins.
 */

export interface RosterPlayer {
  n: string;
  p: string;
  o: number;
}

export type SlotKind = 'G' | 'F' | 'C' | 'X';
/** Two guards, two forwards, a center and a sixth man (any position). */
export const SLOTS: { kind: SlotKind; label: string; weight: number }[] = [
  { kind: 'G', label: 'G', weight: 1 },
  { kind: 'G', label: 'G', weight: 1 },
  { kind: 'F', label: 'F', weight: 1 },
  { kind: 'F', label: 'F', weight: 1 },
  { kind: 'C', label: 'C', weight: 1 },
  { kind: 'X', label: '6th', weight: 0.6 },
];
/** Playing a player out of position costs rating. */
export const OUT_OF_POSITION = 4;
export const GAMES = 82;
/** Win-probability spread (rating points); tuned so 82-0 is possible but rare. */
const SPREAD = 3.4;
const HOME_EDGE = 0.8;

/** Puzzle #1 is 29 November 2026 (UTC); everyone shares the same number each day. */
const EPOCH = Date.UTC(2026, 10, 29);
export function dayNumber(now = new Date()): number {
  return Math.floor((Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - EPOCH) / 86_400_000) + 1;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function posKind(p: string): Exclude<SlotKind, 'X'> {
  const u = p.toUpperCase();
  if (u.includes('C')) return 'C';
  if (u.includes('F')) return 'F';
  return 'G';
}

/** The six teams for a game, all different. */
export function spinTeams(teamAbbrs: string[], seed: number): string[] {
  const rnd = mulberry32(seed * 2654435761 + 17);
  const pool = [...teamAbbrs];
  const out: string[] = [];
  while (out.length < SLOTS.length && pool.length) out.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  return out;
}

/**
 * All-time mode: six spins, each a different franchise in a random decade of its history.
 * Same seed, same spins.
 */
export function spinAllTime<T extends { f: string }>(pools: T[], seed: number): T[] {
  const rnd = mulberry32(seed * 2246822519 + 101);
  const franchises = [...new Set(pools.map((p) => p.f))].sort();
  const out: T[] = [];
  while (out.length < SLOTS.length && franchises.length) {
    const f = franchises.splice(Math.floor(rnd() * franchises.length), 1)[0];
    const eras = pools.filter((p) => p.f === f);
    out.push(eras[Math.floor(rnd() * eras.length)]);
  }
  return out;
}

/** Effective rating in a slot: full rating in position (any for the sixth man), less if not. */
export function slotRating(player: RosterPlayer, slot: SlotKind): number {
  return slot === 'X' || posKind(player.p) === slot ? player.o : player.o - OUT_OF_POSITION;
}

export interface Pick {
  slot: number;
  player: RosterPlayer;
  team: string;
}

export function teamStrength(picks: Pick[]): number {
  const w = picks.reduce((s, p) => s + SLOTS[p.slot].weight, 0);
  return picks.reduce((s, p) => s + slotRating(p.player, SLOTS[p.slot].kind) * SLOTS[p.slot].weight, 0) / Math.max(1, w);
}

/** A real team's strength, measured the same way: its best G-G-F-F-C plus its best other player. */
export function realTeamStrength(roster: RosterPlayer[]): number {
  const used = new Set<string>();
  const picks: Pick[] = [];
  SLOTS.forEach((s, slot) => {
    const best = roster
      .filter((p) => !used.has(p.n))
      .sort((a, b) => slotRating(b, s.kind) - slotRating(a, s.kind))[0];
    if (best) {
      used.add(best.n);
      picks.push({ slot, player: best, team: '' });
    }
  });
  return teamStrength(picks);
}

export interface Season {
  wins: number;
  losses: number;
  /** Losses, by opponent abbreviation (for the recap). */
  lostTo: string[];
  strength: number;
}

/** Play 82 games against the real teams (each 2–3 times). Same seed, same season. */
export function playSeason(picks: Pick[], opponents: { a: string; strength: number }[], seed: number): Season {
  const strength = teamStrength(picks);
  const rnd = mulberry32(seed * 40503 + 7);
  const schedule: { a: string; strength: number }[] = [];
  for (let i = 0; schedule.length < GAMES; i++) schedule.push(opponents[i % opponents.length]);
  let wins = 0;
  const lostTo: string[] = [];
  schedule.forEach((opp, g) => {
    const home = g % 2 === 0 ? HOME_EDGE : -HOME_EDGE;
    const p = 1 / (1 + Math.exp(-(strength - opp.strength + home) / SPREAD));
    if (rnd() < p) wins += 1;
    else lostTo.push(opp.a);
  });
  return { wins, losses: GAMES - wins, lostTo, strength };
}

export function seasonGrade(wins: number): { label: string; emoji: string } {
  if (wins >= 82) return { label: 'Perfect season', emoji: '🏆' };
  if (wins >= 78) return { label: 'Greatest team ever', emoji: '👑' };
  if (wins >= 70) return { label: 'Title favorite', emoji: '🔥' };
  if (wins >= 60) return { label: 'Contender', emoji: '💪' };
  if (wins >= 48) return { label: 'Playoff team', emoji: '🏀' };
  return { label: 'Lottery bound', emoji: '🎟️' };
}

export function pickSquare(rating: number): string {
  if (rating >= 90) return '🟩';
  if (rating >= 85) return '🟨';
  if (rating >= 80) return '🟧';
  return '⬜';
}
