import { describe, expect, it } from "vitest";
import { kanji10 } from "../curriculum";
import { unapprovedGuides } from "../content-check";
import { guideFor, guidedKanji, kanjivgHeader, mergeGuides, registerGuidesForTest } from "./index";
import data from "./kanjivg-k10.json";
import { decodeDemo, headerProblems, readKanjivg } from "./kanjivg";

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
    expect(one).toMatchObject({ reviewStatus: "provisional", types: ["㇐"] });
    expect(one).not.toHaveProperty("source");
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
  it("holds all 80 guides in ledger order, each exactly as readKanjivg returned it (stroke guides step 03)", () => {
    const { guides } = readKanjivg(data, [], { strict: true });
    expect(guidedKanji()).toEqual([...kanji10]);
    for (const k of kanji10) expect(guideFor(k), k).toEqual(guides[k]);
  });
});

describe("mergeGuides (the registry's one merge point)", () => {
  const derived = readKanjivg(data, [], { strict: true }).guides;

  it("lets an incoming guide replace the current one, 雨・土・水 included", () => {
    expect(mergeGuides(new Map([["王", derived.王!]]), { 王: derived.一 }).get("王")).toBe(derived.一);
    const merged = mergeGuides(new Map([["土", derived.土!]]), { 土: derived.王, 森: derived.森 });
    expect(merged.get("土")).toBe(derived.王);
    expect(merged.get("森")).toBe(derived.森);
  });

  it("removes a guide given as null", () => {
    expect(mergeGuides(new Map([["土", derived.土!]]), { 土: null }).has("土")).toBe(false);
  });

  it("does not change the map it is given", () => {
    const base = new Map([["土", derived.土!]] as const);
    mergeGuides(base, { 王: derived.王, 土: null });
    expect([...base.keys()]).toEqual(["土"]);
    expect(base.get("土")).toBe(derived.土);
  });
});

describe("component groups in the data file (stroke guides step 05, C6)", () => {
  it("loads 森 with its groups, absent keys as null", () => {
    const { guides } = readKanjivg(data, [], { strict: true });
    expect(guides.森!.components).toEqual([
      { element: "木", original: null, position: "top", radical: "general", part: null, from: 0, to: 3, parent: null },
      { element: "林", original: null, position: "bottom", radical: null, part: null, from: 4, to: 11, parent: null },
      { element: "木", original: null, position: null, radical: null, part: null, from: 4, to: 7, parent: 1 },
      { element: "木", original: null, position: null, radical: null, part: null, from: 8, to: 11, parent: 1 },
    ]);
    expect(guides.一!.components).toEqual([]);
  });

  it("census: 138 components; 27 guides have none; five have strokes that sit directly under the root, outside any group", () => {
    const { guides } = readKanjivg(data, [], { strict: true });
    const none: string[] = [];
    const uncovered: string[] = [];
    let total = 0;
    for (const [kanji, guide] of Object.entries(guides)) {
      total += guide!.components.length;
      if (guide!.components.length === 0) { none.push(kanji); continue; }
      const bare = guide!.strokes.map((_, i) => i).filter((i) => !guide!.components.some((c) => c.from <= i && i <= c.to));
      if (bare.length) uncovered.push(`${kanji}:${bare.join(",")}`);
    }
    expect(total).toBe(138);
    expect(none.join("")).toBe("一雨火月口山子糸耳車手十女小人水生夕川大田土日入木目力");
    expect(uncovered).toEqual(["五:1,2", "石:0,1", "虫:4,5", "年:3,4", "本:4"]);
  });

  const doctor = (change: (components: Record<string, unknown>[]) => void, kanji = "森") => {
    const bad = copy();
    change(bad.guides[kanji].components as Record<string, unknown>[]);
    return bad;
  };
  it.each([
    ["a range past the last stroke", (c: Record<string, unknown>[]) => { c[0].to = 12; }],
    ["a child outside its parent", (c: Record<string, unknown>[]) => { c[2].from = 0; }],
    ["a parent that is not before the child", (c: Record<string, unknown>[]) => { c[1].parent = 3; }],
    ["a non-integer part", (c: Record<string, unknown>[]) => { c[0].part = 1.5; }],
    ["an empty element", (c: Record<string, unknown>[]) => { c[0].element = ""; }],
    ["an unknown key", (c: Record<string, unknown>[]) => { c[0].phon = "x"; }],
  ])("strict mode rejects %s; lenient skips the guide", (_name, change) => {
    const bad = doctor(change);
    expect(() => readKanjivg(bad, [], { strict: true })).toThrow(/森.*component/);
    expect(readKanjivg(bad, []).guides.森).toBeUndefined();
  });

  it("rejects a guide without components", () => {
    const bad = copy();
    delete bad.guides.森.components;
    expect(() => readKanjivg(bad, [], { strict: true })).toThrow(/森.*component/);
  });
});

