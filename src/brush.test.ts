import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { guideFor, registerGuidesForTest } from "./strokes";
import { coachingOverrides, overrideFor } from "./strokes/hand";
import {
  appendStroke, coachBrush, brushScore, chooseBrushCharacter, clearDraft, emptyBrush, hasGuide, plane,
  practicePercent, practiceRanks, saveSheet, shapeScore, strokeCountMismatch, validBrush,
} from "./brush";
import type { Ink, Stroke } from "./brush";
import { kanji10 } from "./curriculum";
import * as ranksModule from "./ranks";
import { writeAcceptScore } from "./trial";
import { makeGuide } from "./test-support/guides";

/** The three kanji that had hand guides until stroke guides step 03; now KanjiVG guides like the rest. */
const formerHand = ["雨", "土", "水"] as const;
const rain = (): Ink => guideFor("雨")!.strokes;

describe("strokeCountMismatch", () => {
  it("returns the model stroke count when 雨 has one stroke too many", () => {
    const ink: Ink = [...rain(), [{ x: 10, y: 10 }, { x: 20, y: 20 }]];
    expect(ink).toHaveLength(9);
    expect(strokeCountMismatch("雨", ink)).toBe(8);
  });

  it("returns null when the stroke count matches", () => {
    expect(strokeCountMismatch("雨", rain())).toBeNull();
  });

  it("returns 3 for 土 written with 2 strokes", () => {
    expect(strokeCountMismatch("土", guideFor("土")!.strokes.slice(0, 2))).toBe(3);
  });

  it("returns null for empty ink", () => {
    expect(strokeCountMismatch("雨", [])).toBeNull();
  });
});

