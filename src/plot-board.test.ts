import { describe, expect, it } from "vitest";
import { cover, dig, gardenRain, growGarden, growPlots, openingPlot, plotAt, sow, water } from "./garden";
import type { Garden, Growth, Plot } from "./garden";
import { act, cellActions, cellButtons, decorationCopy, decorationName, decorationTargets, frontName, canDecorate, cellDecoration, growthLine, harvestLine, cellLocked, cellName, cellStatus, choosePacket, deliver, fullBoardLine, moveButton, moveCopy, moveName, moveState, needsWater, pickerSeeds, stageLabel } from "./plot-board";
import { finishScene, newProgress, promoteGarden, readSave, saveKey } from "./progress";
import type { Progress } from "./progress";
import { addSeeds, place, seedCount } from "./rewards";
import { isStreetOpen } from "./street";
import { memoryStorage } from "./test-support/memory-storage";
import { v4StageSave } from "./test-support/fixtures/saves";

const D = 50;
const plain = (html: string): string => html.replace(/<rt[^>]*>.*?<\/rt>/g, "").replace(/<[^>]+>/g, "");
const growing = (cell: number, growth: Growth, wateredOn: number | null, seed: Plot["seed"] = "komatsuna"): Plot =>
  ({ cell, stage: "growing", seed, plantedOn: D - 5, wateredOn, grewOn: D - 5, growth });
const board = (...plots: Plot[]): Garden => ({
  opening: "delivered", openingSeed: "flower", openingCell: 11, plantedOn: null, plots, sown: plots.length, harvested: 0,
});
const summary = (g: Garden, cell: number, day = D): string[] =>
  cellActions(g, cell, day).map(({ action, label, disabled }) => `${action}${disabled ? "(off)" : ""}:${plain(label)}`);

/** A fresh save that has met Mugi. */
function met(): Progress {
  const p = newProgress(D);
  p.street.metMugi = true;
  return p;
}

describe("cell actions (design §4.4 table)", () => {
  const seeded = (g: Garden, cell: number): Garden => {
    const p = met();
    p.garden = dig(g, cell, false);
    addSeeds(p, "flower", 1);
    expect(sow(p, cell, "flower")).toBe(true);
    return p.garden;
  };

  it("offers only what each cell can do", () => {
    const g = board(growing(0, 2, D - 1), growing(1, 1, D));
    const withHole = dig(g, 4, false);
    const withSeeds = seeded(g, 5);
    const withSoil = cover(seeded(g, 6), 6);
    expect(summary(g, 3)).toEqual(["dig:穴を 掘る"]);
    expect(summary(withHole, 4)).toEqual(["sow:種を まく", "fill:埋める"]);
    expect(summary(withSeeds, 5)).toEqual(["cover:土を かぶせる", "water:水を やる"]);
    expect(summary(withSoil, 6)).toEqual(["cover(off):土を かぶせる", "water:水を やる"]);
    expect(summary(g, 0)).toEqual(["water:水を やる"]);
    expect(summary(g, 1)).toEqual(["water(off):今日は もう 水を あげたよ"]);
  });

  it("offers only the harvest on a ripe plot, named for the plant (step 18)", () => {
    expect(summary(board(growing(2, 4, D - 1)), 2)).toEqual(["harvest:収穫 する"]);
    expect(summary(board(growing(2, 4, D, "daikon")), 2)).toEqual(["harvest:収穫 する"]);
    for (const seed of ["flower", "red-flower", "blue-flower"] as const) {
      expect(summary(board(growing(2, 4, D - 1, seed)), 2)).toEqual(["harvest:花を つむ"]);
    }
    expect(cellActions(board(growing(2, 4, D - 1)), 2, D)[0].label).toContain("<rt aria-hidden=\"true\">しゅうかく</rt>");
    expect(plain(stageLabel(growing(2, 4, D - 1)))).toBe("とれごろ");
  });

  it("never asks a ripe plant for water", () => {
    const g = board(growing(2, 4, D - 3));
    expect(needsWater(g, plotAt(g, 2), D)).toBe(false);
    expect(cellName(g, 2, D)).toBe("3番：小松菜、とれごろ");
  });

  it("keeps the one daily watering and the badge for plants that are still growing", () => {
    const g = board(growing(2, 3, D - 1), growing(3, 3, D));
    expect(needsWater(g, plotAt(g, 2), D)).toBe(true);
    expect(needsWater(g, plotAt(g, 3), D)).toBe(false);
    expect(summary(g, 3)).toEqual(["water(off):今日は もう 水を あげたよ"]);
  });

  it("labels every stage with ruby", () => {
    expect(stageLabel(undefined)).toBe("");
    expect(plain(stageLabel(dig(board(), 0, false).plots[0]))).toBe("穴");
    expect(stageLabel(dig(board(), 0, false).plots[0])).toContain("<rt aria-hidden=\"true\">あな</rt>");
    expect([0, 1, 2, 3, 4].map((growth) => plain(stageLabel(growing(0, growth as Growth, D))))).toEqual(
      ["種", "芽", "葉っぱ", "つぼみ", "とれごろ"],
    );
  });
});

