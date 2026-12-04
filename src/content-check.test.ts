import { describe, expect, it } from "vitest";
import { kanji10 } from "./curriculum";
import type { Kanji10 } from "./curriculum";
import { items, trialSlots, type CountItem, type Item, type OrderItem, type ReadItem, type WriteItem } from "./curriculum-items";
import { contentProblems, coverageReport, guideProblems, unapprovedGuides, unapprovedServedItems, writeHomophones } from "./content-check";
import { guideFor, registerGuidesForTest } from "./strokes";
import type { StrokeGuide } from "./strokes";
import { isServed } from "./strokes/served";
import { makeGuide } from "./test-support/guides";

const read = items["t10-read-yasu-01"] as ReadItem;
const write = items["t10-write-ame-01"] as WriteItem;
const count = items["t10-count-hana-01"] as CountItem;
const withItems = (extra: Item[]) => ({ trialSlots, items: { ...items, ...Object.fromEntries(extra.map((i) => [i.id, i])) } });
const problems = (extra: Item[]) => contentProblems(withItems(extra));

describe("contentProblems", () => {
  it("passes on the shipped content", () => {
    expect(contentProblems()).toEqual([]);
  });

  it("flags the term kanji reappearing in the sentence", () => {
    expect(problems([{ ...read, after: "みです。休" }]).join("\n")).toMatch(/t10-read-yasu-01.*term/);
  });

  it("flags the writing answer appearing in the text", () => {
    expect(problems([{ ...write, after: "が やんで、雨が <ruby>出<rt aria-hidden=\"true\">で</rt></ruby>た。" }]).join("\n")).toMatch(/t10-write-ame-01.*answer/);
  });

  it("flags a wrong count answer", () => {
    expect(problems([{ ...count, answer: 6 }]).join("\n")).toMatch(/t10-count-hana-01.*strokes/);
  });

  it("flags a count answer missing from the choices", () => {
    expect(problems([{ ...count, choices: [3, 4, 5, 6] }]).join("\n")).toMatch(/t10-count-hana-01.*choices/);
  });

  it("flags missing provenance and bad status", () => {
    const broken = { ...read, provenance: { ...read.provenance, author: "" } };
    expect(problems([broken]).join("\n")).toMatch(/t10-read-yasu-01.*provenance/);
    const status = { ...read, provenance: { ...read.provenance, reviewStatus: "draft" } } as unknown as Item;
    expect(problems([status]).join("\n")).toMatch(/t10-read-yasu-01.*reviewStatus/);
  });

  it("flags a sentence shared across pools", () => {
    const practiceCopy: ReadItem = { ...read, id: "p10-read-copy-01", pool: "practice" };
    expect(problems([practiceCopy]).join("\n")).toMatch(/same sentence/);
  });

  it("flags a pool that does not match the ID prefix", () => {
    expect(problems([{ ...read, pool: "practice" }]).join("\n")).toMatch(/t10-read-yasu-01.*pool/);
  });

  it("flags tiles missing an answer kana", () => {
    expect(problems([{ ...read, tiles: ["や", "き"] }]).join("\n")).toMatch(/t10-read-yasu-01.*tiles/);
  });

  it("flags an accepted list without the answer", () => {
    expect(problems([{ ...read, accepted: [] }]).join("\n")).toMatch(/t10-read-yasu-01.*accepted/);
  });

  it("flags an order stroke outside the model", () => {
    const order = items["t10-order-tsuchi-01"] as OrderItem;
    expect(problems([{ ...order, stroke: 4, answer: 4 }]).join("\n")).toMatch(/t10-order-tsuchi-01.*stroke/);
    expect(problems([{ ...order, answer: 1 }]).join("\n")).toMatch(/t10-order-tsuchi-01.*answer/);
  });

  it("flags a slot whose variant is not served", () => {
    const retired = { ...read, provenance: { ...read.provenance, reviewStatus: "retired" as const } };
    expect(problems([retired]).join("\n")).toMatch(/read-2.*served/);
  });

  it("flags a ruby-less kanji in the sentence", () => {
    expect(problems([{ ...read, before: "あしたは 学校が " }]).join("\n")).toMatch(/t10-read-yasu-01.*ruby/);
  });

  it("flags a slot with a variant from the wrong pool", () => {
    const wrongPool: ReadItem = { ...(items["t10-read-do-01"] as ReadItem), id: "p10-read-do-01", pool: "practice" };
    expect(trialSlots[1].variants[0]).toBe("t10-read-do-01");
    const swapped = { ...withItems([wrongPool]), trialSlots: trialSlots.map((s) => s.id === "read-2" ? { ...s, variants: [wrongPool.id, s.variants[1]] as [typeof wrongPool.id, typeof s.variants[1]] } : s) };
    expect(contentProblems(swapped).join("\n")).toMatch(/read-2.*trial pool/);
  });
});

