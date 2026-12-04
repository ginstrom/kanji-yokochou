import { describe, expect, it } from "vitest";
import { kanji10 } from "../curriculum";
import { unapprovedGuides } from "../content-check";
import { handGuides } from "./hand";
import { guideFor, guidedKanji, kanjivgHeader, mergeGuides, registerGuidesForTest } from "./index";
import data from "./kanjivg-k10.json";
import { readKanjivg } from "./kanjivg";

const copy = () => structuredClone(data) as Record<string, unknown> & { guides: Record<string, Record<string, unknown>> };

describe("the KanjiVG data file (C10)", () => {
  it("carries the pinned header and 80 provisional guides in ledger order", () => {
    expect(data).toMatchObject({
      source: "KanjiVG", release: "r20260714", commit: "d95a97627fd9fe5b2c8d06ca81e38149609c0c1e", license: "CC BY-SA 3.0",
    });
    expect(data.attribution).toContain("Ulrich Apel");
    expect(data.attribution).toContain("https://creativecommons.org/licenses/by-sa/3.0/");
    expect(data.changes).toMatch(/no strokes added, removed or reordered/);
    expect(Object.keys(data.guides)).toEqual([...kanji10]);
    expect(Object.values(data.guides).every((g) => g.reviewStatus === "provisional")).toBe(true);
    expect([data.guides.雨.types.length, data.guides.土.types.length, data.guides.水.types.length]).toEqual([8, 3, 4]);
  });

  it("loads strictly with no problems", () => {
    const { guides, problems } = readKanjivg(data, [], { strict: true });
    expect(problems).toEqual([]);
    expect(Object.keys(guides)).toEqual([...kanji10]);
    const one = guides.一!;
    expect(one).toMatchObject({ source: "kanjivg", coaching: null, reviewStatus: "provisional", types: ["㇐"] });
    expect(one.strokes[0][0]).toEqual({ x: data.guides.一.strokes[0][0][0], y: data.guides.一.strokes[0][0][1] });
    expect(one.numbers).toHaveLength(1);
    expect(kanjivgHeader()).toMatchObject({ source: "KanjiVG", release: "r20260714", license: "CC BY-SA 3.0" });
  });

  it("rejects an out-of-plane point and a missing reviewStatus (strict throws; lenient skips the guide)", () => {
    const off = copy();
    (off.guides.川.strokes as number[][][])[0][0] = [401, 80];
    expect(() => readKanjivg(off, [], { strict: true })).toThrow(/川.*plane/);
    const lenient = readKanjivg(off, []);
    expect(lenient.guides.川).toBeUndefined();
    expect(lenient.guides.森).toBeDefined();
    expect(lenient.problems.join("\n")).toMatch(/川/);

    const unreviewed = copy();
    delete unreviewed.guides.森.reviewStatus;
    expect(() => readKanjivg(unreviewed, [], { strict: true })).toThrow(/森.*reviewStatus/);
    expect(readKanjivg(unreviewed, []).guides.森).toBeUndefined();
  });

  it("rejects counts that disagree, a turn out of range and a wrong header", () => {
    const numbers = copy();
    (numbers.guides.川.numbers as unknown[]).pop();
    expect(() => readKanjivg(numbers, [], { strict: true })).toThrow(/川.*numbers/);
    const types = copy();
    (types.guides.川.types as unknown[]).push("㇑");
    expect(() => readKanjivg(types, [], { strict: true })).toThrow(/川.*types/);
    const turn = copy();
    turn.guides.右.turns = { 3: 9 };
    expect(() => readKanjivg(turn, [], { strict: true })).toThrow(/右.*turn/);
    const header = copy();
    header.license = "CC BY 4.0";
    expect(() => readKanjivg(header, [], { strict: true })).toThrow(/license/);
    expect(readKanjivg(header, []).guides).toEqual({});
  });

  it("marks the kanji in approvedGuides approved, without touching the JSON", () => {
    const { guides } = readKanjivg(data, ["一"], { strict: true });
    expect(guides.一!.reviewStatus).toBe("approved");
    expect(guides.右!.reviewStatus).toBe("provisional");
    expect(data.guides.一.reviewStatus).toBe("provisional");
    const restore = registerGuidesForTest({ 一: guides.一 });
    try {
      expect(unapprovedGuides()).not.toContain("一");
      expect(unapprovedGuides()).toContain("右");
    } finally {
      restore();
    }
    expect(unapprovedGuides()).toContain("一");
  });
});

describe("the registry after the import", () => {
  it("holds all 80 guides in ledger order; hand guides win for 雨・土・水", () => {
    expect(guidedKanji()).toEqual([...kanji10]);
    for (const k of kanji10) expect(guideFor(k)?.source).toBe(k in handGuides ? "hand" : "kanjivg");
    expect(guideFor("水")).toBe(handGuides.水);
  });
});

describe("mergeGuides (the registry's one merge point)", () => {
  const derived = readKanjivg(data, [], { strict: true }).guides;
  const derivedTsuchi = { ...derived.王!, source: "kanjivg" as const };

  it("keeps a hand guide when a derived guide arrives for the same kanji (review N5)", () => {
    const merged = mergeGuides(new Map([["土", handGuides.土]]), { 土: derivedTsuchi, 王: derived.王 });
    expect(merged.get("土")).toBe(handGuides.土);
    expect(merged.get("王")).toBe(derived.王);
  });

  it("lets a derived guide replace another derived one, and only the test path override a hand guide", () => {
    const merged = mergeGuides(new Map([["王", derived.王!]]), { 王: derived.一 });
    expect(merged.get("王")).toBe(derived.一);
    expect(mergeGuides(new Map([["土", handGuides.土]]), { 土: derivedTsuchi }, { overHand: true }).get("土")).toBe(derivedTsuchi);
    expect(mergeGuides(new Map([["土", handGuides.土]]), { 土: null }, { overHand: true }).has("土")).toBe(false);
  });

  it("does not change the map it is given", () => {
    const base = new Map([["土", handGuides.土]] as const);
    mergeGuides(base, { 王: derived.王 });
    expect([...base.keys()]).toEqual(["土"]);
  });
});