describe("cell names", () => {
  it("names empty, hole and growing cells, 1-based, with 水が ほしい when not watered today", () => {
    const g = dig(board(growing(2, 2, D - 1), growing(3, 1, D, "flower")), 1, false);
    expect(cellName(g, 0, D)).toBe("1番：空いている");
    expect(cellName(g, 1, D)).toBe("2番：穴");
    expect(cellName(g, 2, D)).toBe("3番：小松菜、葉っぱ、水が ほしい");
    expect(cellName(g, 3, D)).toBe("4番：花、芽");
    expect(cellStatus(g, 2, D)).toContain("<ruby>番<rt aria-hidden=\"true\">ばん</rt></ruby>");
    expect(cellStatus(g, 2, D)).toContain("<ruby>小松菜<rt aria-hidden=\"true\">こまつな</rt></ruby>");
  });

  it("does not ask for water on any plot on the rainy sprout day", () => {
    const g: Garden = { ...board(growing(8, 1, D - 1, "flower"), growing(10, 0, D - 1)), opening: "sprout", openingCell: 8 };
    expect(cellName(g, 8, D)).toBe("9番：花、芽");
    expect(cellName(g, 10, D)).toBe("11番：小松菜、種");
    expect(needsWater(g, plotAt(g, 10), D)).toBe(false);
  });

  // Review round 1, N2, and the coordinator's rain decision: rain waters every growing plot, so nothing asks for water.
  // 水を やる stays offered and is harmless: growth is still at most one stage a day (see the next describe).
  it("does not ask for water on a rain day, but still offers 水を やる", () => {
    const g = board(growing(2, 2, D - 1));
    expect(cellName(g, 2, D, true)).toBe("3番：小松菜、葉っぱ");
    expect(cellStatus(g, 2, D, true)).not.toContain("ほしい");
    expect(summary(g, 2)).toEqual(["water:水を やる"]);
  });
});

// Review round 2, B1: only watering plants a covered plot (rain does not), so it always asks for water, rain days
// included, except the opening cell while it is being planted (that would give away the note's answer).
describe("covered plots ask for water", () => {
  const covered = (g: Garden, cell: number): Garden => {
    const p = met();
    p.garden = dig(g, cell, false);
    addSeeds(p, "komatsuna", 1);
    sow(p, cell, "komatsuna");
    return cover(p.garden, cell);
  };

  it("on dry days, rain days and the sprout days", () => {
    const sprout: Garden = covered({ ...board(growing(8, 1, D - 1, "flower")), opening: "sprout", openingCell: 8 }, 2);
    expect(needsWater(sprout, plotAt(sprout, 2), D)).toBe(true);
    expect(cellName(sprout, 2, D, true)).toBe("3番：小松菜、土、水が ほしい");
    const delivered: Garden = { ...sprout, opening: "delivered" };
    expect(cellName(delivered, 2, D + 1)).toBe("3番：小松菜、土、水が ほしい");
    expect(cellName(delivered, 2, D + 2, true)).toBe("3番：小松菜、土、水が ほしい");
  });

  it("except the opening cell while the opening is planted", () => {
    const p = met();
    choosePacket(p, "flower", D);
    for (const action of ["dig", "sow", "cover"] as const) act(p, 9, action, D);
    expect(needsWater(p.garden, plotAt(p.garden, 9), D)).toBe(false);
    expect(cellName(p.garden, 9, D)).toBe("10番：花、土");
  });
});

