import { describe, expect, it } from "vitest";
import { guideFor } from "./strokes";

import { kanji10 } from "./curriculum";
import { itemById, items, practiceWriteItem, resultLines, served, suggestionLines, tileLayout, trialPrompts, trialSlots, type ReadItem, type WriteItem } from "./curriculum-items";

const all = Object.values(items);
const originalWriteIds = ["p10-write-ame-01", "p10-write-mizu-01", "p10-write-tsuchi-01"];
const promptItems = all.filter((i): i is WriteItem => i.pool === "practice" && i.task === "write");
const newPrompts = promptItems.filter((i) => !originalWriteIds.includes(i.id));
const readItems = all.filter((item): item is ReadItem => item.task === "read");

describe("item bank", () => {
  it("has the 31 appendix items plus the 77 kana prompts: 16 trial and 92 practice", () => {
    expect(all).toHaveLength(108);
    expect(all.filter((i) => i.pool === "trial")).toHaveLength(16);
    expect(all.filter((i) => i.pool === "practice")).toHaveLength(92);
    expect(all.filter((i) => i.pool === "mock")).toHaveLength(0);
  });

  it("uses the appendix IDs exactly", () => {
    expect(Object.keys(items).filter((id) => !/^p10-write-/.test(id) || originalWriteIds.includes(id)).sort()).toEqual([
      "p10-count-ame-01", "p10-count-inu-01", "p10-count-shiro-01",
      "p10-order-ame-01", "p10-order-mizu-01", "p10-order-tsuchi-01",
      "p10-read-ame-01", "p10-read-ao-01", "p10-read-mizu-01", "p10-read-sui-01", "p10-read-tsuchi-01", "p10-read-yasu-01",
      "p10-write-ame-01", "p10-write-mizu-01", "p10-write-tsuchi-01",
      "t10-count-ao-01", "t10-count-hana-01",
      "t10-order-ame-01", "t10-order-ame-02", "t10-order-mizu-01", "t10-order-tsuchi-01",
      "t10-read-aka-01", "t10-read-ame-01", "t10-read-do-01", "t10-read-mizu-01", "t10-read-shiro-01", "t10-read-yasu-01",
      "t10-write-ame-01", "t10-write-mizu-01", "t10-write-tsuchi-01", "t10-write-tsuchi-02",
    ]);
    for (const item of all) {
      expect(item.id[0]).toBe(item.pool === "trial" ? "t" : "p");
      expect(item.id).toContain(`-${item.task}-`);
    }
  });

  it("carries full provisional provenance", () => {
    const basis = { read: "kanken-10-sample-section-1", write: "kanken-10-sample-section-7", order: "kanken-10-sample-section-2", count: "kanken-10-overview-stroke-count" };
    for (const item of all) {
      expect(item.rank).toBe(10);
      expect(item.provenance).toEqual({
        source: "original", author: newPrompts.includes(item as WriteItem) ? "engineer-draft" : "designer-draft", basis: basis[item.task],
        reviewer: null, reviewStatus: "provisional", reviewedOn: null,
      });
    }
  });

  it("looks items up by ID", () => {
    expect(itemById("t10-read-ame-01")).toBe(items["t10-read-ame-01"]);
    expect(itemById("nope")).toBeUndefined();
  });

  it("copies appendix item details", () => {
    const yasu = items["t10-read-yasu-01"];
    expect(yasu).toMatchObject({ term: "休", answer: "やす", accepted: ["やす"], tiles: ["や", "す", "き", "ゅ", "う"], after: "みです。" });
    expect(yasu.task === "read" && yasu.before).toBe("あしたは <ruby>学校<rt aria-hidden=\"true\">がっこう</rt></ruby>が ");
    expect(items["t10-write-ame-01"]).toMatchObject({ before: "", kana: "あめ", answer: "雨", after: "が やんで、にじが <ruby>出<rt aria-hidden=\"true\">で</rt></ruby>た。" });
    expect(items["t10-order-ame-02"]).toMatchObject({ kanji: "雨", stroke: 3, answer: 3 });
    expect(items["t10-count-ao-01"]).toMatchObject({ kanji: "青", choices: [6, 7, 8, 9], answer: 8 });
    expect(items["p10-count-inu-01"]).toMatchObject({ choices: [3, 4, 5, 6], answer: 4 });
  });

  it("keeps the assessed term and kana plain (R14)", () => {
    for (const item of readItems) {
      expect(item.term).toMatch(/^[^<>]$/u);
      expect(kanji10).toContain(item.term);
      expect(item.kanji).toBe(item.term);
    }
    for (const item of all) {
      if (item.task === "write") expect(item.kana).not.toMatch(/<ruby>|<rt[\s>]/);
    }
  });

  it("matches order items to stroke models", () => {
    for (const item of all) {
      if (item.task !== "order") continue;
      expect(item.answer).toBe(item.stroke);
      expect(item.stroke).toBeGreaterThanOrEqual(1);
      expect(item.stroke).toBeLessThanOrEqual(guideFor(item.kanji)!.strokes.length);
    }
  });
});

