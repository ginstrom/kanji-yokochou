import { describe, expect, it } from "vitest";
import { brushScore } from "../brush";
import { guideProblems, jitterSeed, jittered } from "../content-check";
import { guideFor } from "./index";
import data from "./kanjivg-k10.json";
import { readKanjivg } from "./kanjivg";

const { guides } = readKanjivg(data, [], { strict: true });

// Stroke guides step 03: 雨・土・水 come from KanjiVG and must meet step 11's measured gates with the general scorer.
describe("calibration gates for 雨・土・水 (KanjiVG guides, general scorer)", () => {
  it.each(["雨", "土", "水"] as const)("%s scores 100 against itself, at least 80 with the gate jitter, and null reversed", (kanji) => {
    const { strokes } = guideFor(kanji)!;
    expect(strokes).toEqual(guides[kanji]!.strokes);
    expect(brushScore(kanji, strokes)).toBe(100);
    expect(brushScore(kanji, jittered(strokes, jitterSeed + kanji.codePointAt(0)!))).toBeGreaterThanOrEqual(80);
    expect(brushScore(kanji, [...strokes].reverse())).toBeNull();
  });

  it("leaves no guide problem for any of the 80 guides", () => {
    expect(guideProblems()).toEqual([]);
  });
});