describe("choosing Mugi's packet", () => {
  it("starts planting with no cell yet and puts both packets in the inventory, once", () => {
    const p = met();
    expect(choosePacket(p, "flower", D)).toBe(true);
    expect(p.garden).toMatchObject({ opening: "planting", openingSeed: "flower", openingCell: null, plots: [] });
    expect(p.grants["story:first-packets"]).toBe(D);
    expect([seedCount(p, "flower"), seedCount(p, "komatsuna")]).toEqual([1, 1]);
    expect(choosePacket(p, "komatsuna", D)).toBe(false);
    expect(p.garden.openingSeed).toBe("flower");
    expect([seedCount(p, "flower"), seedCount(p, "komatsuna")]).toEqual([1, 1]);
  });

  it("is refused before meeting Mugi", () => {
    const p = newProgress(D);
    expect(choosePacket(p, "flower", D)).toBe(false);
    expect(p.garden.opening).toBe("choose");
  });
});

describe("the opening on the board (design §4.4 steps 2–8)", () => {
  const chosen = (): Progress => {
    const p = met();
    choosePacket(p, "flower", D);
    return p;
  };

  it("lets any cell be dug first; the first dig becomes the opening cell and locks the others", () => {
    const p = chosen();
    expect(Array.from({ length: 12 }, (_, cell) => cellLocked(p.garden, cell)).some(Boolean)).toBe(false);
    expect(act(p, 2, "dig", D)).toBe("dug");
    expect(p.garden.openingCell).toBe(2);
    expect(cellLocked(p.garden, 2)).toBe(false);
    expect(cellLocked(p.garden, 9)).toBe(true);
    expect(cellActions(p.garden, 9, D)).toEqual([]);
    const before = structuredClone(p);
    expect(act(p, 9, "dig", D)).toBe("none");
    expect(p).toEqual(before);
  });

  it("filling the opening hole frees the opening cell", () => {
    const p = chosen();
    act(p, 2, "dig", D);
    expect(act(p, 2, "fill", D)).toBe("filled");
    expect(p.garden).toMatchObject({ openingCell: null, plots: [] });
    expect(act(p, 10, "dig", D)).toBe("dug");
    expect(p.garden.openingCell).toBe(10);
  });

  it("sows the chosen packet directly, floats with a retry, then covers and plants (AC7)", () => {
    const p = chosen();
    act(p, 2, "dig", D);
    expect(act(p, 2, "sow", D)).toBe("sown");
    expect(plotAt(p.garden, 2)).toMatchObject({ stage: "seeded", seed: "flower" });
    expect([seedCount(p, "flower"), seedCount(p, "komatsuna"), p.garden.sown]).toEqual([0, 1, 1]);

    expect(act(p, 2, "water", D)).toBe("float");
    expect(p.attempts.plant).toEqual({ hinted: false, retried: true });
    expect(plotAt(p.garden, 2)!.stage).toBe("seeded");

    expect(act(p, 2, "cover", D)).toBe("covered");
    expect(act(p, 2, "water", D)).toBe("plantedOpening");
    expect(p.garden).toMatchObject({ opening: "planted", plantedOn: D, openingCell: 2 });
    finishScene(p, "plant", D); // main.ts complete("plant")
    expect(p.evidence.plant).toMatchObject({ day: D, retried: true });
    expect(isStreetOpen(p.garden)).toBe(true);

    // The rest of the board unlocks; the second packet goes in the same day.
    expect(act(p, 9, "dig", D)).toBe("dug");
    expect(act(p, 9, "sow", D, "komatsuna")).toBe("sown");
    expect(act(p, 9, "cover", D)).toBe("covered");
    expect(act(p, 9, "water", D)).toBe("planted");
    expect(p.garden.sown).toBe(2);
    expect(p.garden.openingCell).toBe(2);
  });

  it("does nothing when the opening packet is gone (no seed is taken, no state changes)", () => {
    const p = chosen();
    act(p, 2, "dig", D);
    p.inventory.seeds.flower = 0;
    const before = structuredClone(p);
    expect(act(p, 2, "sow", D)).toBe("none");
    expect(p).toEqual(before);
  });

  it("next day: sprout; the opening cell's water is the puddle retry; delivering waters it and keeps the plot", () => {
    const p = chosen();
    for (const action of ["dig", "sow", "cover", "water"] as const) act(p, 8, action, D);
    finishScene(p, "plant", D);
    expect(promoteGarden(p, D + 1)).toBe(true);
    expect(p.garden.opening).toBe("sprout");
    expect(openingPlot(p.garden)).toMatchObject({ growth: 1, wateredOn: D });

    const plot = structuredClone(openingPlot(p.garden));
    expect(act(p, 8, "water", D + 1)).toBe("puddle");
    expect(openingPlot(p.garden)).toEqual(plot);
    expect(p.attempts.sprout).toEqual({ hinted: false, retried: true });

    expect(deliver(p, D + 1)).toBe(true);
    expect(p.garden.opening).toBe("delivered");
    expect(openingPlot(p.garden)).toMatchObject({ cell: 8, stage: "growing", growth: 1, wateredOn: D + 1 });
    expect(deliver(p, D + 1)).toBe(false);
  });
});

