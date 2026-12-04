import { kanji10 } from "./curriculum";
import type { Kanji10 } from "./curriculum";
import { practicePercent, practiceRanks } from "./ranks";
import type { PracticeRank, RankProgress } from "./ranks";
import { guideFor } from "./strokes";
import { typeCoaching } from "./strokes/coaching";
import { overrideFor } from "./strokes/hand";
import { isServed } from "./strokes/served";
import type { Ink, Point, Stroke, StrokeGuide } from "./strokes/types";
import { validVisit } from "./visit";
import type { Visit } from "./visit";

export { practicePercent, practiceRanks };
export type { PracticeRank, RankProgress };

export type { Ink, Point, Stroke };
/** The desk's saved mode: おてほん or なぞり. A write card's attempt is "recall" (`AttemptMode` in play.ts), never saved. */
export type BrushMode = "model" | "trace";
export type BrushCharacter = Kanji10;

/** The minigames' playable check: served (strokes/served.ts) and a registered guide. Cheap: a Set and a Map lookup. */
export function hasGuide(kanji: Kanji10): boolean {
  return isServed(kanji) && guideFor(kanji) !== undefined;
}

interface Sheet {
  id: number;
  ink: Ink;
  character: BrushCharacter;
}

interface BrushDraft {
  draft: Ink;
  checked: boolean;
  passedRank: PracticeRank | null;
  /** Some stroke on this sheet was drawn with the なぞり guide showing (PD3); cleared only with the sheet. */
  traced?: boolean;
}

export interface BrushProgress extends BrushDraft {
  mode: BrushMode;
  character: BrushCharacter;
  study: Visit | null;
  drafts: Partial<Record<BrushCharacter, BrushDraft>>;
  sheets: Sheet[];
  hanging: number | null;
}

export const plane = 400;
const minExtent = plane * 0.28;
const maxStrokes = 32;
const maxPoints = 161;

export function emptyBrush(): BrushProgress {
  return {
    mode: "model", character: "雨", draft: [], checked: false, passedRank: null,
    drafts: {}, sheets: [], hanging: null, study: null,
  };
}

export function chooseBrushCharacter(brush: BrushProgress, character: BrushCharacter): void {
  if (character === brush.character) return;
  if (brush.draft.length > 0) {
    brush.drafts[brush.character] = {
      draft: brush.draft, checked: brush.checked, passedRank: brush.passedRank, ...brush.traced ? { traced: true } : {},
    };
  }
  brush.character = character;
  const saved = brush.drafts[character];
  clearDraft(brush);
  if (saved) {
    brush.draft = saved.draft;
    brush.checked = saved.checked;
    brush.passedRank = saved.passedRank ?? null;
    if (saved.traced) brush.traced = true;
    delete brush.drafts[character];
  }
}

export function addPoint(stroke: Stroke, point: Point): void {
  if (stroke.length >= maxPoints) {
    // Keep the original start and free room for the rest of a long stroke.
    let index = 1;
    for (let i = 2; i < stroke.length; i += 2) stroke[index++] = stroke[i];
    stroke.length = index;
  }
  stroke.push(point);
}

export function appendStroke(brush: BrushProgress, stroke: Stroke): boolean {
  if (brush.checked || brush.draft.length >= maxStrokes) return false;
  brush.draft.push(stroke);
  if (brush.mode === "trace") brush.traced = true;
  return true;
}

function bounds(ink: Ink) {
  const points = ink.flat();
  const left = Math.min(...points.map(({ x }) => x));
  const top = Math.min(...points.map(({ y }) => y));
  const width = Math.max(...points.map(({ x }) => x)) - left;
  const height = Math.max(...points.map(({ y }) => y)) - top;
  return { left, top, width, height };
}

/** Longer side over shorter side, each at least 1. */
const aspect = ({ width, height }: { width: number; height: number }): number =>
  Math.max(width, height) / Math.max(Math.min(width, height), 1);

/** Guides longer than this (一 and the like) are normalised by one scale, so a thin line stays thin. */
const uniformAspect = 3;

/** Per-axis normalisation (every guide up to 3:1), or one scale by the larger side (longer guides such as 一). */
function normalizeInk(ink: Ink, uniform = false): Ink {
  const { left, top, width, height } = bounds(ink);
  if (uniform) {
    const scale = Math.max(width, height, 1);
    const offsetX = (scale - width) / 2, offsetY = (scale - height) / 2;
    return ink.map((stroke) => stroke.map(({ x, y }) => ({ x: (x - left + offsetX) / scale, y: (y - top + offsetY) / scale })));
  }
  return ink.map((stroke) => stroke.map(({ x, y }) => ({
    x: (x - left) / Math.max(width, 1),
    y: (y - top) / Math.max(height, 1),
  })));
}

/** A guide's normalised model, cached per guide object (lazily; not all 80 at load). */
interface Model { guide: StrokeGuide; ink: Ink; uniform: boolean; bounds: ReturnType<typeof bounds> }
const models = new WeakMap<StrokeGuide, Model>();

