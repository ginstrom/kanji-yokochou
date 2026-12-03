import { kanji10, tasks } from "./curriculum";
import type { Kanji10, KanjiSkill, Task } from "./curriculum";
import type { LearningState, Outcome } from "./learning";
import type { Review } from "./reading";

// Shared spaced-repetition scheduler (design §5.2): one card per `kanji:task`, SM-2-lite on day granularity.
// Pure: no DOM, no saves, no wall clock. Callers persist the state they pass in.

export type Grade = "again" | "hard" | "good" | "easy";
export interface Card { due: number; interval: number; ease: number; reps: number; lapses: number; lastDay: number | null }
export interface SrsState {
  cards: Partial<Record<KanjiSkill, Card>>;
  intro: { day: number; kanji: Kanji10[] };   // kanji introduced on `day` (the daily-new counter)
  done: number;                                // monotonic count of committed grades (two-tab check)
}
export const newPerDay = 5; export const relearnAfter = 3; export const maxInterval = 180;
export const startEase = 2.5; export const minEase = 1.3; export const maxEase = 2.8;

export function emptySrs(day: number): SrsState {
  return { cards: {}, intro: { day, kanji: [] }, done: 0 };
}

const clampEase = (ease: number): number => Math.round(Math.min(maxEase, Math.max(minEase, ease)) * 100) / 100;
const capInterval = (interval: number): number => Math.min(maxInterval, interval);

export function gradeCard(card: Card | undefined, grade: Grade, day: number, opts: { inSession: boolean }): Card {
  const prev: Card = card ?? { due: day, interval: 0, ease: startEase, reps: 0, lapses: 0, lastDay: null };

  if (grade === "again") {
    const lapsed = prev.reps >= 1;
    return {
      due: opts.inSession ? day : day + 1,
      interval: 0,
      ease: lapsed ? clampEase(prev.ease - 0.2) : prev.ease,
      reps: 0,
      lapses: lapsed ? prev.lapses + 1 : prev.lapses,
      lastDay: day,
    };
  }

  // Intervals use the ease from before this grade's own ease change.
  let interval: number;
  let ease = prev.ease;
  if (prev.reps === 0) {
    interval = grade === "easy" ? 3 : 1;
  } else if (grade === "hard") {
    interval = Math.ceil(prev.interval * 1.2);
    ease = clampEase(prev.ease - 0.15);
  } else if (grade === "good") {
    interval = Math.max(prev.interval + 1, Math.round(prev.interval * prev.ease));
  } else {
    interval = Math.round(prev.interval * prev.ease * 1.3);
    ease = clampEase(prev.ease + 0.15);
  }
  interval = capInterval(Math.max(1, interval));
  const due = day + interval;

  // Same-day guard: a card already graded today and scheduled past today is not lengthened (or its reps
  // and ease changed) by another non-again grade; the due date may only move earlier. A card that is due
  // today again (an in-session relearn after `again`) is graded normally so it can leave today.
  if (card && card.lastDay === day && card.due > day) {
    return due < card.due ? { ...card, due, interval } : { ...card };
  }

  return { due, interval, ease, reps: prev.reps + 1, lapses: prev.lapses, lastDay: day };
}

export function practiceGrade(result: { outcome: Outcome; hinted: boolean; retried: boolean }): Grade | null {
  if (result.outcome === "unclear") return null;
  if (result.outcome === "incorrect") return "again";
  return !result.hinted && !result.retried ? "good" : "hard";
}

const streakIntervals = [1, 1, 3, 7];

export function cardFromReview(review: Review): Card {
  return {
    due: review.due,
    interval: streakIntervals[review.streak] ?? 7,
    ease: startEase,
    reps: review.streak,
    lapses: 0,
    lastDay: review.lastDay,
  };
}

