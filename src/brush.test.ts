import { describe, expect, it } from "vitest";
import {
  appendStroke, brushCharacters, brushLessons, coachBrush, brushScore, chooseBrushCharacter, clearDraft, emptyBrush, hasGuide, plane,
  practicePercent, practiceRanks, rainGuide, readBrush, saveSheet, shapeScore, strokeCountMismatch, validBrush,
} from "./brush";
import type { Ink, Stroke } from "./brush";
import { kanji10 } from "./curriculum";
import * as ranksModule from "./ranks";
import { writeAcceptScore } from "./trial";

describe("strokeCountMismatch", () => {
  it("returns the model stroke count when 雨 has one stroke too many", () => {
    const ink: Ink = [...rainGuide, [{ x: 10, y: 10 }, { x: 20, y: 20 }]];
    expect(ink).toHaveLength(9);
    expect(strokeCountMismatch("雨", ink)).toBe(8);
  });

  it("returns null when the stroke count matches", () => {
    expect(strokeCountMismatch("雨", rainGuide)).toBeNull();
  });

  it("returns 3 for 土 written with 2 strokes", () => {
    expect(strokeCountMismatch("土", brushLessons["土"].guide.slice(0, 2))).toBe(3);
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

  it.each(brushCharacters)("accepts %s written in the model's stroke order with a hand's wobble", (character) => {
    seed = 11;
    const scores = Array.from({ length: 200 }, () => brushScore(character, handwritten(brushLessons[character].guide)));
    expect(scores.filter((score) => score !== null && score >= writeAcceptScore)).toHaveLength(200);
  });

  it.each(brushCharacters)("still needs the right stroke count for %s", (character) => {
    seed = 12;
    const ink = handwritten(brushLessons[character].guide);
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

    it.each(brushCharacters)("accepts %s written by hand in any stroke order", (character) => {
      seed = 13;
      const shuffled = (ink: Ink): Ink => {
        const out = [...ink];
        for (let i = out.length - 1; i > 0; i--) {
          const j = Math.floor(random() * (i + 1));
          [out[i], out[j]] = [out[j], out[i]];
        }
        return out;
      };
      const scores = Array.from({ length: 200 }, () => shapeScore(character, shuffled(handwritten(brushLessons[character].guide))));
      expect(scores.filter((score) => score !== null && score >= writeAcceptScore)).toHaveLength(200);
    });

    it.each(brushCharacters)("still needs the right stroke count for %s", (character) => {
      const { guide } = brushLessons[character];
      expect(shapeScore(character, guide.slice(1))).toBeNull();
      expect(shapeScore(character, [...guide, [{ x: 200, y: 200 }, { x: 210, y: 210 }]])).toBeNull();
    });

    it("rejects another character's shape at the right stroke count", () => {
      const soil = brushLessons["土"].guide, water = brushLessons["水"].guide;
      // 土 padded to 8 strokes for 雨; 水 squeezed into 3 strokes for 土; 土 split to 4 strokes for 水.
      expect(shapeScore("雨", [...split(soil[0], 3), ...split(soil[1], 3), ...split(soil[2], 2)])).toBeNull();
      expect(shapeScore("土", [water[0], water[1], [water[2][0], water[3].at(-1)!]])).toBeNull();
      expect(shapeScore("水", [soil[0], soil[1], ...split(soil[2], 2)])).toBeNull();
      expect(shapeScore("土", [...rainGuide.slice(0, 2), rainGuide[3]])).toBeNull();
    });

    it("leaves 習字's brushScore strict about order", () => {
      expect(brushScore("雨", [top, left, hook, middle, dot1, dot3, dot2, dot4])).toBeNull();
    });
  });
});

describe("desk state (step 02; ranks moved to play.ts in step 05)", () => {
  it("starts with no study visit and no practice record", () => {
    expect(emptyBrush().study).toBeNull();
    expect(emptyBrush().practice).toBeUndefined();
  });

  it("re-exports the moved rank names", () => {
    expect(practiceRanks).toBe(ranksModule.practiceRanks);
    expect(practicePercent).toBe(ranksModule.practicePercent);
  });

  it("validBrush accepts a legacy practice record and a study visit, and rejects a bad study", () => {
    const study = {
      card: "雨:order", source: "queue", checks: 1, best: 60, correct: false, firstCorrect: false,
      peeked: false, traced: false, revealed: false,
    };
    expect(validBrush({ ...emptyBrush(), practice: { 雨: { cleared: 1, best: 0 } } })).toBe(true);
    expect(validBrush({ ...emptyBrush(), study })).toBe(true);
    expect(validBrush({ ...emptyBrush(), study: { ...study, checks: -1 } })).toBe(false);
  });

  it("readBrush defaults study to null", () => {
    const { study, ...old } = emptyBrush();
    expect(readBrush(old as never).study).toBeNull();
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
  it("is true for 雨・土・水 only in slice 1", () => {
    expect(kanji10.filter((k) => hasGuide(k))).toEqual(["雨", "水", "土"]);
  });
});

describe("hand coaching copy (step 05 addendum C)", () => {
  const r = (base: string, reading: string) => `<ruby>${base}<rt>${reading}</rt></ruby>`;

  it("writes the 土 and 水 lines in kanji with ruby", () => {
    expect(brushLessons.土.coaching).toEqual([
      `${r("上", "うえ")}の ${r("横線", "よこせん")}は、${r("少", "すこ")}し ${r("短", "みじか")}く。`,
      `${r("真", "ま")}ん${r("中", "なか")}の ${r("線", "せん")}を、まっすぐ ${r("下", "した")}へ。`,
      `${r("下", "した")}の ${r("横線", "よこせん")}を、${r("上", "うえ")}より ${r("長", "なが")}く。`,
    ]);
    expect(brushLessons.水.coaching).toEqual([
      `${r("真", "ま")}ん${r("中", "なか")}を ${r("下", "した")}へ。${r("終", "お")}わりで、${r("左", "ひだり")}に はねよう。`,
      `${r("左", "ひだり")}の ${r("線", "せん")}は、${r("曲", "ま")}がってから ${r("下", "した")}へ。`,
      `${r("右上", "みぎうえ")}から、${r("真", "ま")}ん${r("中", "なか")}に ${r("向", "む")}かって はらおう。`,
      `${r("真", "ま")}ん${r("中", "なか")}から、${r("右下", "みぎした")}へ はらおう。`,
    ]);
  });

  it("writes the 雨 lines in kanji with ruby", () => {
    const reversed = structuredClone(brushLessons.雨.guide);
    reversed[0] = [...reversed[0]].reverse();
    expect(coachBrush("雨", reversed).message).toBe(`${r("左", "ひだり")}から ${r("右", "みぎ")}へ、${r("横", "よこ")}に ${r("書", "か")}こう。`);
    const messages = new Set<string>();
    for (let i = 0; i < 8; i++) {
      const ink = structuredClone(brushLessons.雨.guide);
      ink[i] = ink[i].map(({ x, y }) => ({ x: x + 40, y: y + 25 }));
      messages.add(coachBrush("雨", ink).message);
    }
    for (const message of messages) expect(message).toContain("<ruby>");
  });
});