describe("brushScore at the trial's accept score (identity, not beauty)", () => {
  // Verification round: a playtester's 雨 was refused every time. These pin what the scorer accepts.
  let seed = 1;
  const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const gauss = (): number => Math.sqrt(-2 * Math.log(random() + 1e-12)) * Math.cos(2 * Math.PI * random());
  const clamp = (value: number): number => Math.round(Math.min(plane, Math.max(0, value)));

  /** The model strokes as a hand might write them: densely sampled, wobbly, each stroke nudged, the whole re-sized and moved. */
  function handwritten(guide: Ink): Ink {
    const size = 0.8 + random() * 0.35, wide = size * (1 + gauss() * 0.06);
    const moveX = gauss() * 25, moveY = gauss() * 25;
    return guide.map((stroke) => {
      const nudgeX = gauss() * 8, nudgeY = gauss() * 8;
      const out: Stroke = [];
      for (let i = 1; i < stroke.length; i++) {
        const a = stroke[i - 1], b = stroke[i];
        const steps = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 6));
        for (let k = i === 1 ? 0 : 1; k <= steps; k++) {
          const x = a.x + (b.x - a.x) * k / steps, y = a.y + (b.y - a.y) * k / steps;
          out.push({ x: clamp(200 + (x - 200) * wide + moveX + nudgeX + gauss() * 3),
            y: clamp(200 + (y - 200) * size + moveY + nudgeY + gauss() * 3) });
        }
      }
      return out;
    });
  }

  it.each(formerHand)("accepts %s written in the model's stroke order with a hand's wobble", (character) => {
    seed = 11;
    const scores = Array.from({ length: 200 }, () => brushScore(character, handwritten(guideFor(character)!.strokes)));
    expect(scores.filter((score) => score !== null && score >= writeAcceptScore)).toHaveLength(200);
  });

  it.each(formerHand)("still needs the right stroke count for %s", (character) => {
    seed = 12;
    const ink = handwritten(guideFor(character)!.strokes);
    expect(brushScore(character, ink.slice(1))).toBeNull();
    expect(brushScore(character, [...ink, [{ x: 200, y: 200 }, { x: 210, y: 210 }]])).toBeNull();
  });

  // The playtester's last 雨 (screenshot g1), read back onto the 400-unit plane. Its shape passes in the model order.
  const plain = (points: number[][]): Stroke => points.map(([x, y]) => ({ x: Math.round((x - 60) / 660 * 400), y: Math.round((y - 648) / 662 * 400) }));
  const playtest = {
    top: plain([[148, 738], [630, 733]]), left: plain([[213, 848], [217, 1197]]), hook: plain([[210, 848], [568, 848], [568, 1145], [508, 1215]]),
    middle: plain([[390, 730], [390, 1207]]), dot1: plain([[270, 958], [340, 1008]]), dot2: plain([[270, 1098], [340, 1145]]),
    dot3: plain([[440, 958], [512, 1008]]), dot4: plain([[440, 1098], [512, 1145]]),
  };

  it("accepts the playtester's 雨 shape in the model stroke order", () => {
    const { top, left, hook, middle, dot1, dot2, dot3, dot4 } = playtest;
    expect(brushScore("雨", [top, left, hook, middle, dot1, dot2, dot3, dot4])).toBeGreaterThanOrEqual(writeAcceptScore);
  });

  it("does not recognise the same 雨 shape in another stroke order (strokes are matched in order)", () => {
    const { top, left, hook, middle, dot1, dot2, dot3, dot4 } = playtest;
    expect(brushScore("雨", [top, left, hook, middle, dot1, dot3, dot2, dot4])).toBeNull();
    expect(brushScore("雨", [top, middle, left, hook, dot1, dot2, dot3, dot4])).toBeNull();
  });

  describe("shapeScore (trial writing: shape only, any stroke order)", () => {
    const { top, left, hook, middle, dot1, dot2, dot3, dot4 } = playtest;
    const reversed = (stroke: Stroke): Stroke => [...stroke].reverse();
    /** Splits each stroke into `parts` pieces, so another character's shape can reach the right stroke count. */
    const split = (stroke: Stroke, parts: number): Stroke[] => Array.from({ length: parts }, (_, k) => {
      const at = (t: number) => ({ x: Math.round(stroke[0].x + (stroke.at(-1)!.x - stroke[0].x) * t), y: Math.round(stroke[0].y + (stroke.at(-1)!.y - stroke[0].y) * t) });
      return [at(k / parts), at((k + 1) / parts)];
    });

    it("accepts the playtester's 雨 with the dots row by row and with the centre vertical second", () => {
      expect(shapeScore("雨", [top, left, hook, middle, dot1, dot3, dot2, dot4])).toBeGreaterThanOrEqual(writeAcceptScore);
      expect(shapeScore("雨", [top, middle, left, hook, dot1, dot2, dot3, dot4])).toBeGreaterThanOrEqual(writeAcceptScore);
      expect(shapeScore("雨", [top, middle, left, hook, dot1, dot3, dot2, dot4])).toBeGreaterThanOrEqual(writeAcceptScore);
    });

    it("scores the model order the same as brushScore", () => {
      const ink = [top, left, hook, middle, dot1, dot2, dot3, dot4];
      expect(shapeScore("雨", ink)).toBe(brushScore("雨", ink));
    });

    it("ignores the direction of a stroke", () => {
      expect(shapeScore("雨", [top, left, hook, middle, reversed(dot1), dot2, reversed(dot3), dot4])).toBeGreaterThanOrEqual(writeAcceptScore);
    });

    it.each(formerHand)("accepts %s written by hand in any stroke order", (character) => {
      seed = 13;
      const shuffled = (ink: Ink): Ink => {
        const out = [...ink];
        for (let i = out.length - 1; i > 0; i--) {
          const j = Math.floor(random() * (i + 1));
          [out[i], out[j]] = [out[j], out[i]];
        }
        return out;
      };
      const scores = Array.from({ length: 200 }, () => shapeScore(character, shuffled(handwritten(guideFor(character)!.strokes))));
      expect(scores.filter((score) => score !== null && score >= writeAcceptScore)).toHaveLength(200);
    });

    it.each(formerHand)("still needs the right stroke count for %s", (character) => {
      const guide = guideFor(character)!.strokes;
      expect(shapeScore(character, guide.slice(1))).toBeNull();
      expect(shapeScore(character, [...guide, [{ x: 200, y: 200 }, { x: 210, y: 210 }]])).toBeNull();
    });

    it("rejects another character's shape at the right stroke count", () => {
      const soil = guideFor("土")!.strokes, water = guideFor("水")!.strokes;
      // 土 padded to 8 strokes for 雨; 水 squeezed into 3 strokes for 土; 土 split to 4 strokes for 水.
      expect(shapeScore("雨", [...split(soil[0], 3), ...split(soil[1], 3), ...split(soil[2], 2)])).toBeNull();
      expect(shapeScore("土", [water[0], water[1], [water[2][0], water[3].at(-1)!]])).toBeNull();
      expect(shapeScore("水", [soil[0], soil[1], ...split(soil[2], 2)])).toBeNull();
      expect(shapeScore("土", [...rain().slice(0, 2), rain()[3]])).toBeNull();
    });

    it("leaves 習字's brushScore strict about order", () => {
      expect(brushScore("雨", [top, left, hook, middle, dot1, dot3, dot2, dot4])).toBeNull();
    });
  });
});

