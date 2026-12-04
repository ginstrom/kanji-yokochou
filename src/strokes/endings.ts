import { kanji10, type Kanji10 } from "../curriculum";
import { guideFor } from "./index";

// とめ・はね・はらい by the first character of a KanjiVG kvg:type (a CJK stroke shape, U+31C0–U+31EF). Gou (G) = はね,
// a final pie (P) or na (N) = はらい (㇌ HPWG ends in a hook, so it is はね), otherwise とめ. The shape names follow general CJK convention; Japanese school
// handwriting sometimes ends a stroke differently (七's bend is written with a はね, 糸's bends are stops or short
// sweeps). The types where that can happen are on `reviewTypes`, and `endingReviewList()` hands them to the user to decide
// (plan PD9). Decided exceptions are per-stroke `endingOverrides`; the type mapping itself never changes for them.
export type StrokeEnding = "tome" | "hane" | "harai";

const endings: Record<StrokeEnding, Set<string>> = {
  tome: new Set([..."㇐㇑㇔㇕㇄㇗㇛㇜㇅"]),
  hane: new Set([..."㇚㇟㇁㇆㇈㇖㇙㇀㇉㇌"]),
  harai: new Set([..."㇒㇓㇏㇇㇋"]),
};
// ㇟ ㇀ ㇛ ㇜ ㇁ are the planned set; ㇄ is added because 七's ㇄ is a stop here but a はね in school writing.
const reviewTypes = new Set([..."㇟㇀㇛㇜㇁㇄"]);

/** Decided per-stroke endings (0-based stroke) that differ from the type mapping. User, 2026-12-04: 七's 2nd stroke is a
 *  はね (school convention) although KanjiVG's ㇄ has no hook. Every other review-list proposal was accepted as is. */
export const endingOverrides: Partial<Record<Kanji10, Record<number, StrokeEnding>>> = { 七: { 1: "hane" } };

const first = (type: string) => [...type][0] ?? "";

/** The ending a KanjiVG kvg:type implies, by its first character; null when the type does not decide it alone. */
export function strokeEnding(type: string): StrokeEnding | null {
  const c = first(type);
  for (const ending of ["tome", "hane", "harai"] as const) if (endings[ending].has(c)) return ending;
  return null;
}

/** The ending of one stroke of a registered guide: the decided override, else the type's; null when undecided. */
export function endingFor(kanji: Kanji10, stroke: number): StrokeEnding | null {
  const override = endingOverrides[kanji]?.[stroke];
  if (override) return override;
  const type = guideFor(kanji)?.types[stroke];
  return type === undefined ? null : strokeEnding(type);
}

function needsReview(type: string): boolean {
  const ending = strokeEnding(type);
  if (ending === null || reviewTypes.has(first(type))) return true;
  return type.split("/").some((part) => strokeEnding(part) !== ending);
}

/** Strokes of the registered guides whose ending needs a reviewer: null from strokeEnding, a "/" alternative with a
 *  different ending, or a type on the review list (PD9). Ledger order. */
export function endingReviewList(): { kanji: Kanji10; stroke: number; type: string; ending: StrokeEnding | null }[] {
  return kanji10.flatMap((kanji) =>
    (guideFor(kanji)?.types ?? []).flatMap((type, stroke) =>
      needsReview(type) ? [{ kanji, stroke, type, ending: endingFor(kanji, stroke) }] : [],
    ),
  );
}
