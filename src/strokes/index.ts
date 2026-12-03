import { kanji10 } from "../curriculum";
import type { Kanji10 } from "../curriculum";
import { handGuides } from "./hand";
import kanjivgData from "./kanjivg-k10.json";
import { headerProblems, readKanjivg } from "./kanjivg";
import type { KanjivgHeader } from "./kanjivg";
import { approvedGuides } from "./served";
import type { StrokeGuide } from "./types";

const registry = new Map<Kanji10, StrokeGuide>();

/** The one merge point. A hand guide always wins over a derived one; `null` removes a guide (tests only). */
function register(guides: Partial<Record<Kanji10, StrokeGuide | null>>, { overHand = false } = {}): void {
  for (const [kanji, guide] of Object.entries(guides) as [Kanji10, StrokeGuide | null][]) {
    if (!overHand && registry.get(kanji)?.source === "hand") continue;
    if (guide) registry.set(kanji, guide);
    else registry.delete(kanji);
  }
}

register(handGuides);
// Step 11: the 77 KanjiVG-derived guides, all registered (serving is `hasGuide`'s job). Invalid ones are skipped.
const kanjivg = readKanjivg(kanjivgData, approvedGuides);
register(kanjivg.guides);

/** Problems found while loading the KanjiVG data (empty when every guide loaded); the content check reports them. */
export const kanjivgLoadProblems: readonly string[] = kanjivg.problems;

/** The KanjiVG data file's provenance header, or null when it is invalid. */
export function kanjivgHeader(): KanjivgHeader | null {
  if (headerProblems(kanjivgData).length) return null;
  const { source, release, commit, license, attribution, changes } = kanjivgData as KanjivgHeader;
  return { source, release, commit, license, attribution, changes };
}

/** Any registered guide, served or not. Minigames ask `hasGuide` (brush.ts) instead. */
export function guideFor(kanji: Kanji10): StrokeGuide | undefined {
  return registry.get(kanji);
}

/** Every registered guide, in ledger order. Includes unserved ones: never use it for "what can be practised". */
export function guidedKanji(): Kanji10[] {
  return kanji10.filter((kanji) => registry.has(kanji));
}

/** Test-only: registers, replaces (even a hand guide) or, with `null`, removes guides; returns a function that restores the registry. */
export function registerGuidesForTest(guides: Partial<Record<Kanji10, StrokeGuide | null>>): () => void {
  const before = new Map(registry);
  register(guides, { overHand: true });
  return () => {
    registry.clear();
    for (const [kanji, guide] of before) registry.set(kanji, guide);
  };
}

export type { StrokeGuide } from "./types";