export interface QueueFilter { tasks: readonly Task[]; playable: (kanji: Kanji10, task: Task) => boolean }
/** One session's in-memory queue state. `skipped`: skills closed with no grade, in skip order (step 05 review B2). */
export interface QueueSession {
  shown: KanjiSkill[]; relearn: { skill: KanjiSkill; after: number }[]; count: number; skipped: KanjiSkill[];
}

export function emptySession(): QueueSession {
  return { shown: [], relearn: [], count: 0, skipped: [] };
}

export function noteShown(session: QueueSession, skill: KanjiSkill, grade: Grade | null): void {
  session.count++;
  session.shown.push(skill);
  for (const entry of session.relearn) entry.after = Math.max(0, entry.after - 1);
  session.relearn = session.relearn.filter((entry) => entry.skill !== skill);
  if (grade === "again") session.relearn.push({ skill, after: relearnAfter });
  session.skipped = session.skipped.filter((entry) => entry !== skill);
  if (grade === null) session.skipped.push(skill);
}

export type CardSource = "queue" | "new" | "focus";

type QueueState = { srs: SrsState; learning: LearningState };

const splitSkill = (skill: KanjiSkill): [Kanji10, Task] => skill.split(":") as [Kanji10, Task];
const ledgerIndex = (k: Kanji10): number => kanji10.indexOf(k);
const taskRank = (t: Task): number => (t === "order" ? 0 : t === "write" ? 1 : 2 + tasks.indexOf(t));
const playable = (filter: QueueFilter, k: Kanji10, t: Task): boolean => filter.tasks.includes(t) && filter.playable(k, t);

/** Cards due today that the filter can play, in queue order (earliest due, order before write, ledger order). */
function dueSkills(srs: SrsState, day: number, filter: QueueFilter): KanjiSkill[] {
  const due: { skill: KanjiSkill; card: Card; kanji: Kanji10; task: Task }[] = [];
  for (const [skill, card] of Object.entries(srs.cards) as [KanjiSkill, Card][]) {
    const [kanji, task] = splitSkill(skill);
    if (card.due <= day && playable(filter, kanji, task)) due.push({ skill, card, kanji, task });
  }
  due.sort((a, b) => a.card.due - b.card.due || taskRank(a.task) - taskRank(b.task) || ledgerIndex(a.kanji) - ledgerIndex(b.kanji));
  return due.map((d) => d.skill);
}

/** `write` skills without a card whose `order` card was graded (reps ≥ 1) before today, in ledger order. */
function eligibleWrites(srs: SrsState, day: number, filter: QueueFilter): KanjiSkill[] {
  return kanji10.filter((k) => {
    const order = srs.cards[`${k}:order`];
    return !srs.cards[`${k}:write`] && playable(filter, k, "write") &&
      order !== undefined && order.reps >= 1 && order.lastDay !== null && order.lastDay < day;
  }).map((k) => `${k}:write` as const);
}

const introducedToday = (srs: SrsState, day: number): readonly Kanji10[] => (srs.intro.day === day ? srs.intro.kanji : []);

/** Kanji that could be introduced today, in introduction order (ignores the daily allowance). */
function newKanji(state: QueueState, day: number, filter: QueueFilter): Kanji10[] {
  const { srs, learning } = state;
  const today = introducedToday(srs, day);
  const candidates = kanji10.filter((k) =>
    playable(filter, k, "order") && !today.includes(k) && !filter.tasks.some((t) => srs.cards[`${k}:${t}`]));
  // Cards only: a kanji counts as studied once a visit for it is graded (introduction happens at commit).
  const neverStudied = Object.keys(srs.cards).length === 0;
  const firstSeen = (k: Kanji10): number | null => learning.skills[`${k}:read`]?.firstSeen ?? null;
  const rank = (k: Kanji10): [number, number, number] => {
    if (neverStudied && k === "雨") return [0, 0, 0];
    const seen = firstSeen(k);
    return seen === null ? [2, 0, ledgerIndex(k)] : [1, seen, ledgerIndex(k)];
  };
  return candidates.sort((a, b) => {
    const [ra, rb] = [rank(a), rank(b)];
    return ra[0] - rb[0] || ra[1] - rb[1] || ra[2] - rb[2];
  });
}

