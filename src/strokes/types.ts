import type { ReviewStatus } from "../curriculum";

export interface Point {
  x: number;
  y: number;
}
export type Stroke = Point[];
export type Ink = Stroke[];

/** One kanji's ordered stroke guide on the 400-unit plane (contract C9). */
export interface StrokeGuide {
  strokes: Ink;                                  // 400-unit plane, stroke order
  numbers: Point[] | null;                       // stroke-number label positions (null: computed from stroke starts)
  types: string[] | null;                        // KanjiVG kvg:type per stroke (null for hand guides)
  turns: Partial<Record<number, number>>;        // stroke index → index of its bend point
  coaching: readonly string[] | null;            // hand coaching per stroke (null: from types, step 11)
  source: "hand" | "kanjivg";
  reviewStatus: ReviewStatus;
}