describe("watering outside the opening", () => {
  it("floats without touching attempts, and waters once a day", () => {
    const p = met();
    p.garden = board(growing(0, 1, D - 1));
    p.garden = dig(p.garden, 4, false);
    addSeeds(p, "komatsuna", 1);
    expect(act(p, 4, "sow", D, "komatsuna")).toBe("sown");
    expect(act(p, 4, "water", D)).toBe("float");
    expect(p.attempts).toEqual({});
    expect(act(p, 0, "water", D)).toBe("watered");
    const before = structuredClone(p);
    expect(act(p, 0, "water", D)).toBe("none");
    expect(p).toEqual(before);
    expect(water(p.garden, 0, D).result).toBe("none");
  });

  it("will not dig where a decoration stands", () => {
    const p = met();
    p.garden = board();
    p.placements.garden[3] = "scarecrow";
    expect(act(p, 3, "dig", D)).toBe("none");
    expect(p.garden.plots).toEqual([]);
  });
});

describe("seed picker", () => {
  it("lists owned seeds in catalog order with their counts", () => {
    const p = met();
    expect(pickerSeeds(p)).toEqual([]);
    addSeeds(p, "komatsuna", 2);
    addSeeds(p, "flower", 1);
    addSeeds(p, "daikon", 1);
    p.inventory.seeds["red-flower"] = 0;
    expect(pickerSeeds(p).map(({ id, count, name }) => `${plain(name)} ×${count}:${id}`)).toEqual(
      ["花 ×1:flower", "小松菜 ×2:komatsuna", "大根 ×1:daikon"],
    );
  });
});

describe("migrated v4 saves on the board", () => {
  const load = (stage: Parameters<typeof v4StageSave>[0]): Progress =>
    readSave(memoryStorage({ [saveKey]: JSON.stringify(v4StageSave(stage)) }), saveKey, D).progress;

  it("a mid-opening save resumes in cell 8: the others stay locked, cover and water plant it", () => {
    const p = load("seeds");
    expect(p.garden).toMatchObject({ opening: "planting", openingCell: 8 });
    expect(cellLocked(p.garden, 9)).toBe(true);
    expect(cellActions(p.garden, 8, D).map((b) => b.action)).toEqual(["cover", "water"]);
    expect(act(p, 8, "cover", D)).toBe("covered");
    expect(act(p, 8, "water", D)).toBe("plantedOpening");
    expect(p.garden).toMatchObject({ opening: "planted", plantedOn: D });
  });

  // Step 16 review N2, moved with deliver(): a migrated sprout delivered on day D is one stage further on D+1, no more.
  it("delivering a migrated sprout on day D gives growth 2 on D+1", () => {
    const p = load("sprout");
    expect(deliver(p, D)).toBe(true);
    expect(openingPlot(p.garden)).toMatchObject({ growth: 1, wateredOn: D });
    const next = growPlots(p.garden, D + 1).garden;
    expect(openingPlot(next)!.growth).toBe(2);
    expect(growPlots(next, D + 2).grew).toBe(0);
  });
});

