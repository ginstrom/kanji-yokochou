import { brushCharacters, brushScore, shapeScore, validInk } from "./brush";
import type { Ink } from "./brush";
import { kanji10, ledger, tasks } from "./curriculum";
import type { Kanji10, Task } from "./curriculum";
import { itemById, items, served, suggestionLines, trialSlots } from "./curriculum-items";
import type { Item, ItemId } from "./curriculum-items";
import { recordAnswer } from "./learning";
import type { Outcome } from "./learning";
import type { Progress } from "./progress";
import { ruby } from "./scenes";
import { canVisit } from "./street";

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

// ---------------------------------------------------------------- Run rules (design §4.2, §5.5)
// Every transition is one mutation of `Progress` that the caller persists once. A transition whose preconditions
// fail changes nothing. Nothing here reads `previewRank`, `chapter()` or `studyGrade`.

export const writeAcceptScore = 40;
export const maxWritingRetries = 2;
export const restAfter = 4;
export type AnswerValue = string | number | Ink;
export type AnswerResult = "ignored" | "advanced" | "uncertain" | "missed-once" | "finished";

/** Every slot has 2 served trial-pool variants of the slot's task. */
export function trialReady(): boolean {
  return trialSlots.every((slot) => slot.variants.length === 2 && slot.variants.every((id) => {
    const item = itemById(id);
    return item !== undefined && served(item) && item.pool === "trial" && item.task === slot.task;
  }));
}

export function retryUnlocked(p: Progress, day: number): boolean {
  const record = p.trials[trialId];
  if (!record || record.runs === 0) return true;
  return !!p.errand?.done || record.lastFinishedOn === null || day > record.lastFinishedOn;
}

/** Run 1 takes variant a, run 2 variant b; later runs take each slot's least-recently answered variant (tie → a). */
export function pickVariants(record: TrialRecord | undefined, run: number): ItemId[] {
  return trialSlots.map((slot) => {
    if (run === 1) return slot.variants[0];
    if (run === 2) return slot.variants[1];
    const seen = record?.variantsSeen[slot.id] ?? {};
    const [a, b] = slot.variants.map((id) => seen[id] ?? 0);
    return b < a ? slot.variants[1] : slot.variants[0];
  });
}

export function startRun(p: Progress, day: number): boolean {
  if (!trialReady() || !canVisit("trial", p, p.chapter) || p.badges[collarBadge] ||
    (p.trial !== null && p.trial.kind !== "practice") || !retryUnlocked(p, day)) return false;
  const run = (p.trials[trialId]?.runs ?? 0) + 1;
  p.errand = null;
  p.trial = {
    kind: "trial", trial: trialId, run, order: pickVariants(p.trials[trialId], run), current: 0, responses: {},
    pending: emptyPending(), restSeen: false, startedOn: day,
  };
  p.place = "trial";
  return true;
}

export function currentItem(p: Progress): Item | null {
  const run = p.trial;
  if (!run) return null;
  return itemById(run.order[run.current]) ?? null;
}

export const isDeferred = (run: TrialRun, id: ItemId): boolean => run.order.filter((entry) => entry === id).length > 1;

export const answeredCount = (run: TrialRun): number =>
  new Set(run.order.filter((id) => run.responses[id] !== undefined)).size;

export const restDue = (p: Progress): boolean =>
  p.trial?.kind === "trial" && !p.trial.restSeen && answeredCount(p.trial) === restAfter;

/** The current item of an active trial-kind run, if any. */
function activeTrialItem(p: Progress): { run: TrialRun; item: Item } | null {
  const run = p.trial;
  if (!run || run.kind !== "trial") return null;
  const item = currentItem(p);
  return item && run.responses[item.id] === undefined ? { run, item } : null;
}

const isInk = (answer: AnswerValue): answer is Ink => Array.isArray(answer);

