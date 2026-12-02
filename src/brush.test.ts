import { describe, expect, it } from "vitest";
import {
  brushCharacters, brushLessons, brushScore, emptyBrush, hasGuide, plane, practicePercent, practiceRanks, rainGuide, rankProgress, readBrush,
  recordBrushAttempt, shapeScore, strokeCountMismatch, validBrush,
} from "./brush";
import type { Ink, Stroke } from "./brush";
import { kanji10 } from "./curriculum";
import * as ranksModule from "./ranks";
import type { Ranks } from "./ranks";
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

describe("desk ranks (step 02: ranks.shuji with the なぞり cap)", () => {
  const atC = () => {
    const brush = emptyBrush();
    brush.character = "雨";
    brush.draft = structuredClone(rainGuide);
    brush.checked = true;
    const ranks: Ranks = { shuji: { 雨: { cleared: 2, best: 30 } } };
    return { brush, ranks };
  };

  it("starts with no study visit and no practice record", () => {
    expect(emptyBrush().study).toBeNull();
    expect(emptyBrush().practice).toBeUndefined();
  });

  it("re-exports the moved rank names", () => {
    expect(practiceRanks).toBe(ranksModule.practiceRanks);
    expect(practicePercent).toBe(ranksModule.practicePercent);
  });

  it("rankProgress reads ranks.shuji", () => {
    expect(rankProgress({ shuji: { 土: { cleared: 1, best: 9 } } }, "土")).toEqual({ cleared: 1, best: 9 });
    expect(rankProgress({ shuji: {} }, "水")).toEqual({ cleared: 0, best: 0 });
  });

  it("leaves 雨 at C for a high-scoring traced draft", () => {
    const { brush, ranks } = atC();
    brush.mode = "trace";
    expect(brushScore("雨", brush.draft)).toBeGreaterThanOrEqual(73);
    recordBrushAttempt(brush, ranks);
    expect(ranks.shuji.雨).toEqual({ cleared: 2, best: 30 });
    expect(brush.passedRank).toBeNull();
  });

  it("clears B for the same draft in おてほん mode, and in the legacy じぶんで mode", () => {
    for (const mode of ["model", "recall"] as const) {
      const { brush, ranks } = atC();
      brush.mode = mode;
      recordBrushAttempt(brush, ranks);
      expect(ranks.shuji.雨).toEqual({ cleared: 3, best: 0 });
      expect(brush.passedRank).toBe("B");
    }
  });

  it("never writes brush.practice", () => {
    const { brush, ranks } = atC();
    brush.practice = { 雨: { cleared: 2, best: 30 } };
    recordBrushAttempt(brush, ranks);
    expect(brush.practice).toEqual({ 雨: { cleared: 2, best: 30 } });
    const fresh = emptyBrush();
    fresh.draft = structuredClone(rainGuide);
    recordBrushAttempt(fresh, { shuji: {} });
    expect(fresh.practice).toBeUndefined();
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

describe("hasGuide", () => {
  it("is true for 雨・土・水 only in slice 1", () => {
    expect(kanji10.filter((k) => hasGuide(k))).toEqual(["雨", "水", "土"]);
  });
});
