/**
 * The NBA's "3-2-1" draft lottery, approved May 2026 for the 2027–2029 drafts.
 *
 * 16 teams, 37 balls: the three worst records get 2 balls each, the other seven non-play-in
 * teams 3 each, the four 9th/10th play-in seeds 2 each, and the two 7-vs-8 play-in losers 1 each.
 * All 16 picks are drawn. The three worst teams can't fall below 12th, and no team can win the
 * No. 1 pick two years running. (Sources: Yahoo Sports / The Ringer, ClutchPoints, Dunkest.)
 */

export type LotteryTier = 'bottom3' | 'nonPlayIn' | 'playIn' | 'loser78';

export const TIER_INFO: Record<LotteryTier, { label: string; balls: number; count: number }> = {
  bottom3: { label: 'Three worst records', balls: 2, count: 3 },
  nonPlayIn: { label: 'Other non-play-in teams', balls: 3, count: 7 },
  playIn: { label: '9th/10th play-in seeds', balls: 2, count: 4 },
  loser78: { label: 'Lost the 7-vs-8 play-in game', balls: 1, count: 2 },
};

/** Tier for a slot in the lottery standings (0 = worst record … 15). */
export function tierForSlot(slot: number): LotteryTier {
  if (slot < 3) return 'bottom3';
  if (slot < 10) return 'nonPlayIn';
  if (slot < 14) return 'playIn';
  return 'loser78';
}

export const TOTAL_BALLS = Array.from({ length: 16 }, (_, i) => TIER_INFO[tierForSlot(i)].balls).reduce((a, b) => a + b, 0);

/** The lowest pick a bottom-three team can fall to. */
export const BOTTOM3_FLOOR = 12;

export interface LotteryEntry {
  /** Slot in the lottery standings, 0 = worst record. */
  slot: number;
  /** Won No. 1 last year: can't win it again. */
  wonLastYear?: boolean;
}

/**
 * One lottery. Returns the draft order as standings slots: result[0] is the slot that picks first.
 * Picks are drawn one at a time, weighted by balls, without replacement.
 */
export function runLottery(entries: LotteryEntry[], rnd: () => number = Math.random): number[] {
  const left = entries.map((e) => ({ ...e, balls: TIER_INFO[tierForSlot(e.slot)].balls }));
  const order: number[] = [];
  for (let pick = 1; left.length > 0; pick++) {
    let pool = left;
    // Floor: if the bottom-three teams still waiting would otherwise fall past 12th, only they can be drawn.
    const bottomLeft = left.filter((e) => tierForSlot(e.slot) === 'bottom3');
    if (bottomLeft.length > 0 && bottomLeft.length >= BOTTOM3_FLOOR - pick + 1) pool = bottomLeft;
    if (pick === 1) {
      const eligible = pool.filter((e) => !e.wonLastYear);
      if (eligible.length) pool = eligible;
    }
    const total = pool.reduce((s, e) => s + e.balls, 0);
    let roll = rnd() * total;
    let chosen = pool[pool.length - 1];
    for (const e of pool) {
      roll -= e.balls;
      if (roll < 0) {
        chosen = e;
        break;
      }
    }
    order.push(chosen.slot);
    left.splice(left.indexOf(chosen), 1);
  }
  return order;
}

export interface SlotOdds {
  slot: number;
  first: number;
  top4: number;
  top10: number;
  avgPick: number;
  /** Probability of landing at each pick 1..16. */
  byPick: number[];
}

/** Monte Carlo odds for every slot. */
export function simulateOdds(entries: LotteryEntry[], runs = 20_000, rnd: () => number = Math.random): SlotOdds[] {
  const counts = new Map(entries.map((e) => [e.slot, new Array(entries.length).fill(0) as number[]]));
  for (let r = 0; r < runs; r++) {
    runLottery(entries, rnd).forEach((slot, pickIndex) => {
      counts.get(slot)![pickIndex] += 1;
    });
  }
  return entries.map((e) => {
    const byPick = counts.get(e.slot)!.map((c) => c / runs);
    const sum = (n: number) => byPick.slice(0, n).reduce((a, b) => a + b, 0);
    return {
      slot: e.slot,
      first: byPick[0],
      top4: sum(4),
      top10: sum(10),
      avgPick: byPick.reduce((s, p, i) => s + p * (i + 1), 0),
      byPick,
    };
  });
}
