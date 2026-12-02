import { describe, expect, it } from "vitest";
import {
  bestRank, emptyRanks, minigames, practicePercent, practiceRanks, rankGoals, rankOf, recordRankScore, traceCap,
  traceCapped, validRanks,
} from "./ranks";
import type { RankProgress, Ranks } from "./ranks";

const withShuji = (shuji: Ranks["shuji"]): Ranks => ({ shuji: structuredClone(shuji) });

describe("rank constants", () => {
  it("keeps the 習字 ladder D..S with goals 50/62/73/84/92", () => {
    expect(practiceRanks).toEqual(["D", "C", "B", "A", "S"]);
    expect(minigames).toEqual(["shuji"]);
    expect(rankGoals.shuji).toEqual([50, 62, 73, 84, 92]);
    expect(traceCap).toBe(2);
    expect(emptyRanks()).toEqual({ shuji: {} });
  });
});

describe("rankOf", () => {
  it("is { cleared: 0, best: 0 } when absent and the stored record otherwise", () => {
    expect(rankOf(emptyRanks(), "shuji", "雨")).toEqual({ cleared: 0, best: 0 });
    expect(rankOf(withShuji({ 土: { cleared: 2, best: 40 } }), "shuji", "土")).toEqual({ cleared: 2, best: 40 });
  });
});

describe("bestRank", () => {
  it("is null at 0 and the highest cleared tier otherwise", () => {
    expect(bestRank({ cleared: 0, best: 30 })).toBeNull();
    expect(bestRank({ cleared: 1, best: 0 })).toBe("D");
    expect(bestRank({ cleared: 3, best: 0 })).toBe("B");
    expect(bestRank({ cleared: 5, best: 0 })).toBe("S");
  });
});

describe("practicePercent", () => {
  it("matches the old brush values", () => {
    expect(practicePercent({ cleared: 0, best: 25 })).toBe(50);
    expect(practicePercent({ cleared: 0, best: 0 })).toBe(0);
    expect(practicePercent({ cleared: 1, best: 31 })).toBe(50);
    expect(practicePercent({ cleared: 3, best: 83 }, "shuji")).toBe(98);
    expect(practicePercent({ cleared: 4, best: 100 })).toBe(100);
    expect(practicePercent({ cleared: 5, best: 0 })).toBe(100);
  });
});

describe("recordRankScore ladder", () => {
  it("clears D → S in turn at each goal and returns the tier", () => {
    const ranks = emptyRanks();
    const goals = rankGoals.shuji;
    practiceRanks.forEach((rank, index) => {
      expect(recordRankScore(ranks, "shuji", "雨", goals[index], { traced: false })).toBe(rank);
      expect(ranks.shuji.雨).toEqual({ cleared: index + 1, best: 0 });
    });
  });

  it("raises best only for a higher score below the goal", () => {
    const ranks = withShuji({ 雨: { cleared: 1, best: 40 } });
    expect(recordRankScore(ranks, "shuji", "雨", 30, { traced: false })).toBeNull();
    expect(ranks.shuji.雨).toEqual({ cleared: 1, best: 40 });
    expect(recordRankScore(ranks, "shuji", "雨", 55, { traced: false })).toBeNull();
    expect(ranks.shuji.雨).toEqual({ cleared: 1, best: 55 });
  });

  it("creates the record for a kanji's first score", () => {
    const ranks = emptyRanks();
    expect(recordRankScore(ranks, "shuji", "水", 20, { traced: false })).toBeNull();
    expect(ranks.shuji.水).toEqual({ cleared: 0, best: 20 });
  });

  it("changes nothing at S", () => {
    const ranks = withShuji({ 雨: { cleared: 5, best: 0 } });
    expect(recordRankScore(ranks, "shuji", "雨", 100, { traced: false })).toBeNull();
    expect(ranks).toEqual({ shuji: { 雨: { cleared: 5, best: 0 } } });
  });
});

describe("なぞり cap (Q1)", () => {
  it("lets a traced score clear D and then C", () => {
    const ranks = emptyRanks();
    expect(recordRankScore(ranks, "shuji", "雨", 95, { traced: true })).toBe("D");
    expect(recordRankScore(ranks, "shuji", "雨", 95, { traced: true })).toBe("C");
    expect(ranks.shuji.雨).toEqual({ cleared: 2, best: 0 });
  });

  it("refuses a traced score at C: no clear and no best update", () => {
    const ranks = withShuji({ 雨: { cleared: 2, best: 30 } });
    const before = JSON.stringify(ranks);
    expect(recordRankScore(ranks, "shuji", "雨", 95, { traced: true })).toBeNull();
    expect(recordRankScore(ranks, "shuji", "雨", 50, { traced: true })).toBeNull();
    expect(JSON.stringify(ranks)).toBe(before);
  });

  it("refuses a traced score above C too (saved ranks are kept)", () => {
    const ranks = withShuji({ 雨: { cleared: 4, best: 10 } });
    expect(recordRankScore(ranks, "shuji", "雨", 95, { traced: true })).toBeNull();
    expect(ranks.shuji.雨).toEqual({ cleared: 4, best: 10 });
  });

  it("lets an untraced score at C clear B", () => {
    const ranks = withShuji({ 雨: { cleared: 2, best: 30 } });
    expect(recordRankScore(ranks, "shuji", "雨", 80, { traced: false })).toBe("B");
    expect(ranks.shuji.雨).toEqual({ cleared: 3, best: 0 });
  });

  it("traceCapped is traced && cleared >= traceCap", () => {
    const at = (cleared: number): RankProgress => ({ cleared, best: 0 });
    expect(traceCapped(at(0), true)).toBe(false);
    expect(traceCapped(at(1), true)).toBe(false);
    expect(traceCapped(at(2), true)).toBe(true);
    expect(traceCapped(at(5), true)).toBe(true);
    expect(traceCapped(at(2), false)).toBe(false);
    expect(traceCapped(at(0), false)).toBe(false);
  });
});

describe("validRanks", () => {
  it("accepts empty and well-formed ranks for any 10級 kanji", () => {
    expect(validRanks(emptyRanks())).toBe(true);
    expect(validRanks({ shuji: { 雨: { cleared: 2, best: 0 }, 山: { cleared: 5, best: 100 } } })).toBe(true);
  });

  it("rejects malformed ranks", () => {
    for (const bad of [
      null, [], {}, { shuji: [] }, { shuji: { 猫: { cleared: 1, best: 0 } } },
      { shuji: { 雨: { cleared: 6, best: 0 } } }, { shuji: { 雨: { cleared: -1, best: 0 } } },
      { shuji: { 雨: { cleared: 1, best: 101 } } }, { shuji: { 雨: { cleared: 1.5, best: 0 } } },
      { shuji: { 雨: { cleared: 1 } } }, { shuji: { 雨: null } },
    ]) expect(validRanks(bad), JSON.stringify(bad)).toBe(false);
  });
});
