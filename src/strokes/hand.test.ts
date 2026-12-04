import { describe, expect, it } from "vitest";
import { coachBrush } from "../brush";
import type { Kanji10 } from "../curriculum";
import { coachingOverrides, overrideFor, overrideProblems } from "./hand";
import { guideFor, registerGuidesForTest } from "./index";
import data from "./kanjivg-k10.json";
import { readKanjivg } from "./kanjivg";
import { typeCoaching } from "./coaching";
import type { Ink, StrokeGuide } from "./types";
import { plane } from "../brush";

const r = (base: string, reading: string) => `<ruby>${base}<rt aria-hidden=\"true\">${reading}</rt></ruby>`;
const mannaka = `${r("真", "ま")}ん${r("中", "なか")}`;
const { guides } = readKanjivg(data, [], { strict: true });
const kanjivg = (kanji: Kanji10): StrokeGuide => guides[kanji]!;

describe("coaching overrides (C3)", () => {
  it("has exactly 雨 土 水, with 8, 3 and 4 entries and 雨's dots null", () => {
    expect(Object.keys(coachingOverrides).sort()).toEqual(["土", "水", "雨"].sort());
    expect([coachingOverrides.雨!.length, coachingOverrides.土!.length, coachingOverrides.水!.length]).toEqual([8, 3, 4]);
    expect(coachingOverrides.雨!.slice(4)).toEqual([null, null, null, null]);
  });

  it("keeps the approved lines byte-identical", () => {
    const lines = (kanji: "雨" | "土" | "水") => coachingOverrides[kanji]!.map((entry) => entry?.line ?? null);
    expect(lines("雨")).toEqual([
      `この ${r("線", "せん")}は、${r("横", "よこ")}に ${r("書", "か")}こう。`,
      `ここから、まっすぐ ${r("下", "した")}へ おろそう。`,
      `${r("横", "よこ")}に ${r("進", "すす")}んで、${r("右", "みぎ")}で ${r("曲", "ま")}がって ${r("下", "した")}へ。`,
      `${mannaka}の ${r("線", "せん")}を、まっすぐ ${r("下", "した")}へ。`,
      null, null, null, null,
    ]);
    expect(lines("土")).toEqual([
      `${r("上", "うえ")}の ${r("横線", "よこせん")}は、${r("少", "すこ")}し ${r("短", "みじか")}く。`,
      `${mannaka}の ${r("線", "せん")}を、まっすぐ ${r("下", "した")}へ。`,
      `${r("下", "した")}の ${r("横線", "よこせん")}を、${r("上", "うえ")}より ${r("長", "なが")}く。`,
    ]);
    expect(lines("水")).toEqual([
      `${mannaka}を ${r("下", "した")}へ。${r("終", "お")}わりで、${r("左", "ひだり")}に はねよう。`,
      `${r("左", "ひだり")}の ${r("線", "せん")}は、${r("曲", "ま")}がってから ${r("下", "した")}へ。`,
      `${r("右上", "みぎうえ")}から、${mannaka}に ${r("向", "む")}かって はらおう。`,
      `${mannaka}から、${r("右下", "みぎした")}へ はらおう。`,
    ]);
  });

  it("overrideFor returns the line, or null for a dot, an unlisted kanji or no such stroke", () => {
    expect(overrideFor("土", 0)).toBe(coachingOverrides.土![0]!.line);
    expect(overrideFor("雨", 4)).toBeNull();
    expect(overrideFor("森", 0)).toBeNull();
    expect(overrideFor("土", 3)).toBeNull();
  });
});