describe("desk state (step 02; ranks moved to play.ts in step 05)", () => {
  it("starts with no study visit and no practice record", () => {
    expect(emptyBrush().study).toBeNull();
    expect(emptyBrush()).not.toHaveProperty("practice");
  });

  it("re-exports the moved rank names", () => {
    expect(practiceRanks).toBe(ranksModule.practiceRanks);
    expect(practicePercent).toBe(ranksModule.practicePercent);
  });

  it("validBrush accepts a study visit, rejects a bad study, and ignores a stray practice key (PD6)", () => {
    const study = {
      card: "雨:order", source: "queue", checks: 1, best: 60, correct: false, firstCorrect: false,
      peeked: false, traced: false, revealed: false,
    };
    // Player-onboarding step 02: an undeclared key is tolerated and kept, as PD6 does for the save.
    expect(validBrush({ ...emptyBrush(), practice: { 雨: { cleared: 9, best: 0 } } })).toBe(true);
    expect(validBrush({ ...emptyBrush(), practice: "junk" })).toBe(true);
    expect(validBrush({ ...emptyBrush(), study })).toBe(true);
    expect(validBrush({ ...emptyBrush(), study: { ...study, checks: -1 } })).toBe(false);
  });

  it("validBrush saves only the desk modes: じぶんで (recall) is never written, so it is rejected", () => {
    expect(validBrush({ ...emptyBrush(), mode: "model" })).toBe(true);
    expect(validBrush({ ...emptyBrush(), mode: "trace" })).toBe(true);
    expect(validBrush({ ...emptyBrush(), mode: "recall" })).toBe(false);
  });

  it("validBrush requires every field the type declares (PD6): no default is filled in for an old brush", () => {
    const sheet = { id: 1, ink: [[{ x: 10, y: 20 }, { x: 200, y: 200 }]], character: "雨" };
    expect(validBrush({ ...emptyBrush(), sheets: [sheet], hanging: 1 })).toBe(true);
    const { character: _c, ...noCharacterSheet } = sheet;
    expect(validBrush({ ...emptyBrush(), sheets: [noCharacterSheet] })).toBe(false);
    for (const key of ["character", "study", "drafts", "sheets", "hanging"] as const) {
      const { [key]: _, ...without } = emptyBrush();
      expect(validBrush(without), key).toBe(false);
    }
  });
});

describe("sheet trace flag (PD3, step 04 review N5)", () => {
  const stroke = (): Stroke => [{ x: 100, y: 100 }, { x: 300, y: 100 }];

  it("marks the sheet traced when a stroke is drawn in なぞり, and not in おてほん", () => {
    const brush = emptyBrush();
    appendStroke(brush, stroke());
    expect(brush.traced).toBeFalsy();
    brush.mode = "trace";
    appendStroke(brush, stroke());
    expect(brush.traced).toBe(true);
  });

  it("stays set after a switch to おてほん and clears only with the sheet", () => {
    const brush = emptyBrush();
    brush.mode = "trace";
    appendStroke(brush, stroke());
    brush.mode = "model";
    appendStroke(brush, stroke());
    expect(brush.traced).toBe(true);
    clearDraft(brush);
    expect(brush.traced).toBeFalsy();

    brush.mode = "trace";
    appendStroke(brush, stroke());
    saveSheet(brush);
    expect(brush.traced).toBeFalsy();
  });

  it("is not set by a blocked stroke on a checked sheet", () => {
    const brush = emptyBrush();
    appendStroke(brush, stroke());
    brush.checked = true;
    brush.mode = "trace";
    expect(appendStroke(brush, stroke())).toBe(false);
    expect(brush.traced).toBeFalsy();
  });

  it("is parked and restored with the draft when the kanji changes", () => {
    const brush = emptyBrush();
    brush.mode = "trace";
    appendStroke(brush, stroke());
    chooseBrushCharacter(brush, "土");
    expect(brush.traced).toBeFalsy();
    expect(brush.drafts.雨?.traced).toBe(true);
    chooseBrushCharacter(brush, "雨");
    expect(brush.traced).toBe(true);
  });

  it("is validated as an optional boolean on the draft and parked drafts", () => {
    expect(validBrush({ ...emptyBrush(), traced: true, draft: [stroke()] })).toBe(true);
    expect(validBrush({ ...emptyBrush(), traced: "yes" })).toBe(false);
    expect(validBrush({ ...emptyBrush(), drafts: { 土: { draft: [stroke()], checked: false, passedRank: null, traced: 1 } } }))
      .toBe(false);
  });
});

describe("hasGuide", () => {
  it("is true for exactly the 12 served kanji (step 11: all 80 have a guide)", () => {
    expect(kanji10.filter((k) => hasGuide(k))).toEqual(["一", "右", "雨", "円", "王", "音", "下", "火", "花", "貝", "水", "土"]);
  });
});

