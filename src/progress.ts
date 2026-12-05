import { growGarden, newGarden, normalizePlots, validGarden } from "./garden";
import type { Garden } from "./garden";
import { mugiGreeting } from "./dialogue";
import { scheduleReview, skillIds } from "./reading";
import type { ReadingAttempt, ReadingEvidence, Review, Skill } from "./reading";
import { colors, reviewGroups, scenes } from "./scenes";
import type { PaintColor, ReviewSceneId, SceneId } from "./scenes";
import { emptyBrush, validBrush } from "./brush";
import type { BrushProgress } from "./brush";
import { discoveries } from "./street";
import type { Street } from "./street";
import { gradeIndex, isGradeId } from "./chapters";
import type { GradeId } from "./chapters";
import { validateName } from "./pup-name";
import type { PupName } from "./pup-name";
import { emptyLearning, validLearning } from "./learning";
import type { LearningState } from "./learning";
import { itemById } from "./curriculum-items";
import type { ItemId } from "./curriculum-items";
import { answeredCount, trialId, validBadges, validErrand, validTrialRecords, validTrialState } from "./trial";
import type { BadgeId, Errand, TrialId, TrialRecord, TrialRun } from "./trial";
import { emptySrs, validSrs } from "./scheduler";
import type { SrsState } from "./scheduler";
import { emptyRanks, minigames, validRanks } from "./ranks";
import type { MinigameId, Ranks } from "./ranks";
import {
  emptyInventory, emptyWallet, frontSpots, knownBait, knownDecoration, knownSeed, knownTool, knownToy, validGrantId, validGrants,
  validInventory, validMemories, validToys, validWallet,
} from "./catalog";
import type { DecorationId, FrontSpot, GrantId, Inventory, Memory, Wallet } from "./catalog";
import { validVisit } from "./visit";
import { emptyFishing, sanitizeFishing, validFishing } from "./river";
import type { Fishing } from "./river";

export const saveKey = "kanji-no-sanpo:save";
export const playtestSaveKey = "kanji-no-sanpo:playtest-save";
export const places = ["garden", "park", "paint", "brush", "pond", "studio", "review", "trial", "river"] as const;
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
  version: 8;
  garden: Garden;
  place: Place;
  mapOpen: boolean;
  introSeen: boolean;
  chapter: GradeId;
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
  studyGrade: GradeId;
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
  /** The pup's name (player-onboarding v7); null until the player names it. Not progress: `isBehind` ignores it. */
  pup: PupName | null;
  /** The 級 the player started at (v7); null until onboarding is finished. Not progress: `isBehind` ignores it. */
  start: GradeId | null;
  /** River fishing (v8). Written only by `river.ts`; `casts` and `seen` are progress, `spot`, `last` and `dry` are not. */
  fishing: Fishing;
  /** One-time guidance (natural-play). Not progress: `isBehind` ignores it. Absent on older saves. */
  guide?: Guide;
}

/** One-time guidance (natural-play). Not progress: `isBehind` ignores it. Absent on older saves. */
export interface Guide { shujiIntro?: true; notebookIntro?: true; notebookSeen?: string[] }

/** The most attention keys `guide.notebookSeen` holds. */
export const guideSeenCap = 64;

/**
 * Keeps `shujiIntro`/`notebookIntro` only when `=== true`, `notebookSeen` only when an array of strings with length ≤
 * guideSeenCap (else the field is dropped, PD3). Unknown keys dropped. Returns undefined when nothing is kept or `value`
 * is not a record. Never throws.
 */
export function sanitizeGuide(value: unknown): Guide | undefined {
  if (!record(value)) return undefined;
  const guide: Guide = {};
  if (value.shujiIntro === true) guide.shujiIntro = true;
  if (value.notebookIntro === true) guide.notebookIntro = true;
  const seen = value.notebookSeen;
  if (Array.isArray(seen) && seen.length <= guideSeenCap && seen.every((key) => typeof key === "string")) {
    guide.notebookSeen = [...seen];
  }
  return Object.keys(guide).length > 0 ? guide : undefined;
}

/** Sets a one-time flag. True when it changed (the caller persists once). */
export function setGuideFlag(p: Progress, flag: "shujiIntro" | "notebookIntro"): boolean {
  if (p.guide?.[flag] === true) return false;
  p.guide = { ...p.guide, [flag]: true };
  return true;
}