function modelOf(kanji: Kanji10): Model | undefined {
  const guide = guideFor(kanji);
  if (!guide) return undefined;
  let model = models.get(guide);
  if (!model) {
    const box = bounds(guide.strokes);
    const uniform = aspect(box) > uniformAspect;
    model = { guide, ink: normalizeInk(guide.strokes, uniform), uniform, bounds: box };
    models.set(guide, model);
  }
  return model;
}

/** Whether the ink is big enough on every axis the model itself fills (一 is checked on width only). */
function bigEnough(model: Model, ink: Ink): boolean {
  const { width, height } = bounds(ink);
  return !(model.bounds.width >= minExtent && width < minExtent) && !(model.bounds.height >= minExtent && height < minExtent);
}

/** A model point mapped back onto the ink's own box. */
function toInk(model: Model, point: Point, ink: Ink): Point {
  const { left, top, width, height } = bounds(ink);
  if (!model.uniform) return { x: left + point.x * width, y: top + point.y * height };
  const scale = Math.max(width, height, 1);
  return { x: left + point.x * scale - (scale - width) / 2, y: top + point.y * scale - (scale - height) / 2 };
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
function distanceFromStroke(point: Point, stroke: Stroke): number {
  let gap = distance(point, stroke[0]);
  for (let i = 1; i < stroke.length; i++) {
    const start = stroke[i - 1];
    const end = stroke[i];
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const projection = ((point.x - start.x) * dx + (point.y - start.y) * dy) / (dx * dx + dy * dy || 1);
    const t = Math.min(1, Math.max(0, projection));
    gap = Math.min(gap, distance(point, { x: start.x + t * dx, y: start.y + t * dy }));
  }
  return gap;
}

function shapeErrors(ink: Ink, model: Model): number[] {
  const normalized = normalizeInk(ink, model.uniform);
  const { turns } = model.guide;
  return normalized.slice(0, model.ink.length).map((stroke, i) => {
    const modelStroke = model.ink[i];
    const ends = (distance(stroke[0], modelStroke[0]) + distance(stroke.at(-1)!, modelStroke.at(-1)!)) / 2;
    const turn = turns[i];
    if (turn !== undefined) {
      const bend = modelStroke[turn];
      return Math.max(ends, distanceFromStroke(bend, stroke) * 1.4);
    }
    return ends;
  });
}

/** Per-stroke shape errors of the ink against the guide, in stroke order (for the content checks). */
export function strokeErrors(character: Kanji10, ink: Ink): number[] {
  const model = modelOf(character);
  return model ? shapeErrors(ink, model) : [];
}

/** The worst stroke, the model stroke drawn on the ink's box, and the line for it. */
export interface BrushCoaching { stroke: Stroke; guide: Stroke; message: string }

export function coachBrush(character: BrushCharacter, ink: Ink): BrushCoaching {
  const model = modelOf(character);
  if (!model) return { stroke: ink[0] ?? [], guide: [], message: typeCoaching("", 1) };
  const errors = shapeErrors(ink, model);
  const index = errors.indexOf(Math.max(...errors));
  const guide = model.ink[index].map((point) => toInk(model, point, ink));
  // The hand-written override line (雨・土・水) when there is one; else the §4.3 line for the stroke's KanjiVG type.
  const message = overrideFor(character, index) ?? typeCoaching(model.guide.types[index] ?? "", index + 1);
  return { stroke: ink[index], guide, message };
}

export function brushScore(character: BrushCharacter, ink: Ink): number | null {
  const model = modelOf(character);
  if (!model || ink.length !== model.ink.length) return null;
  if (!bigEnough(model, ink)) return null;
  return scoreErrors(model, shapeErrors(ink, model), ink);
}

/**
 * Up to 3:1 guides keep the proportion term (written aspect against the model's, extents clamped to 1). Longer guides
 * (一) are normalised by one scale, so their aspect already counts as shape error and the term is skipped.
 */
function scoreErrors(model: Model, errors: number[], ink: Ink): number | null {
  const worst = Math.max(...errors);
  if (worst > 0.36) return null;
  const mean = errors.reduce((sum, error) => sum + error, 0) / errors.length;
  let proportionError = 0;
  if (!model.uniform) {
    const { width, height } = bounds(ink);
    const one = (value: number) => Math.max(value, 1);
    proportionError = Math.abs(Math.log(one(width) * one(model.bounds.height) / (one(height) * one(model.bounds.width))));
  }
  return Math.max(0, Math.round(100 * (1 - 1.7 * mean - 0.95 * worst - 0.28 * proportionError)));
}

/** One stroke against one model stroke, either way round: the ends, and the bend for strokes that turn. */
function strokeError(stroke: Stroke, guide: Model, index: number): number {
  const model = guide.ink[index];
  const turn = guide.guide.turns[index];
  const ends = Math.min(
    (distance(stroke[0], model[0]) + distance(stroke.at(-1)!, model.at(-1)!)) / 2,
    (distance(stroke.at(-1)!, model[0]) + distance(stroke[0], model.at(-1)!)) / 2,
  );
  return turn === undefined ? ends : Math.max(ends, distanceFromStroke(model[turn], stroke) * 1.4);
}

/**
 * Per model stroke, the error of the written stroke matched to it, choosing the matching (each written stroke used
 * once) with the least total error. Order and direction do not matter; only the shape does.
 */
function matchedErrors(ink: Ink, guide: Model): number[] {
  const normalized = normalizeInk(ink, guide.uniform);
  const n = normalized.length;
  const cost = normalized.map((stroke) => guide.ink.map((_, model) => strokeError(stroke, guide, model)));
  // best[mask]: least total error matching model strokes 0..popcount(mask)-1 to the written strokes in mask.
  const best = new Array<number>(1 << n).fill(Infinity);
  const pick = new Array<number>(1 << n).fill(-1);
  best[0] = 0;
  for (let mask = 0; mask < 1 << n; mask++) {
    if (best[mask] === Infinity) continue;
    let model = 0;
    for (let m = mask; m; m &= m - 1) model++;
    if (model === n) continue;
    for (let written = 0; written < n; written++) {
      if (mask & (1 << written)) continue;
      const next = mask | (1 << written);
      const total = best[mask] + cost[written][model];
      if (total < best[next]) {
        best[next] = total;
        pick[next] = written;
      }
    }
  }
  const errors = new Array<number>(n);
  for (let mask = (1 << n) - 1, model = n - 1; model >= 0; model--) {
    const written = pick[mask];
    errors[model] = cost[written][model];
    mask &= ~(1 << written);
  }
  return errors;
}

/**
 * The trial's writing check (decision a2d1fb0): the shape only, in any stroke order or direction, as 漢検 writing
 * questions are marked. The stroke count must still match. 習字 and errand practice keep the order-strict brushScore.
 */
export function shapeScore(character: BrushCharacter, ink: Ink): number | null {
  const model = modelOf(character);
  if (!model || ink.length !== model.ink.length) return null;
  if (!bigEnough(model, ink)) return null;
  const errors = matchedErrors(ink, model);
  return scoreErrors(model, errors, ink);
}

export function strokeCountMismatch(character: BrushCharacter, ink: Ink): number | null {
  const length = guideFor(character)?.strokes.length;
  return length !== undefined && ink.length > 0 && ink.length !== length ? length : null;
}

export function clearDraft(brush: BrushProgress): void {
  brush.draft = [];
  brush.checked = false;
  brush.passedRank = null;
  delete brush.traced;
}

export function saveSheet(brush: BrushProgress): void {
  if (brush.draft.length === 0) return;

  const id = (brush.sheets.at(-1)?.id ?? 0) + 1;
  brush.sheets.push({ id, ink: brush.draft, character: brush.character });
  clearDraft(brush);
}

export function validInk(value: unknown): boolean {
  return Array.isArray(value) && value.length <= maxStrokes && value.every((stroke: unknown) =>
    Array.isArray(stroke) && stroke.length > 0 && stroke.length <= maxPoints && stroke.every((point) =>
      Number.isInteger(point?.x) && point.x >= 0 && point.x <= plane &&
      Number.isInteger(point?.y) && point.y >= 0 && point.y <= plane));
}

const isKanji10 = (value: unknown): boolean => (kanji10 as readonly unknown[]).includes(value);

function validDraft({ draft, checked, passedRank, traced }: BrushDraft): boolean {
  return validInk(draft) && typeof checked === "boolean" && (!checked || draft.length > 0) &&
    (traced === undefined || typeof traced === "boolean") &&
    (passedRank == null || (draft.length > 0 && practiceRanks.includes(passedRank)));
}

function validCharacters<T>(entries: Partial<Record<BrushCharacter, T>>, check: (value: T) => boolean): boolean {
  return !!entries && typeof entries === "object" && !Array.isArray(entries) &&
    Object.entries(entries).every(([key, value]) => isKanji10(key) && check(value as T));
}

/** The saved brush. Keys the type does not declare (an old `practice`, say) are ignored and kept, as for the save (PD6). */
export function validBrush(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const brush = value as BrushProgress;
  const { mode, character, drafts, sheets, hanging, study } = brush;
  return (mode === "model" || mode === "trace") &&
    validDraft(brush) && isKanji10(character) && validVisit(study) &&
    validCharacters(drafts, (item) => !!item && validDraft(item)) &&
    Array.isArray(sheets) && sheets.every((sheet, index) =>
      sheet?.id === index + 1 && validInk(sheet.ink) && sheet.ink.length > 0 &&
      isKanji10(sheet.character)) &&
    (hanging === null || sheets.some(({ id }) => id === hanging));
}