describe("hand coaching copy (step 05 addendum C)", () => {
  const r = (base: string, reading: string) => `<ruby>${base}<rt aria-hidden=\"true\">${reading}</rt></ruby>`;

  it("writes the 土 and 水 lines in kanji with ruby", () => {
    expect(coachingOverrides.土!.map((entry) => entry!.line)).toEqual([
      `${r("上", "うえ")}の ${r("横線", "よこせん")}は、${r("少", "すこ")}し ${r("短", "みじか")}く。`,
      `${r("真", "ま")}ん${r("中", "なか")}の ${r("線", "せん")}を、まっすぐ ${r("下", "した")}へ。`,
      `${r("下", "した")}の ${r("横線", "よこせん")}を、${r("上", "うえ")}より ${r("長", "なが")}く。`,
    ]);
    expect(coachingOverrides.水!.map((entry) => entry!.line)).toEqual([
      `${r("真", "ま")}ん${r("中", "なか")}を ${r("下", "した")}へ。${r("終", "お")}わりで、${r("左", "ひだり")}に はねよう。`,
      `${r("左", "ひだり")}の ${r("線", "せん")}は、${r("曲", "ま")}がってから ${r("下", "した")}へ。`,
      `${r("右上", "みぎうえ")}から、${r("真", "ま")}ん${r("中", "なか")}に ${r("向", "む")}かって はらおう。`,
      `${r("真", "ま")}ん${r("中", "なか")}から、${r("右下", "みぎした")}へ はらおう。`,
    ]);
  });

  it("writes the 雨 lines in kanji with ruby", () => {
    const reversed = structuredClone(guideFor("雨")!.strokes);
    reversed[0] = [...reversed[0]].reverse();
    // Stroke guides step 03: the ink-dependent 「左から 右へ」 hint is gone (Part C input); the stroke's own line remains.
    expect(coachBrush("雨", reversed).message).toBe(`この ${r("線", "せん")}は、${r("横", "よこ")}に ${r("書", "か")}こう。`);
    const messages = new Set<string>();
    for (let i = 0; i < 8; i++) {
      const ink = structuredClone(guideFor("雨")!.strokes);
      ink[i] = ink[i].map(({ x, y }) => ({ x: x + 40, y: y + 25 }));
      messages.add(coachBrush("雨", ink).message);
    }
    for (const message of messages) expect(message).toContain("<ruby>");
  });
});

describe("no kanji-specific scoring rule (stroke guides step 03)", () => {
  it("scores the same strokes the same whether they are registered as 雨 or as 土", () => {
    const strokes = structuredClone(guideFor("雨")!.strokes);
    const restore = registerGuidesForTest({ 雨: makeGuide(strokes), 土: makeGuide(strokes) });
    try {
      // One stroke moved right by dx: far enough (80-100) to fall between the general rule (0.36) and 雨's old 0.26/0.3.
      const moved = (index: number, dx: number): Ink => strokes.map((stroke, i) =>
        i === index ? stroke.map(({ x, y }) => ({ x: Math.min(plane, x + dx), y })) : stroke);
      const inks: Ink[] = [strokes, [...strokes].reverse(), strokes.slice(1), moved(0, 30), moved(0, 100), moved(3, 80), moved(3, 90),
        moved(5, 90), strokes.map((stroke) => stroke.map(({ x, y }) => ({ x: Math.round(200 + (x - 200) * 0.7), y })))];
      for (const [i, ink] of inks.entries()) {
        expect(brushScore("雨", ink), `ink ${i}`).toBe(brushScore("土", ink));
        expect(shapeScore("雨", ink), `ink ${i}`).toBe(shapeScore("土", ink));
      }
    } finally {
      restore();
    }
  });
});