/** Replaces `guide.notebookSeen` with `keys` (deduplicated, order kept, capped to the last guideSeenCap). True when it changed. */
export function markNotebookSeen(p: Progress, keys: readonly string[]): boolean {
  const next = [...new Set(keys)].slice(-guideSeenCap);
  const current = p.guide?.notebookSeen ?? [];
  if (next.length === current.length && next.every((key, i) => key === current[i])) return false;
  p.guide = { ...p.guide, notebookSeen: next };
  return true;
}

/**
 * A fresh save. `seed` is the おたのしみ ぶくろ seed (step 23b); the page passes a random one for a new player, and the
 * default (from the day) keeps tests deterministic.
 */
export function newProgress(day = 0, seed = seedFrom(`new:${day}`)): Progress {
  const painting = (): Painting => ({ door: null, flower: null, count: null });
  return {
    version: saveVersion,
    garden: newGarden(),
    place: "garden",
    mapOpen: true,
    introSeen: false,
    chapter: "10",
    attempts: {},
    evidence: {},
    reviews: {},
    raincoat: { earned: false, wearing: false },
    paint: painting(),
    reviewPaint: painting(),
    mailbox: { body: "white", flower: null },
    homeDoor: null,
    painterPreview: false,
    activeReview: null,
    lastReviewDay: null,
    brush: emptyBrush(),
    street: { metMugi: false, greetingLine: null, discoveries: [] },
    studyGrade: "10",
    learning: emptyLearning(),
    trial: null,
    trials: {},
    badges: {},
    errand: null,
    srs: emptySrs(day),
    ranks: emptyRanks(),
    grants: {},
    wallet: emptyWallet(day),
    inventory: emptyInventory(),
    placements: { garden: {}, front: {} },
    notes: { backPay: null },
    memories: [],
    grabSeed: seed >>> 0,
    pup: null,
    start: null,
    fishing: emptyFishing(),
  };
}

/** A 32-bit FNV-1a hash of `text` (the default pick seed of `newProgress`). */
export function seedFrom(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** A random pick seed for a brand-new player (step 23b). */
export function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0];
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
    (value.greetingLine === null ||
      (!value.metMugi && dayNumber(value.greetingLine) && value.greetingLine >= 0 &&
        value.greetingLine < mugiGreeting.length)) &&
    value.discoveries.length <= discoveries.length &&
    new Set(value.discoveries).size === value.discoveries.length &&
    value.discoveries.every((item) => discoveries.some((id) => id === item));
}

