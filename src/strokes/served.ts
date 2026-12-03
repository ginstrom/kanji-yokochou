import type { Kanji10 } from "../curriculum";

// The only place that decides what the minigames serve. Widen by editing `servedKanji` (one line);
// record stroke-order approvals in `approvedGuides` (step 11's loader marks those guides "approved").

/** The first 10 of `kanji10` in ledger order, plus the hand-guided 土 and 水. */
export const servedKanji: readonly Kanji10[] = ["一", "右", "雨", "円", "王", "音", "下", "火", "花", "貝", "土", "水"];
/** Stroke-order review results (user). */
export const approvedGuides: readonly Kanji10[] = [];

const servedSet: ReadonlySet<Kanji10> = new Set(servedKanji);

export function isServed(kanji: Kanji10): boolean {
  return servedSet.has(kanji);
}