describe("trial slots", () => {
  it("lists the 8 slots in order with variant a first", () => {
    expect(trialSlots.map((s) => s.id)).toEqual(["read-1", "read-2", "read-3", "order-1", "write-1", "count-1", "write-2", "order-2"]);
    expect(trialSlots.map((s) => s.task)).toEqual(["read", "read", "read", "order", "write", "count", "write", "order"]);
    expect(trialSlots[0].variants).toEqual(["t10-read-ame-01", "t10-read-mizu-01"]);
    expect(trialSlots[7].variants).toEqual(["t10-order-tsuchi-01", "t10-order-ame-02"]);
  });

  it("gives a run 3 read, 2 write, 2 order and 1 count", () => {
    const count = (task: string) => trialSlots.filter((s) => s.task === task).length;
    expect([count("read"), count("write"), count("order"), count("count")]).toEqual([3, 2, 2, 1]);
  });

  it("uses every trial item exactly once across the slots", () => {
    const ids = trialSlots.flatMap((s) => s.variants).sort();
    expect(ids).toEqual(all.filter((i) => i.pool === "trial").map((i) => i.id).sort());
  });
});

describe("copy", () => {
  const text = (html: string) => html.replace(/<rt[^>]*>.*?<\/rt>/g, "").replace(/<[^>]+>/g, "");

  it("keeps appendix prompts verbatim", () => {
    expect(text(trialPrompts.read)).toBe("―せんの かん字の よみかたを、もじを ならべて こたえてね。");
    expect(text(trialPrompts.order)).toBe("ふとい あかい せんは、なんばんめに かくかな？");
  });

  it("puts ruby on every kanji in the trial prompts", () => {
    for (const prompt of Object.values(trialPrompts)) {
      expect(prompt.replace(/<ruby>.*?<\/ruby>/g, "")).not.toMatch(/\p{Script=Han}/u);
    }
    expect(trialPrompts.write).toContain("かん<ruby>字");
  });

  it("keeps placeholders and puts ruby on every kanji in result copy", () => {
    expect(suggestionLines.readThenWrite).toContain("{字}");
    expect(resultLines.passWithMisses).toContain("{suggestion}");
    for (const line of [...Object.values(suggestionLines), ...Object.values(resultLines)]) {
      expect(line.replace(/<ruby>.*?<\/ruby>/g, "").replace("{字}", "")).not.toMatch(/\p{Script=Han}/u);
    }
  });
});

describe("served", () => {
  it("serves provisional and approved items only", () => {
    const base = items["t10-read-ame-01"];
    const withStatus = (reviewStatus: "provisional" | "approved" | "changes-requested" | "retired") =>
      ({ ...base, provenance: { ...base.provenance, reviewStatus } });
    expect(served(withStatus("provisional"))).toBe(true);
    expect(served(withStatus("approved"))).toBe(true);
    expect(served(withStatus("changes-requested"))).toBe(false);
    expect(served(withStatus("retired"))).toBe(false);
  });
});

