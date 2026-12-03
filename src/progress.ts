import { growGarden, newGarden, validGarden } from "./garden";
import type { Garden, Plot, Seed } from "./garden";
import { mugiGreeting } from "./dialogue";
import { scheduleReview, skillIds } from "./reading";
import type { ReadingAttempt, ReadingEvidence, Review, Skill } from "./reading";
import { colors, reviewGroups, scenes } from "./scenes";
import type { PaintColor, ReviewSceneId, SceneId } from "./scenes";
import { handCharacters, emptyBrush, readBrush, validBrush } from "./brush";
import type { BrushProgress, LegacyBrush } from "./brush";
import { discoveries } from "./street";
import type { Chapter, Street } from "./street";
import { migrateLearning, validLearning } from "./learning";
import type { LearningState, LegacyLearningState } from "./learning";
import { itemById } from "./curriculum-items";
import type { ItemId } from "./curriculum-items";
import { answeredCount, trialId, validBadges, validErrand, validTrialRecords, validTrialState } from "./trial";
import type { BadgeId, Errand, TrialId, TrialRecord, TrialRun } from "./trial";
import { cardFromReview, emptySrs, validSrs } from "./scheduler";
import type { SrsState } from "./scheduler";
import { emptyRanks, minigames, validRanks } from "./ranks";
import type { MinigameId, Ranks } from "./ranks";
import {
  emptyWallet, frontSpots, knownDecoration, knownSeed, knownTool, knownToy, validGrantId, validGrants, validInventory,
  validMemories, validToys, validWallet,
} from "./catalog";
import type { DecorationId, FrontSpot, GrantId, Inventory, Memory, Wallet } from "./catalog";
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

/** Where decorations stand (placed in step 23): garden cells 0–11 and the front spots. */
export interface Placements {
  garden: Partial<Record<number, DecorationId>>;
  front: Partial<Record<FrontSpot, DecorationId>>;
}

export interface Progress {
  version: 6;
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
  placements: Placements;
  /** `backPay`: the day a back-pay grant was last shown (step 20); null until then. */
  notes: { backPay: number | null; backPayIds?: GrantId[] };
  /** Toys played (step 23b, v6), oldest first. Only ever grows; written only by `rewards.ts` `useToy`. */
  memories: Memory[];
  /** The stable per-save seed of the daily おたのしみ ぶくろ (step 23b, v6): an unsigned 32-bit integer, never changed. */
  grabSeed: number;
}

/** The v1–v4 one-plot garden. v1/v2 readers still build it; only `upgradeToV5` maps it to the v5 Garden. */
export type LegacyGarden =
  | { stage: "choose" }
  | { stage: "seeds" | "covered"; seed: "flower" | "komatsuna" }
  | { stage: "planted"; seed: "flower" | "komatsuna"; plantedOn: number }
  | { stage: "sprout" | "delivered"; seed: "flower" | "komatsuna" };

type V6Field = "memories" | "grabSeed";
type V5Field = "placements" | "notes";
type V4Field = "srs" | "ranks" | "grants" | "wallet" | "inventory" | "daily";
type V3Field = "studyGrade" | "learning" | "trial" | "trials" | "badges" | "errand";
/** The v5 save shape, before `upgradeToV6`: no toys, memories or pick seed. */
export type ProgressV5 = Omit<Progress, "version" | "inventory" | V6Field> & { version: 5; inventory: Omit<Inventory, "toys"> };
/** The v4 save shape, before `upgradeToV5`: the legacy garden, brush `practice` and `SkillRecord.review`. */
export type ProgressV4 = Omit<ProgressV5, "version" | "garden" | "brush" | "learning" | V5Field> & {
  version: 4; garden: LegacyGarden; brush: LegacyBrush; learning: LegacyLearningState;
};
/** The v3 save shape, before `upgradeToV4`: its brush may still hold the legacy `practice` ranks. */
export type ProgressV3 = Omit<ProgressV4, "version" | V4Field> & { version: 3 };
/** The v2 save shape (also the v1 builder's output), before `upgradeToV3`. */
export type ProgressV2 = Omit<ProgressV3, "version" | V3Field> & { version: 2 };

