import { kanji10 } from "./curriculum";
import type { Kanji10 } from "./curriculum";

// Per-minigame rank ladders (design §5.4, contract C2), moved out of brush.ts. Pure: no DOM, no saves.
// User decision Q1: tiers above C (B, A, S) clear only from attempts written without tracing.

export const practiceRanks = ["D", "C", "B", "A", "S"] as const;
export type PracticeRank = (typeof practiceRanks)[number];
export interface RankProgress { cleared: number; best: number }
export const minigames = ["shuji"] as const; export type MinigameId = (typeof minigames)[number];
export interface Ranks { shuji: Partial<Record<Kanji10, RankProgress>> }
export const rankGoals: Record<MinigameId, readonly number[]> = { shuji: [50, 62, 73, 84, 92] };
/** Tiers clearable while tracing: D and C. */
export const traceCap = 2;

export function emptyRanks(): Ranks {
  return { shuji: {} };
}

export function rankOf(ranks: Ranks, game: MinigameId, kanji: Kanji10): RankProgress {
  return ranks[game][kanji] ?? { cleared: 0, best: 0 };
}

export function bestRank(progress: RankProgress): PracticeRank | null {
  return progress.cleared > 0 ? practiceRanks[progress.cleared - 1] : null;
}

export function practicePercent(progress: RankProgress, game: MinigameId = "shuji"): number {
  const goal = rankGoals[game][progress.cleared];
  return goal === undefined ? 100 : Math.min(100, Math.floor(100 * progress.best / goal));
}

export function traceCapped(progress: RankProgress, traced: boolean): boolean {
  return traced && progress.cleared >= traceCap;
}

/**
 * One scored attempt on the ladder: a score at the current goal clears that tier (best resets), a lower score
 * raises `best`. A traced attempt at or above the cap changes nothing. Returns the tier cleared now, else null.
 */
export function recordRankScore(ranks: Ranks, game: MinigameId, kanji: Kanji10, score: number,
  opts: { traced: boolean }): PracticeRank | null {
  const progress = rankOf(ranks, game, kanji);
  const goal = rankGoals[game][progress.cleared];
  if (goal === undefined || traceCapped(progress, opts.traced)) return null;
  if (score >= goal) {
    ranks[game][kanji] = { cleared: progress.cleared + 1, best: 0 };
    return practiceRanks[progress.cleared];
  }
  if (score > progress.best) ranks[game][kanji] = { cleared: progress.cleared, best: score };
  return null;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const between = (v: unknown, low: number, high: number): boolean => Number.isSafeInteger(v) && (v as number) >= low && (v as number) <= high;

export function validRankProgress(value: unknown): boolean {
  return isRecord(value) && between(value.cleared, 0, practiceRanks.length) && between(value.best, 0, 100);
}

export function validRanks(value: unknown): boolean {
  return isRecord(value) && minigames.every((game) => isRecord(value[game]) &&
    Object.entries(value[game]).every(([key, progress]) =>
      (kanji10 as readonly string[]).includes(key) && validRankProgress(progress)));
}
