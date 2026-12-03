import type { Garden } from "./garden";
import { mugiGreeting } from "./dialogue";
import { scheduleReview, skillIds } from "./reading";
import type { ReadingAttempt, ReadingEvidence, Review, Skill } from "./reading";
import { colors, reviewGroups, scenes } from "./scenes";
import type { PaintColor, ReviewSceneId, SceneId } from "./scenes";
import { brushCharacters, emptyBrush, readBrush, validBrush } from "./brush";
import type { BrushProgress } from "./brush";
import { discoveries } from "./street";
import type { Chapter, Street } from "./street";
import { migrateLearning, validLearning } from "./learning";
import type { LearningState } from "./learning";
import { itemById } from "./curriculum-items";
import type { ItemId } from "./curriculum-items";
import { answeredCount, trialId, validBadges, validErrand, validTrialRecords, validTrialState } from "./trial";
import type { BadgeId, Errand, TrialId, TrialRecord, TrialRun } from "./trial";
import { cardFromReview, emptySrs, validSrs } from "./scheduler";
import type { SrsState } from "./scheduler";
import { emptyRanks, minigames, validRanks } from "./ranks";
import type { MinigameId, Ranks } from "./ranks";
import {
  emptyInventory, emptyWallet, knownDecoration, knownSeed, knownTool, validGrantId, validGrants, validInventory, validWallet,
} from "./catalog";
import type { GrantId, Inventory, Wallet } from "./catalog";
import { validVisit } from "./visit";
import type { KanjiSkill } from "./curriculum";

export const saveKey = "kanji-no-sanpo:save";
export const playtestSaveKey = "kanji-no-sanpo:playtest-save";
export const places = ["garden", "park", "paint", "brush", "pond", "studio", "review", "trial"] as const;
export type Place = (typeof places)[number];

export interface Painting {
  door: PaintColor | null;
  flower: PaintColor | null;
  count: 1 | 2 | null;
}

/** Visits graded by one minigame on `day` (C16). */
export interface DailyCount { day: number; graded: number }

export interface Progress {
  version: 4;
  garden: Garden;
  place: Place;
  mapOpen: boolean;
  introSeen: boolean;
  chapter: Chapter;
  attempts: Partial<Record<SceneId, ReadingAttempt>>;
  evidence: Partial<Record<SceneId, ReadingEvidence>>;
  reviews: Partial<Record<Skill, Review>>;
  raincoat: { earned: boolean; wearing: boolean };
  paint: Painting;
  reviewPaint: Painting;
  mailbox: { body: PaintColor; flower: PaintColor | null };
  homeDoor: PaintColor | null;
  painterPreview: boolean;
  activeReview: ReviewSceneId | null;
  lastReviewDay: number | null;
  brush: BrushProgress;
  street: Street;
  studyGrade: 10;
  learning: LearningState;
  trial: TrialRun | null;
  trials: Partial<Record<TrialId, TrialRecord>>;
  badges: Partial<Record<BadgeId, { day: number; run: number }>>;
  errand: Errand | null;
  srs: SrsState;
  ranks: Ranks;
  /** Grant ID → day granted. */
  grants: Partial<Record<GrantId, number>>;
  wallet: Wallet;
  inventory: Inventory;
  /** Per-minigame count of visits graded today (C16); absent = no counts yet. Written only by `play.ts`. */
  daily?: Partial<Record<MinigameId, DailyCount>>;
}

type V4Field = "srs" | "ranks" | "grants" | "wallet" | "inventory" | "daily";
type V3Field = "studyGrade" | "learning" | "trial" | "trials" | "badges" | "errand";
/** The v3 save shape, before `upgradeToV4`: its brush may still hold the legacy `practice` ranks. */
export type ProgressV3 = Omit<Progress, "version" | V4Field> & { version: 3 };
/** The v2 save shape (also the v1 builder's output), before `upgradeToV3`. */
export type ProgressV2 = Omit<ProgressV3, "version" | V3Field> & { version: 2 };

export function newProgress(day = 0): Progress {
  return upgradeToV4(upgradeToV3(newV2()), day);
}