/**
 * A fresh save. `seed` is the おたのしみ ぶくろ seed (step 23b); the page passes a random one for a new player, and the
 * default (from the day) keeps tests deterministic.
 */
export function newProgress(day = 0, seed = seedFrom(`new:${day}`)): Progress {
  return upgradeToV6(upgradeToV5(upgradeToV4(upgradeToV3(newV2()), day), day), seed);
}

/** A 32-bit FNV-1a hash of `text`: the pick seed of a migrated save is the hash of the save text it was read from. */
export function seedFrom(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** A random pick seed for a brand-new player (step 23b). */
export function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0];
}

/**
 * Adds the v6 fields (step 23b): no toys, no memories and the pick `seed`. Every v5 field is kept as it is. Does not
 * mutate `p`.
 */
export function upgradeToV6(p: ProgressV5, seed: number): Progress {
  const copy = structuredClone(p);
  return { ...copy, version: 6, inventory: { ...copy.inventory, toys: {} }, memories: [], grabSeed: seed >>> 0 };
}

/** Adds the v3 fields; `learning` is rebuilt from scene evidence and brush ranks. Does not mutate `p`. */
export function upgradeToV3(p: ProgressV2): ProgressV3 {
  return {
    ...p, version: 3, studyGrade: 10, learning: migrateLearning(p), trial: null, trials: {}, badges: {}, errand: null,
  };
}

/**
 * Adds the v4 fields (design §5.11). Cards come from each scheduled review; a brush-practised kanji with no order
 * card gets one due on `day`. Desk ranks are copied to `ranks.shuji` (`brush.practice` stays until `upgradeToV5` drops it); rank
 * grants are not seeded. Does not mutate `p`.
 */
export function upgradeToV4(p: ProgressV3, day: number): ProgressV4 {
  const srs = emptySrs(day);
  for (const [skill, record] of Object.entries(p.learning.skills)) {
    if (record?.review) srs.cards[skill as KanjiSkill] = cardFromReview(record.review);
  }
  const practice = p.brush.practice ?? {};
  for (const c of handCharacters) {
    if (practice[c] && !srs.cards[`${c}:order`]) {
      srs.cards[`${c}:order`] = { reps: 1, interval: 1, ease: 2.5, lapses: 0, due: day, lastDay: day - 1 };
    }
  }
  const grants: Progress["grants"] = {};
  if (p.raincoat.earned) grants["quest:park"] = day;
  if (p.badges["collar-10"]) grants["badge:collar-10"] = day;
  return {
    ...p, version: 4, brush: { ...p.brush, study: null }, srs, ranks: { ...emptyRanks(), shuji: structuredClone(practice) },
    grants, wallet: emptyWallet(day), inventory: { seeds: {}, tools: [], decorations: [] },
  };
}

/** Migrated saves put the opening plant in cell 8 (design A8). */
const migratedCell = 8;
const otherPacket = (seed: Seed): Seed => (seed === "flower" ? "komatsuna" : "flower");

/** The design §5.11 table: the old one-plot garden as the v5 opening plus its plot in cell 8. */
function gardenFromLegacy(old: LegacyGarden, day: number): Garden {
  if (old.stage === "choose") return newGarden();
  const plot = (over: Partial<Plot>): Plot => ({
    cell: migratedCell, stage: "growing", seed: old.seed, plantedOn: null, wateredOn: null, grewOn: null, growth: 0, ...over,
  });
  const base = { openingSeed: old.seed, openingCell: migratedCell, plantedOn: null, sown: 1, harvested: 0 };
  switch (old.stage) {
    case "seeds":
    case "covered":
      return { ...base, opening: "planting", plots: [plot({ stage: old.stage === "seeds" ? "seeded" : "covered" })] };
    case "planted": {
      const on = old.plantedOn;
      return { ...base, opening: "planted", plantedOn: on, plots: [plot({ plantedOn: on, wateredOn: on, grewOn: on })] };
    }
    default:
      // No planting date was kept past `planted`; the plant is one day older than its last growth (め on load day).
      return { ...base, opening: old.stage, plots: [plot({ plantedOn: day - 1, grewOn: day, growth: 1 })] };
  }
}