describe("rain on the garden (the scene's rain, design §5.6 rainy-scene rule)", () => {
  it("watering on a rain day is harmless: one stage the next day, as with rain alone", () => {
    const p = met();
    p.garden = board(growing(2, 1, D - 3));
    p.garden = { ...p.garden, plots: [{ ...p.garden.plots[0], grewOn: D - 1 }] };
    p.evidence.parkClosed = { variant: "park-closed-01", day: D, hinted: false, retried: false };
    const rainOnly = growGarden(p, D + 1).garden;
    expect(act(p, 2, "water", D)).toBe("watered");
    const watered = plotAt(growGarden(p, D + 1).garden, 2)!;
    expect([watered.growth, watered.grewOn]).toEqual([plotAt(rainOnly, 2)!.growth, plotAt(rainOnly, 2)!.grewOn]);
    expect(plotAt(rainOnly, 2)!.growth).toBe(2);
  });

  it("rains on the planting day, the sprout day, the delivery day and the park's rain days", () => {
    const p = met();
    expect(gardenRain(p, D)).toBe(false);
    p.garden = { ...board(growing(8, 0, D)), opening: "planted", plantedOn: D, openingCell: 8 };
    expect(gardenRain(p, D)).toBe(true);
    p.garden = { ...p.garden, opening: "sprout" };
    expect(gardenRain(p, D + 1)).toBe(true);
    p.garden = { ...p.garden, opening: "delivered" };
    p.evidence.sprout = { variant: "mugi-rain-01", day: D + 1, hinted: false, retried: false };
    expect(gardenRain(p, D + 1)).toBe(true);
    expect(gardenRain(p, D + 2)).toBe(false);
    p.evidence.parkClosed = { variant: "park-closed-01", day: D + 3, hinted: false, retried: false };
    expect(gardenRain(p, D + 3)).toBe(true);
  });
});

describe("harvest (step 18)", () => {
  const ripe = (seed: Plot["seed"], cell = 2): Progress => {
    const p = met();
    p.garden = board(growing(cell, 4, D - 1, seed));
    return p;
  };

  it("empties the cell (no hole), counts the harvest and adds one seed of the same kind", () => {
    const p = ripe("komatsuna");
    expect(act(p, 2, "harvest", D)).toBe("harvested");
    expect(plotAt(p.garden, 2)).toBeUndefined();
    expect(p.garden.harvested).toBe(1);
    expect(seedCount(p, "komatsuna")).toBe(1);
    expect(summary(p.garden, 2)).toEqual(["dig:穴を 掘る"]);
    expect(act(p, 2, "harvest", D)).toBe("none"); // nothing left to pick
    expect(seedCount(p, "komatsuna")).toBe(1);
  });

  it("changes nothing before とれごろ, on an empty cell or on the unfinished opening plant", () => {
    const young = met();
    young.garden = board(growing(2, 3, D - 1));
    const sprout = met();
    sprout.garden = { ...board(growing(8, 4, D - 1, "flower")), opening: "sprout", openingCell: 8 };
    for (const p of [young, sprout, met()]) {
      const before = structuredClone(p);
      expect(act(p, p === sprout ? 8 : 2, "harvest", D)).toBe("none");
      expect(p).toEqual(before);
    }
  });

  it("says what was picked, with the seed's name (§4.4)", () => {
    expect(plain(harvestLine("komatsuna"))).toBe("小松菜が とれたよ！ 種も 一つ とれた。");
    expect(plain(harvestLine("daikon"))).toBe("大根が とれたよ！ 種も 一つ とれた。");
    expect(plain(harvestLine("flower"))).toBe("花を つんだよ！ 種も 一つ とれた。");
    expect(plain(harvestLine("red-flower"))).toBe("赤い 花を つんだよ！ 種も 一つ とれた。");
    expect(harvestLine("flower")).toContain("<rt aria-hidden=\"true\">たね</rt>");
    expect(harvestLine("komatsuna")).toContain("<rt aria-hidden=\"true\">ひと</rt>");
  });
});

describe("the garden quest counts with the board's rule", () => {
  it("counts exactly the plots that show the water badge, rain days included", () => {
    const p = met();
    p.garden = board(growing(1, 1, D - 1), growing(2, 2, D), growing(3, 4, D - 2), growing(4, 0, D - 1));
    const asking = (rain: boolean) => p.garden.plots.filter((plot) => needsWater(p.garden, plot, D, rain)).map((plot) => plot.cell);
    expect(asking(false)).toEqual([1, 4]);
    expect(asking(true)).toEqual([]);
  });
});

describe("growth line (PD11)", () => {
  it("says how many plants grew, with ruby", () => {
    expect(plain(growthLine(1))).toBe("1つ 育ったよ！");
    expect(plain(growthLine(4))).toBe("4つ 育ったよ！");
    expect(growthLine(2)).toContain("<rt aria-hidden=\"true\">そだ</rt>");
  });
});

