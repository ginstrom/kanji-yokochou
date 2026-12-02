import { describe, expect, it } from "vitest";
import { items, trialSlots, type CountItem, type Item, type OrderItem, type ReadItem, type WriteItem } from "./curriculum-items";
import { contentProblems, coverageReport, unapprovedServedItems } from "./content-check";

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
    expect(problems([{ ...write, after: "が やんで、雨が <ruby>出<rt>で</rt></ruby>た。" }]).join("\n")).toMatch(/t10-write-ame-01.*answer/);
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

describe("release check and report", () => {
  it("lists all 31 provisional served items", () => {
    expect(unapprovedServedItems()).toHaveLength(31);
    expect(unapprovedServedItems().every((id) => id in items)).toBe(true);
  });

  it("prints the coverage table with the exposure line", () => {
    const report = coverageReport();
    expect(report).toMatch(/read/);
    expect(report).toMatch(/gap/);
    expect(report).toMatch(/exposure only.*: 一 花 犬 二/);
    expect(report).toMatch(/provisional.*31/);
  });
});