describe("write prompt checks", () => {
  const prompts = Object.values(items).filter((i): i is WriteItem => i.pool === "practice" && i.task === "write");

  it("flags a kanji with no practice write item", () => {
    const { "p10-write-kuruma-01": _gone, ...rest } = items as Record<string, Item>;
    expect(contentProblems({ trialSlots, items: rest as typeof items }).join("\n")).toMatch(/車.*practice write item/);
  });

  it("flags a kanji with two practice write items", () => {
    const extra: WriteItem = { ...(items["p10-write-ame-01"] as WriteItem), id: "p10-write-ame-02", after: "が ふって きた。" };
    expect(problems([extra]).join("\n")).toMatch(/雨.*2 practice write items/);
  });

  it("flags a practice write ID that is not p10-write-{romaji}-01", () => {
    const odd: WriteItem = { ...(items["p10-write-ame-01"] as WriteItem), id: "p10-write-ame-02", after: "が ふって きた。" };
    expect(problems([odd]).join("\n")).toMatch(/p10-write-ame-02.*ID/);
  });

  it("flags an un-rubied kanji and a trial sentence reused in a prompt", () => {
    expect(problems([{ ...write, after: "が やんで、にじが 出た。" }]).join("\n")).toMatch(/no ruby/);
    const trial = items["t10-write-tsuchi-01"] as WriteItem;
    const copy: WriteItem = { ...(items["p10-write-hi-ka-01"] as WriteItem), before: trial.before, kana: "つち", after: trial.after };
    expect(problems([copy]).join("\n")).toMatch(/same sentence/);
  });

  it("guards the trial prompts against kanji assessed outside practice, not practice answers", () => {
    // trialPrompts.write shows かん字, so 字 may be a practice answer but never a trial or mock answer.
    const ji = items["p10-write-ji-01"] as WriteItem;
    const assessed = /prompt write: contains the assessed kanji 字/;
    expect(problems([{ ...ji, id: "t10-write-ji-01", pool: "trial" }]).join("\n")).toMatch(assessed);
    expect(problems([{ ...ji, id: "m10-write-ji-01", pool: "mock" }]).join("\n")).toMatch(assessed);
    expect(problems([{ ...ji, after: "を ていねいに かく。" }]).join("\n")).not.toMatch(assessed);
  });

  it("reports every pair of prompts that share a kana, with differing texts", () => {
    const groups = writeHomophones();
    const kana = groups.map((g) => g.kana).sort();
    expect(kana).toEqual(["き", "た", "ひ", "ひと"]);
    for (const group of groups) {
      expect(group.items.length).toBeGreaterThan(1);
      expect(new Set(group.items.map((i) => `${i.before}□${i.after}`)).size).toBe(group.items.length);
    }
    expect(coverageReport()).toMatch(/same kana ひ:.*火.*日/);
    expect(prompts).toHaveLength(80);
  });

  it("lists the prompts of the 12 served kanji first, then the other 68", () => {
    const report = coverageReport();
    expect(report).toMatch(/write prompts, served \(12\)/);
    expect(report).toMatch(/write prompts, not served yet \(68\)/);
    expect(report.indexOf("served (12)")).toBeLessThan(report.indexOf("not served yet (68)"));
    expect(report).toMatch(/\n一 .*［ひと］/);
  });
});