export function answerItem(p: Progress, itemId: ItemId, answer: AnswerValue, day: number): AnswerResult {
  if (p.trial?.kind === "practice") return answerPractice(p, itemId, answer, day);
  const active = activeTrialItem(p);
  if (!active || active.item.id !== itemId || active.run.pending.uncertain) return "ignored";
  const { item } = active;
  switch (item.task) {
    case "read":
      if (typeof answer !== "string") return "ignored";
      return record(p, item, item.accepted.includes(answer) ? "correct" : "incorrect", answer, null, undefined, day);
    case "order":
    case "count":
      if (typeof answer !== "number") return "ignored";
      return record(p, item, answer === item.answer ? "correct" : "incorrect", String(answer), null, undefined, day);
    case "write": {
      if (!isInk(answer) || !validInk(answer)) return "ignored"; // the save could not hold it
      const score = shapeScore(item.answer, answer); // shape only, any stroke order (decision a2d1fb0)
      if (score !== null && score >= writeAcceptScore) return record(p, item, "correct", "", score, answer, day);
      active.run.pending.draft = answer;
      markUncertain(p);
      return "uncertain";
    }
  }
}

function record(
  p: Progress, item: Item, outcome: Outcome, answer: string, score: number | null, ink: Ink | undefined, day: number,
): AnswerResult {
  const run = p.trial!;
  run.responses[item.id] = { outcome, answer, score, ...(ink ? { ink } : {}), day };
  recordAnswer(p.learning, item, { outcome, hinted: false, retried: false }, day, p.srs);
  return advance(p, day);
}

/** Moves past the current occurrence and any index whose item is already answered; finishes a completed run. */
function advance(p: Progress, day: number): AnswerResult {
  const run = p.trial!;
  run.current++;
  while (run.current < run.order.length && run.responses[run.order[run.current]] !== undefined) run.current++;
  if (run.current >= run.order.length) {
    finishRun(p, day);
    return "finished";
  }
  run.pending = { ...emptyPending(), deferred: isDeferred(run, run.order[run.current]) };
  return "advanced";
}

/** Shows the uncertain card: the draft stays for the record, and answering is blocked until it is resolved. */
export function markUncertain(p: Progress): void {
  const active = activeTrialItem(p);
  if (active?.item.task === "write") active.run.pending.uncertain = true;
}

export function retryWriting(p: Progress): boolean {
  const active = activeTrialItem(p);
  if (active?.item.task !== "write") return false;
  const { pending } = active.run;
  if (!pending.uncertain || pending.tries >= maxWritingRetries) return false;
  pending.draft = [];
  pending.uncertain = false;
  pending.tries++;
  return true;
}

function canDefer(p: Progress): boolean {
  const active = activeTrialItem(p);
  return !!active && active.run.pending.uncertain && active.item.task === "write" && !isDeferred(active.run, active.item.id);
}

/** Moves the uncertain write item to the end of the run, once per item. Its earlier occurrence is never answered. */
export function deferItem(p: Progress): boolean {
  if (!canDefer(p)) return false;
  const run = p.trial!;
  run.order.push(run.order[run.current]);
  advance(p, run.startedOn); // never finishes: the appended occurrence is still unanswered
  return true;
}

/** Records `unclear` once neither a retry nor a deferral remains. */
export function giveUpUnclear(p: Progress, day: number): AnswerResult {
  const active = activeTrialItem(p);
  if (!active || active.item.task !== "write") return "ignored";
  const { pending } = active.run;
  if (!pending.uncertain || pending.tries < maxWritingRetries || canDefer(p)) return "ignored";
  return record(p, active.item, "unclear", "", shapeScore(active.item.answer, pending.draft), pending.draft, day);
}

const emptyTally = (): TaskTally => ({ correct: 0, total: 0, unclear: 0 });

export function passes(last: Record<Task, TaskTally>): boolean {
  const correct = tasks.reduce((sum, task) => sum + last[task].correct, 0);
  return correct >= 6 && last.read.correct >= 1 && last.write.correct >= 1 &&
    last.order.correct + last.count.correct >= 1;
}

