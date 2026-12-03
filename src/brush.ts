import type { Kanji10 } from "./curriculum";
import { practicePercent, practiceRanks, validRankProgress } from "./ranks";
import type { PracticeRank, RankProgress } from "./ranks";
import { ruby } from "./scenes";
import { validVisit } from "./visit";
import type { Visit } from "./visit";

export { practicePercent, practiceRanks };
export type { PracticeRank, RankProgress };

export interface Point {
  x: number;
  y: number;
}
export type Stroke = Point[];
export type Ink = Stroke[];
export type BrushMode = "recall" | "model" | "trace";
export const brushCharacters = ["雨", "土", "水"] as const;
export type BrushCharacter = (typeof brushCharacters)[number];

/** Whether the kanji has a stroke guide the desk can play (slice 1: 雨・土・水; step 10 reads the guide registry). */
export function hasGuide(kanji: Kanji10): boolean {
  return (brushCharacters as readonly Kanji10[]).includes(kanji);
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
  /** v1–v3 desk ranks: read only by the v4 migration, never written (ranks live in `Progress.ranks`). */
  practice?: Partial<Record<BrushCharacter, RankProgress>>;
  study: Visit | null;
  drafts: Partial<Record<BrushCharacter, BrushDraft>>;
  sheets: Sheet[];
  hanging: number | null;
}

export const plane = 400;
const minExtent = plane * 0.28;
const maxStrokes = 32;
const maxPoints = 161;

export const rainGuide: Ink = [
  [{ x: 93, y: 78 }, { x: 306, y: 74 }],
  [{ x: 61, y: 151 }, { x: 75, y: 332 }],
  [{ x: 65, y: 153 }, { x: 337, y: 139 }, { x: 334, y: 205 }, { x: 325, y: 268 }, { x: 307, y: 335 }, { x: 281, y: 317 }],
  [{ x: 199, y: 78 }, { x: 199, y: 337 }],
  [{ x: 108, y: 194 }, { x: 152, y: 222 }],
  [{ x: 107, y: 252 }, { x: 151, y: 282 }],
  [{ x: 241, y: 187 }, { x: 282, y: 215 }],
  [{ x: 237, y: 244 }, { x: 279, y: 272 }],
];

// Hand coaching for 雨・土・水 (step 05 addendum C): natural kanji with ruby under the furigana setting.
const ue = ruby("上", "うえ");
const shita = ruby("下", "した");
const hidari = ruby("左", "ひだり");
const sen = ruby("線", "せん");
const ten = ruby("点", "てん");
const yoko = ruby("横", "よこ");
const yokosen = ruby("横線", "よこせん");
const sukoshi = ruby("少", "すこ");
const naga = ruby("長", "なが");
const bent = ruby("曲", "ま");
const mannaka = `${ruby("真", "ま")}ん${ruby("中", "なか")}`;
const kakou = `${ruby("書", "か")}こう`;

export const brushLessons: Record<BrushCharacter, {
  reading: string;
  guide: Ink;
  turns: Partial<Record<number, number>>;
  coaching: readonly string[];
}> = {
  雨: { reading: "あめ", guide: rainGuide, turns: { 2: 1 }, coaching: [] },
  土: {
    reading: "つち",
    guide: [
      [{ x: 96, y: 180 }, { x: 303, y: 172 }],
      [{ x: 199, y: 77 }, { x: 200, y: 303 }],
      [{ x: 62, y: 310 }, { x: 340, y: 299 }],
    ],
    turns: {},
    coaching: [
      `${ue}の ${yokosen}は、${sukoshi}し ${ruby("短", "みじか")}く。`,
      `${mannaka}の ${sen}を、まっすぐ ${shita}へ。`,
      `${shita}の ${yokosen}を、${ue}より ${naga}く。`,
    ],
  },
  水: {
    reading: "みず",
    guide: [
      [{ x: 193, y: 68 }, { x: 195, y: 307 }, { x: 183, y: 328 }, { x: 164, y: 309 }],
      [{ x: 76, y: 175 }, { x: 147, y: 157 }, { x: 135, y: 200 }, { x: 108, y: 235 }, { x: 76, y: 260 }],
      [{ x: 306, y: 111 }, { x: 274, y: 143 }, { x: 216, y: 173 }],
      [{ x: 211, y: 181 }, { x: 255, y: 234 }, { x: 327, y: 285 }],
    ],
    turns: { 0: 2, 1: 1 },
    coaching: [
      `${mannaka}を ${shita}へ。${ruby("終", "お")}わりで、${hidari}に はねよう。`,
      `${hidari}の ${sen}は、${bent}がってから ${shita}へ。`,
      `${ruby("右上", "みぎうえ")}から、${mannaka}に ${ruby("向", "む")}かって はらおう。`,
      `${mannaka}から、${ruby("右下", "みぎした")}へ はらおう。`,
    ],
  },
};

