import { describe, expect, it } from "vitest";
import { kanji10 } from "./curriculum";
import type { Kanji10 } from "./curriculum";
import { newProgress, upgradeToV4, upgradeToV5, upgradeToV6 } from "./progress";
import type { Progress, ProgressV3 } from "./progress";
import { recordRankScore } from "./ranks";
import { servedKanji } from "./strokes/served";
import { hasGuide } from "./brush";
import { v3BrushedSave } from "./test-support/fixtures/saves";
import { wallCells, playtestLine, wallCellName, wallCounts, wallCopy } from "./kanji-wall";
import { ruby } from "./scenes";

const day = 300;
const card = (lastDay: number | null) => ({ due: day + 3, interval: 4, ease: 2.5, reps: 1, lapses: 0, lastDay });
const served = (k: Kanji10) => servedKanji.includes(k);

/** 土 tried (graded order card), 水 at S, 花 with a rank entry and no clear, 火 at D, 雨 at B from a migrated v3 save. */
function fixture(): Progress {
  const p = upgradeToV6(upgradeToV5(upgradeToV4(v3BrushedSave() as unknown as ProgressV3, day), day), 1);
  p.srs.cards = { "土:order": card(day - 1), "一:order": card(null) };
  p.ranks.shuji = { 雨: { cleared: 3, best: 40 }, 水: { cleared: 5, best: 0 }, 花: { cleared: 0, best: 40 }, 火: { cleared: 1, best: 10 } };
  return p;
}
const stateOf = (cells: ReturnType<typeof wallCells>, k: Kanji10) => cells.find((c) => c.kanji === k)!.state;

describe("wallCells (C7)", () => {
  it("returns the 80 kanji in ledger order, playable exactly for the 12 served kanji", () => {
    const cells = wallCells(fixture(), "shuji", hasGuide);
    expect(cells.map((c) => c.kanji)).toEqual([...kanji10]);
    expect(cells.filter((c) => c.playable).map((c) => c.kanji)).toEqual(kanji10.filter(served));
    expect(cells.filter((c) => c.playable)).toHaveLength(12);
  });

  it("derives each state: locked, untried, tried, D and S, and 雨 at B from a migrated v3 save", () => {
    const cells = wallCells(fixture(), "shuji", hasGuide);
    expect(stateOf(cells, "学")).toBe("locked");     // registered guide, not served
    expect(stateOf(cells, "王")).toBe("untried");    // served, no card, no rank
    expect(stateOf(cells, "土")).toBe("tried");      // order card graded once
    expect(stateOf(cells, "花")).toBe("tried");      // rank entry with nothing cleared
    expect(stateOf(cells, "火")).toBe("D");
    expect(stateOf(cells, "水")).toBe("S");
    expect(stateOf(cells, "雨")).toBe("B");
  });

  it("keeps a skipped card (lastDay null) untried and counts a graded write card as tried", () => {
    const p = fixture();
    expect(stateOf(wallCells(p, "shuji", hasGuide), "一")).toBe("untried");
    p.srs.cards["右:write"] = card(day);
    expect(stateOf(wallCells(p, "shuji", hasGuide), "右")).toBe("tried");
  });

  it("shows locked for an unplayable kanji even when the save holds a rank or card for it", () => {
    const p = fixture();
    p.ranks.shuji["学"] = { cleared: 2, best: 0 };
    p.srs.cards["学:order"] = card(day);
    const cell = wallCells(p, "shuji", hasGuide).find((c) => c.kanji === "学")!;
    expect(cell).toEqual({ kanji: "学", state: "locked", playable: false });
  });

  it("follows the playable predicate it is given, and does not change the save", () => {
    const p = fixture();
    const before = JSON.stringify(p);
    const cells = wallCells(p, "shuji", (k) => k === "一");
    expect(cells.filter((c) => c.playable).map((c) => c.kanji)).toEqual(["一"]);
    expect(JSON.stringify(p)).toBe(before);
  });

  it("shows なぞり progress at most C, and B once an untraced attempt scores 73", () => {
    const p = newProgress(day);
    for (let i = 0; i < 5; i++) recordRankScore(p.ranks, "shuji", "雨", 95, { traced: true });
    expect(stateOf(wallCells(p, "shuji", hasGuide), "雨")).toBe("C");
    recordRankScore(p.ranks, "shuji", "雨", 75, { traced: false });
    expect(stateOf(wallCells(p, "shuji", hasGuide), "雨")).toBe("B");
  });
});

describe("wall header and names (§A.2)", () => {
  it("counts tried (any state past untried) and S among the playable cells", () => {
    const cells = wallCells(fixture(), "shuji", hasGuide);
    expect(wallCounts(cells)).toEqual({ tried: 5, s: 1 });   // 土 花 火 雨 水
    expect(wallCounts(wallCells(newProgress(day), "shuji", hasGuide))).toEqual({ tried: 0, s: 0 });
  });

  it("names cells in plain kanji", () => {
    const cells = wallCells(fixture(), "shuji", hasGuide);
    const name = (k: Kanji10) => wallCellName(cells.find((c) => c.kanji === k)!);
    expect([name("学"), name("土"), name("雨"), name("水"), name("王")])
      .toEqual(["学、準備中", "土、練習中", "雨、ランク B", "水、ランク S", "王、まだ"]);
  });

  it("copies the design strings with ruby", () => {
    expect(wallCopy.tab).toBe(`${ruby("字", "じ")}の ${ruby("壁", "かべ")}`);
    expect(wallCopy.lockedTap).toBe(`この ${ruby("字", "じ")}の お${ruby("手本", "てほん")}は まだ ${ruby("準備中", "じゅんびちゅう")}だよ。`);
    expect(wallCopy.header(12, 1)).toBe(`10${ruby("級", "きゅう")}の ${ruby("字", "じ")} ・ ${ruby("試", "ため")}した 12/80 ・ S 1`);
    expect(wallCopy.legend[0]).toBe("まだ");
    expect(wallCopy.legend[1]).toBe(ruby("練習", "れんしゅう"));
    expect(wallCopy.legend.slice(2)).toEqual(["D", "C", "B", "A", "S"]);
  });

  it("writes the playtest line: due, kanji introduced today over 5, and cards", () => {
    const p = fixture();
    p.srs.intro = { day, kanji: ["雨", "土"] };
    expect(playtestLine(p, day, 3)).toBe(`due 3 ・ new 2/5 ・ cards ${Object.keys(p.srs.cards).length}`);
    expect(playtestLine(p, day + 1, 0)).toBe(`due 0 ・ new 0/5 ・ cards ${Object.keys(p.srs.cards).length}`);
  });
});
