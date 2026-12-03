import { describe, expect, it } from "vitest";
import { coverage, coverageSummary, kanji10, kanjiReading, ledger, sceneKanji, tasks } from "./curriculum";

const official = "一右雨円王音下火花貝学気九休玉金空月犬見五口校左三山子四糸字耳七車手十出女小上森人水正生青夕石赤千川先早草足村大男竹中虫町天田土二日入年白八百文木本名目立力林六";

const sameSet = (a: readonly string[], b: readonly string[]) => expect([...a].sort()).toEqual([...b].sort());

describe("ledger", () => {
  it("has the 80 official characters, each once", () => {
    expect(kanji10).toHaveLength(80);
    expect(new Set(kanji10).size).toBe(80);
    expect(kanji10.join("")).toBe(official);
    expect(Object.keys(ledger)).toHaveLength(80);
  });

  it("has the 10級 stroke-count distribution", () => {
    const distribution: Record<number, number> = {};
    for (const k of kanji10) distribution[ledger[k].strokes] = (distribution[ledger[k].strokes] ?? 0) + 1;
    expect(distribution).toEqual({ 1: 1, 2: 8, 3: 13, 4: 14, 5: 13, 6: 12, 7: 9, 8: 6, 9: 2, 10: 1, 12: 1 });
  });

  it("keeps draft readings and a source", () => {
    expect(ledger.雨).toMatchObject({ strokes: 8, kun: ["あめ", "あま"], on: ["う"] });
    expect(ledger.一.kun).toEqual(["ひと", "ひと(つ)"]);
    expect(ledger.王.kun).toEqual([]);
    expect(ledger.貝.on).toEqual([]);
    for (const k of kanji10) {
      expect(ledger[k].kanji).toBe(k);
      expect(ledger[k].source.length).toBeGreaterThan(0);
    }
  });
});

describe("sceneKanji", () => {
  it("lists the 10級 characters of each scene", () => {
    expect(sceneKanji.plant).toEqual(["土", "水"]);
    expect(sceneKanji.reviewPaintAgain).toEqual(["赤", "青", "花", "一"]);
    expect(Object.keys(sceneKanji)).toHaveLength(11);
  });
});

describe("coverage", () => {
  const summary = Object.fromEntries(coverageSummary().map((row) => [row.task, row]));

  it("returns one row per task, in task order", () => {
    expect(coverageSummary().map((row) => row.task)).toEqual([...tasks]);
  });

  it("matches the appendix per-task rows", () => {
    sameSet(summary.read.practiceKanji, ["雨", "水", "土", "休", "青"]);
    expect(summary.read.practiceItems).toBe(6);
    sameSet(summary.read.trialKanji, ["雨", "水", "土", "休", "赤", "白"]);
    expect(summary.read.trialItems).toBe(6);
    // 80 minus the 7 distinct characters with a reading item.
    expect(summary.read.gap).toBe(73);

    sameSet(summary.write.practiceKanji, kanji10);   // step 13: a kana prompt for every kanji
    expect(summary.write.practiceItems).toBe(80);
    sameSet(summary.write.trialKanji, ["雨", "土", "水"]);
    expect(summary.write.trialItems).toBe(4);
    expect(summary.write.gap).toBe(0);

    sameSet(summary.order.practiceKanji, ["雨", "土", "水"]);
    expect(summary.order.practiceItems).toBe(3);
    expect(summary.order.trialItems).toBe(4);
    expect(summary.order.gap).toBe(77);

    sameSet(summary.count.practiceKanji, ["犬", "白", "雨"]);
    expect(summary.count.practiceItems).toBe(3);
    sameSet(summary.count.trialKanji, ["花", "青"]);
    expect(summary.count.trialItems).toBe(2);
    expect(summary.count.gap).toBe(75);
  });

  it("computes exposure only on read", () => {
    const cells = coverage();
    const exposed = kanji10.filter((k) => cells[k].read.exposure);
    sameSet(exposed, ["一", "二", "犬", "花", "赤", "青", "白", "雨", "土", "水", "休"]);
    expect(cells.雨.write.exposure).toBe(false);
    const exposureOnly = exposed.filter((k) => cells[k].read.practice + cells[k].read.trial === 0);
    sameSet(exposureOnly, ["一", "二", "犬", "花"]);
    expect(cells.水.read).toEqual({ exposure: true, practice: 2, trial: 1 });
    expect(cells.右.count).toEqual({ exposure: false, practice: 0, trial: 0 });
  });
});

describe("kanjiReading", () => {
  it("is the first kun reading, else the first on, without okurigana", () => {
    expect(kanjiReading("雨")).toBe("あめ");
    expect(kanjiReading("休")).toBe("やす");
    expect(kanjiReading("王")).toBe("おう");
    expect(kanjiReading("一")).toBe("ひと");
  });
});
