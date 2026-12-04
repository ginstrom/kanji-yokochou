import { describe, expect, it } from "vitest";
import { coachBrush } from "../brush";
import type { Kanji10 } from "../curriculum";
import { coachingOverrides, handGuides, overrideFor, overrideProblems } from "./hand";
import { guideFor, registerGuidesForTest } from "./index";
import data from "./kanjivg-k10.json";
import { readKanjivg } from "./kanjivg";
import { typeCoaching } from "./coaching";
import type { Ink, StrokeGuide } from "./types";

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
    const types = (kanji: Kanji10) => kanjivg(kanji).types!.map((type) => [...type][0]);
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
    expect(overrideProblems(edit("水", (g) => ({ ...g, strokes: [...g.strokes, g.strokes[0]], types: [...g.types!, "㇐"] }))))
      .toEqual(["override 水: has 4 entries, the guide has 5 strokes"]);
    expect(overrideProblems(edit("土", (g) => ({ ...g, types: [g.types![0], "㇒", g.types![2]] }))))
      .toEqual(["override 土: stroke 2 expects ㇑, the guide has ㇒"]);
    expect(overrideProblems(edit("土", (g) => ({ ...g, types: null })))).toEqual(["override 土: the guide has no stroke types"]);
  });
});

/** Per-axis bounding-box normalisation, as brush.ts does for guides up to 3:1. */
function normalised(stroke: Ink[number], ink: Ink): Ink[number] {
  const points = ink.flat();
  const left = Math.min(...points.map(({ x }) => x)), top = Math.min(...points.map(({ y }) => y));
  const width = Math.max(...points.map(({ x }) => x)) - left, height = Math.max(...points.map(({ y }) => y)) - top;
  return stroke.map(({ x, y }) => ({ x: (x - left) / Math.max(width, 1), y: (y - top) / Math.max(height, 1) }));
}

/** Mean of the start-point and end-point distances of two strokes (order-strict). */
function endError(a: Ink[number], b: Ink[number]): number {
  const d = (p: { x: number; y: number }, q: { x: number; y: number }) => Math.hypot(p.x - q.x, p.y - q.y);
  return (d(a[0], b[0]) + d(a.at(-1)!, b.at(-1)!)) / 2;
}

describe("stroke order: the hand guides against KanjiVG", () => {
  const threshold = 0.15;
  it.each(["雨", "土", "水"] as const)("%s: every stroke i matches KanjiVG stroke i, and no other stroke of another type", (kanji) => {
    const hand = handGuides[kanji].strokes, vg = kanjivg(kanji).strokes, types = kanjivg(kanji).types!.map((t) => [...t][0]);
    expect(hand).toHaveLength(vg.length);
    const h = hand.map((s) => normalised(s, hand)), v = vg.map((s) => normalised(s, vg));
    const table = h.map((s, i) => endError(s, v[i]));
    for (const [i, error] of table.entries()) {
      expect(error, `${kanji} stroke ${i + 1} (measured ${error.toFixed(3)})`).toBeLessThan(threshold);
      for (let j = 0; j < v.length; j++) {
        if (j !== i && types[j] !== types[i]) expect(endError(s0(h, i), v[j]), `${kanji} ${i + 1} vs ${j + 1}`).toBeGreaterThan(error * 1.5);
      }
    }
    console.info(`order ${kanji}: ${table.map((e) => e.toFixed(3)).join(" ")}`);
  });
});
const s0 = (ink: Ink, i: number) => ink[i];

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
    expect(coachBrush("森", ink).message).toBe(typeCoaching(mori.types![0], 1));
  });
});