describe("release check and report", () => {
  it("lists all 108 provisional served items", () => {
    expect(unapprovedServedItems()).toHaveLength(108);
    expect(unapprovedServedItems().every((id) => id in items)).toBe(true);
  });

  it("prints the coverage table with the exposure line", () => {
    const report = coverageReport();
    expect(report).toMatch(/read/);
    expect(report).toMatch(/gap/);
    expect(report).toMatch(/exposure only.*: 一 花 犬 二/);
    expect(report).toMatch(/provisional.*108/);
  });
});

describe("guideProblems and unapprovedGuides", () => {
  const line = (x1: number, y1: number, x2: number, y2: number) => [{ x: x1, y: y1 }, { x: x2, y: y2 }];
  const guide = (strokes: StrokeGuide["strokes"], over: Partial<StrokeGuide> = {}): StrokeGuide => makeGuide(strokes, over);
  const withGuides = (guides: Partial<Record<Kanji10, StrokeGuide | null>>, run: () => void) => {
    const restore = registerGuidesForTest(guides);
    try { run(); } finally { restore(); }
  };
  const good = guide([line(60, 100, 340, 100), line(60, 200, 340, 200), line(60, 300, 340, 300)]);   // 三

  it("is empty for all 80 shipped guides; all 80 are unapproved, served first (stroke guides step 03: 雨・土・水 too)", () => {
    expect(guideProblems()).toEqual([]);
    const open = unapprovedGuides();
    expect(open).toHaveLength(80);
    expect(open.slice(0, 12)).toEqual(["一", "右", "雨", "円", "王", "音", "下", "火", "花", "貝", "水", "土"]);
    expect(open.slice(12)).toEqual(kanji10.filter((k) => !isServed(k)));
  });

  it("checks the coaching overrides against the registered guides", () => {
    const tsuchi = guideFor("土")!;
    withGuides({ 土: { ...tsuchi, types: [tsuchi.types[0], "㇒", tsuchi.types[2]] } }, () =>
      expect(guideProblems()).toContain("override 土: stroke 2 expects ㇑, the guide has ㇒"));
    const mizu = guideFor("水")!;
    withGuides({ 水: { ...mizu, strokes: mizu.strokes.slice(0, 3), numbers: mizu.numbers.slice(0, 3), types: mizu.types.slice(0, 3) } }, () =>
      expect(guideProblems()).toContain("override 水: has 4 entries, the guide has 3 strokes"));
  });

  it("reports a component outside the strokes, a child that escapes its parent, and overlapping components that are not nested", () => {
    const comp = (from: number, to: number, parent: number | null = null) =>
      ({ element: null, original: null, position: null, radical: null, part: null, from, to, parent });
    const run = (components: StrokeGuide["components"]) => {
      let problems = "";
      withGuides({ 三: guide(good.strokes, { components }) }, () => { problems = guideProblems().join("\n"); });
      return problems;
    };
    expect(run([comp(0, 2), comp(0, 1, 0)])).toBe("");
    expect(run([comp(0, 3)])).toMatch(/三: component 0 .*outside/);
    expect(run([comp(0, 1), comp(1, 2, 0)])).toMatch(/三: component 1 .*escapes/);
    expect(run([comp(0, 1), comp(1, 2)])).toMatch(/三: components 0 and 1 overlap/);
  });

  it("reports a demo path that is missing or whose ends are more than 2 units from the scoring stroke (step 06, C7)", () => {
    const run = (demo: StrokeGuide["demo"]) => {
      let problems = "";
      withGuides({ 三: guide(good.strokes, { demo }) }, () => { problems = guideProblems().join("\n"); });
      return problems;
    };
    expect(run(good.strokes.map((stroke) => [...stroke.slice(0, -1), { x: 340, y: stroke[0].y }, { x: 341, y: stroke[0].y + 1 }]))).toBe("");
    expect(run(good.strokes.slice(0, 2))).toMatch(/三: demo has 2 strokes, the guide has 3/);
    expect(run([line(65, 100, 340, 100), line(60, 200, 340, 200), line(60, 300, 340, 300)])).toMatch(/三: demo stroke 1 starts 5.0 units/);
    expect(run([line(60, 100, 340, 100), line(60, 200, 340, 210), line(60, 300, 340, 300)])).toMatch(/三: demo stroke 2 ends 10.0 units/);
    expect(run([line(60, 100, 340, 100), [{ x: 60, y: 200 }], line(60, 300, 340, 300)])).toMatch(/三: demo stroke 2 has fewer than 2 points/);
  });

  it("flags a missing guide, so all 80 stay covered", () => {
    withGuides({ 森: null }, () => expect(guideProblems().join("\n")).toMatch(/森.*no stroke guide/));
  });

  it("reports 80 registered and 12 served guides", () => {
    expect(coverageReport()).toMatch(/guides: 80\/80 registered, 12 served/);
  });

  it("accepts a sound registered guide", () => {
    withGuides({ 三: good }, () => expect(guideProblems()).toEqual([]));
  });

  it("flags a stroke count that differs from the ledger", () => {
    withGuides({ 三: guide([line(60, 100, 340, 100), line(60, 200, 340, 200)]) }, () =>
      expect(guideProblems().join("\n")).toMatch(/三.*2 strokes.*ledger.*3/));
  });

  it("flags a point off the plane or not an integer", () => {
    withGuides({ 三: guide([line(60, 100, 440, 100), line(60, 200, 340, 200), line(60, 300, 340.5, 300)]) }, () =>
      expect(guideProblems().join("\n")).toMatch(/三.*plane/));
  });

  it("has no kanji-specific model left: a doctored 雨 guide is its own model and scores 100 against itself (stroke guides step 03)", () => {
    // Until step 03 this was flagged, because 雨 was also held to the hand-authored model. Every guide is
    // now its own model, so the self check guards the scorer, not the data.
    const bent = { ...guideFor("雨")!, strokes: guideFor("雨")!.strokes.map((s, i) => (i === 4 ? s.map(({ x, y }) => ({ x: x + 120, y: y + 60 })) : s)) };
    withGuides({ 雨: bent }, () => expect(guideProblems().join("\n")).not.toMatch(/against itself/));
  });

  it("flags a guide that a +-8 jitter pushes below D", () => {
    const tiny = guide([line(100, 100, 108, 100), line(100, 110, 108, 110), line(100, 120, 108, 120)]);
    withGuides({ 三: tiny }, () => expect(guideProblems().join("\n")).toMatch(/三.*jitter/));
  });

  it("flags a guide that still scores 50 or more in reverse order", () => {
    const mirror = guide([line(60, 100, 340, 100), line(200, 80, 200, 340), line(60, 140, 340, 140)]);
    withGuides({ 三: mirror }, () => expect(guideProblems().join("\n")).toMatch(/三.*reverse/));
  });

  it("does not flag the reverse order of a guide whose strokes are all alike", () => {
    const same = guide([line(60, 100, 340, 100), line(60, 100, 340, 100), line(60, 100, 340, 100)]);
    withGuides({ 三: same }, () => expect(guideProblems().join("\n")).not.toMatch(/reverse/));
  });

  it("lists registered guides that are not approved, served ones first", () => {
    withGuides({ 森: good, 火: guide([line(60, 100, 340, 100)], { reviewStatus: "approved" }) }, () => {
      const open = unapprovedGuides();
      expect(open.slice(0, 11)).toEqual(["一", "右", "雨", "円", "王", "音", "下", "花", "貝", "水", "土"]);
      expect(open).toContain("森");
      expect(open).not.toContain("火");
    });
  });

  it("flags a served order or write item whose kanji has no guide", () => {
    const order = items["t10-order-tsuchi-01"] as OrderItem;
    const stray: OrderItem = { ...order, id: "p10-order-stray-01", pool: "practice", kanji: "火", stroke: 1, answer: 1 };
    withGuides({ 火: null }, () => expect(problems([stray]).join("\n")).toMatch(/p10-order-stray-01.*guide/));
  });
});