describe("the trowel's 「植え替える」 button and move mode (step 22)", () => {
  const withTrowel = (g: Garden, tools: Progress["inventory"]["tools"] = ["trowel"]): Progress => {
    const p = met();
    p.inventory.tools = [...tools];
    p.garden = g;
    return p;
  };
  const full = (): Garden => board(...Array.from({ length: 12 }, (_, cell) => growing(cell, 1, D - 1)));

  it("shows only with the trowel, on growing (watered or not) and ripe plots", () => {
    const g = board(growing(0, 2, D - 1), growing(1, 1, D), growing(2, 4, D - 1), growing(3, 1, D - 1));
    const p = withTrowel(g);
    for (const cell of [0, 1, 2, 3]) expect(moveButton(p, cell)).toEqual({ action: "move", label: moveCopy.start, disabled: false });
    expect(plain(moveCopy.start)).toBe("植え替える");
    expect(moveButton(withTrowel(g, []), 0)).toBeNull();
    expect(moveButton(withTrowel(g, ["sprinkler"]), 0)).toBeNull();
    expect(moveButton(p, 7)).toBeNull();
  });

  it("is absent on a hole, seeded and covered plot", () => {
    const hole = { ...growing(4, 0, null), stage: "hole", seed: null, plantedOn: null, grewOn: null } as Plot;
    expect(moveButton(withTrowel(board(hole, { ...hole, cell: 5, stage: "seeded", seed: "flower" }, { ...hole, cell: 6, stage: "covered", seed: "flower" })), 4)).toBeNull();
    for (const cell of [5, 6]) expect(moveButton(withTrowel(board(hole, { ...hole, cell: 5, stage: "seeded", seed: "flower" }, { ...hole, cell: 6, stage: "covered", seed: "flower" })), cell)).toBeNull();
  });

  it("is disabled on the opening plot until delivered, and when no cell is empty", () => {
    for (const opening of ["planted", "sprout"] as const) {
      const g = { ...board(growing(11, 1, D - 1)), opening };
      expect(moveState(withTrowel(g), 11)).toBe("locked");
      expect(moveButton(withTrowel(g), 11)?.disabled).toBe(true);
    }
    expect(moveState(withTrowel(board(growing(11, 1, D - 1))), 11)).toBe("ok");
    expect(moveState(withTrowel(full()), 0)).toBe("full");
    expect(moveButton(withTrowel(full()), 0)?.disabled).toBe(true);
  });

  it("counts a decorated cell as not empty", () => {
    const p = withTrowel(board(...Array.from({ length: 11 }, (_, cell) => growing(cell, 1, D - 1))));
    p.placements.garden = { 11: "scarecrow" };
    expect(moveState(p, 0)).toBe("full");
  });

  it("says the board is full when a plant is selected on a full board, never otherwise", () => {
    expect(plain(fullBoardLine(withTrowel(full()), 3)!)).toBe("空いている ところが ないよ。収穫 するか、こてで 動かそう。");
    expect(fullBoardLine(withTrowel(board(growing(3, 1, D - 1))), 3)).toBeNull();
    expect(fullBoardLine(withTrowel(full()), 12)).toBeNull();
  });

  it("names a target cell with the suffix for screen readers and leaves other names alone", () => {
    const p = withTrowel(board(growing(2, 1, D - 1)));
    expect(moveName(p, 5, D)).toBe("6番：空いている、ここに 移せる");
    expect(moveName(p, 2, D)).toBe(cellName(p.garden, 2, D));
  });
});

describe("tool copy (step 22): every kanji has furigana", () => {
  const bare = (html: string): string => html.replace(/<ruby>.*?<\/ruby>/g, "").replace(/<[^>]+>/g, "");
  it("wraps each kanji in ruby", () => {
    for (const html of [moveCopy.start, moveCopy.prompt, moveCopy.quit, moveCopy.full, moveCopy.moved(4)]) {
      expect(bare(html)).not.toMatch(/[一-鿿]/);
    }
    expect(plain(moveCopy.prompt)).toBe("どこに 移す？");
    expect(plain(moveCopy.moved(4))).toBe("5番に 移したよ。");
  });
});