describe("scorer on thin and tall guides (step 10)", () => {
  const line = (x1: number, y1: number, x2: number, y2: number): Stroke => [{ x: x1, y: y1 }, { x: x2, y: y2 }];
  const one: Ink = [line(60, 200, 340, 200)];
  const vertical: Ink = [line(200, 60, 200, 340)];
  const kawa: Ink = [line(100, 70, 105, 330), line(200, 60, 200, 340), line(300, 70, 295, 330)];
  const guideOf = (strokes: Ink) => makeGuide(strokes);
  const jitter = (ink: Ink, seed: number): Ink => {
    let s = seed;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    return ink.map((stroke) => stroke.map(({ x, y }) => ({ x: Math.round(x + (r() * 2 - 1) * 8), y: Math.round(y + (r() * 2 - 1) * 8) })));
  };
  let restore = () => {};
  beforeEach(() => { restore = registerGuidesForTest({ 一: guideOf(one), 十: guideOf(vertical), 川: guideOf(kawa) }); });
  afterEach(() => restore());

  it.each([["一", one], ["十", vertical], ["川", kawa]] as const)("scores %s against itself and a ±8 jitter", (kanji, strokes) => {
    expect(brushScore(kanji, strokes)).toBeGreaterThanOrEqual(96);
    expect(shapeScore(kanji, strokes)).toBeGreaterThanOrEqual(96);
    for (let seed = 1; seed <= 20; seed++) expect(brushScore(kanji, jitter(strokes, seed))).toBeGreaterThanOrEqual(50);
  });

  it("does not reject a thin 一 on height, but rejects a short one on width", () => {
    expect(brushScore("一", [line(100, 200, 300, 206)])).toBeGreaterThanOrEqual(90);
    expect(shapeScore("一", [line(100, 200, 300, 206)])).toBeGreaterThanOrEqual(90);
    expect(brushScore("一", [line(100, 200, 160, 200)])).toBeNull();
    expect(shapeScore("一", [line(100, 200, 160, 200)])).toBeNull();
  });

  it("checks the vertical axis of a vertical guide, not the horizontal", () => {
    expect(brushScore("十", [line(200, 60, 206, 340)])).toBeGreaterThanOrEqual(90);
    expect(brushScore("十", [line(200, 100, 200, 160)])).toBeNull();
  });

  it("still scores a 一 written as a slanted line below D", () => {
    expect(brushScore("一", [line(60, 120, 340, 280)]) ?? 0).toBeLessThan(50);
  });

  it("keeps the size check on both axes for a guide that fills both", () => {
    expect(brushScore("川", kawa.map((s) => s.map(({ x, y }) => ({ x: Math.round(x / 3 + 130), y }))))).toBeNull();
  });

  it("coaches with the generic line and a guide on the ink's box for a guide without coaching", () => {
    const coach = coachBrush("川", [line(100, 70, 105, 330), line(200, 60, 200, 340), line(300, 70, 250, 330)]);
    expect(coach.message).toContain("3");
    expect(coach.message).toContain("画目");
    expect(coach.guide).toHaveLength(2);
    expect(coach.guide[1].y).toBeGreaterThan(300);
  });

  it("returns null for a kanji with no guide", () => {
    const drop = registerGuidesForTest({ 火: null });
    try {
      expect(brushScore("火", [line(60, 60, 340, 340)])).toBeNull();
      expect(shapeScore("火", [line(60, 60, 340, 340)])).toBeNull();
      expect(strokeCountMismatch("火", [line(60, 60, 340, 340)])).toBeNull();
    } finally {
      drop();
    }
  });
});

describe("derived guides (step 11)", () => {
  const r = (base: string, reading: string) => `<ruby>${base}<rt aria-hidden=\"true\">${reading}</rt></ruby>`;
  const nudge = (ink: Ink): Ink => ink.map((stroke, i) =>
    stroke.map(({ x, y }, j) => ({ x: Math.min(plane, x + ((i + j) % 3) * 3 - 3), y: Math.min(plane, y + ((i * 2 + j) % 3) * 3 - 3) })));

  it.each(["森", "一", "川"] as const)("AC6: %s written in model order with a small jitter clears D", (kanji) => {
    const strokes = guideFor(kanji)!.strokes;
    expect(strokes).toHaveLength({ 森: 12, 一: 1, 川: 3 }[kanji]);
    expect(brushScore(kanji, nudge(strokes))).toBeGreaterThanOrEqual(50);
  });

  it("coaches 土 with its hand line and 森 with the line for the worst stroke's KanjiVG type", () => {
    const tsuchi = structuredClone(guideFor("土")!.strokes);
    tsuchi[1] = tsuchi[1].map(({ x, y }) => ({ x: x + 60, y }));
    expect(coachBrush("土", tsuchi).message).toBe(overrideFor("土", 1));

    const mori = guideFor("森")!;
    const off = mori.types.findIndex((type) => type.startsWith("㇒"));
    const ink = structuredClone(mori.strokes);
    ink[off] = ink[off].map(({ x, y }) => ({ x: Math.max(0, x - 50), y: Math.min(plane, y + 40) }));
    const coach = coachBrush("森", ink);
    expect(coach.stroke).toBe(ink[off]);
    expect(coach.message).toBe(`${off + 1}${r("画目", "かくめ")}は、${r("左下", "ひだりした")}へ はらおう。`);
  });
});