/** Closes a fully answered trial-kind run: record, grant on a pass, next errand, lastRun. One mutation. */
export function finishRun(p: Progress, day: number): void {
  const run = p.trial;
  if (!run || run.kind !== "trial") return;
  const ids = [...new Set(run.order)];
  if (!ids.every((id) => run.responses[id] !== undefined)) return;

  const last = Object.fromEntries(tasks.map((task) => [task, emptyTally()])) as Record<Task, TaskTally>;
  for (const id of ids) {
    const tally = last[itemById(id)!.task];
    const { outcome } = run.responses[id]!;
    tally.total++;
    if (outcome === "correct") tally.correct++;
    if (outcome === "unclear") tally.unclear++;
  }
  const passed = passes(last);

  const previous = p.trials[trialId];
  const variantsSeen = { ...(previous?.variantsSeen ?? {}) };
  trialSlots.forEach((slot, i) => { variantsSeen[slot.id] = { ...variantsSeen[slot.id], [run.order[i]]: run.run }; });
  p.trials[trialId] = {
    runs: (previous?.runs ?? 0) + 1, lastFinishedOn: day, passedOn: passed ? day : (previous?.passedOn ?? null),
    last, variantsSeen, lastRun: { order: run.order, responses: run.responses },
  };
  if (passed) grantCollar(p, day, run.run);
  p.errand = suggest(p, run, passed, day);
  p.trial = null;
}

/** Grants the collar exactly once and opens chapter 9. Only `finishRun` on a passing trial-kind run calls it. */
export function grantCollar(p: Progress, day: number, run: number): void {
  if (p.badges[collarBadge]) return;
  p.badges[collarBadge] = { day, run };
  p.chapter = 9;
}

// ---------------------------------------------------------------- Suggestion and errand (design §4.3, §5.4, §5.5)

const taskPriority: readonly Task[] = ["write", "read", "order", "count"];
const domainOf = (task: Task): "write" | "read" | "move" => (task === "write" || task === "read" ? task : "move");
const slotIndex = (id: ItemId): number => trialSlots.findIndex((slot) => slot.variants.some((variant) => variant === id));

/** First `kun` reading, else first `on`, with okurigana in parentheses removed. */
function readingOf(kanji: Kanji10): string {
  const entry = ledger[kanji];
  return (entry.kun[0] ?? entry.on[0]).replace(/\(.*?\)/g, "");
}

/** The しゅくだい line for an errand; `{字}` becomes ruby because the kanji is not being assessed here. */
export function errandLine(errand: Pick<Errand, "kanji" | "task">, readingKnown: boolean): string {
  const template = errand.task === "write" ? (readingKnown ? suggestionLines.readThenWrite : suggestionLines.write)
    : suggestionLines[errand.task];
  return template.replaceAll("{字}", ruby(errand.kanji, readingOf(errand.kanji)));
}

const practiceItems = (): Item[] => Object.values(items).filter((item) => item.pool === "practice" && served(item));

/** All practice items for the kanji and task; else up to 2 for the task, walking 雨, 土, 水, then the bank's kanji. */
function errandItems(kanji: Kanji10, task: Task): ItemId[] {
  const pool = practiceItems().filter((item) => item.task === task);
  const same = pool.filter((item) => item.kanji === kanji);
  if (same.length > 0) return same.map((item) => item.id);
  const walk = [...new Set<Kanji10>(["雨", "土", "水", ...pool.map((item) => item.kanji)])];
  return walk.flatMap((k) => pool.filter((item) => item.kanji === k)).slice(0, 2).map((item) => item.id);
}

