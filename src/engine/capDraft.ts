/**
 * Cap Draft: a daily puzzle. Everyone gets the same pool of real NBA players each day and builds
 * the best G-G-F-F-C lineup without going over the salary budget. Score = total rating.
 */

export interface CapPlayer {
  n: string;
  p: string;
  a: string;
  s: number;
  o: number;
}

export type Slot = 'G' | 'F' | 'C';
export const LINEUP: Slot[] = ['G', 'G', 'F', 'F', 'C'];
export const BUDGET = 110_000_000;
const POOL_SIZE: Record<Slot, number> = { G: 5, F: 5, C: 4 };

/** Puzzle #1 is 29 November 2026 (UTC, launch day); everyone shares the same number each day. */
const EPOCH = Date.UTC(2026, 10, 29);
export function puzzleNumber(now = new Date()): number {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.floor((today - EPOCH) / 86_400_000) + 1;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], rnd: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * The day's pool: for each position one star, two good starters and the rest value players,
 * so the puzzle is always a trade-off between stars and depth.
 */
export function dailyPool(all: CapPlayer[], seed: number): Record<Slot, CapPlayer[]> {
  const rnd = mulberry32(seed * 2654435761);
  const pool = {} as Record<Slot, CapPlayer[]>;
  const used = new Set<string>();
  for (const slot of ['G', 'F', 'C'] as Slot[]) {
    const eligible = all.filter((p) => p.p === slot);
    const tiers = [
      eligible.filter((p) => p.o >= 86),
      eligible.filter((p) => p.o >= 77 && p.o < 86),
      eligible.filter((p) => p.o < 77),
    ];
    const want = [1, 2, POOL_SIZE[slot] - 3];
    const picks: CapPlayer[] = [];
    tiers.forEach((tier, i) => {
      for (const p of shuffle(tier, rnd)) {
        if (picks.length >= want.slice(0, i + 1).reduce((a, b) => a + b, 0)) break;
        if (!used.has(p.n)) {
          picks.push(p);
          used.add(p.n);
        }
      }
    });
    // Top up from anyone left at this position if a tier was short.
    for (const p of shuffle(eligible, rnd)) {
      if (picks.length >= POOL_SIZE[slot]) break;
      if (!used.has(p.n)) {
        picks.push(p);
        used.add(p.n);
      }
    }
    pool[slot] = picks.sort((a, b) => b.s - a.s);
  }
  return pool;
}

export interface Lineup {
  players: CapPlayer[];
  salary: number;
  score: number;
}

export function lineupOf(players: CapPlayer[]): Lineup {
  return {
    players,
    salary: players.reduce((s, p) => s + p.s, 0),
    score: players.reduce((s, p) => s + p.o, 0),
  };
}

/** Best possible lineup under the budget (brute force: the pool is small). */
export function bestLineup(pool: Record<Slot, CapPlayer[]>, budget = BUDGET): Lineup | null {
  let best: Lineup | null = null;
  const pairs = (xs: CapPlayer[]) => xs.flatMap((a, i) => xs.slice(i + 1).map((b) => [a, b]));
  for (const [g1, g2] of pairs(pool.G)) {
    for (const [f1, f2] of pairs(pool.F)) {
      for (const c of pool.C) {
        const l = lineupOf([g1, g2, f1, f2, c]);
        if (l.salary <= budget && (!best || l.score > best.score || (l.score === best.score && l.salary < best.salary))) best = l;
      }
    }
  }
  return best;
}

export function grade(pct: number): { label: string; emoji: string } {
  if (pct >= 1) return { label: 'Perfect front office', emoji: '🏆' };
  if (pct >= 0.98) return { label: 'Executive of the Year', emoji: '🔥' };
  if (pct >= 0.95) return { label: 'Contender', emoji: '💪' };
  if (pct >= 0.9) return { label: 'Playoff team', emoji: '🏀' };
  return { label: 'Back to the lottery', emoji: '🎟️' };
}

/** Wordle-style share text: a square per pick, green when it is in the best lineup. */
export function shareText(day: number, mine: Lineup, best: Lineup, url: string): string {
  const bestNames = new Set(best.players.map((p) => p.n));
  const squares = mine.players.map((p) => (bestNames.has(p.n) ? '🟩' : '🟨')).join('');
  const pct = Math.round((mine.score / best.score) * 100);
  return `🏀 Cap Draft #${day}: ${mine.score}/${best.score} (${pct}%) ${grade(mine.score / best.score).emoji}\n${squares}\n$${(mine.salary / 1e6).toFixed(1)}M of $${BUDGET / 1e6}M\n${url}`;
}