describe("tileLayout", () => {
  it("is deterministic and a permutation of the tiles", () => {
    for (const item of readItems) {
      const layout = tileLayout(item);
      expect(tileLayout(item)).toEqual(layout);
      expect([...layout].sort()).toEqual([...item.tiles].sort());
    }
  });

  it("differs from the written order for some items", () => {
    expect(readItems.some((item) => tileLayout(item).join("") !== item.tiles.join(""))).toBe(true);
    expect(new Set(readItems.map((item) => tileLayout(item).join("|"))).size).toBeGreaterThan(1);
  });
});

describe("practiceWriteItem", () => {
  it("returns the served practice write item for a kanji, else undefined", () => {
    expect(practiceWriteItem("雨")?.id).toBe("p10-write-ame-01");
    expect(practiceWriteItem("土")?.id).toBe("p10-write-tsuchi-01");
    expect(practiceWriteItem("水")?.id).toBe("p10-write-mizu-01");
    expect(practiceWriteItem("火")?.id).toBe("p10-write-hi-ka-01");
  });

  it("covers all 80 kanji with exactly one practice write item each", () => {
    expect(kanji10.length).toBe(80);
    for (const k of kanji10) {
      const own = promptItems.filter((i) => i.answer === k);
      expect(own, k).toHaveLength(1);
      expect(practiceWriteItem(k)).toBe(own[0]);
    }
  });
});

describe("kana prompts for the other 77 kanji", () => {
  it("adds 77 engineer drafts, still provisional, and leaves the three originals alone", () => {
    expect(newPrompts).toHaveLength(77);
    for (const item of newPrompts) {
      expect(item.provenance).toEqual({
        source: "original", author: "engineer-draft", basis: "kanken-10-sample-section-7",
        reviewer: null, reviewStatus: "provisional", reviewedOn: null,
      });
    }
    expect(items["p10-write-ame-01"]).toEqual({
      id: "p10-write-ame-01", pool: "practice", kanji: "雨", task: "write", rank: 10, before: "", kana: "あめ", after: "の <ruby>中<rt aria-hidden=\"true\">なか</rt></ruby>を あるく。", answer: "雨",
      provenance: { source: "original", author: "designer-draft", basis: "kanken-10-sample-section-7", reviewer: null, reviewStatus: "provisional", reviewedOn: null },
    });
    expect(items["p10-write-tsuchi-01"]).toMatchObject({ before: "", kana: "つち", after: "で だんごを つくる。", provenance: { author: "designer-draft" } });
    expect(items["p10-write-mizu-01"]).toMatchObject({ before: "", kana: "みず", after: "たまりを とびこえる。", provenance: { author: "designer-draft" } });
  });

  it("uses unique ASCII IDs of the form p10-write-{romaji}[-{on}]-01", () => {
    const ids = Object.keys(items);
    expect(new Set(ids).size).toBe(ids.length);
    for (const item of promptItems) expect(item.id).toMatch(/^p10-write-[a-z]+(-[a-z]+)?-01$/);
    expect(items["p10-write-hito-ichi-01"]).toMatchObject({ answer: "一" });
    expect(items["p10-write-hito-jin-01"]).toMatchObject({ answer: "人" });
    expect(items["p10-write-hi-nichi-01"]).toMatchObject({ answer: "日" });
    expect(items["p10-write-hi-ka-01"]).toMatchObject({ answer: "火" });
    expect(items["p10-write-ko-01"]).toMatchObject({ answer: "子", kana: "こ", after: "どもが あそんで いる。" });   // 「［こ］どもが あそんで いる。」
  });

  it("boxes plain hiragana only", () => {
    for (const item of newPrompts) expect(item.kana, item.id).toMatch(/^[ぁ-ん]+$/);
  });
});