/** Picks the errand target for a finished run, or `null` for a pass with nothing missed. Reads `p`, never writes it. */
export function suggest(
  p: Progress, run: Pick<TrialRun, "order" | "responses">, passed: boolean, day: number,
): Errand | null {
  const ranked = (list: Item[]): Item[] => [...list].sort((a, b) =>
    taskPriority.indexOf(a.task) - taskPriority.indexOf(b.task) || slotIndex(a.id) - slotIndex(b.id));
  const all = [...new Set(run.order)].map((id) => itemById(id)).filter((item): item is Item => item !== undefined);
  const missed = all.filter((item) => {
    const outcome = run.responses[item.id]?.outcome;
    return outcome === "incorrect" || outcome === "unclear";
  });
  let target: Item | undefined = ranked(missed)[0];
  if (!target) {
    if (passed) return null;
    // Defensive: the domain floor failed. Take the first failing domain in task priority, its first item in slot order.
    const failing = taskPriority.find((task) => {
      const domain = all.filter((item) => domainOf(item.task) === domainOf(task));
      return domain.length > 0 && !domain.some((item) => run.responses[item.id]?.outcome === "correct");
    });
    target = failing && all.filter((item) => domainOf(item.task) === domainOf(failing))
      .sort((a, b) => slotIndex(a.id) - slotIndex(b.id))[0];
    if (!target) return null;
  }
  const { kanji, task } = target;
  const readingKnown = all.some((item) => item.task === "read" && item.kanji === kanji &&
    run.responses[item.id]?.outcome === "correct") || (p.learning.skills[`${kanji}:read`]?.unaided ?? 0) > 0;
  return {
    kanji, task, items: errandItems(kanji, task), line: errandLine({ kanji, task }, readingKnown),
    createdOn: day, done: false, brushLink: task === "order" && oneOf(brushCharacters, kanji),
  };
}

/** Starts the open errand as a practice run on the trial screen. Resuming a saved practice run is the caller's job. */
export function startErrand(p: Progress, day: number): boolean {
  const { errand } = p;
  if (!errand || errand.done || p.trial !== null) return false;
  p.trial = {
    kind: "practice", trial: trialId, run: 0, order: [...errand.items], current: 0, responses: {},
    pending: emptyPending(), restSeen: true, startedOn: day,
  };
  p.place = "trial";
  return true;
}

/** Marks the reading or writing hint as used on the current practice item; the trial never offers hints. */
export function useHint(p: Progress): void {
  if (p.trial?.kind === "practice") p.trial.pending.hinted = true;
}

function answerPractice(p: Progress, itemId: ItemId, answer: AnswerValue, day: number): AnswerResult {
  const run = p.trial!;
  const item = currentItem(p);
  if (!item || item.id !== itemId || run.responses[itemId] !== undefined) return "ignored";
  let correct: boolean;
  let text = "";
  let score: number | null = null;
  switch (item.task) {
    case "read":
      if (typeof answer !== "string") return "ignored";
      correct = item.accepted.includes(answer);
      text = answer;
      break;
    case "order":
    case "count":
      if (typeof answer !== "number") return "ignored";
      correct = answer === item.answer;
      text = String(answer);
      break;
    case "write":
      if (!isInk(answer) || !validInk(answer)) return "ignored";
      score = brushScore(item.answer, answer);
      correct = score !== null && score >= writeAcceptScore;
      break;
  }
  const { pending } = run;
  if (!correct && pending.tries === 0) {
    run.pending = { ...pending, tries: 1, tiles: [], choice: null, draft: [] };
    return "missed-once";
  }
  const outcome: Outcome = correct ? "correct" : "incorrect";
  run.responses[itemId] = { outcome, answer: text, score, day };
  recordAnswer(p.learning, item, { outcome, hinted: pending.hinted, retried: pending.tries > 0 || !correct }, day, p.srs);
  run.current++;
  if (run.current >= run.order.length) {
    if (p.errand) p.errand.done = true;
    p.trial = null;
    return "finished";
  }
  run.pending = emptyPending();
  return "advanced";
}
