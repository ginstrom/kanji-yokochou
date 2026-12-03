import { describe, expect, it } from "vitest";
import { handCharacters, hasGuide, rainGuide } from "../brush";
import { kanji10 } from "../curriculum";
import type { Kanji10 } from "../curriculum";
import { emptyLearning, recordSceneExposure } from "../learning";
import { createSession } from "../play";
import { newProgress } from "../progress";
import { shuji, queueFilter } from "../minigames/shuji";
import { emptySession, emptySrs, nextCard } from "../scheduler";
import { guideFor, guidedKanji, registerGuidesForTest } from "./index";
import { approvedGuides, isServed, servedKanji } from "./served";
import type { StrokeGuide } from "./types";

const testGuide: StrokeGuide = {
  strokes: [[{ x: 60, y: 100 }, { x: 340, y: 100 }]], numbers: null, types: null, turns: {}, coaching: null,
  source: "kanjivg", reviewStatus: "provisional",
};

describe("stroke guide registry", () => {
  it("holds 雨・土・水 as hand guides, approved", () => {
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

  it("has a derived guide for every other kanji, served or not (step 11)", () => {
    expect(guideFor("火")).toMatchObject({ source: "kanjivg", reviewStatus: "provisional" });
    expect(guideFor("森")).toMatchObject({ source: "kanjivg", reviewStatus: "provisional" });
  });

  it("can drop a guide for a test and restore it", () => {
    const kept = guideFor("森");
    const restore = registerGuidesForTest({ 森: null });
    expect(guideFor("森")).toBeUndefined();
    expect(guidedKanji()).toHaveLength(79);
    restore();
    expect(guideFor("森")).toBe(kept);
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
    expect(kanji10.filter(hasGuide)).toEqual(kanji10.filter(isServed));
    for (const k of ["森", "川", "学"] as const) {
      expect(guideFor(k)).toBeDefined();
      expect(hasGuide(k)).toBe(false);   // guided, not served
    }
    const restore = registerGuidesForTest({ 一: null });
    try {
      expect(hasGuide("一")).toBe(false);   // served, no guide
    } finally {
      restore();
    }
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
        const next = nextCard({ srs, learning: emptyLearning() }, 10, queueFilter, emptySession());
        if (next) picked.push(next.skill);
      }
      expect(picked.length).toBeGreaterThan(0);
      expect(picked.every((skill) => !skill.startsWith("森"))).toBe(true);
    } finally {
      restore();
    }
    expect(guideFor("森")?.source).toBe("kanjivg");
    expect(guidedKanji()).toEqual([...kanji10]);
  });

  it("queues only served kanji: 雨 first, at most 5 new a day, never 森 (step 11)", () => {
    const first = 10;
    const p = newProgress(first);
    recordSceneExposure(p.learning, "plant", first);
    const introduced: string[][] = [];
    for (let day = first; day < first + 5; day++) {
      const session = createSession({ current: () => p, day: () => day, game: "shuji", filter: queueFilter });
      const today: string[] = [];
      for (let i = 0; i < 60; i++) {
        const visit = session.next();
        if (!visit) break;
        if (visit.source === "new") today.push(visit.card);
        const writing = visit.card.endsWith(":write");   // step 06: the queue also serves write cards
        session.attempt({ score: 70, correct: writing || undefined, mode: writing ? "recall" : "model", peeked: false });
        session.commit();
      }
      expect(session.next()).toBeNull();
      introduced.push(today);
    }
    expect(introduced[0][0]).toBe("雨:order");
    expect(introduced.every((day) => day.length <= 5)).toBe(true);
    const all = introduced.flat().map((card) => card.split(":")[0] as Kanji10);
    expect(all.every(isServed)).toBe(true);
    expect(new Set(all)).toEqual(new Set(servedKanji));
    expect(all).not.toContain("森");
  });
});