describe("the stroke-index check against the KanjiVG data", () => {
  it("records the expected first characters of the KanjiVG types", () => {
    const types = (kanji: Kanji10) => kanjivg(kanji).types.map((type) => [...type][0]);
    expect(types("土")).toEqual(["㇐", "㇑", "㇐"]);
    expect(types("水")).toEqual(["㇚", "㇇", "㇒", "㇏"]);
    expect(types("雨").slice(0, 4)).toEqual(["㇐", "㇑", "㇆", "㇑"]);
    expect(types("雨").slice(4)).toEqual(["㇔", "㇔", "㇔", "㇔"]);
  });

  it("has no problems", () => {
    expect(overrideProblems((kanji) => guides[kanji])).toEqual([]);
  });

  it("reports each kind of fault", () => {
    const edit = (kanji: Kanji10, change: (guide: StrokeGuide) => StrokeGuide) => (k: Kanji10) =>
      k === kanji ? change(structuredClone(kanjivg(k))) : kanjivg(k);
    expect(overrideProblems((k) => (k === "土" ? undefined : kanjivg(k)))).toEqual(["override 土: no guide"]);
    expect(overrideProblems(edit("水", (g) => ({ ...g, strokes: [...g.strokes, g.strokes[0]], types: [...g.types, "㇐"] }))))
      .toEqual(["override 水: has 4 entries, the guide has 5 strokes"]);
    expect(overrideProblems(edit("土", (g) => ({ ...g, types: [g.types[0], "㇒", g.types[2]] }))))
      .toEqual(["override 土: stroke 2 expects ㇑, the guide has ㇒"]);
  });
});

describe("coachBrush reads the table", () => {
  it("returns the override for the worst stroke of 土 and the type line for 森", () => {
    const restore = registerGuidesForTest({ 土: structuredClone(guideFor("土")!) });
    try {
      const ink = structuredClone(guideFor("土")!.strokes);
      ink[1] = ink[1].map(({ x, y }) => ({ x: x + 60, y }));
      expect(coachBrush("土", ink).message).toBe(overrideFor("土", 1));
    } finally {
      restore();
    }
    const mori = guideFor("森")!;
    const ink = structuredClone(mori.strokes);
    ink[0] = ink[0].map(({ x, y }) => ({ x: x + 120, y: y + 90 }));
    expect(coachBrush("森", ink).message).toBe(typeCoaching(mori.types[0], 1));
  });

  // Stroke guides step 03: 雨 is coached like every kanji, the override first and the type line for its dots.
  const moved = (ink: Ink, index: number, dx: number, dy: number): Ink => ink.map((stroke, i) =>
    i === index ? stroke.map(({ x, y }) => ({ x: Math.min(plane, Math.max(0, x + dx)), y: Math.min(plane, Math.max(0, y + dy)) })) : stroke);

  it("coaches 雨 stroke 3 (the ㇆ turn) drawn without its turn with the stroke 3 override line", () => {
    const guide = guideFor("雨")!;
    const ink = guide.strokes.map((stroke, i) => (i === 2 ? [stroke[0], stroke.at(-1)!] : stroke));
    const coach = coachBrush("雨", ink);
    expect(ink.indexOf(coach.stroke)).toBe(2);
    expect(coach.message).toBe(coachingOverrides.雨![2]!.line);
  });

  it("coaches a moved 雨 dot with the ㇔ type line", () => {
    const guide = guideFor("雨")!;
    const ink = moved(guide.strokes, 5, 25, 20);
    const coach = coachBrush("雨", ink);
    expect(ink.indexOf(coach.stroke)).toBe(5);
    expect(coach.message).toBe(typeCoaching(guide.types[5], 6));
  });

  it.each(["土", "水"] as const)("coaches %s's worst stroke with that stroke's override line", (kanji) => {
    const guide = guideFor(kanji)!;
    const inks = guide.strokes.map((_, i) => moved(guide.strokes, i, 25, 20));
    // 土: a short bottom line (its own stroke is then the worst, not the top line that now looks long).
    if (kanji === "土") inks.push(guide.strokes.map((stroke, i) => (i === 2 ? [{ x: 150, y: 290 }, { x: 250, y: 288 }] : stroke)));
    const worst = new Set<number>();
    for (const ink of inks) {
      const coach = coachBrush(kanji, ink);
      const index = ink.indexOf(coach.stroke);
      worst.add(index);
      expect(coach.message, `${kanji} stroke ${index + 1}`).toBe(coachingOverrides[kanji]![index]!.line);
    }
    expect([...worst].sort()).toEqual(guide.strokes.map((_, i) => i));
  });

  it("gives the neutral result for a kanji with no guide", () => {
    const restore = registerGuidesForTest({ 雨: null });
    try {
      const ink: Ink = [[{ x: 60, y: 60 }, { x: 340, y: 60 }]];
      expect(coachBrush("雨", ink)).toEqual({ stroke: ink[0], guide: [], message: typeCoaching("", 1) });
    } finally {
      restore();
    }
  });
});