export function nextCard(state: QueueState, day: number, filter: QueueFilter,
  session: QueueSession): { skill: KanjiSkill; source: "queue" | "new" } | null {
  const relearn = session.relearn.filter((entry) => playable(filter, ...splitSkill(entry.skill)));
  const ready = relearn.find((entry) => entry.after <= 0);
  if (ready) return { skill: ready.skill, source: "queue" };

  const held = new Set<KanjiSkill>([...session.shown, ...session.relearn.map((entry) => entry.skill)]);
  const queued = [...dueSkills(state.srs, day, filter), ...eligibleWrites(state.srs, day, filter)]
    .find((skill) => !held.has(skill));
  if (queued) return { skill: queued, source: "queue" };

  if (newAllowance(state.srs, day) > 0) {
    const fresh = newKanji(state, day, filter).find((k) => !held.has(`${k}:order`));
    if (fresh) return { skill: `${fresh}:order`, source: "new" };
  }

  // "Or next, if fewer remain": nothing else to show, so the earliest relearn card comes back now.
  if (relearn[0]) return { skill: relearn[0].skill, source: "queue" };

  // Then the cards skipped this session, in skip order, while they are still due or still allowed as new.
  const open = new Set<KanjiSkill>([...dueSkills(state.srs, day, filter), ...eligibleWrites(state.srs, day, filter)]);
  const fresh = newAllowance(state.srs, day) > 0
    ? new Set<KanjiSkill>(newKanji(state, day, filter).map((k) => `${k}:order` as const)) : new Set<KanjiSkill>();
  const skip = session.skipped.find((skill) => open.has(skill) || fresh.has(skill));
  if (!skip) return null;
  return { skill: skip, source: open.has(skip) ? "queue" : "new" };
}

export function introduce(srs: SrsState, kanji: Kanji10, day: number): void {
  if (srs.intro.day !== day) srs.intro = { day, kanji: [] };
  if (!srs.intro.kanji.includes(kanji)) srs.intro.kanji.push(kanji);
}

export function newAllowance(srs: SrsState, day: number): number {
  return Math.max(0, newPerDay - introducedToday(srs, day).length);
}

export function remainingToday(state: QueueState, day: number, filter: QueueFilter): { due: number; fresh: number } {
  const due = dueSkills(state.srs, day, filter).length + eligibleWrites(state.srs, day, filter).length;
  const fresh = Math.min(newAllowance(state.srs, day), newKanji(state, day, filter).length);
  return { due, fresh };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const safeInt = (v: unknown): v is number => Number.isSafeInteger(v);
const count = (v: unknown): boolean => safeInt(v) && v >= 0;
const knownKanji = (k: unknown): k is Kanji10 => (kanji10 as readonly unknown[]).includes(k);
const knownSkill = (key: string): boolean => {
  const [kanji, task, ...rest] = key.split(":");
  return rest.length === 0 && knownKanji(kanji) && (tasks as readonly string[]).includes(task);
};

function validCard(v: unknown): boolean {
  return isRecord(v) && safeInt(v.due) && count(v.interval) && (v.interval as number) <= maxInterval &&
    typeof v.ease === "number" && Number.isFinite(v.ease) && v.ease >= minEase && v.ease <= maxEase &&
    count(v.reps) && count(v.lapses) && (v.lastDay === null || safeInt(v.lastDay));
}

export function validSrs(value: unknown): boolean {
  if (!isRecord(value) || !isRecord(value.cards) || !isRecord(value.intro)) return false;
  const { intro } = value;
  return Object.entries(value.cards).every(([key, card]) => knownSkill(key) && validCard(card)) &&
    safeInt(intro.day) && Array.isArray(intro.kanji) && intro.kanji.every(knownKanji) &&
    new Set(intro.kanji).size === intro.kanji.length && count(value.done);
}
