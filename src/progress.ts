import type { Garden } from "./garden";
import { mugiGreeting } from "./dialogue";
import { scheduleReview, skillIds } from "./reading";
import type { ReadingAttempt, ReadingEvidence, Review, Skill } from "./reading";
import { colors, reviewGroups, scenes } from "./scenes";
import type { PaintColor, ReviewSceneId, SceneId } from "./scenes";
import { emptyBrush, readBrush, validBrush } from "./brush";
import type { BrushProgress } from "./brush";
import { discoveries } from "./street";
import type { Chapter, Street } from "./street";

export const saveKey = "kanji-no-sanpo:save";
export const playtestSaveKey = "kanji-no-sanpo:playtest-save";
export const places = ["garden", "park", "paint", "brush", "pond", "studio", "review"] as const;
export type Place = (typeof places)[number];

export interface Painting {
  door: PaintColor | null;
  flower: PaintColor | null;
  count: 1 | 2 | null;
}

export interface Progress {
  version: 2;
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
}

export function newProgress(): Progress {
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

export function readProgress(storage: Storage, key: string, day: number): Progress {
  const raw = storage.getItem(key);
  if (raw === null) return newProgress();

  const saved: unknown = JSON.parse(raw);
  if (record(saved)) {
    if (saved.version === 1) {
      // The opening demo kept no planting date. A planted legacy garden can resume at the return visit.
      const progress = newProgress();
      progress.garden = readGarden(saved, day - 1);
      progress.introSeen = true;
      progress.street.metMugi = progress.garden.stage !== "choose";
      return progress;
    }
    if (saved.version === 2 && validProgress(saved)) {
      const garden = readGarden(saved.garden);
      const street = saved.street as Street | undefined;
      return {
        painterPreview: false, chapter: 10, homeDoor: null, introSeen: true, mapOpen: saved.place !== "brush", ...saved, garden,
        brush: readBrush(saved.brush as BrushProgress),
        street: {
          metMugi: street?.metMugi ?? (garden.stage !== "choose"), greetingLine: street?.greetingLine ?? null,
          discoveries: street?.discoveries ?? [],
        },
      } as Progress;
    }
  }
  throw new Error("Unrecognized walk save");
}

export function writeProgress(storage: Storage, key: string, progress: Progress): void {
  storage.setItem(key, JSON.stringify(progress));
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