describe("demonstration paths in the data file (stroke guides step 06, C7)", () => {
  it("decodes a valid array to an Ink and returns a message for each defect", () => {
    expect(decodeDemo([[10, 20, 30, 40, 50, 60], [0, 0, 400, 400]], 2)).toEqual([
      [{ x: 10, y: 20 }, { x: 30, y: 40 }, { x: 50, y: 60 }],
      [{ x: 0, y: 0 }, { x: 400, y: 400 }],
    ]);
    const bad = (raw: unknown, count = 1) => expect(typeof decodeDemo(raw, count)).toBe("string");
    bad("nope");
    bad([[1, 2, 3, 4]], 2);
    bad([[1, 2, 3, 4, 5]]);
    bad([[1, 2]]);
    bad([[1, 2, 3.5, 4]]);
    bad([[1, 2, -1, 4]]);
    bad([[1, 2, 3, 401]]);
    bad([[1, 2, "3", 4]]);
    bad(["abcd"]);
  });

  it("strict mode throws on each defect; lenient mode skips the guide and lists it", () => {
    const defects: [string, (guide: Record<string, unknown>) => void][] = [
      ["missing", (g) => { delete g.demo; }],
      ["wrong count", (g) => { (g.demo as unknown[]).pop(); }],
      ["odd length", (g) => { (g.demo as number[][])[0].push(5); }],
      ["one point", (g) => { (g.demo as number[][])[0] = [5, 5]; }],
      ["non-integer", (g) => { (g.demo as number[][])[0][0] = 1.5; }],
      ["out of plane", (g) => { (g.demo as number[][])[0][1] = 401; }],
    ];
    for (const [name, change] of defects) {
      const bad = copy();
      change(bad.guides.川);
      expect(() => readKanjivg(bad, [], { strict: true }), name).toThrow(/川.*demo/);
      const lenient = readKanjivg(bad, []);
      expect(lenient.guides.川, name).toBeUndefined();
      expect(lenient.problems.join("\n"), name).toMatch(/川.*demo/);
    }
  });

  it("requires the polyline format and a positive tolerance in the header", () => {
    for (const demo of [{ format: "cubics", tolerance: 0.5 }, { format: "polyline", tolerance: 0 }, { format: "polyline" }, undefined]) {
      const header = { ...copy(), demo };
      expect(headerProblems(header).join("\n")).toMatch(/demo/);
    }
    expect(headerProblems(copy())).toEqual([]);
    expect(kanjivgHeader()?.demo).toEqual({ format: "polyline", tolerance: 0.5 });
  });

  it("gives every loaded guide one demo path per stroke, ending within 2 units of the scoring stroke's ends", () => {
    for (const kanji of kanji10) {
      const { strokes, demo } = guideFor(kanji)!;
      expect(demo, kanji).toHaveLength(strokes.length);
      demo.forEach((path, i) => {
        expect(path.length, `${kanji} ${i}`).toBeGreaterThanOrEqual(2);
        const gap = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
        expect(gap(path[0], strokes[i][0]), `${kanji} ${i} start`).toBeLessThanOrEqual(2);
        expect(gap(path.at(-1)!, strokes[i].at(-1)!), `${kanji} ${i} end`).toBeLessThanOrEqual(2);
      });
    }
  });
});
