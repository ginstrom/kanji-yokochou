import { kanji10, type Kanji10 } from "../curriculum";
import { guideFor } from "./index";

// とめ・はね・はらい by the first character of a KanjiVG kvg:type (a CJK stroke shape, U+31C0–U+31EF). Gou (G) = はね,
// a final pie (P) or na (N) = はらい (㇌ HPWG ends in a hook, so it is はね), otherwise とめ. The shape names follow general CJK convention; Japanese school
// handwriting sometimes ends a stroke differently (七's bend is written with a はね, 糸's bends are stops or short
// sweeps). The types where that can happen are on `reviewTypes`, and `endingReviewList()` hands them to the user to decide
// (plan PD9). Per-stroke corrections wait for the Part C design.
export type StrokeEnding = "tome" | "hane" | "harai";

const endings: Record<StrokeEnding, Set<string>> = {
  tome: new Set([..."㇐㇑㇔㇕㇄㇗㇛㇜㇅"]),
  hane: new Set([..."㇚㇟㇁㇆㇈㇖㇙㇀㇉㇌"]),
  harai: new Set([..."㇒㇓㇏㇇㇋"]),
};
// ㇟ ㇀ ㇛ ㇜ ㇁ are the planned set; ㇄ is added because 七's ㇄ is a stop here but a はね in school writing.
const reviewTypes = new Set([..."㇟㇀㇛㇜㇁㇄"]);

const first = (type: string) => [...type][0] ?? "";

/** The ending a KanjiVG kvg:type implies, by its first character; null when the type does not decide it alone. */
export function strokeEnding(type: string): StrokeEnding | null {
  const c = first(type);
  for (const ending of ["tome", "hane", "harai"] as const) if (endings[ending].has(c)) return ending;
  return null;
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
      needsReview(type) ? [{ kanji, stroke, type, ending: strokeEnding(type) }] : [],
    ),
  );
}