/**
 * Maps the garden (design §5.11), adds `placements` and `notes`, and drops `brush.practice` and every
 * `SkillRecord.review`. A save past `choose` records `story:first-packets` and gets the other packet ×1.
 * `quest:sprout` and `quest:paint` are not seeded (slice 4 back-pays them). Does not mutate `p`.
 */
export function upgradeToV5(p: ProgressV4, day: number): ProgressV5 {
  const copy = structuredClone(p);
  const { practice: _practice, ...brush } = copy.brush;
  const skills = Object.fromEntries(Object.entries(copy.learning.skills).map(([key, record]) => {
    const { review: _review, ...rest } = record!;
    return [key, rest];
  })) as LearningState["skills"];
  const garden = gardenFromLegacy(copy.garden, day);
  const progress: ProgressV5 = {
    ...copy, version: 5, garden, brush, learning: { ...copy.learning, skills },
    placements: { garden: {}, front: {} }, notes: { backPay: null },
  };
  if (garden.openingSeed !== null && progress.grants["story:first-packets"] === undefined) {
    progress.grants["story:first-packets"] = day;
    const other = otherPacket(garden.openingSeed);
    progress.inventory.seeds[other] = (progress.inventory.seeds[other] ?? 0) + 1;
  }
  return progress;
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

/** The opening plant shows its sprout on a later day: `planted` → `sprout`, and it grows to め in the same pass. */
export function promoteGarden(progress: Progress, day: number): boolean {
  const { garden } = progress;
  if (garden.opening !== "planted" || garden.plantedOn === null || day <= garden.plantedOn) return false;

  progress.garden = { ...garden, opening: "sprout" };
  progress.garden = growGarden(progress, day).garden;
  progress.place = "garden";
  return true;
}

/**
 * Everything a visit day does to the garden (step 18): the opening promotion, then growth with the rain rule
 * (`growGarden`). `cells` are the plots that gained a stage; the caller persists once when `changed`.
 */
export function growOnVisit(progress: Progress, day: number): { changed: boolean; promoted: boolean; cells: number[] } {
  const before = new Map(progress.garden.plots.map((plot) => [plot.cell, plot.growth]));
  const promoted = promoteGarden(progress, day);
  const grown = growGarden(progress, day);
  progress.garden = grown.garden;
  const cells = progress.garden.plots.filter((plot) => plot.growth > (before.get(plot.cell) ?? plot.growth)).map((plot) => plot.cell);
  return { changed: promoted || cells.length > 0, promoted, cells };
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

function readGarden(value: unknown, plantedOn?: number): LegacyGarden {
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

/** The v2 fields. `legacy` (v1–v4) lets the brush keep its old `practice` ranks. */
function validProgress(value: Record<string, unknown>, legacy = true): boolean {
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
    (lastReviewDay === null || dayNumber(lastReviewDay)) && validBrush(brush, legacy);
}

// Optional v2 fields get their defaults; the v3 fields pass through untouched.
function normalize(saved: Record<string, unknown>): Record<string, unknown> {
  const garden = readGarden(saved.garden);
  const street = saved.street as Street | undefined;
  return {
    painterPreview: false, chapter: 10, homeDoor: null, introSeen: true, mapOpen: saved.place !== "brush", ...saved, garden,
    brush: readBrush(saved.brush as LegacyBrush),
    street: {
      metMugi: street?.metMugi ?? (garden.stage !== "choose"), greetingLine: street?.greetingLine ?? null,
      discoveries: street?.discoveries ?? [],
    },
  };
}

function validV3(saved: Record<string, unknown>, legacy = true): boolean {
  return validProgress(saved, legacy) && saved.studyGrade === 10 && validLearning(saved.learning, legacy) &&
    validTrialState(saved.trial) && validTrialRecords(saved.trials) && validBadges(saved.badges) &&
    validErrand(saved.errand);
}

function validV4(saved: Record<string, unknown>, legacy = true): boolean {
  return validV3(saved, legacy) && validSrs(saved.srs) && validRanks(saved.ranks) && validGrants(saved.grants) &&
    validWallet(saved.wallet) && validInventory(saved.inventory) && record(saved.brush) && validVisit(saved.brush.study);
}

const placedIds = (value: Record<string, unknown>): unknown[] => [
  ...Object.values(record(value.garden) ? value.garden : {}), ...Object.values(record(value.front) ? value.front : {}),
];

/**
 * Placement shape only: garden keys are cells 0–11, front keys are spots, values are strings. The invariant (a decoration
 * owned, in one place, never on a plot) is kept by `sanitize` dropping the extras, not by rejecting the save (step 23).
 */
function validPlacements(value: unknown): boolean {
  if (!record(value) || !record(value.garden) || !record(value.front)) return false;
  const cellsOk = Object.keys(value.garden).every((key) => {
    const cell = Number(key);
    return String(cell) === key && Number.isInteger(cell) && cell >= 0 && cell < 12;
  });
  const spotsOk = Object.keys(value.front).every((key) => (frontSpots as readonly string[]).includes(key));
  return cellsOk && spotsOk && placedIds(value).every((id) => typeof id === "string");
}

const validNotes = (value: unknown): boolean => record(value) && (value.backPay === null || dayNumber(value.backPay)) &&
  (value.backPayIds === undefined || (Array.isArray(value.backPayIds) && value.backPayIds.every((id) => typeof id === "string")));

function validV5(saved: Record<string, unknown>): boolean {
  return validV4(saved, false) && validGarden(saved.garden) && validPlacements(saved.placements) &&
    validNotes(saved.notes);
}

const validSeed = (value: unknown): boolean => Number.isSafeInteger(value) && (value as number) >= 0 && (value as number) <= 0xffffffff;

/** v6 (step 23b): v5 plus toy counts, memories and the pick seed. */
function validV6(saved: Record<string, unknown>): boolean {
  return validV5(saved) && record(saved.inventory) && validToys(saved.inventory.toys) && validMemories(saved.memories) &&
    validSeed(saved.grabSeed);
}

/**
 * Removes a stray `brush.practice` or `SkillRecord.review` from a v5 save (step 16 review N3): v5 validation ignores
 * them, so a writer that reintroduces them never makes the save unreadable. Mutates the freshly parsed save.
 */
function stripLegacyKeys(saved: Record<string, unknown>): Record<string, unknown> {
  delete (saved.brush as Record<string, unknown>).practice;
  for (const skill of Object.values((saved.learning as { skills: Record<string, Record<string, unknown>> }).skills)) {
    delete skill.review;
  }
  return saved;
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
  const { seeds, tools, decorations, toys } = progress.inventory;
  progress.inventory = {
    seeds: Object.fromEntries(Object.entries(seeds).filter(([id]) => knownSeed(id))),
    tools: tools.filter(knownTool),
    decorations: decorations.filter(knownDecoration),
    toys: Object.fromEntries(Object.entries(toys).filter(([id]) => knownToy(id))),
  };
  progress.memories = progress.memories.filter((memory) => knownToy(memory.toy));
  // Placement invariant (design 5.7): owned, in one place at most, never on a cell with a plot. The extras are dropped.
  const seen = new Set<string>();
  const keep = <T extends object>(spots: T, free: (spot: string) => boolean): T => Object.fromEntries(Object.entries(spots).filter(([spot, id]) => {
    if (typeof id !== "string" || !knownDecoration(id) || !progress.inventory.decorations.includes(id) || seen.has(id) || !free(spot)) return false;
    seen.add(id);
    return true;
  })) as T;
  const cells = (spot: string) => !progress.garden.plots.some((plot) => plot.cell === Number(spot));
  progress.placements = { garden: keep(progress.placements.garden, cells), front: keep(progress.placements.front, () => true) };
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
 * Reads any v1–v6 save as v6 without writing to storage; `day` dates the v4 and v5 migrations, and a migrated save's
 * pick seed is the hash of the stored text (two tabs reading the same save agree on it). Throws on an unreadable or
 * invalid save.
 */
export function readSave(storage: Storage, key: string, day: number): { progress: Progress; trialReset: boolean } {
  const raw = storage.getItem(key);
  if (raw === null) return { progress: newProgress(day), trialReset: false };

  const saved: unknown = JSON.parse(raw);
  const seed = seedFrom(raw);
  const toV6 = (v5: ProgressV5): Progress => upgradeToV6(v5, seed);
  if (record(saved)) {
    if (saved.version === 1) {
      // The opening demo kept no planting date. A planted legacy garden can resume at the return visit.
      const progress = newV2();
      progress.garden = readGarden(saved, day - 1);
      progress.introSeen = true;
      progress.street.metMugi = progress.garden.stage !== "choose";
      return { progress: toV6(upgradeToV5(upgradeToV4(upgradeToV3(progress), day), day)), trialReset: false };
    }
    if (saved.version === 2 && validProgress(saved)) {
      const v3 = upgradeToV3(normalize(saved) as unknown as ProgressV2);
      return { progress: toV6(upgradeToV5(upgradeToV4(v3, day), day)), trialReset: false };
    }
    if (saved.version === 3 && validV3(saved)) {
      const progress = toV6(upgradeToV5(upgradeToV4(normalize(saved) as unknown as ProgressV3, day), day));
      return { progress, trialReset: sanitize(progress) };
    }
    if (saved.version === 4 && validV4(saved)) {
      const progress = toV6(upgradeToV5(normalize(saved) as unknown as ProgressV4, day));
      return { progress, trialReset: sanitize(progress) };
    }
    if (saved.version === 5 && validV5(saved)) {
      const progress = toV6(stripLegacyKeys(saved) as unknown as ProgressV5);
      return { progress, trialReset: sanitize(progress) };
    }
    if (saved.version === 6 && validV6(saved)) {
      const progress = stripLegacyKeys(saved) as unknown as Progress;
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
 * Mugi's letter (step 20): `next` still holds a back-pay note, the stored save holds none, and it already holds every
 * grant the note lists (completed lantern included): another tab showed it. The caller clears this tab's flag and saves
 * normally. This is not "behind": adopting the stored save would throw away this tab's real progress.
 */
function shownElsewhere(next: Progress, stored: Progress): boolean {
  const ids = next.notes.backPayIds ?? [];
  if (next.notes.backPay === null || stored.notes.backPay !== null || ids.length === 0) return false;
  return ids.every((id) => stored.grants[id] !== undefined) &&
    (!ids.includes("badge:collar-10") || stored.inventory.decorations.includes("lantern-hanamaru"));
}

/**
 * True when writing `next` would lose progress that `stored` already holds: a grant, more どんぐり earned or spent,
 * more toys played (`memories`, step 23b), more committed card grades (step 02), more seeds sown or plants harvested (step 16; these are checked first), a badge, a later chapter, a finished
 * trial run, an active trial run this tab is not in, more answered items in the same active run, or more errand
 * practice work (`errandBehind`). A stale second tab must adopt `stored` instead.
 */
export function isBehind(next: Progress, stored: Progress): boolean {
  if (Object.keys(stored.grants).some((id) => !(id in next.grants))) return true;
  // Rule 5a, tools and decorations only: they never leave the inventory, so a stored one this tab lacks is progress it
  // would lose. Step 22 checked it: the sprinkler and the trowel are never used up (garden.test.ts pins this). Step 23
  // checked it too: しまう only clears a placement and a placed decoration never leaves `inventory.decorations`, so the rule
  // holds (rewards.test.ts pins it); placements are deliberately not progress.
  if (stored.inventory.tools.some((id) => !next.inventory.tools.includes(id))) return true;
  if (stored.inventory.decorations.some((id) => !next.inventory.decorations.includes(id))) return true;
  // Toys are not in rule 5a (step 23b): a played toy leaves `inventory.toys`, so neither side's toy count is progress. A
  // toy only arrives through a `grab:{day}` grant (the grant rule above) and only leaves through `useToy`, which appends
  // to `memories`; more stored memories means another tab played a toy this tab still shows, so this tab is behind and
  // the toy never comes back. Equal counts with different toys can only come from two plays racing: the view calls
  // `storedAhead` before `useToy` (as the shop does before `buy`), which closes that gap (toys.test.ts pins both).
  if (stored.memories.length > next.memories.length) return true;
  if (stored.wallet.earned > next.wallet.earned) return true;
  if (stored.wallet.spent > next.wallet.spent) return true;
  if (stored.srs.done > next.srs.done) return true;
  if (stored.garden.sown > next.garden.sown) return true;
  if (stored.garden.harvested > next.garden.harvested) return true;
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
 * `readSave`'s result (the stored save and its `trialReset`), when this tab is behind it (`isBehind`); otherwise null. Never writes and never throws: an absent or
 * unreadable save is not "ahead" (the next `saveUnlessBehind` deals with it). The shop calls this before a purchase
 * (step 21): two tabs that each bought one item of equal price have equal `spent`, which `isBehind` cannot order, so a
 * stale tab must catch up before it buys rather than after.
 */
export function storedAhead(storage: Storage, key: string, progress: Progress, day: number): { progress: Progress; trialReset: boolean } | null {
  try {
    if (storage.getItem(key) === null) return null;
    const stored = readSave(storage, key, day);
    return isBehind(progress, stored.progress) ? stored : null;
  } catch {
    return null;
  }
}

/** The save version this code writes. A stored save with a higher version came from newer code. */
export const saveVersion = 6;

/** Thrown instead of overwriting a save written by newer code (step 16 review N1). */
export class NewerSaveError extends Error {
  constructor(version: number) {
    super(`The stored save is version ${version}; this page writes version ${saveVersion}`);
    this.name = "NewerSaveError";
  }
}

/** Throws `NewerSaveError` when the stored save at `key` has a numeric `version` above `saveVersion`. */
export function refuseNewerSave(storage: Storage, key: string): void {
  const raw = storage.getItem(key);
  if (raw === null) return;
  let version: unknown;
  try {
    const saved: unknown = JSON.parse(raw);
    version = record(saved) ? saved.version : undefined;
  } catch {
    return;
  }
  if (typeof version === "number" && version > saveVersion) throw new NewerSaveError(version);
}

/**
 * Re-reads storage before saving (step 06 review N3). Writes `progress` and returns null, unless the stored save is
 * further along (`isBehind`): then nothing is written and the stored progress is returned for the caller to adopt.
 * Never loses a stored save it cannot read (step 16 review N1): a save from newer code throws `NewerSaveError`, and
 * any other unreadable save is overwritten only once `backupUnreadableSave` holds it (otherwise this throws).
 * Throws when the write itself fails.
 */
export function saveUnlessBehind(storage: Storage, key: string, progress: Progress, day: number): Progress | null {
  refuseNewerSave(storage, key);
  let stored: Progress | null = null;
  try {
    stored = storage.getItem(key) === null ? null : readSave(storage, key, day).progress;
  } catch {
    if (!backupUnreadableSave(storage, key)) throw new Error("Unreadable save could not be backed up");
  }
  if (stored && shownElsewhere(progress, stored)) progress.notes = { backPay: null };
  if (stored && isBehind(progress, stored)) return stored;
  writeProgress(storage, key, progress);
  return null;
}

export const unreadableSuffix = ":unreadable";
/** Backup slots: `key:unreadable`, then `key:unreadable:2` … `key:unreadable:5`. */
export const unreadableSlots = 5;
const unreadableSlot = (key: string, index: number) => key + unreadableSuffix + (index === 0 ? "" : `:${index + 1}`);

/**
 * Copies an unreadable save into the first free backup slot. A slot is never overwritten, and a save a slot already
 * holds is not copied again. Returns true when the stored save (or no save) is now held in a backup; false when every
 * slot is taken by other saves or storage failed. Never throws: storage errors must not hide the unreadable message.
 */
export function backupUnreadableSave(storage: Storage, key: string): boolean {
  try {
    const raw = storage.getItem(key);
    if (raw === null) return true;
    for (let index = 0; index < unreadableSlots; index++) {
      const slot = unreadableSlot(key, index);
      const held = storage.getItem(slot);
      if (held === raw) return true;
      if (held === null) {
        storage.setItem(slot, raw);
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}