export function emptyBrush(): BrushProgress {
  return {
    mode: "model", character: "雨", draft: [], checked: false, passedRank: null,
    drafts: {}, sheets: [], hanging: null, study: null,
  };
}

export function readBrush(saved: BrushProgress): BrushProgress {
  return {
    ...emptyBrush(), ...saved,
    sheets: saved.sheets.map((sheet) => ({ ...sheet, character: sheet.character ?? "雨" })),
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

function normalize(ink: Ink): Ink {
  const { left, top, width, height } = bounds(ink);
  return ink.map((stroke) => stroke.map(({ x, y }) => ({
    x: (x - left) / Math.max(width, 1),
    y: (y - top) / Math.max(height, 1),
  })));
}

const sample = normalize(rainGuide);
const samples: Record<BrushCharacter, Ink> = {
  雨: sample, 土: normalize(brushLessons.土.guide), 水: normalize(brushLessons.水.guide),
};
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const midpoint = (stroke: Stroke): Point => ({
  x: (stroke[0].x + stroke[stroke.length - 1].x) / 2,
  y: (stroke[0].y + stroke[stroke.length - 1].y) / 2,
});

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

function shapeErrors(normalized: Ink, character: BrushCharacter = "雨"): number[] {
  const modelInk = samples[character];
  const { turns } = brushLessons[character];
  return normalized.slice(0, modelInk.length).map((stroke, i) => {
    const model = modelInk[i];
    const ends = (distance(stroke[0], model[0]) + distance(stroke.at(-1)!, model.at(-1)!)) / 2;
    const turn = turns[i];
    if (turn !== undefined) {
      const bend = model[turn];
      return Math.max(ends, distanceFromStroke(bend, stroke) * 1.4);
    }
    return ends;
  });
}

export function confidentRain(ink: Ink): boolean {
  if (ink.length !== sample.length) return false;

  const { width, height } = bounds(ink);
  if (width < minExtent || height < minExtent) return false;

  const errors = shapeErrors(normalize(ink));
  return errors.slice(0, 4).every((error) => error < 0.26) && errors.slice(4).every((error) => error < 0.3);
}

export function coachRain(ink: Ink): { stroke: Stroke; guide: Stroke; message: string } {
  const normalized = normalize(ink);
  const errors = shapeErrors(normalized);
  let index = 0;
  for (let i = 1; i < errors.length; i++) {
    if (errors[i] > errors[index]) index = i;
  }

  let message = [
    `この ${sen}は、${yoko}に ${kakou}。`,
    `ここから、まっすぐ ${shita}へ おろそう。`,
    `${yoko}に ${ruby("進", "すす")}んで、${ruby("右", "みぎ")}で ${bent}がって ${shita}へ。`,
    `${mannaka}の ${sen}を、まっすぐ ${shita}へ。`,
  ][index];

  if (index === 0 && errors[index] >= 0.09) {
    const [start] = normalized[index];
    const end = normalized[index].at(-1)!;
    const modelWidth = sample[0][1].x - sample[0][0].x;
    const delta = end.x - start.x - modelWidth;
    if (end.x < start.x) {
      message = `${hidari}から ${ruby("右", "みぎ")}へ、${yoko}に ${kakou}。`;
    } else if (Math.abs(end.y - start.y) < 0.14) {
      if (delta > 0.08) message = `この ${yoko}の ${sen}を、もう ${sukoshi}し ${ruby("短", "みじか")}く。`;
      else if (delta < -0.08) message = `この ${yoko}の ${sen}を、もう ${sukoshi}し ${naga}く。`;
    }
  }

  if (index >= 4 || (ink.length === 8 && errors[index] < 0.09)) {
    index = Math.max(4, index);
    const delta = midpoint(normalized[index]).x - midpoint(sample[index]).x;
    message = delta > 0.06
      ? `この ${ten}を、もう ${sukoshi}し ${hidari}に。`
      : delta < -0.06
        ? `この ${ten}を、もう ${sukoshi}し ${ruby("右", "みぎ")}に。`
        : `この ${ten}と、となりの ${ten}の ${ruby("間", "あいだ")}を ${ruby("確", "たし")}かめよう。`;
  }
  const { left, top, width, height } = bounds(ink);
  const guide = sample[index].map(({ x, y }) => ({ x: left + x * width, y: top + y * height }));
  return { stroke: ink[index], guide, message };
}

export function coachBrush(character: BrushCharacter, ink: Ink): ReturnType<typeof coachRain> {
  if (character === "雨") return coachRain(ink);

  const errors = shapeErrors(normalize(ink), character);
  const index = errors.indexOf(Math.max(...errors));
  const { left, top, width, height } = bounds(ink);
  const guide = samples[character][index].map(({ x, y }) => ({ x: left + x * width, y: top + y * height }));
  return { stroke: ink[index], guide, message: brushLessons[character].coaching[index] };
}

export function brushScore(character: BrushCharacter, ink: Ink): number | null {
  const { guide } = brushLessons[character];
  if (ink.length !== guide.length) return null;
  if (character === "雨" && !confidentRain(ink)) return null;
  const { width, height } = bounds(ink);
  if (width < minExtent || height < minExtent) return null;
  return scoreErrors(character, shapeErrors(normalize(ink), character), width, height);
}

function scoreErrors(character: BrushCharacter, errors: number[], width: number, height: number): number | null {
  const worst = Math.max(...errors);
  if (worst > 0.36) return null;
  const mean = errors.reduce((sum, error) => sum + error, 0) / errors.length;
  const modelBounds = bounds(brushLessons[character].guide);
  const proportionError = Math.abs(Math.log(width * modelBounds.height / (height * modelBounds.width)));
  return Math.max(0, Math.round(100 * (1 - 1.7 * mean - 0.95 * worst - 0.28 * proportionError)));
}

/** One stroke against one model stroke, either way round: the ends, and the bend for strokes that turn. */
function strokeError(stroke: Stroke, character: BrushCharacter, index: number): number {
  const model = samples[character][index];
  const turn = brushLessons[character].turns[index];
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
function matchedErrors(normalized: Ink, character: BrushCharacter): number[] {
  const n = normalized.length;
  const cost = normalized.map((stroke) => samples[character].map((_, model) => strokeError(stroke, character, model)));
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
  if (ink.length !== brushLessons[character].guide.length) return null;
  const { width, height } = bounds(ink);
  if (width < minExtent || height < minExtent) return null;
  const errors = matchedErrors(normalize(ink), character);
  if (character === "雨" && !(errors.slice(0, 4).every((error) => error < 0.26) && errors.slice(4).every((error) => error < 0.3))) return null;
  return scoreErrors(character, errors, width, height);
}

export function strokeCountMismatch(character: BrushCharacter, ink: Ink): number | null {
  const { length } = brushLessons[character].guide;
  return ink.length > 0 && ink.length !== length ? length : null;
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

function validDraft({ draft, checked, passedRank, traced }: BrushDraft): boolean {
  return validInk(draft) && typeof checked === "boolean" && (!checked || draft.length > 0) &&
    (traced === undefined || typeof traced === "boolean") &&
    (passedRank == null || (draft.length > 0 && practiceRanks.includes(passedRank)));
}

function validCharacters<T>(entries: Partial<Record<BrushCharacter, T>> | undefined, check: (value: T) => boolean): boolean {
  return entries === undefined || (!!entries && typeof entries === "object" && !Array.isArray(entries) &&
    Object.entries(entries).every(([key, value]) => brushCharacters.includes(key as BrushCharacter) && check(value as T)));
}

export function validBrush(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const brush = value as BrushProgress;
  const { mode, character, practice, drafts, sheets, hanging, study } = brush;
  return (mode === "model" || mode === "recall" || mode === "trace") &&
    validDraft(brush) && (character === undefined || brushCharacters.includes(character)) &&
    validCharacters(practice, validRankProgress) &&
    (study === undefined || validVisit(study)) &&
    validCharacters(drafts, (item) => !!item && validDraft(item)) &&
    Array.isArray(sheets) && sheets.every((sheet, index) =>
      sheet?.id === index + 1 && validInk(sheet.ink) && sheet.ink.length > 0 &&
      (sheet.character === undefined || brushCharacters.includes(sheet.character))) &&
    (hanging === null || sheets.some(({ id }) => id === hanging));
}
