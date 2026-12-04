import { ruby } from "../scenes";
import type { Kanji10 } from "../curriculum";
import type { StrokeGuide } from "./types";

// Hand-written coaching for 雨・土・水 (step 05 addendum C): natural kanji with ruby under the furigana setting.
// Since stroke guides step 03 their guides come from KanjiVG; only these lines stay project-owned.
const ue = ruby("上", "うえ");
const shita = ruby("下", "した");
const hidari = ruby("左", "ひだり");
const sen = ruby("線", "せん");
const yokosen = ruby("横線", "よこせん");
const sukoshi = ruby("少", "すこ");
const naga = ruby("長", "なが");
const bent = ruby("曲", "ま");
const yoko = ruby("横", "よこ");
const kakou = `${ruby("書", "か")}こう`;
const mannaka = `${ruby("真", "ま")}ん${ruby("中", "なか")}`;

/** One stroke's hand-written line. `type` is the first character of the KanjiVG kvg:type it was written for. */
export interface CoachingOverride { readonly type: string; readonly line: string }

const o = (type: string, line: string): CoachingOverride => ({ type, line });

/** Index = 0-based stroke in the KanjiVG guide; null = that stroke uses typeCoaching. Length = the guide's stroke count. */
export const coachingOverrides: Partial<Record<Kanji10, readonly (CoachingOverride | null)[]>> = {
  雨: [
    o("㇐", `この ${sen}は、${yoko}に ${kakou}。`),
    o("㇑", `ここから、まっすぐ ${shita}へ おろそう。`),
    o("㇆", `${yoko}に ${ruby("進", "すす")}んで、${ruby("右", "みぎ")}で ${bent}がって ${shita}へ。`),
    o("㇑", `${mannaka}の ${sen}を、まっすぐ ${shita}へ。`),
    null, null, null, null,
  ],
  土: [
    o("㇐", `${ue}の ${yokosen}は、${sukoshi}し ${ruby("短", "みじか")}く。`),
    o("㇑", `${mannaka}の ${sen}を、まっすぐ ${shita}へ。`),
    o("㇐", `${shita}の ${yokosen}を、${ue}より ${naga}く。`),
  ],
  水: [
    o("㇚", `${mannaka}を ${shita}へ。${ruby("終", "お")}わりで、${hidari}に はねよう。`),
    o("㇇", `${hidari}の ${sen}は、${bent}がってから ${shita}へ。`),
    o("㇒", `${ruby("右上", "みぎうえ")}から、${mannaka}に ${ruby("向", "む")}かって はらおう。`),
    o("㇏", `${mannaka}から、${ruby("右下", "みぎした")}へ はらおう。`),
  ],
};

export function overrideFor(kanji: Kanji10, stroke: number): string | null {
  return coachingOverrides[kanji]?.[stroke]?.line ?? null;
}

/** Each override against a guide lookup: the guide exists, its length matches, and each entry's type matches. */
export function overrideProblems(guideOf: (kanji: Kanji10) => StrokeGuide | undefined): string[] {
  const problems: string[] = [];
  for (const [kanji, entries] of Object.entries(coachingOverrides) as [Kanji10, readonly (CoachingOverride | null)[]][]) {
    const guide = guideOf(kanji);
    if (!guide) { problems.push(`override ${kanji}: no guide`); continue; }
    if (entries.length !== guide.strokes.length) {
      problems.push(`override ${kanji}: has ${entries.length} entries, the guide has ${guide.strokes.length} strokes`);
      continue;
    }
    entries.forEach((entry, i) => {
      const actual = [...guide.types[i]][0];
      if (entry && entry.type !== actual) problems.push(`override ${kanji}: stroke ${i + 1} expects ${entry.type}, the guide has ${actual}`);
    });
  }
  return problems;
}
