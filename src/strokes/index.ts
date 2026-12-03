import { kanji10 } from "../curriculum";
import type { Kanji10 } from "../curriculum";
import { handGuides } from "./hand";
import type { StrokeGuide } from "./types";

const registry = new Map<Kanji10, StrokeGuide>();

/** The one merge point: step 11 adds the KanjiVG guides here, never over a hand guide. */
function register(guides: Partial<Record<Kanji10, StrokeGuide>>): void {
  for (const [kanji, guide] of Object.entries(guides) as [Kanji10, StrokeGuide][]) registry.set(kanji, guide);
}

register(handGuides);

/** Any registered guide, served or not. Minigames ask `hasGuide` (brush.ts) instead. */
export function guideFor(kanji: Kanji10): StrokeGuide | undefined {
  return registry.get(kanji);
}

/** Every registered guide, in ledger order. Includes unserved ones: never use it for "what can be practised". */
export function guidedKanji(): Kanji10[] {
  return kanji10.filter((kanji) => registry.has(kanji));
}

/** Test-only: registers (or replaces) guides and returns a function that restores the registry. */
export function registerGuidesForTest(guides: Partial<Record<Kanji10, StrokeGuide>>): () => void {
  const before = new Map(registry);
  register(guides);
  return () => {
    registry.clear();
    for (const [kanji, guide] of before) registry.set(kanji, guide);
  };
}

export type { StrokeGuide } from "./types";
