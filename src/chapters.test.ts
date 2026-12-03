import { describe, expect, it } from "vitest";
import {
  atLeast, chapters, gradeIndex, gradeLabel, grades, isGradeId, noneOwned, previewChapters, startableGrades,
} from "./chapters";
import type { ChapterEntry, GradeId } from "./chapters";
import { ruby } from "./scenes";
import { kanji10, ledger } from "./curriculum";
import { items, trialSlots } from "./curriculum-items";
import { trialId } from "./trial";

describe("grades", () => {
  it("lists the twelve 級 in order, 10級 first", () => {
    expect(grades).toEqual(["10", "9", "8", "7", "6", "5", "4", "3", "準2", "2", "準1", "1"]);
  });

  it("isGradeId accepts all twelve and nothing else", () => {
    for (const g of grades) expect(isGradeId(g), g).toBe(true);
    for (const value of [10, "準3", "", null, undefined, "11", " 10"]) expect(isGradeId(value), String(value)).toBe(false);
  });

  it("gradeIndex counts from 10級 to 1級", () => {
    expect(gradeIndex("10")).toBe(0);
    expect(gradeIndex("9")).toBe(1);
    expect(gradeIndex("1")).toBe(11);
  });

  it("atLeast compares by gradeIndex", () => {
    expect(atLeast("9", "9")).toBe(true);
    expect(atLeast("準2", "3")).toBe(true);
    expect(atLeast("10", "9")).toBe(false);
    expect(atLeast("1", "10")).toBe(true);
  });
});

describe("chapters registry", () => {
  it("has one entry per grade, in grades order", () => {
    expect(chapters.map((entry) => entry.grade)).toEqual([...grades]);
  });

  it("marks 10級 startable, 9級 street-only and the rest coming", () => {
    expect(chapters[0]).toEqual({
      grade: "10", status: "startable", access: { kind: "free" }, schoolYear: `${ruby("小学", "しょうがく")}1${ruby("年生", "ねんせい")}`, newKanji: 80,
    });
    expect(chapters[1]).toEqual({
      grade: "9", status: "street-only", access: { kind: "free" }, schoolYear: `${ruby("小学", "しょうがく")}2${ruby("年生", "ねんせい")}`, newKanji: 160,
    });
    for (const entry of chapters.slice(2)) {
      expect(entry.status, entry.grade).toBe("coming");
      expect(entry.access, entry.grade).toEqual({ kind: "free" });
      expect(entry.newKanji, entry.grade).toBeGreaterThan(0);
      expect(entry.schoolYear, entry.grade).toContain("<ruby>");
    }
  });

  it("writes every kanji of a schoolYear inside ruby", () => {
    for (const entry of chapters) {
      const bare = entry.schoolYear.replace(/<ruby>.*?<\/ruby>/g, "");
      expect(bare, entry.grade).not.toMatch(/\p{Script=Han}/u);
    }
  });

  // §5.3: marking a grade startable without its content fails here.
  it("gives every startable entry content: ledger, items and trial", () => {
    const content: Partial<Record<GradeId, { ledger: number; items: number; trial: string; trialSlots: number }>> = {
      "10": {
        ledger: kanji10.filter((kanji) => ledger[kanji]).length,
        items: Object.keys(items).filter((id) => /^[ptm]10-/.test(id)).length,
        trial: trialId,
        trialSlots: trialSlots.length,
      },
    };
    for (const entry of chapters.filter((e) => e.status === "startable")) {
      const has = content[entry.grade];
      expect(has, entry.grade).toBeDefined();
      expect(has!.ledger, entry.grade).toBe(entry.newKanji);
      expect(has!.items, entry.grade).toBeGreaterThan(0);
      expect(has!.trial, entry.grade).toBeTruthy();
      expect(has!.trialSlots, entry.grade).toBeGreaterThan(0);
    }
  });
});

describe("startableGrades", () => {
  const entry = (grade: GradeId, status: ChapterEntry["status"], access: ChapterEntry["access"] = { kind: "free" }): ChapterEntry =>
    ({ grade, status, access, schoolYear: "", newKanji: 1 });

  it("is 10級 alone with the shipped registry and nothing owned", () => {
    expect(noneOwned.size).toBe(0);
    expect(startableGrades(chapters, noneOwned)).toEqual(["10"]);
  });

  it("lists every free startable entry in list order", () => {
    const list = [entry("10", "startable"), entry("9", "startable"), entry("8", "coming"), entry("7", "street-only")];
    expect(startableGrades(list, noneOwned)).toEqual(["10", "9"]);
  });

  it("lists a product-gated startable entry only when its product is owned", () => {
    const list = [entry("10", "startable"), entry("9", "startable", { kind: "product", productId: "grade-9" })];
    expect(startableGrades(list, noneOwned)).toEqual(["10"]);
    expect(startableGrades(list, new Set(["other"]))).toEqual(["10"]);
    expect(startableGrades(list, new Set(["grade-9"]))).toEqual(["10", "9"]);
  });

  it("never lets owned products change a free entry, nor make a coming entry startable", () => {
    const list = [entry("10", "startable"), entry("8", "coming", { kind: "product", productId: "grade-8" })];
    for (const owned of [noneOwned, new Set(["grade-8"]), new Set(["x", "y"])]) {
      expect(startableGrades(list, owned)).toEqual(["10"]);
    }
  });
});

describe("gradeLabel", () => {
  it("labels a grade with ruby on 級", () => {
    expect(gradeLabel("10")).toBe(`10${ruby("級", "きゅう")}`);
    expect(gradeLabel("9")).toBe(`9${ruby("級", "きゅう")}`);
  });

  it("puts ruby on 準 too (PD13)", () => {
    expect(gradeLabel("準2")).toBe(`${ruby("準", "じゅん")}2${ruby("級", "きゅう")}`);
    expect(gradeLabel("準1")).toBe(`${ruby("準", "じゅん")}1${ruby("級", "きゅう")}`);
  });

  it("hides every reading from screen readers", () => {
    for (const g of grades) {
      const label = gradeLabel(g);
      expect(label.match(/<rt\b[^>]*>/g)!.every((rt) => rt.includes('aria-hidden="true"')), g).toBe(true);
    }
  });
});

describe("previewChapters (playtest-only)", () => {
  it("differs from chapters only in 9級 being startable", () => {
    expect(previewChapters.map((e) => e.grade)).toEqual(chapters.map((e) => e.grade));
    const changed = previewChapters.filter((e, i) => JSON.stringify(e) !== JSON.stringify(chapters[i]));
    expect(changed.map((e) => e.grade)).toEqual(["9"]);
    expect(changed[0]!.status).toBe("startable");
    expect(chapters.find((e) => e.grade === "9")!.status).toBe("street-only");
  });

  it("makes 10級 and 9級 startable, where the shipped registry has only 10級", () => {
    expect(startableGrades(previewChapters, noneOwned)).toEqual(["10", "9"]);
    expect(startableGrades(chapters, noneOwned)).toEqual(["10"]);
  });
});
