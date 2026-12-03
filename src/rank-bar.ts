import { practicePercent, practiceRanks, rankGoals } from "./ranks";
import type { MinigameId, PracticeRank, RankProgress } from "./ranks";
import type { AttemptResult } from "./play";
import { ruby } from "./scenes";

// The rank progress bar (step 07b, PF0): the best score on a kanji since the last clear over the next tier's goal.
// Pure and view-only: no DOM, no saves, no scheduling. `ranks.ts` stays the only rule.

export interface RankBar { target: PracticeRank | null; best: number; goal: number | null; percent: number }
export type BarKind = "cleared" | "improved" | "same";
export interface BarChange { kind: BarKind; from: RankBar; to: RankBar; then: RankBar | null; praise: boolean; first: boolean }

/** Later checks need a best of at least this for the line and cue; the bar moves for any gain. */
export const praiseFloor = 25;
/** Length of the bar's move. */
export const barMs = 700;
/** The hold at 100 before a cleared bar redraws as the next tier. */
export const holdMs = 300;

export function rankBar(progress: RankProgress, game: MinigameId = "shuji"): RankBar {
  return {
    target: practiceRanks[progress.cleared] ?? null,
    best: Math.floor(progress.best),
    goal: rankGoals[game][progress.cleared] ?? null,
    percent: practicePercent(progress, game),
  };
}

/** The first scored check on a kanji with no rank entry, not yet welcomed in this page load (PF4b). */
export function isFirstAttempt(entry: RankProgress | undefined, score: number | null, welcomed: boolean): boolean {
  return entry === undefined && score !== null && !welcomed;
}

/**
 * What one check did to the bar. `first` comes from `isFirstAttempt`; it never applies to a clear (the celebration
 * takes it) and takes the place of the rotating praise.
 */
export function barChange(before: RankProgress, after: RankProgress, result: AttemptResult, locked: boolean,
  game: MinigameId = "shuji", first = false): BarChange {
  const from = rankBar(before, game);
  if (result.cleared !== null && after.cleared > before.cleared) {
    const goal = from.goal ?? 0;
    return { kind: "cleared", from, to: { ...from, best: goal, percent: 100 }, then: rankBar(after, game), praise: false, first: false };
  }
  const to = rankBar(after, game);
  const improved = after.cleared === before.cleared && after.best > before.best && !result.capped && !locked;
  if (improved) return { kind: "improved", from, to, then: null, praise: !first && after.best >= praiseFloor, first };
  return { kind: "same", from: to, to, then: null, praise: false, first };
}

/** The four personal-best lines (copy provisional, step 07b PF4), rotated by `index`; line 4 names the next rank (line 1 when none is left). */
export function praiseLine(index: number, target: PracticeRank | null): string {
  const lines = [
    "いいぞ！",
    `その ${ruby("調子", "ちょうし")}！`,
    `${ruby("前", "まえ")}より ${ruby("上手", "じょうず")}に なったね！`,
    target ? `${target} に ${ruby("近", "ちか")}づいたよ！` : "いいぞ！",
  ];
  return lines[((index % 4) + 4) % 4];
}

/** The fixed first-attempt line (PF4b; copy provisional). */
export const firstAttemptLine = `はじめの ${ruby("一枚", "いちまい")}、がんばったね！`;

export interface Frames {
  /** Schedules a frame (the browser's `requestAnimationFrame`); returns a handle for `cancel`. */
  request: (callback: (time: number) => void) => number;
  cancel: (handle: number) => void;
  now: () => number;
}

/**
 * Moves a value from `from` to `to` over `ms` with ease-out, a frame at a time. `set` receives integers, ending exactly
 * on `to`. With `reduced`, or nothing to move, it lands at once and requests no frame. `stop()` snaps to the end.
 */
export function animateValue(frames: Frames, opts: { from: number; to: number; ms?: number; reduced: boolean;
  set: (value: number) => void; done?: () => void }): { stop(): void } {
  const { from, to, set } = opts;
  const ms = opts.ms ?? barMs;
  let handle: number | undefined;
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    if (handle !== undefined) frames.cancel(handle);
    handle = undefined;
    set(to);
    opts.done?.();
  };
  if (opts.reduced || from === to) {
    finish();
    return { stop() {} };
  }
  const start = frames.now();
  set(from);
  const step = () => {
    handle = undefined;
    if (finished) return;
    const t = Math.min(1, (frames.now() - start) / ms);
    if (t >= 1) { finish(); return; }
    set(Math.round(from + (to - from) * (1 - (1 - t) * (1 - t))));
    handle = frames.request(step);
  };
  handle = frames.request(step);
  return { stop: finish };
}
