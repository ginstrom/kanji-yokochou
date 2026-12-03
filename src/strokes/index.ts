import { kanji10 } from "../curriculum";
import type { Kanji10 } from "../curriculum";
import { handGuides } from "./hand";
import kanjivgData from "./kanjivg-k10.json";
import { headerProblems, readKanjivg } from "./kanjivg";
import type { KanjivgHeader } from "./kanjivg";
import { approvedGuides } from "./served";
import type { StrokeGuide } from "./types";

let registry = new Map<Kanji10, StrokeGuide>();

/**
 * The one merge point (pure): `current` plus `guides`. A hand guide in `current` always wins over an incoming guide;
 * `overHand` (tests only) lifts that, and `null` removes a guide (tests only).
 */
export function mergeGuides(current: ReadonlyMap<Kanji10, StrokeGuide>, guides: Partial<Record<Kanji10, StrokeGuide | null>>,
  { overHand = false } = {}): Map<Kanji10, StrokeGuide> {
  const merged = new Map(current);
  for (const [kanji, guide] of Object.entries(guides) as [Kanji10, StrokeGuide | null][]) {
    if (!overHand && merged.get(kanji)?.source === "hand") continue;
    if (guide) merged.set(kanji, guide);
    else merged.delete(kanji);
  }
  return merged;
}

function register(guides: Partial<Record<Kanji10, StrokeGuide | null>>, options: { overHand?: boolean } = {}): void {
  registry = mergeGuides(registry, guides, options);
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
  const before = registry;
  register(guides, { overHand: true });
  return () => {
    registry = before;
  };
}

export type { StrokeGuide } from "./types";
