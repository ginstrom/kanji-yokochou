import { describe, expect, it } from "vitest";
import { dig, gardenRain, growGarden, growPlots, openingPlot, plotAt, sow, water } from "./garden";
import type { Garden, Growth, Plot } from "./garden";
import { act, cellActions, cellButtons, decorationCopy, decorationName, decorationTargets, frontName, canDecorate, cellDecoration, growthLine, harvestLine, cellLocked, cellName, cellStatus, choosePacket, deliver, fullBoardLine, moveButton, moveCopy, moveName, moveState, needsWater, pickerSeeds, stageLabel, hintLine, suggestion, toolCopy, toolSuffix, toolTargets, useTool } from "./plot-board";
import type { Held, Hint, ToolOutcome } from "./plot-board";
import { seedIds } from "./catalog";
import type { SeedId } from "./catalog";
import { ruby } from "./scenes";
import { finishScene, newProgress, promoteGarden } from "./progress";
import type { Progress } from "./progress";
import { addSeeds, balance, place, seedCount } from "./rewards";
import { isStreetOpen } from "./street";
import { currentSaves } from "./test-support/fixtures/saves";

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
  const sown = (g: Garden, cell: number): Garden => {
    const p = met();
    p.garden = dig(g, cell, false);
    addSeeds(p, "flower", 1);
    expect(sow(p, cell, "flower")).toBe(true);
    return p.garden;
  };

  it("offers only what each cell can do", () => {
    const g = board(growing(0, 2, D - 1), growing(1, 1, D));
    const withHole = dig(g, 4, false);
    const withSoil = sown(g, 6);
    expect(summary(g, 3)).toEqual(["dig:穴を 掘る"]);
    expect(summary(withHole, 4)).toEqual(["sow:種を まく", "fill:埋める"]);
    expect(summary(withSoil, 6)).toEqual(["water:水を やる"]);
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
    return p.garden;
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
    for (const action of ["dig", "sow"] as const) act(p, 9, action, D);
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

  it("sows the chosen packet (covered at once), then the first watering plants it (AC7)", () => {
    const p = chosen();
    act(p, 2, "dig", D);
    expect(act(p, 2, "sow", D)).toBe("sown");
    expect(plotAt(p.garden, 2)).toMatchObject({ stage: "covered", seed: "flower" });
    expect([seedCount(p, "flower"), seedCount(p, "komatsuna"), p.garden.sown]).toEqual([0, 1, 1]);

    expect(act(p, 2, "water", D)).toBe("plantedOpening");
    expect(p.attempts.plant).toBeUndefined(); // no float, so no retry mark
    expect(p.garden).toMatchObject({ opening: "planted", plantedOn: D, openingCell: 2 });
    finishScene(p, "plant", D); // main.ts complete("plant")
    expect(p.evidence.plant).toMatchObject({ day: D, retried: false });
    expect(isStreetOpen(p.garden)).toBe(true);

    // The rest of the board unlocks; the second packet goes in the same day.
    expect(act(p, 9, "dig", D)).toBe("dug");
    expect(act(p, 9, "sow", D, "komatsuna")).toBe("sown");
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
    for (const action of ["dig", "sow", "water"] as const) act(p, 8, action, D);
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
  it("waters once a day without touching attempts", () => {
    const p = met();
    p.garden = board(growing(0, 1, D - 1));
    p.garden = dig(p.garden, 4, false);
    addSeeds(p, "komatsuna", 1);
    expect(act(p, 4, "sow", D, "komatsuna")).toBe("sown");
    expect(plotAt(p.garden, 4)?.stage).toBe("covered");
    expect(act(p, 4, "water", D)).toBe("planted");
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

describe("a saved opening on the board", () => {
  it("a mid-opening save resumes in its cell: the others stay locked, water plants it", () => {
    const p = currentSaves.garden("planting");
    expect(p.garden).toMatchObject({ opening: "planting", openingCell: 8 });
    expect(cellLocked(p.garden, 9)).toBe(true);
    expect(cellActions(p.garden, 8, D).map((b) => b.action)).toEqual(["water"]);
    expect(act(p, 8, "water", D)).toBe("plantedOpening");
    expect(p.garden).toMatchObject({ opening: "planted", plantedOn: D });
  });

  // Step 16 review N2, moved with deliver(): a sprout delivered on day D is one stage further on D+1, no more.
  it("delivering a saved sprout on day D gives growth 2 on D+1", () => {
    const p = currentSaves.garden("sprout");
    const day = 250;
    expect(deliver(p, day)).toBe(true);
    expect(openingPlot(p.garden)).toMatchObject({ growth: 1, wateredOn: day });
    const next = growPlots(p.garden, day + 1).garden;
    expect(openingPlot(next)!.growth).toBe(2);
    expect(growPlots(next, day + 2).grew).toBe(0);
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

  it("shows without the trowel too (D3), on growing (watered or not) and ripe plots", () => {
    const g = board(growing(0, 2, D - 1), growing(1, 1, D), growing(2, 4, D - 1), growing(3, 1, D - 1));
    const p = withTrowel(g);
    for (const cell of [0, 1, 2, 3]) expect(moveButton(p, cell)).toEqual({ action: "move", label: moveCopy.start, disabled: false });
    expect(plain(moveCopy.start)).toBe("植え替える");
    for (const cell of [0, 2]) expect(moveButton(withTrowel(g, []), cell)).toEqual({ action: "move", label: moveCopy.start, disabled: false });
    expect(moveButton(withTrowel(g, ["sprinkler"]), 0)?.disabled).toBe(false);
    expect(moveButton(p, 7)).toBeNull();
  });

  it("is absent on a hole and a covered plot", () => {
    const hole = { ...growing(4, 0, null), stage: "hole", seed: null, plantedOn: null, grewOn: null } as Plot;
    const p = withTrowel(board(hole, { ...hole, cell: 6, stage: "covered", seed: "flower" }), []);
    for (const cell of [4, 6]) expect(moveButton(p, cell)).toBeNull();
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

// Natural play step 03 (contract C3, design §4.2, §4.4, Appendix A.1): the tool rules.
describe("tools: useTool over the §4.2 matrix", () => {
  const trowel: Held = { tool: "trowel" };
  const can: Held = { tool: "can" };
  const seedOf = (seed: SeedId): Held => ({ tool: "seed", seed });
  const hint = (h: Hint): ToolOutcome => ({ hint: h });
  const hole = (cell: number): Plot => ({ cell, stage: "hole", seed: null, plantedOn: null, wateredOn: null, grewOn: null, growth: 0 });
  const covered = (cell: number, seed: SeedId = "komatsuna"): Plot => ({ ...hole(cell), stage: "covered", seed });

  /** Every cell state but "locked": 0 empty, 1 decorated, 2 the fresh hole, 3 an older hole, 4 covered, 5 growing dry, 6 watered today, 7 ripe. */
  function yard(): Progress {
    const p = met();
    p.garden = { ...board(hole(2), hole(3), covered(4), growing(5, 2, D - 1), growing(6, 2, D), growing(7, 4, D - 1)), sown: 4 };
    p.placements.garden = { 1: "scarecrow" };
    addSeeds(p, "komatsuna", 2);
    return p;
  }
  const fresh = 2;
  const helds: readonly Held[] = [null, trowel, seedOf("komatsuna"), can];
  const matrix: readonly [string, number, readonly ToolOutcome[]][] = [
    ["empty soil", 0, [hint("noTool"), "dug", hint("needHole"), hint("needHole")]],
    ["a decoration", 1, [hint("noTool"), hint("decorated"), hint("decorated"), hint("decorated")]],
    ["the fresh hole", 2, [hint("noTool"), hint("freshHole"), "sown", hint("needSeed")]],
    ["an older hole", 3, [hint("noTool"), "filled", "sown", hint("needSeed")]],
    ["a covered plot", 4, [hint("noTool"), hint("planted"), hint("planted"), "planted"]],
    ["growing, not watered today", 5, [hint("noTool"), "lifted", hint("planted"), "watered"]],
    ["growing, watered today", 6, [hint("noTool"), "lifted", hint("planted"), hint("alreadyWatered")]],
    ["ripe", 7, ["harvested", "harvested", "harvested", "harvested"]],
  ];

  /** What each change does to the plot and the counters (AC1, AC3). */
  const effects: Partial<Record<Exclude<ToolOutcome, { hint: Hint }>, (before: Progress, after: Progress, cell: number) => void>> = {
    dug: (b, a, cell) => {
      expect(plotAt(a.garden, cell)).toEqual(hole(cell));
      expect(a.garden.plots.length).toBe(b.garden.plots.length + 1);
    },
    filled: (b, a, cell) => {
      expect(plotAt(a.garden, cell)).toBeUndefined();
      expect(a.garden.plots.length).toBe(b.garden.plots.length - 1);
    },
    sown: (b, a, cell) => {
      expect(plotAt(a.garden, cell)).toEqual(covered(cell));
      expect([a.garden.sown, seedCount(a, "komatsuna")]).toEqual([b.garden.sown + 1, seedCount(b, "komatsuna") - 1]);
    },
    planted: (_, a, cell) => {
      expect(plotAt(a.garden, cell)).toEqual({ cell, stage: "growing", seed: "komatsuna", plantedOn: D, wateredOn: D, grewOn: D, growth: 0 });
    },
    watered: (b, a, cell) => expect(plotAt(a.garden, cell)).toEqual({ ...plotAt(b.garden, cell), wateredOn: D }),
    harvested: (b, a, cell) => {
      expect(plotAt(a.garden, cell)).toBeUndefined();
      expect(a.garden.harvested).toBe(b.garden.harvested + 1);
      expect(seedCount(a, "komatsuna")).toBe(seedCount(b, "komatsuna") + 1);
      expect(balance(a)).toBe(balance(b) + 3);
    },
    lifted: (b, a) => expect(a).toEqual(b),
  };

  for (const [name, cell, outcomes] of matrix) {
    it(`on ${name}`, () => {
      helds.forEach((held, i) => {
        const p = yard();
        const before = structuredClone(p);
        const outcome = useTool(p, held, cell, D, fresh);
        expect(outcome, `${name} with ${held?.tool ?? "no tool"}`).toEqual(outcomes[i]);
        if (typeof outcome === "object") expect(p).toEqual(before);
        else effects[outcome]!(before, p, cell);
        if (typeof outcome === "string") expect(p.garden.plots.filter((plot) => plot.cell !== cell)).toEqual(before.garden.plots.filter((plot) => plot.cell !== cell));
      });
    });
  }

  it("on a locked cell (the opening, another cell): every held, none included, gets the hint", () => {
    const p = met();
    choosePacket(p, "flower", D);
    expect(useTool(p, trowel, 2, D, null)).toBe("dug");
    for (const cell of [0, 5]) {
      for (const held of [...helds, seedOf("flower")]) {
        const before = structuredClone(p);
        expect(useTool(p, held, cell, D, null)).toEqual(hint("locked"));
        expect(p).toEqual(before);
      }
    }
  });

  it("sows the held kind and refuses (needSeed, nothing changed) when that kind is gone", () => {
    const p = yard();
    addSeeds(p, "daikon", 1);
    expect(useTool(p, seedOf("daikon"), 3, D, null)).toBe("sown");
    expect(plotAt(p.garden, 3)).toMatchObject({ stage: "covered", seed: "daikon" });
    const before = structuredClone(p);
    expect(useTool(p, seedOf("daikon"), 2, D, null)).toEqual(hint("needSeed"));
    expect(p).toEqual(before);
  });

  it("waters a growing plot on a rain day, as today", () => {
    const p = yard();
    finishScene(p, "sprout", D); // the sprout scene's day is a rain day
    expect(gardenRain(p, D)).toBe(true);
    expect(useTool(p, can, 5, D, null)).toBe("watered");
  });
});

describe("tools: the fresh hole (D4)", () => {
  it("digs, then a tap on the fresh hole only hints, and the next tap fills", () => {
    const p = met();
    p.garden = board();
    expect(useTool(p, { tool: "trowel" }, 0, D, null)).toBe("dug");
    const before = structuredClone(p);
    expect(useTool(p, { tool: "trowel" }, 0, D, 0)).toEqual({ hint: "freshHole" });
    expect(p).toEqual(before);
    expect(useTool(p, { tool: "trowel" }, 0, D, null)).toBe("filled");
    expect(plotAt(p.garden, 0)).toBeUndefined();
  });

  it("only the fresh cell is protected", () => {
    const p = met();
    p.garden = board();
    useTool(p, { tool: "trowel" }, 0, D, null);
    useTool(p, { tool: "trowel" }, 1, D, 0);
    expect(useTool(p, { tool: "trowel" }, 0, D, 1)).toBe("filled");
  });
});

describe("tools: the opening (R7, AC6)", () => {
  const trowel: Held = { tool: "trowel" };
  const can: Held = { tool: "can" };
  const chosen = (): Progress => {
    const p = met();
    choosePacket(p, "flower", D);
    return p;
  };

  it("the first dig sets the opening cell; filling it frees it", () => {
    const p = chosen();
    expect(useTool(p, trowel, 2, D, null)).toBe("dug");
    expect(p.garden.openingCell).toBe(2);
    expect(useTool(p, trowel, 2, D, null)).toBe("filled");
    expect(p.garden).toMatchObject({ openingCell: null, plots: [] });
    expect(useTool(p, trowel, 10, D, null)).toBe("dug");
    expect(p.garden.openingCell).toBe(10);
  });

  it("sows the opening packet whatever kind is held, then the can plants it (plantedOpening)", () => {
    const p = chosen();
    useTool(p, trowel, 2, D, null);
    expect(useTool(p, { tool: "seed", seed: "komatsuna" }, 2, D, 2)).toBe("sown");
    expect(plotAt(p.garden, 2)).toMatchObject({ stage: "covered", seed: "flower" });
    expect([seedCount(p, "flower"), seedCount(p, "komatsuna"), p.garden.sown]).toEqual([0, 1, 1]);
    expect(useTool(p, can, 2, D, null)).toBe("plantedOpening");
    expect(p.garden).toMatchObject({ opening: "planted", plantedOn: D, openingCell: 2 });
    expect(p.attempts.plant).toBeUndefined();
    // The rest of the board opens: a second plot is planted, not plantedOpening.
    expect(useTool(p, trowel, 9, D, null)).toBe("dug");
    expect(useTool(p, { tool: "seed", seed: "komatsuna" }, 9, D, null)).toBe("sown");
    expect(useTool(p, can, 9, D, null)).toBe("planted");
    expect(p.garden.openingCell).toBe(2);
  });

  it("in sprout, the can on the opening plant is the puddle retry and changes the plot not at all", () => {
    const p = chosen();
    useTool(p, trowel, 8, D, null);
    useTool(p, { tool: "seed", seed: "flower" }, 8, D, null);
    useTool(p, can, 8, D, null);
    finishScene(p, "plant", D);
    expect(promoteGarden(p, D + 1)).toBe(true);
    const plot = structuredClone(openingPlot(p.garden));
    expect(useTool(p, can, 8, D + 1, null)).toBe("puddle");
    expect(openingPlot(p.garden)).toEqual(plot);
    expect(p.attempts.sprout).toEqual({ hinted: false, retried: true });
  });

  it("before delivery the opening plant cannot be lifted or picked, even when ripe", () => {
    for (const opening of ["planted", "sprout"] as const) {
      for (const growth of [1, 4] as const) {
        const p = met();
        p.garden = { ...board(growing(8, growth, D - 1, "flower")), opening, openingCell: 8, plantedOn: D - 5 };
        for (const held of [null, trowel, { tool: "seed", seed: "flower" } as Held, can]) {
          const before = structuredClone(p);
          if (growth < 4 && held?.tool !== "trowel") continue; // the can's watering and puddle are tested above
          expect(useTool(p, held, 8, D, null), `${opening} ${growth} ${held?.tool}`).toEqual({ hint: "openingLocked" });
          expect(p).toEqual(before);
        }
      }
    }
  });

  it("after delivery it can be lifted and harvested", () => {
    const p = met();
    p.garden = { ...board(growing(8, 2, D - 1, "flower")), openingCell: 8, plantedOn: D - 5 };
    expect(useTool(p, trowel, 8, D, null)).toBe("lifted");
    p.garden = { ...board(growing(8, 4, D - 1, "flower")), openingCell: 8, plantedOn: D - 5 };
    expect(useTool(p, null, 8, D, null)).toBe("harvested");
  });
});

describe("tools: こて lifts a plant (D3)", () => {
  const full = (): Garden => board(...Array.from({ length: 12 }, (_, cell) => growing(cell, 1, D - 1)));

  it("lifts with a free cell and changes nothing; says full on a full board; needs no trowel in もちもの", () => {
    const p = met();
    p.garden = board(growing(0, 1, D - 1));
    expect(p.inventory.tools).not.toContain("trowel");
    const before = structuredClone(p);
    expect(useTool(p, { tool: "trowel" }, 0, D, null)).toBe("lifted");
    expect(p).toEqual(before);
    p.garden = full();
    expect(useTool(p, { tool: "trowel" }, 0, D, null)).toEqual({ hint: "full" });
  });
});

/** mulberry32: a small seeded generator, so the property test is the same on every run. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("tools: toolTargets and toolSuffix agree with useTool (property)", () => {
  const suffixOf: Record<Exclude<ToolOutcome, { hint: Hint }>, string> = {
    dug: "、穴を 掘れる", sown: "、種を まける", planted: "、水を やれる", plantedOpening: "、水を やれる", watered: "、水を やれる",
    puddle: "、水を やれる", harvested: "、収穫 できる", filled: "、埋められる", lifted: "、植え替えられる",
  };

  function randomYard(rand: () => number): { p: Progress; fresh: number | null } {
    const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)];
    const p = met();
    const opening = pick(["planting", "sprout", "delivered"] as const);
    const openingSeed = pick(["flower", "komatsuna"] as const);
    const plots: Plot[] = [];
    const decorations: Record<number, "scarecrow"> = {};
    const openingCell = opening === "planting" && rand() < 0.3 ? null : Math.floor(rand() * 12);
    for (let cell = 0; cell < 12; cell++) {
      const kind = cell === openingCell
        ? (opening === "planting" ? pick(["hole", "covered"] as const) : "growing")
        : pick(["empty", "empty", "decoration", "hole", "covered", "growing", "growing"] as const);
      const seed = cell === openingCell ? openingSeed : pick(seedIds);
      const blank = { cell, seed: null, plantedOn: null, wateredOn: null, grewOn: null, growth: 0 as Growth };
      if (kind === "decoration") decorations[cell] = "scarecrow";
      else if (kind === "hole") plots.push({ ...blank, stage: "hole" });
      else if (kind === "covered") plots.push({ ...blank, stage: "covered", seed });
      else if (kind === "growing") {
        plots.push({ cell, stage: "growing", seed, plantedOn: D - 6, grewOn: D - 6, growth: Math.floor(rand() * 5) as Growth,
          wateredOn: pick([D, D - 1, null]) });
      }
    }
    p.garden = { opening, openingSeed, openingCell, plantedOn: opening === "planting" ? null : D - 6, plots, sown: plots.length, harvested: 0 };
    p.placements.garden = decorations;
    for (const id of seedIds) addSeeds(p, id, pick([0, 0, 1, 2]));
    const holes = plots.filter((plot) => plot.stage === "hole").map((plot) => plot.cell);
    return { p, fresh: holes.length > 0 && rand() < 0.5 ? pick(holes) : null };
  }

  it("on 250 random gardens, for every tool and cell", () => {
    let targets = 0;
    let hints = 0;
    for (let seed = 1; seed <= 250; seed++) {
      const rand = mulberry32(seed);
      const { p, fresh } = randomYard(rand);
      const helds: Held[] = [{ tool: "trowel" }, { tool: "can" }, ...seedIds.map((id) => ({ tool: "seed", seed: id }) as Held)];
      for (const held of helds) {
        const list = toolTargets(p, held as Exclude<Held, null>, D, fresh);
        expect(list).toEqual([...list].sort((a, b) => a - b));
        for (let cell = 0; cell < 12; cell++) {
          const clone = structuredClone(p);
          const outcome = useTool(clone, held, cell, D, fresh);
          const where = `seed ${seed}, ${JSON.stringify(held)}, cell ${cell}, ${JSON.stringify(outcome)}`;
          const isTarget = typeof outcome === "string";
          expect(list.includes(cell), where).toBe(isTarget);
          expect(toolSuffix(p, held, cell, D, fresh), where).toBe(isTarget ? suffixOf[outcome] : "");
          if (!isTarget || outcome === "lifted") expect(clone, where).toEqual(p);
          if (isTarget) targets++;
          else hints++;
        }
        for (let cell = 0; cell < 12; cell++) expect(toolSuffix(p, null, cell, D, fresh)).toBe("");
      }
    }
    expect(targets).toBeGreaterThan(1000);
    expect(hints).toBeGreaterThan(1000);
  });

  it("defaults fresh to null", () => {
    const p = met();
    p.garden = dig(board(), 3, false);
    expect(toolTargets(p, { tool: "trowel" }, D)).toContain(3);
    expect(toolTargets(p, { tool: "trowel" }, D, 3)).not.toContain(3);
    expect(toolSuffix(p, { tool: "trowel" }, 3, D)).toBe("、埋められる");
    expect(toolSuffix(p, { tool: "trowel" }, 3, D, 3)).toBe("");
  });
});

describe("tools: suggestion (design §4.4), first match wins", () => {
  const chosen = (): Progress => {
    const p = met();
    choosePacket(p, "flower", D);
    return p;
  };
  const delivered = (...plots: Plot[]): Progress => {
    const p = met();
    p.garden = { ...board(...plots), plantedOn: D - 10 };
    return p;
  };
  const holeAt = (cell: number): Plot => ({ cell, stage: "hole", seed: null, plantedOn: null, wateredOn: null, grewOn: null, growth: 0 });

  it("1–3: the opening coach (dig, sow, then Mugi's note)", () => {
    const p = chosen();
    expect(suggestion(p, D)).toEqual({ glow: "trowel", line: "openingDig" });
    useTool(p, { tool: "trowel" }, 4, D, null);
    expect(suggestion(p, D)).toEqual({ glow: "seed", line: "openingSow" });
    useTool(p, { tool: "seed", seed: "flower" }, 4, D, null);
    expect(suggestion(p, D)).toEqual({ glow: "can", line: "openingNote" });
  });

  it("4: sprout leaves the line to the opening", () => {
    const p = chosen();
    useTool(p, { tool: "trowel" }, 4, D, null);
    useTool(p, { tool: "seed", seed: "flower" }, 4, D, null);
    useTool(p, { tool: "can" }, 4, D, null);
    finishScene(p, "plant", D);
    promoteGarden(p, D + 1);
    expect(suggestion(p, D + 1)).toEqual({ glow: null, line: "opening" });
  });

  it("5: a ripe plant glows before a dry one", () => {
    expect(suggestion(delivered(growing(0, 4, D - 1), growing(1, 2, D - 1)), D)).toEqual({ glow: "ripe", line: "ripe" });
  });

  it("5 is skipped for the undelivered opening plant", () => {
    const p = met();
    p.garden = { ...board(growing(8, 4, D - 1, "flower")), opening: "planted", openingCell: 8, plantedOn: D - 5 };
    addSeeds(p, "komatsuna", 1);
    expect(suggestion(p, D)).toEqual({ glow: "trowel", line: "dig" });
  });

  it("6: a plot that needs water glows the can, but not on a rain day", () => {
    const p = delivered(growing(0, 2, D - 1));
    expect(suggestion(p, D)).toEqual({ glow: "can", line: "water" });
    finishScene(p, "sprout", D);
    expect(suggestion(p, D)).toEqual({ glow: "shop", line: "shop" });
  });

  it("7: a hole and a seed owned glow the seed", () => {
    const p = delivered(holeAt(0));
    addSeeds(p, "daikon", 1);
    expect(suggestion(p, D)).toEqual({ glow: "seed", line: "sow" });
  });

  it("8: an empty undecorated cell and a seed owned glow the trowel; decorated cells do not count", () => {
    const p = delivered(growing(0, 1, D));
    addSeeds(p, "daikon", 1);
    expect(suggestion(p, D)).toEqual({ glow: "trowel", line: "dig" });
    p.garden = board(...Array.from({ length: 11 }, (_, cell) => growing(cell, 1, D)));
    p.placements.garden = { 11: "scarecrow" };
    expect(suggestion(p, D)).toEqual({ glow: null, line: "rest" });
  });

  it("9: no seed and the shop open point at the shop", () => {
    expect(suggestion(delivered(growing(0, 1, D)), D)).toEqual({ glow: "shop", line: "shop" });
    expect(suggestion(delivered(holeAt(0)), D)).toEqual({ glow: "shop", line: "shop" });
  });

  it("10: otherwise rest", () => {
    const p = met();
    p.garden = { ...board(growing(8, 0, D, "flower")), opening: "planted", openingCell: 8, plantedOn: D };
    expect(suggestion(p, D)).toEqual({ glow: null, line: "rest" });
  });
});

describe("tools: copy (Appendix A.1)", () => {
  const rubyOnly = (html: string): string => html.replace(/<ruby>.*?<\/ruby>/g, "").replace(/<[^>]+>/g, "");
  const name = ruby("小松菜", "こまつな");
  const texts: [string, string][] = [
    [toolCopy.names.trowel, "こて"], [toolCopy.names.seed, "種"], [toolCopy.names.can, "じょうろ"],
    [toolCopy.seedHeld(name, 3), "小松菜×3"],
    [toolCopy.pick.trowel, "こてで、畑に 穴を 掘ろう。"], [toolCopy.pick.seed(name), "小松菜の 種。穴に まこう。"],
    [toolCopy.pick.can, "じょうろで、畑に 水を やろう。"], [toolCopy.sheet, "どの 種を まく？"],
    [toolCopy.dug, "穴を 掘ったよ。"], [toolCopy.freshHole, "穴が できたよ。種を まこう！"], [toolCopy.filled, "穴を 埋めたよ。"],
    [toolCopy.sown, "種を まいたよ。"], [toolCopy.watered, "水を やったよ。"],
    [toolCopy.wateredAll, "今日の 水やりは 終わり。明日が 楽しみ！"], [toolCopy.alreadyWatered, "今日は もう 水を あげたよ"],
    [toolCopy.needHole, "まず こてで 穴を 掘ろう。"], [toolCopy.needSeed, "先に 種を まこう。"], [toolCopy.planted, "もう 植えて あるよ。"],
    [toolCopy.openingLocked, "むぎに 届ける 苗だよ。"], [toolCopy.decorated, "ここは 飾りの 場所だよ。"],
    [toolCopy.ranOut(name), "小松菜の 種を 全部 まいたよ。"], [toolCopy.locked, "まずは 一つ 植えてみよう"],
    [toolCopy.idle.ripe, "とれごろの 畑を タップして、収穫しよう！"], [toolCopy.idle.water, "じょうろで 水を やろう。"],
    [toolCopy.idle.sow, "種を 持って、穴に まこう。"], [toolCopy.idle.openingSow, "種を 持って、穴に まこう。"],
    [toolCopy.idle.dig, "こてで 穴を 掘って、種を まこう。"], [toolCopy.idle.shop, "種は むぎの 納屋で 買えるよ。"],
    [toolCopy.idle.rest, "明日 また 見に 来よう。"], [toolCopy.idle.openingDig, "こてで、植える 場所に 穴を 掘ろう。"],
    [toolCopy.idle.openingNote, "むぎの メモを 読んでみよう。"], [toolCopy.idle.opening, ""],
  ];

  it("each line is the design's text, with furigana on every kanji", () => {
    for (const [html, text] of texts) {
      expect(plain(html)).toBe(text);
      expect(rubyOnly(html), text).not.toMatch(/[一-鿿]/);
    }
  });

  it("aria strings are bare kanji", () => {
    expect(toolCopy.group).toBe("どうぐ");
    expect(toolCopy.suffix).toEqual({
      dig: "、穴を 掘れる", sow: "、種を まける", water: "、水を やれる", harvest: "、収穫 できる", fill: "、埋められる", lift: "、植え替えられる",
    });
  });

  it("hintLine maps every hint to its line, and noTool to none", () => {
    const lines: Record<Hint, string | null> = {
      needHole: toolCopy.needHole, needSeed: toolCopy.needSeed, freshHole: toolCopy.freshHole, alreadyWatered: toolCopy.alreadyWatered,
      planted: toolCopy.planted, decorated: toolCopy.decorated, locked: toolCopy.locked, openingLocked: toolCopy.openingLocked,
      full: moveCopy.full, noTool: null,
    };
    for (const [h, line] of Object.entries(lines)) expect(hintLine(h as Hint)).toBe(line);
  });
});
