import { describe, expect, it } from "vitest";
import { handCharacters, hasGuide, rainGuide } from "../brush";
import { kanji10 } from "../curriculum";
import { emptyLearning } from "../learning";
import { shuji, orderFilter } from "../minigames/shuji";
import { emptySession, emptySrs, nextCard } from "../scheduler";
import { guideFor, guidedKanji, registerGuidesForTest } from "./index";
import { approvedGuides, isServed, servedKanji } from "./served";
import type { StrokeGuide } from "./types";

const testGuide: StrokeGuide = {
  strokes: [[{ x: 60, y: 100 }, { x: 340, y: 100 }]], numbers: null, types: null, turns: {}, coaching: null,
  source: "kanjivg", reviewStatus: "provisional",
};

describe("stroke guide registry", () => {
  it("holds 雨・土・水 as hand guides, approved, in ledger order", () => {
    expect(guidedKanji()).toEqual(["雨", "水", "土"]);
    expect(handCharacters).toEqual(["雨", "土", "水"]);
    for (const k of handCharacters) {
      const guide = guideFor(k)!;
      expect(guide).toMatchObject({ source: "hand", reviewStatus: "approved", numbers: null, types: null });
    }
    expect(guideFor("雨")!.strokes).toEqual(rainGuide);
    expect(guideFor("雨")!.turns).toEqual({ 2: 1 });
    expect(guideFor("水")!.turns).toEqual({ 0: 2, 1: 1 });
    expect(guideFor("土")!.turns).toEqual({});
    expect(guideFor("土")!.strokes).toHaveLength(3);
    expect(guideFor("水")!.strokes).toHaveLength(4);
    expect(guideFor("雨")!.coaching).toEqual([]);
    expect(guideFor("土")!.coaching).toHaveLength(3);
    expect(guideFor("水")!.coaching).toHaveLength(4);
  });

  it("has no guide for an unregistered kanji", () => {
    expect(guideFor("火")).toBeUndefined();
    expect(guideFor("森")).toBeUndefined();
  });
});

describe("served kanji", () => {
  it("is the first 10 of the ledger plus 土 and 水", () => {
    expect(servedKanji).toHaveLength(12);
    expect(servedKanji.slice(0, 10)).toEqual(kanji10.slice(0, 10));
    expect(servedKanji.slice(10)).toEqual(["土", "水"]);
    expect(kanji10.filter(isServed)).toHaveLength(12);
    for (const k of kanji10) expect(isServed(k)).toBe(servedKanji.includes(k));
    expect(approvedGuides).toEqual([]);
  });

  it("hasGuide needs both a guide and a place in the list", () => {
    for (const k of handCharacters) expect(hasGuide(k)).toBe(true);
    expect(hasGuide("一")).toBe(false);   // served, no guide yet
    expect(hasGuide("森")).toBe(false);   // not served
  });

  it("keeps a registered but unserved kanji out of the minigames", () => {
    const restore = registerGuidesForTest({ 森: testGuide, 一: testGuide });
    try {
      expect(guideFor("森")).toBeDefined();
      expect(hasGuide("森")).toBe(false);
      expect(shuji.content("森", "order")).toBe(false);
      expect(hasGuide("一")).toBe(true);
      const srs = emptySrs(10);
      srs.cards["森:order"] = { due: 1, interval: 1, ease: 2.5, reps: 1, lapses: 0, lastDay: 0 };
      const picked: string[] = [];
      for (let i = 0; i < 6; i++) {
        const next = nextCard({ srs, learning: emptyLearning() }, 10, orderFilter, emptySession());
        if (next) picked.push(next.skill);
      }
      expect(picked.length).toBeGreaterThan(0);
      expect(picked.every((skill) => !skill.startsWith("森"))).toBe(true);
    } finally {
      restore();
    }
    expect(guideFor("森")).toBeUndefined();
    expect(guidedKanji()).toEqual(["雨", "水", "土"]);
  });
});
