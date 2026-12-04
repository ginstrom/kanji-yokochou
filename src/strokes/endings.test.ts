import source from "./endings.ts?raw";
import { describe, expect, it } from "vitest";
import { kanji10 } from "../curriculum";
import { endingReviewList, strokeEnding } from "./endings";
import { guideFor, guidedKanji } from "./index";

const tome = [..."㇐㇑㇔㇕㇄㇗㇛㇜㇅"];
const hane = [..."㇚㇟㇁㇆㇈㇖㇙㇀㇉"];
const harai = [..."㇒㇓㇏㇇㇋㇌"];

const types = () =>
  guidedKanji().flatMap((kanji) => guideFor(kanji)!.types.map((type, stroke) => ({ kanji, stroke, type })));

describe("strokeEnding", () => {
  it("maps every listed character", () => {
    for (const c of tome) expect(strokeEnding(c), c).toBe("tome");
    for (const c of hane) expect(strokeEnding(c), c).toBe("hane");
    for (const c of harai) expect(strokeEnding(c), c).toBe("harai");
  });

  it("decides by the first character, ignoring suffixes and alternatives", () => {
    expect(strokeEnding("㇑a")).toBe("tome");
    expect(strokeEnding("㇕b")).toBe("tome");
    expect(strokeEnding("㇔/㇏")).toBe("tome");
    expect(strokeEnding("㇟a/㇏")).toBe("hane");
  });

  it("returns null for empty, unknown and unlisted strokes", () => {
    expect(strokeEnding("")).toBeNull();
    expect(strokeEnding("x")).toBeNull();
    expect(strokeEnding("㇣")).toBeNull();
  });
});

describe("endingReviewList", () => {
  const list = endingReviewList();
  const listed = (kanji: string, stroke: number) => list.find((e) => e.kanji === kanji && e.stroke === stroke);

  it("covers all 80 guides: every stroke is decided by its type or listed", () => {
    expect(guidedKanji()).toHaveLength(80);
    for (const { kanji, stroke, type } of types()) {
      expect(type, `${kanji} ${stroke}`).not.toBe("");
      expect(strokeEnding(type) !== null || listed(kanji, stroke) !== undefined, `${kanji} ${stroke} ${type}`).toBe(true);
    }
  });

  it("lists the fixed review types and the differing alternatives", () => {
    const reviewed = types().filter(({ type }) => /^[㇟㇀㇛㇜㇁㇄]/.test(type) || /^(㇔\/㇏|㇔\/㇒|㇟a\/㇏)$/.test(type));
    expect(reviewed.length).toBeGreaterThan(0);
    for (const { kanji, stroke, type } of reviewed) expect(listed(kanji, stroke), `${kanji} ${stroke} ${type}`).toBeDefined();
    expect(types().filter(({ type }) => type === "㇔/㇏")).toHaveLength(5);
  });

  it("leaves out plain strokes and alternatives that agree", () => {
    for (const e of list) expect(/^[㇐㇑㇒]/.test(e.type) && !e.type.includes("/"), `${e.kanji} ${e.type}`).toBe(false);
    for (const { kanji, stroke, type } of types().filter(({ type }) => type === "㇐b/㇔")) {
      expect(listed(kanji, stroke), kanji).toBeUndefined();
    }
  });

  it("is in ledger order, then stroke order", () => {
    const keys = list.map((e) => kanji10.indexOf(e.kanji) * 100 + e.stroke);
    expect(keys).toEqual([...keys].sort((a, b) => a - b));
  });

  it("proposes the ending in each entry, null when the type does not decide", () => {
    for (const e of list) expect(e.ending).toBe(strokeEnding(e.type));
  });

  it("lists 七's bend (KanjiVG ㇄) with the proposed tome", () => {
    expect(listed("七", 1)).toEqual({ kanji: "七", stroke: 1, type: "㇄", ending: "tome" });
  });
});

describe("endings.ts", () => {
  it("is pure", () => {
    expect(source).not.toMatch(/\b(document|window)\b|from\s+["'][^"']*main["']/);
  });
});