/** Adds the v3 fields; `learning` is rebuilt from scene evidence and brush ranks. Does not mutate `p`. */
export function upgradeToV3(p: ProgressV2): ProgressV3 {
  return {
    ...p, version: 3, studyGrade: 10, learning: migrateLearning(p), trial: null, trials: {}, badges: {}, errand: null,
  };
}

/**
 * Adds the v4 fields (design §5.11). Cards come from each scheduled review; a brush-practised kanji with no order
 * card gets one due on `day`. Desk ranks are copied to `ranks.shuji` (`brush.practice` stays, read only); rank
 * grants are not seeded. Does not mutate `p`.
 */
export function upgradeToV4(p: ProgressV3, day: number): Progress {
  const srs = emptySrs(day);
  for (const [skill, record] of Object.entries(p.learning.skills)) {
    if (record?.review) srs.cards[skill as KanjiSkill] = cardFromReview(record.review);
  }
  const practice = p.brush.practice ?? {};
  for (const c of brushCharacters) {
    if (practice[c] && !srs.cards[`${c}:order`]) {
      srs.cards[`${c}:order`] = { reps: 1, interval: 1, ease: 2.5, lapses: 0, due: day, lastDay: day - 1 };
    }
  }
  const grants: Progress["grants"] = {};
  if (p.raincoat.earned) grants["quest:park"] = day;
  if (p.badges["collar-10"]) grants["badge:collar-10"] = day;
  return {
    ...p, version: 4, brush: { ...p.brush, study: null }, srs, ranks: { ...emptyRanks(), shuji: structuredClone(practice) },
    grants, wallet: emptyWallet(day), inventory: emptyInventory(),
  };
}

function newV2(): ProgressV2 {
  return {
    version: 2,
    garden: { stage: "choose" },
    place: "garden",
    mapOpen: true,
    introSeen: false,
    chapter: 10,
    attempts: {},
    evidence: {},
    reviews: {},
    raincoat: { earned: false, wearing: false },
    paint: { door: null, flower: null, count: null },
    reviewPaint: { door: null, flower: null, count: null },
    mailbox: { body: "white", flower: null },
    homeDoor: null,
    painterPreview: false,
    activeReview: null,
    lastReviewDay: null,
    brush: emptyBrush(),
    street: { metMugi: false, greetingLine: null, discoveries: [] },
  };
}

export function markAttempt(progress: Progress, id: SceneId, observation: keyof ReadingAttempt): void {
  progress.attempts[id] = { hinted: false, retried: false, ...progress.attempts[id], [observation]: true };
}

export function finishScene(progress: Progress, id: SceneId, day: number): void {
  const scene = scenes[id];
  const attempt = progress.attempts[id] ?? { hinted: false, retried: false };
  progress.evidence[id] = { variant: scene.variant, day, ...attempt };
  for (const skill of scene.skills) {
    progress.reviews[skill] = scheduleReview(progress.reviews[skill], attempt, day);
  }
  delete progress.attempts[id];
}

export function nextReview(progress: Progress, day: number): ReviewSceneId | null {
  if (progress.activeReview) return progress.activeReview;
  if (progress.lastReviewDay === day) return null;

  let chosen: ReviewSceneId | null = null;
  let earliest = Infinity;
  let oldest = Infinity;
  for (const group of reviewGroups) {
    if (!progress.evidence[group.prerequisite]) continue;

    for (const id of group.variants) {
      const due = Math.min(...scenes[id].skills.map((skill) => progress.reviews[skill]?.due ?? Infinity));
      const lastSeen = progress.evidence[id]?.day ?? -Infinity;
      if (due <= day && (due < earliest || (due === earliest && lastSeen < oldest))) {
        chosen = id;
        earliest = due;
        oldest = lastSeen;
      }
    }
  }
  return chosen;
}

