export interface Point {
  x: number;
  y: number;
}
export type Stroke = Point[];
export type Ink = Stroke[];
export type BrushMode = "recall" | "model" | "trace";
export const brushCharacters = ["雨", "土", "水"] as const;
export type BrushCharacter = (typeof brushCharacters)[number];
export const practiceRanks = ["D", "C", "B", "A", "S"] as const;
export type PracticeRank = (typeof practiceRanks)[number];
const rankGoals = [50, 62, 73, 84, 92] as const;

interface Sheet {
  id: number;
  ink: Ink;
  character: BrushCharacter;
}

interface BrushDraft {
  draft: Ink;
  checked: boolean;
  passedRank: PracticeRank | null;
}

interface RankProgress {
  cleared: number;
  best: number;
}

export interface BrushProgress extends BrushDraft {
  mode: BrushMode;
  character: BrushCharacter;
  practice: Partial<Record<BrushCharacter, RankProgress>>;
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
      "うえの よこせんは、すこし みじかく。",
      "まんなかの せんを、まっすぐ したへ。",
      "したの よこせんを、うえより ながく。",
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
      "まんなかを したへ。おわりで、ひだりに はねよう。",
      "ひだりの せんは、まがってから したへ。",
      "みぎうえから、まんなかに むかって はらおう。",
      "まんなかから、みぎしたへ はらおう。",
    ],
  },
};

export function emptyBrush(): BrushProgress {
  return {
    mode: "model", character: "雨", draft: [], checked: false, passedRank: null,
    practice: {}, drafts: {}, sheets: [], hanging: null,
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
    brush.drafts[brush.character] = { draft: brush.draft, checked: brush.checked, passedRank: brush.passedRank };
  }
  brush.character = character;
  const saved = brush.drafts[character];
  clearDraft(brush);
  if (saved) {
    brush.draft = saved.draft;
    brush.checked = saved.checked;
    brush.passedRank = saved.passedRank ?? null;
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
    "この せんは、よこに かこう。",
    "ここから、まっすぐ したへ おろそう。",
    "よこに すすんで、みぎで まがって したへ。",
    "まんなかの せんを、まっすぐ したへ。",
  ][index];

  if (index === 0 && errors[index] >= 0.09) {
    const [start] = normalized[index];
    const end = normalized[index].at(-1)!;
    const modelWidth = sample[0][1].x - sample[0][0].x;
    const delta = end.x - start.x - modelWidth;
    if (end.x < start.x) {
      message = "ひだりから みぎへ、よこに かこう。";
    } else if (Math.abs(end.y - start.y) < 0.14) {
      if (delta > 0.08) message = "この よこの せんを、もう すこし みじかく。";
      else if (delta < -0.08) message = "この よこの せんを、もう すこし ながく。";
    }
  }

  if (index >= 4 || (ink.length === 8 && errors[index] < 0.09)) {
    index = Math.max(4, index);
    const delta = midpoint(normalized[index]).x - midpoint(sample[index]).x;
    message = delta > 0.06
      ? "この てんを、もう すこし ひだりに。"
      : delta < -0.06
        ? "この てんを、もう すこし みぎに。"
        : "この てんと、となりの てんの あいだを たしかめよう。";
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

  const errors = shapeErrors(normalize(ink), character);
  const worst = Math.max(...errors);
  if (worst > 0.36) return null;
  const mean = errors.reduce((sum, error) => sum + error, 0) / errors.length;
  const modelBounds = bounds(guide);
  const proportionError = Math.abs(Math.log(width * modelBounds.height / (height * modelBounds.width)));
  return Math.max(0, Math.round(100 * (1 - 1.7 * mean - 0.95 * worst - 0.28 * proportionError)));
}

export function strokeCountMismatch(character: BrushCharacter, ink: Ink): number | null {
  const { length } = brushLessons[character].guide;
  return ink.length > 0 && ink.length !== length ? length : null;
}

export function rankProgress(brush: BrushProgress, character = brush.character): RankProgress {
  return brush.practice[character] ?? { cleared: 0, best: 0 };
}

export function practicePercent(progress: RankProgress): number {
  const goal = rankGoals[progress.cleared];
  return goal === undefined ? 100 : Math.min(100, Math.floor(100 * progress.best / goal));
}

export function recordBrushAttempt(brush: BrushProgress): void {
  const progress = rankProgress(brush);
  const goal = rankGoals[progress.cleared];
  if (goal === undefined || brush.passedRank) return;

  const score = brushScore(brush.character, brush.draft);
  if (score === null) return;
  if (score >= goal) {
    brush.passedRank = practiceRanks[progress.cleared];
    brush.practice[brush.character] = { cleared: progress.cleared + 1, best: 0 };
  } else if (score > progress.best) {
    brush.practice[brush.character] = { cleared: progress.cleared, best: score };
  }
}

export function clearDraft(brush: BrushProgress): void {
  brush.draft = [];
  brush.checked = false;
  brush.passedRank = null;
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

function validDraft({ draft, checked, passedRank }: BrushDraft): boolean {
  return validInk(draft) && typeof checked === "boolean" && (!checked || draft.length > 0) &&
    (passedRank == null || (draft.length > 0 && practiceRanks.includes(passedRank)));
}

function validCharacters<T>(entries: Partial<Record<BrushCharacter, T>> | undefined, check: (value: T) => boolean): boolean {
  return entries === undefined || (!!entries && typeof entries === "object" && !Array.isArray(entries) &&
    Object.entries(entries).every(([key, value]) => brushCharacters.includes(key as BrushCharacter) && check(value as T)));
}

export function validBrush(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const brush = value as BrushProgress;
  const { mode, character, practice, drafts, sheets, hanging } = brush;
  return (mode === "model" || mode === "recall" || mode === "trace") &&
    validDraft(brush) && (character === undefined || brushCharacters.includes(character)) &&
    validCharacters(practice, (item) => !!item && Number.isInteger(item.cleared) && item.cleared >= 0 &&
      item.cleared <= practiceRanks.length && Number.isInteger(item.best) && item.best >= 0 && item.best <= 100) &&
    validCharacters(drafts, (item) => !!item && validDraft(item)) &&
    Array.isArray(sheets) && sheets.every((sheet, index) =>
      sheet?.id === index + 1 && validInk(sheet.ink) && sheet.ink.length > 0 &&
      (sheet.character === undefined || brushCharacters.includes(sheet.character))) &&
    (hanging === null || sheets.some(({ id }) => id === hanging));
}
