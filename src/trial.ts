import { validInk } from "./brush";
import type { Ink } from "./brush";
import { kanji10, tasks } from "./curriculum";
import type { Kanji10, Task } from "./curriculum";
import type { ItemId } from "./curriculum-items";
import type { Outcome } from "./learning";

export const trialId = "trial-k10-town";
export type TrialId = typeof trialId;
export const collarBadge = "collar-10";
export type BadgeId = typeof collarBadge;

export interface TrialResponse { outcome: Outcome; answer: string; score: number | null; ink?: Ink; day: number }
export interface Pending {
  tries: number; deferred: boolean; uncertain: boolean; draft: Ink; tiles: string[]; choice: number | null; hinted: boolean;
}
export interface TrialRun {
  kind: "trial" | "practice"; trial: TrialId; run: number; order: ItemId[]; current: number;
  responses: Partial<Record<ItemId, TrialResponse>>; pending: Pending; restSeen: boolean; startedOn: number;
}
export interface TaskTally { correct: number; total: number; unclear: number }
export interface TrialRecord {
  runs: number; lastFinishedOn: number | null; passedOn: number | null;
  last: Record<Task, TaskTally> | null; variantsSeen: Partial<Record<string, Partial<Record<ItemId, number>>>>;
  lastRun: Pick<TrialRun, "order" | "responses"> | null;
}
export interface Errand {
  kanji: Kanji10; task: Task; items: ItemId[]; line: string; createdOn: number; done: boolean; brushLink: boolean;
}

export function emptyPending(): Pending {
  return { tries: 0, deferred: false, uncertain: false, draft: [], tiles: [], choice: null, hinted: false };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const int = (v: unknown): v is number => Number.isSafeInteger(v);
const count = (v: unknown): v is number => int(v) && v >= 0;
const dayOrNull = (v: unknown): boolean => v === null || int(v);
const strings = (v: unknown): v is string[] => Array.isArray(v) && v.every((s) => typeof s === "string");
const outcome = (v: unknown): boolean => v === "correct" || v === "incorrect" || v === "unclear";
const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T => list.some((entry) => entry === v);

// Item IDs only need to be strings here: unknown IDs are dropped by sanitizing in progress.ts, not rejected.
const validResponse = (v: unknown): boolean => isRecord(v) && outcome(v.outcome) && typeof v.answer === "string" &&
  (v.score === null || (typeof v.score === "number" && Number.isFinite(v.score) && v.score >= 0 && v.score <= 100)) &&
  (v.ink === undefined || validInk(v.ink)) && int(v.day);

/** `order` holds strings, each at most twice (a deferred item is appended once); responses are keyed by IDs in `order`. */
function validRunItems(v: Record<string, unknown>): v is Record<string, unknown> & { order: string[] } {
  const { order, responses } = v;
  if (!strings(order) || order.length === 0) return false;
  const seen = new Map<string, number>();
  for (const id of order) seen.set(id, (seen.get(id) ?? 0) + 1);
  return [...seen.values()].every((n) => n <= 2) && isRecord(responses) &&
    Object.entries(responses).every(([id, response]) => seen.has(id) && validResponse(response));
}

const validPending = (v: unknown): boolean => isRecord(v) && int(v.tries) && v.tries >= 0 && v.tries <= 2 &&
  typeof v.deferred === "boolean" && typeof v.uncertain === "boolean" && validInk(v.draft) && strings(v.tiles) &&
  (v.choice === null || int(v.choice)) && typeof v.hinted === "boolean";

/** `TrialRun | null`. Rejects malformed data; never repairs it. */
export function validTrialState(value: unknown): boolean {
  if (value === null) return true;
  if (!isRecord(value) || !validRunItems(value)) return false;
  const { kind, trial, run, current, pending, restSeen, startedOn, order } = value;
  return (kind === "trial" ? int(run) && run >= 1 : kind === "practice" && run === 0) && trial === trialId &&
    int(current) && current >= 0 && current < order.length && validPending(pending) &&
    typeof restSeen === "boolean" && int(startedOn);
}

const validTally = (v: unknown): boolean => isRecord(v) && count(v.correct) && count(v.total) && count(v.unclear) &&
  v.correct + v.unclear <= v.total;

function validRecord(v: unknown): boolean {
  if (!isRecord(v)) return false;
  const { runs, lastFinishedOn, passedOn, last, variantsSeen, lastRun } = v;
  return count(runs) && dayOrNull(lastFinishedOn) && dayOrNull(passedOn) &&
    (last === null || (isRecord(last) && Object.keys(last).length === tasks.length &&
      tasks.every((task) => validTally(last[task])))) &&
    isRecord(variantsSeen) && Object.values(variantsSeen).every((slot) =>
      isRecord(slot) && Object.values(slot).every(count)) &&
    (lastRun === null || (isRecord(lastRun) && validRunItems(lastRun)));
}

export function validTrialRecords(value: unknown): boolean {
  return isRecord(value) && Object.entries(value).every(([key, record]) => key === trialId && validRecord(record));
}

/** `Errand | null`. */
export function validErrand(value: unknown): boolean {
  if (value === null) return true;
  return isRecord(value) && oneOf(kanji10, value.kanji) && oneOf(tasks, value.task) && strings(value.items) &&
    typeof value.line === "string" && int(value.createdOn) && typeof value.done === "boolean" &&
    typeof value.brushLink === "boolean";
}

export function validBadges(value: unknown): boolean {
  return isRecord(value) && Object.entries(value).every(([key, badge]) =>
    key === collarBadge && isRecord(badge) && int(badge.day) && int(badge.run) && badge.run >= 1);
}
