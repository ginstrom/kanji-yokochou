import type { ReviewStatus } from "../curriculum";

export interface Point {
  x: number;
  y: number;
}
export type Stroke = Point[];
export type Ink = Stroke[];

/** One KanjiVG component group as an inclusive stroke-index range (contract C6); `parent` indexes the same list, or null. */
export interface GuideComponent {
  element: string | null;
  original: string | null;
  position: string | null;
  radical: string | null;
  part: number | null;
  from: number;
  to: number;
  parent: number | null;
}

/** One kanji's ordered stroke guide on the 400-unit plane (contract C9). */
export interface StrokeGuide {
  strokes: Ink;                                  // 400-unit plane, stroke order (the scoring polyline, ≤ 8 points per stroke)
  numbers: Point[];                              // stroke-number label positions (from KanjiVG)
  types: string[];                               // KanjiVG kvg:type per stroke, verbatim
  turns: Partial<Record<number, number>>;        // stroke index → index of its bend point in `strokes[i]` (the scoring polyline, not `demo`; map to the nearest demo point)
  components: readonly GuideComponent[];         // KanjiVG component groups in document order, outermost first (C6). The root group is dropped: 27 kanji have `[]`, meaning "the whole kanji is one component". A split component is several entries joined by `element` + `part`.
  demo: Ink;                                     // demonstration path per stroke: a dense polyline on the plane (C7); nothing reads it before Part C
  reviewStatus: ReviewStatus;
}