describe("decorations on the board (step 23)", () => {
  /** A delivered garden (the shop is open) owning the かかし and the ちょうちん, with a plant in cell 1. */
  function home(): Progress {
    const p = met();
    p.garden = { ...board(growing(1, 2, D)), opening: "delivered" };
    p.inventory.decorations = ["scarecrow", "lantern"];
    return p;
  }
  const names = (p: Progress, cell: number): string[] => cellButtons(p, cell, D).map(({ action, label, disabled }) => `${action}${disabled ? "(off)" : ""}:${plain(label)}`);

  it("an empty cell offers 穴を 掘る and, with an unplaced decoration, 飾る", () => {
    const p = home();
    expect(names(p, 3)).toEqual(["dig:穴を 掘る", "decorate:飾る"]);
    place(p, "scarecrow", { cell: 4 });
    expect(names(p, 3)).toEqual(["dig:穴を 掘る", "decorate:飾る"]);
    place(p, "lantern", { front: "door" });
    expect(canDecorate(p)).toBe(false);
    expect(names(p, 3)).toEqual(["dig:穴を 掘る"]);
  });

  it("offers no 飾る before the shop opens (opening not yet sprouted) or on a plot", () => {
    const p = home();
    p.garden = { ...p.garden, opening: "planted" };
    expect(canDecorate(p)).toBe(false);
    p.garden = { ...p.garden, opening: "delivered" };
    expect(names(p, 1)).not.toContain("decorate:飾る");
  });

  it("a decoration cell offers 動かす and しまう, never 穴を 掘る (AC10)", () => {
    const p = home();
    place(p, "scarecrow", { cell: 3 });
    expect(names(p, 3)).toEqual(["shift:動かす", "stow:しまう"]);
    expect(cellDecoration(p, 3)).toBe("scarecrow");
    expect(act(p, 3, "dig", D)).toBe("none");
    expect(plotAt(p.garden, 3)).toBeUndefined();
  });

  it("digging works again once the decoration is moved away (AC10)", () => {
    const p = home();
    place(p, "scarecrow", { cell: 3 });
    place(p, "scarecrow", { cell: 5 });
    expect(act(p, 3, "dig", D)).toBe("dug");
    expect(plotAt(p.garden, 3)?.stage).toBe("hole");
    expect(act(p, 5, "dig", D)).toBe("none");
  });

  it("names a decoration cell 「{n}番：{名前}」", () => {
    const p = home();
    place(p, "scarecrow", { cell: 3 });
    expect(plain(decorationName(p, 3))).toBe("4番：かかし");
    place(p, "lantern", { cell: 6 });
    expect(plain(decorationName(p, 6))).toBe("7番：ちょうちん");
  });

  it("placement targets are the free cells and the free front spots, never a plant, a decoration or the opening cell's plant", () => {
    const p = home();
    place(p, "scarecrow", { cell: 3 });
    place(p, "lantern", { front: "post" });
    const targets = decorationTargets(p);
    expect(targets.cells).toEqual([0, 2, 4, 5, 6, 7, 8, 9, 10, 11].filter((cell) => cell !== 1));
    expect(targets.front).toEqual(["door", "fence"]);
  });

  it("a full board still has the three front spots", () => {
    const p = home();
    p.garden = { ...p.garden, plots: Array.from({ length: 12 }, (_, cell) => growing(cell, 1, D)) };
    expect(decorationTargets(p)).toEqual({ cells: [], front: ["door", "post", "fence"] });
  });

  it("copy is the design's, with furigana on every kanji", () => {
    expect(plain(decorationCopy.place)).toBe("飾る");
    expect(plain(decorationCopy.move)).toBe("動かす");
    expect(plain(decorationCopy.putAway)).toBe("しまう");
    expect(plain(frontName("door"))).toBe("玄関の 横");
    expect(plain(frontName("post"))).toBe("ポストの 横");
    expect(plain(frontName("fence"))).toBe("塀の 前");
    for (const html of [decorationCopy.place, decorationCopy.move, decorationCopy.putAway, decorationCopy.prompt, decorationCopy.placed("<ruby>置物<rt aria-hidden=\"true\">おきもの</rt></ruby>"),
      decorationCopy.putAwayLine("<ruby>置物<rt aria-hidden=\"true\">おきもの</rt></ruby>"), frontName("door"), frontName("fence")]) {
      expect(html.replace(/<ruby>.*?<\/ruby>/g, "").replace(/<[^>]+>/g, "")).not.toMatch(/[一-鿿]/);
    }
  });
});
