import source from "./endings.ts?raw";
import log from "../../docs/implementation-plans/stroke-guides/log.md?raw";
import { describe, expect, it } from "vitest";
import { kanji10 } from "../curriculum";
import { endingFor, endingOverrides, endingReviewList, strokeEnding } from "./endings";
import { guideFor, guidedKanji } from "./index";

const tome = [..."㇐㇑㇔㇕㇄㇗㇛㇜㇅"];
const hane = [..."㇚㇟㇁㇆㇈㇖㇙㇀㇉㇌"];
const harai = [..."㇒㇓㇏㇇㇋"];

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

describe("endingFor (per-stroke decisions over the type mapping)", () => {
  it("overrides only 七's 2nd stroke (user, 2026-12-04: school writes a hane)", () => {
    expect(endingOverrides).toEqual({ 七: { 1: "hane" } });
    expect(strokeEnding("㇄")).toBe("tome");
    expect(endingFor("七", 1)).toBe("hane");
  });

  it("falls back to the type mapping everywhere else", () => {
    expect(endingFor("七", 0)).toBe("tome");
    expect(endingFor("山", 1)).toBe("tome");
    expect(endingFor("出", 3)).toBe("tome");
    expect(endingFor("七", 9)).toBeNull();
  });

  it("every override names a real stroke of a registered guide, and differs from the type mapping", () => {
    for (const [kanji, byStroke] of Object.entries(endingOverrides)) {
      for (const [stroke, ending] of Object.entries(byStroke)) {
        const type = guideFor(kanji as never)!.types[Number(stroke)];
        expect(type, `${kanji} ${stroke}`).toBeDefined();
        expect(ending, `${kanji} ${stroke}`).not.toBe(strokeEnding(type));
      }
    }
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
    for (const e of list) expect(e.ending).toBe(endingFor(e.kanji, e.stroke));
  });

  it("lists 七's bend (KanjiVG ㇄) with the decided hane, not the type's tome", () => {
    expect(listed("七", 1)).toEqual({ kanji: "七", stroke: 1, type: "㇄", ending: "hane" });
  });
});

describe("the review table in the plan's log.md", () => {
  const section = log.split(/^## /m).find((part) => part.startsWith("Step 07")) ?? "";
  const rows = section
    .split("\n")
    .map((line) => line.split("|").map((cell) => cell.trim()))
    .filter((cells) => /^\d+画目$/.test(cells[2] ?? ""));
  const key = (kanji: string, stroke: number, type: string, ending: string | null) => `${kanji}${stroke} ${type} ${ending}`;
  const jp = { tome: "とめ", hane: "はね", harai: "はらい" } as const;

  // Col 5 is what KanjiVG's type proposes; the optional col 8 is the user's decision, and a row without one is pending.
  const decided = (c: string[]) => Object.values(jp).find((word) => c[8]?.startsWith(word)) ?? null;

  it("has one row for every entry of endingReviewList, no more and no fewer", () => {
    const expected = endingReviewList().map((e) => key(e.kanji, e.stroke + 1, e.type, e.ending && jp[e.ending]));
    const actual = rows.map((c) => key(c[1], Number.parseInt(c[2], 10), c[4], decided(c) ?? c[5]));
    expect(rows).toHaveLength(endingReviewList().length);
    expect([...actual].sort()).toEqual([...expected].sort());
  });

  it("shows each row's proposal as the ending the type alone gives", () => {
    for (const c of rows) expect(c[5], `${c[1]} ${c[2]}`).toBe(jp[strokeEnding(c[4])!]);
  });

  it("shows a decision only where the ending differs from the type's: 七 alone", () => {
    expect(rows.filter((c) => decided(c) !== null).map((c) => `${c[1]}${c[2]} ${c[5]}>${decided(c)}`)).toEqual(["七2画目 とめ>はね"]);
  });

  it("explains each row: which stroke, what school teaches, why it is doubtful", () => {
    for (const c of rows) for (const i of [3, 6, 7]) expect(c[i], `${c[1]} ${c[2]} col ${i}`).toBeTruthy();
  });
});

describe("endings.ts", () => {
  it("is pure", () => {
    expect(source).not.toMatch(/\b(document|window)\b|from\s+["'][^"']*main["']/);
  });
});