/** The scene, painting, street and brush fields. */
function validScenes(value: Record<string, unknown>): boolean {
  const { place, mapOpen, introSeen, chapter, attempts, evidence, reviews, raincoat, paint, reviewPaint, mailbox,
    homeDoor, painterPreview, activeReview, lastReviewDay, brush, street } = value;
  return places.some((entry) => entry === place) && typeof mapOpen === "boolean" && typeof introSeen === "boolean" &&
    isGradeId(chapter) &&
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
    optionalColor(homeDoor) && typeof painterPreview === "boolean" && validStreet(street) &&
    (activeReview === null || reviewGroups.some(({ variants }) => variants.some((entry) => entry === activeReview))) &&
    (lastReviewDay === null || dayNumber(lastReviewDay)) &&
    validBrush(brush) && record(brush) && validVisit(brush.study);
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

const validSeed = (value: unknown): boolean => Number.isSafeInteger(value) && (value as number) >= 0 && (value as number) <= 0xffffffff;

/** Null, or a name exactly as `validateName` leaves it (so a stored name is always one the sheet could have saved). */
function validPup(value: unknown): boolean {
  if (value === null) return true;
  if (!record(value) || typeof value.name !== "string" || !(value.reading === null || typeof value.reading === "string")) return false;
  const result = validateName(value.name, value.reading ?? "");
  return result.ok && result.value.name === value.name && result.value.reading === value.reading;
}

/**
 * The current save's full validation (player-onboarding PD6): every field `Progress` declares as required is present and
 * valid; only `daily`, `notes.backPayIds` and `guide` may be absent. `guide` is not checked here: `sanitize` keeps its
 * valid parts (natural-play D5). Unknown top-level keys are tolerated (and kept).
 */
export function validCurrent(value: unknown): boolean {
  if (!record(value) || value.version !== saveVersion) return false;
  const { inventory } = value;
  return validScenes(value) && isGradeId(value.studyGrade) && validPup(value.pup) &&
    (value.start === null || isGradeId(value.start)) && validLearning(value.learning) &&
    validTrialState(value.trial) && validTrialRecords(value.trials) && validBadges(value.badges) && validErrand(value.errand) &&
    validSrs(value.srs) && validRanks(value.ranks) && validGrants(value.grants) && validWallet(value.wallet) &&
    validInventory(inventory) && record(inventory) && validToys(inventory.toys) &&
    validGarden(value.garden) && validPlacements(value.placements) && validNotes(value.notes) &&
    validMemories(value.memories) && validSeed(value.grabSeed) && validFishing(value.fishing);
}

const knownItem = (id: string): boolean => itemById(id) !== undefined;

/**
 * Drops item IDs the current bank no longer has (design §4.4). Finished `trials` records are kept as they are. Repairs
 * stored `seeded` plots to `covered` and keeps only the valid parts of `guide` (natural-play C1); neither resets.
 * Returns true when an active run had to be discarded.
 */
function sanitize(progress: Progress): boolean {
  progress.garden = normalizePlots(progress.garden);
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
  const { seeds, tools, decorations, toys, bait } = progress.inventory;
  progress.inventory = {
    seeds: Object.fromEntries(Object.entries(seeds).filter(([id]) => knownSeed(id))),
    tools: tools.filter(knownTool),
    decorations: decorations.filter(knownDecoration),
    toys: Object.fromEntries(Object.entries(toys).filter(([id]) => knownToy(id))),
    bait: Object.fromEntries(Object.entries(bait).filter(([id]) => knownBait(id))),
  };
  progress.fishing = sanitizeFishing(progress.fishing);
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
  sanitizeGuideField(progress);
  return trialReset;
}

/** Keeps the valid parts of an optional `guide`; deletes the key when none are left. An absent key stays absent. */
function sanitizeGuideField(progress: Progress): void {
  if (!("guide" in progress)) return;
  const guide = sanitizeGuide(progress.guide);
  if (guide === undefined) delete progress.guide;
  else progress.guide = guide;
}

const validCount = (value: unknown): boolean => record(value) && Number.isSafeInteger(value.day) &&
  Number.isSafeInteger(value.graded) && (value.graded as number) >= 0;

/** Keeps only valid counts for known minigames; an invalid `daily` never resets the save (C16). */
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

/** What `readSave` makes of the stored value: `reset` is true when a stored save was there but could not be used. */
export interface LoadedSave { progress: Progress; trialReset: boolean; reset: boolean }

/**
 * Reads the current save version without writing to storage (design §5.0). An absent key is a fresh game; a stored value
 * that is not JSON, not an object, has no numeric version, an older version or fails `validCurrent` is a fresh game with
 * `reset` true. A save from newer code throws `NewerSaveError`. Nothing else throws.
 */
export function readSave(storage: Storage, key: string, day: number): LoadedSave {
  const raw = storage.getItem(key);
  if (raw === null) return { progress: newProgress(day), trialReset: false, reset: false };
  const fresh = (): LoadedSave => ({ progress: newProgress(day), trialReset: false, reset: true });
  let saved: unknown;
  try {
    saved = JSON.parse(raw);
  } catch {
    return fresh();
  }
  if (!record(saved) || typeof saved.version !== "number") return fresh();
  if (saved.version > saveVersion) throw new NewerSaveError(saved.version);
  if (!validCurrent(saved)) return fresh();
  const progress = saved as unknown as Progress;
  return { progress, trialReset: sanitize(progress), reset: false };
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
 * True when writing `next` would lose progress that `stored` already holds: a grant, a tool or decoration (rods and the
 * river gifts included), more toys played (`memories`, step 23b), more casts or a creature found (river fishing), more
 * どんぐり earned or spent, more committed card grades (step 02), more seeds sown or plants harvested (step 16; these are checked first), a badge, a later chapter, a finished
 * trial run, an active trial run this tab is not in, more answered items in the same active run, or more errand
 * practice work (`errandBehind`). A stale second tab must adopt `stored` instead.
 */
export function isBehind(next: Progress, stored: Progress): boolean {
  if (Object.keys(stored.grants).some((id) => !(id in next.grants))) return true;
  // Rule 5a, tools and decorations only: they never leave the inventory, so a stored one this tab lacks is progress it
  // would lose. Step 22 checked it: the sprinkler and the trowel are never used up (garden.test.ts pins this). Step 23
  // checked it too: しまう only clears a placement and a placed decoration never leaves `inventory.decorations`, so the rule
  // holds (rewards.test.ts pins it); placements are deliberately not progress. River fishing (v8) checked it again: the
  // rods are tools that are never used up (the reel rod is added beside the bamboo rod, never in its place) and the
  // こいのぼり and メダカの 水そう are decorations, so the rule covers them unchanged. Toys and worms do leave the
  // inventory, so they are not in 5a: `memories` and `fishing.casts` are their records (below).
  if (stored.inventory.tools.some((id) => !next.inventory.tools.includes(id))) return true;
  if (stored.inventory.decorations.some((id) => !next.inventory.decorations.includes(id))) return true;
  // Toys are not in rule 5a (step 23b): a played toy leaves `inventory.toys`, so neither side's toy count is progress. A
  // toy only arrives through a `grab:{day}` grant (the grant rule above) and only leaves through `useToy`, which appends
  // to `memories`; more stored memories means another tab played a toy this tab still shows, so this tab is behind and
  // the toy never comes back. Equal counts with different toys can only come from two plays racing: the view calls
  // `storedAhead` before `useToy` (as the shop does before `buy`), which closes that gap (toys.test.ts pins both).
  if (stored.memories.length > next.memories.length) return true;
  // River fishing (v8): a worm leaves `inventory.bait` only through a cast, which raises `fishing.casts`, so the worm
  // count is not progress (buying worms raises `spent`, compared below) and more stored casts means another tab fished
  // with a catch this tab never saw. `fishing.seen` only grows: a creature found in another tab must not be lost.
  // `spot`, `last` and `dry` are not progress (last writer wins). Equal casts can only come from two casts racing: the
  // river view calls `storedAhead` before `cast`, as the shop does before `buy`.
  if (stored.fishing.casts > next.fishing.casts) return true;
  if (Object.keys(stored.fishing.seen).some((id) => !(id in next.fishing.seen))) return true;
  if (stored.wallet.earned > next.wallet.earned) return true;
  if (stored.wallet.spent > next.wallet.spent) return true;
  if (stored.srs.done > next.srs.done) return true;
  if (stored.garden.sown > next.garden.sown) return true;
  if (stored.garden.harvested > next.garden.harvested) return true;
  if (Object.keys(stored.badges).some((badge) => !(badge in next.badges))) return true;
  if (gradeIndex(stored.chapter) > gradeIndex(next.chapter)) return true;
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
 * `readSave`'s result, when this tab is behind the stored save (`isBehind`); otherwise null. Never writes and never
 * throws: an absent, unusable or newer stored save is not "ahead" (the next `saveUnlessBehind` deals with it). The shop
 * calls this before a purchase (step 21): two tabs that each bought one item of equal price have equal `spent`, which
 * `isBehind` cannot order, so a stale tab must catch up before it buys rather than after.
 */
export function storedAhead(storage: Storage, key: string, progress: Progress, day: number): LoadedSave | null {
  try {
    if (storage.getItem(key) === null) return null;
    const stored = readSave(storage, key, day);
    return !stored.reset && isBehind(progress, stored.progress) ? stored : null;
  } catch {
    return null;
  }
}

/** The save version this code writes. A stored save with a higher version came from newer code. */
export const saveVersion = 8;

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
 * A save from newer code is never overwritten (`NewerSaveError`); an absent, unusable or older stored value is no save,
 * so it is written over. Throws when the write itself fails.
 */
export function saveUnlessBehind(storage: Storage, key: string, progress: Progress, day: number): Progress | null {
  refuseNewerSave(storage, key);
  const loaded = storage.getItem(key) === null ? null : readSave(storage, key, day);
  const stored = loaded && !loaded.reset ? loaded.progress : null;
  if (stored && shownElsewhere(progress, stored)) progress.notes = { backPay: null };
  if (stored && isBehind(progress, stored)) return stored;
  writeProgress(storage, key, progress);
  return null;
}
