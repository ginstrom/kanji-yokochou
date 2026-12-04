import type { ReviewStatus } from "../curriculum";

export interface Point {
  x: number;
  y: number;
}
export type Stroke = Point[];
export type Ink = Stroke[];

/** One kanji's ordered stroke guide on the 400-unit plane (contract C9). */
export interface StrokeGuide {
  strokes: Ink;                                  // 400-unit plane, stroke order (the scoring polyline, ≤ 8 points per stroke)
  numbers: Point[];                              // stroke-number label positions (from KanjiVG)
  types: string[];                               // KanjiVG kvg:type per stroke, verbatim
  turns: Partial<Record<number, number>>;        // stroke index → index of its bend point in `strokes[i]`
  reviewStatus: ReviewStatus;
}