export function promoteGarden(progress: Progress, day: number): boolean {
  const { garden } = progress;
  if (garden.stage !== "planted" || day <= garden.plantedOn) return false;

  progress.garden = { stage: "sprout", seed: garden.seed };
  progress.place = "garden";
  return true;
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
const dayNumber = (value: unknown): value is number => Number.isSafeInteger(value);
const isColor = (value: unknown): value is PaintColor => colors.some((color) => color === value);
const optionalColor = (value: unknown) => value === null || isColor(value);
const validPainting = (value: unknown) => record(value) && optionalColor(value.door) &&
  optionalColor(value.flower) && (value.count === null || value.count === 1 || value.count === 2);
const validAttempt = (value: unknown) => record(value) &&
  typeof value.hinted === "boolean" && typeof value.retried === "boolean";

function validStreet(value: unknown): boolean {
  return record(value) && typeof value.metMugi === "boolean" && Array.isArray(value.discoveries) &&
    (value.greetingLine === undefined || value.greetingLine === null ||
      (!value.metMugi && dayNumber(value.greetingLine) && value.greetingLine >= 0 &&
        value.greetingLine < mugiGreeting.length)) &&
    value.discoveries.length <= discoveries.length &&
    new Set(value.discoveries).size === value.discoveries.length &&
    value.discoveries.every((item) => discoveries.some((id) => id === item));
}

function readGarden(value: unknown, plantedOn?: number): Garden {
  if (record(value)) {
    const { seed, stage } = value;
    if (stage === "choose") return { stage };
    if (seed === "flower" || seed === "komatsuna") {
      if (stage === "seeds" || stage === "covered") return { stage, seed };
      if (stage === "planted") {
        const day = plantedOn ?? value.plantedOn;
        if (dayNumber(day)) return { stage, seed, plantedOn: day };
      }
      if (plantedOn === undefined && (stage === "sprout" || stage === "delivered")) return { stage, seed };
    }
  }
  throw new Error("Unrecognized garden save");
}

function validProgress(value: Record<string, unknown>): boolean {
  const { place, mapOpen, introSeen, chapter, attempts, evidence, reviews, raincoat, paint, reviewPaint, mailbox,
    homeDoor, painterPreview, activeReview, lastReviewDay, brush, street } = value;
  return places.some((entry) => entry === place) &&
    (mapOpen === undefined || typeof mapOpen === "boolean") &&
    (introSeen === undefined || typeof introSeen === "boolean") &&
    (chapter === undefined || chapter === 10 || chapter === 9) &&
    record(attempts) && Object.entries(attempts).every(([key, attempt]) =>
      Object.hasOwn(scenes, key) && validAttempt(attempt)) &&
    record(evidence) && Object.entries(evidence).every(([key, item]) =>
      Object.hasOwn(scenes, key) && record(item) && item.variant === scenes[key as SceneId].variant &&
      dayNumber(item.day) && validAttempt(item)) &&
    record(reviews) && Object.entries(reviews).every(([skill, review]) =>
      skillIds.some((entry) => entry === skill) && record(review) && dayNumber(review.lastDay) &&
      dayNumber(review.due) && dayNumber(review.streak) && review.streak >= 0 && review.streak <= 3) &&
    record(raincoat) && typeof raincoat.earned === "boolean" && typeof raincoat.wearing === "boolean" &&
    validPainting(paint) && validPainting(reviewPaint) &&
    record(mailbox) && isColor(mailbox.body) && optionalColor(mailbox.flower) &&
    (homeDoor === undefined || optionalColor(homeDoor)) &&
    (painterPreview === undefined || typeof painterPreview === "boolean") &&
    (street === undefined || validStreet(street)) &&
    (activeReview === null || reviewGroups.some(({ variants }) => variants.some((entry) => entry === activeReview))) &&
    (lastReviewDay === null || dayNumber(lastReviewDay)) && validBrush(brush);
}

// Optional v2 fields get their defaults; the v3 fields pass through untouched.
function normalize(saved: Record<string, unknown>): Record<string, unknown> {
  const garden = readGarden(saved.garden);
  const street = saved.street as Street | undefined;
  return {
    painterPreview: false, chapter: 10, homeDoor: null, introSeen: true, mapOpen: saved.place !== "brush", ...saved, garden,
    brush: readBrush(saved.brush as BrushProgress),
    street: {
      metMugi: street?.metMugi ?? (garden.stage !== "choose"), greetingLine: street?.greetingLine ?? null,
      discoveries: street?.discoveries ?? [],
    },
  };
}

function validV3(saved: Record<string, unknown>): boolean {
  return validProgress(saved) && saved.studyGrade === 10 && validLearning(saved.learning) &&
    validTrialState(saved.trial) && validTrialRecords(saved.trials) && validBadges(saved.badges) &&
    validErrand(saved.errand);
}

function validV4(saved: Record<string, unknown>): boolean {
  return validV3(saved) && validSrs(saved.srs) && validRanks(saved.ranks) && validGrants(saved.grants) &&
    validWallet(saved.wallet) && validInventory(saved.inventory) && record(saved.brush) && validVisit(saved.brush.study);
}

const knownItem = (id: string): boolean => itemById(id) !== undefined;

/**
 * Drops item IDs the current bank no longer has (design §4.4). Finished `trials` records are kept as they are.
 * Returns true when an active run had to be discarded.
 */
function sanitize(progress: Progress): boolean {
  progress.learning.items = Object.fromEntries(
    Object.entries(progress.learning.items).filter(([id]) => knownItem(id)),
  ) as LearningState["items"];
  if (progress.errand) {
    const items = progress.errand.items.filter(knownItem) as ItemId[];
    progress.errand = items.length > 0 ? { ...progress.errand, items } : null;
  }
  const trialReset = progress.trial !== null && !progress.trial.order.every(knownItem);
  if (trialReset) progress.trial = null;
  progress.grants = Object.fromEntries(Object.entries(progress.grants).filter(([id]) => validGrantId(id)));
  const { seeds, tools, decorations } = progress.inventory;
  progress.inventory = {
    seeds: Object.fromEntries(Object.entries(seeds).filter(([id]) => knownSeed(id))),
    tools: tools.filter(knownTool),
    decorations: decorations.filter(knownDecoration),
  };
  sanitizeDaily(progress);
  return trialReset;
}

const validCount = (value: unknown): boolean => record(value) && Number.isSafeInteger(value.day) &&
  Number.isSafeInteger(value.graded) && (value.graded as number) >= 0;

/** Keeps only valid counts for known minigames; an invalid `daily` never makes the save unreadable (C16). */
function sanitizeDaily(progress: Progress): void {
  if (!("daily" in progress)) return;
  const daily: unknown = progress.daily;
  if (!record(daily)) {
    delete progress.daily;
    return;
  }
  progress.daily = Object.fromEntries(Object.entries(daily).filter(([game, count]) =>
    (minigames as readonly string[]).includes(game) && validCount(count))) as Progress["daily"];
}

/**
 * Reads any v1–v4 save as v4 without writing to storage; `day` dates the v4 migration. Throws on an unreadable or
 * invalid save.
 */
export function readSave(storage: Storage, key: string, day: number): { progress: Progress; trialReset: boolean } {
  const raw = storage.getItem(key);
  if (raw === null) return { progress: newProgress(day), trialReset: false };

  const saved: unknown = JSON.parse(raw);
  if (record(saved)) {
    if (saved.version === 1) {
      // The opening demo kept no planting date. A planted legacy garden can resume at the return visit.
      const progress = newV2();
      progress.garden = readGarden(saved, day - 1);
      progress.introSeen = true;
      progress.street.metMugi = progress.garden.stage !== "choose";
      return { progress: upgradeToV4(upgradeToV3(progress), day), trialReset: false };
    }
    if (saved.version === 2 && validProgress(saved)) {
      return { progress: upgradeToV4(upgradeToV3(normalize(saved) as unknown as ProgressV2), day), trialReset: false };
    }
    if (saved.version === 3 && validV3(saved)) {
      const progress = upgradeToV4(normalize(saved) as unknown as ProgressV3, day);
      return { progress, trialReset: sanitize(progress) };
    }
    if (saved.version === 4 && validV4(saved)) {
      const progress = normalize(saved) as unknown as Progress;
      return { progress, trialReset: sanitize(progress) };
    }
  }
  throw new Error("Unrecognized walk save");
}

export function readProgress(storage: Storage, key: string, day: number): Progress {
  return readSave(storage, key, day).progress;
}

export function writeProgress(storage: Storage, key: string, progress: Progress): void {
  storage.setItem(key, JSON.stringify(progress));
}

/**
 * True when writing `next` would lose progress that `stored` already holds: a grant, more どんぐり earned or spent,
 * more committed card grades (step 02, checked first), a badge, a later chapter, a finished
 * trial run, an active trial run this tab is not in, more answered items in the same active run, or more errand
 * practice work (`errandBehind`). A stale second tab must adopt `stored` instead.
 */
export function isBehind(next: Progress, stored: Progress): boolean {
  if (Object.keys(stored.grants).some((id) => !(id in next.grants))) return true;
  if (stored.wallet.earned > next.wallet.earned) return true;
  if (stored.wallet.spent > next.wallet.spent) return true;
  if (stored.srs.done > next.srs.done) return true;
  if (Object.keys(stored.badges).some((badge) => !(badge in next.badges))) return true;
  if (stored.chapter < next.chapter) return true;
  const runs = (p: Progress) => p.trials[trialId]?.runs ?? 0;
  if (runs(stored) !== runs(next)) return runs(stored) > runs(next);
  // Equal finished counts: a stored trial-kind run is ahead unless this tab is in that same run. A trial-kind run
  // only closes through finishRun, which raises `runs`, so one tab never drops its own run at an equal count.
  if (stored.trial?.kind !== "trial") return errandBehind(next, stored);
  if (next.trial?.kind !== "trial" || next.trial.run !== stored.trial.run) return true;
  return answeredCount(stored.trial) > answeredCount(next.trial);
}

const sameErrand = (a: Errand | null, b: Errand): boolean =>
  !!a && a.createdOn === b.createdOn && a.kanji === b.kanji && a.task === b.task;

/** How far the open errand has got: unstarted 0, in practice 1 + answers, done after every practice answer. */
function errandStage(p: Progress): number {
  if (p.errand?.done) return Infinity;
  return p.trial?.kind === "practice" ? 1 + answeredCount(p.trial) : 0;
}

/**
 * Practice runs at an equal finished-run count (step 10 review N1). Finishing a practice run clears `trial` without
 * raising `runs`, so the errand itself carries the order: unstarted → practising (more answers is further) → done.
 * Only `startRun` drops an errand at an equal count; that tab is behind only when it lacks a learning record the
 * stored errand's practice wrote (trial runs never touch practice items, so this tab cannot have newer ones).
 */
function errandBehind(next: Progress, stored: Progress): boolean {
  const errand = stored.errand;
  if (!errand) return false;
  if (sameErrand(next.errand, errand)) return errandStage(stored) > errandStage(next);
  return errand.items.some((id) => {
    const mine = next.learning.items[id];
    const theirs = stored.learning.items[id];
    return !!theirs && (mine?.day !== theirs.day || mine.outcome !== theirs.outcome || mine.hinted !== theirs.hinted);
  });
}

/**
 * Re-reads storage before saving (step 06 review N3). Writes `progress` and returns null, unless the stored save is
 * further along (`isBehind`): then nothing is written and the stored progress is returned for the caller to adopt.
 * An unreadable stored save is overwritten (it was backed up when loaded). Throws when the write itself fails.
 */
export function saveUnlessBehind(storage: Storage, key: string, progress: Progress, day: number): Progress | null {
  let stored: Progress | null = null;
  try {
    stored = storage.getItem(key) === null ? null : readSave(storage, key, day).progress;
  } catch {
    stored = null;
  }
  if (stored && isBehind(progress, stored)) return stored;
  writeProgress(storage, key, progress);
  return null;
}

export const unreadableSuffix = ":unreadable";

// Keep the first unreadable save so a later persist() cannot destroy the only copy.
export function backupUnreadableSave(storage: Storage, key: string): void {
  try {
    const raw = storage.getItem(key);
    if (raw === null || storage.getItem(key + unreadableSuffix) !== null) return;
    storage.setItem(key + unreadableSuffix, raw);
  } catch {
    // A blocked or full storage must not hide the unreadable-save message.
  }
}
