import { describe, expect, it } from "vitest";
import {
  cover, dig, doorstepCells, fill, gardenRain, gridCells, growGarden, growPlots, harvest, lastRainBefore, newGarden, openingPlot,
  plotAt, sow, validGarden, water, waterGrowing,
} from "./garden";
import { shopAvailable } from "./garden";
import type { Garden, Growth, Plot } from "./garden";
import { newProgress } from "./progress";
import type { Progress } from "./progress";
import { seedCount } from "./rewards";

const P = 40;
const growing = (cell: number, over: Partial<Plot> = {}): Plot => ({
  cell, stage: "growing", seed: "flower", plantedOn: P, wateredOn: P, grewOn: P, growth: 0, ...over,
});
const withPlots = (...plots: Plot[]): Garden => ({ ...newGarden(), plots });
const withSeeds = (seeds: Progress["inventory"]["seeds"]): Progress => {
  const p = newProgress(P);
  p.inventory.seeds = { ...seeds };
  return p;
};

describe("garden model (C14)", () => {
  it("has a 4×3 grid with the bottom row as the doorstep", () => {
    expect(gridCells).toBe(12);
    expect(doorstepCells).toEqual([8, 9, 10, 11]);
  });

  it("starts empty at the seed choice", () => {
    expect(newGarden()).toEqual({
      opening: "choose", openingSeed: null, openingCell: null, plantedOn: null, plots: [], sown: 0, harvested: 0,
    });
    expect(validGarden(newGarden())).toBe(true);
  });

  it("finds plots by cell and the opening plot by openingCell", () => {
    const g: Garden = { ...withPlots(growing(3), growing(8)), opening: "planted", openingSeed: "flower", openingCell: 8, plantedOn: P };
    expect(plotAt(g, 3)?.cell).toBe(3);
    expect(plotAt(g, 4)).toBeUndefined();
    expect(openingPlot(g)?.cell).toBe(8);
    expect(openingPlot(newGarden())).toBeUndefined();
  });
});

describe("dig and fill", () => {
  it("digs an empty cell into a hole without touching the input", () => {
    const g = newGarden();
    const dug = dig(g, 5, false);
    expect(dug).not.toBe(g);
    expect(g.plots).toEqual([]);
    expect(plotAt(dug, 5)).toEqual({
      cell: 5, stage: "hole", seed: null, plantedOn: null, wateredOn: null, grewOn: null, growth: 0,
    });
  });

  it("refuses an occupied, blocked or out-of-grid cell (same object)", () => {
    const g = dig(newGarden(), 5, false);
    expect(dig(g, 5, false)).toBe(g);
    expect(dig(g, 6, true)).toBe(g);
    for (const cell of [-1, 12, 1.5]) expect(dig(g, cell, false)).toBe(g);
  });

  it("allows one plot per cell and at most 12 plots", () => {
    let g = newGarden();
    for (let cell = 0; cell < gridCells; cell++) g = dig(g, cell, false);
    expect(g.plots).toHaveLength(12);
    expect(new Set(g.plots.map((plot) => plot.cell)).size).toBe(12);
    expect(validGarden(g)).toBe(true);
  });

  it("fills a hole back to empty and refuses any other stage", () => {
    const g = dig(newGarden(), 2, false);
    expect(plotAt(fill(g, 2), 2)).toBeUndefined();
    const planted = withPlots(growing(2));
    expect(fill(planted, 2)).toBe(planted);
    expect(fill(g, 3)).toBe(g);
  });
});

describe("sow", () => {
  it("sows a hole with a seed from the inventory: seed −1, sown +1", () => {
    const p = withSeeds({ flower: 2 });
    p.garden = dig(p.garden, 4, false);
    const before = p.garden;
    expect(sow(p, 4, "flower")).toBe(true);
    expect(plotAt(p.garden, 4)).toMatchObject({ stage: "seeded", seed: "flower", growth: 0 });
    expect(seedCount(p, "flower")).toBe(1);
    expect(p.garden.sown).toBe(1);
    expect(plotAt(before, 4)?.stage).toBe("hole");
  });

  it("returns false and changes nothing without a seed or a hole", () => {
    const p = withSeeds({ komatsuna: 1 });
    p.garden = dig(p.garden, 4, false);
    let before = structuredClone(p);
    expect(sow(p, 4, "flower")).toBe(false);
    expect(p).toEqual(before);
    expect(sow(p, 5, "komatsuna")).toBe(false);
    expect(p).toEqual(before);
    expect(sow(p, 4, "komatsuna")).toBe(true);
    before = structuredClone(p);
    p.inventory.seeds.komatsuna = 1;
    before.inventory.seeds.komatsuna = 1;
    expect(sow(p, 4, "komatsuna")).toBe(false);
    expect(p).toEqual(before);
  });
});

describe("cover and water", () => {
  const seeded = (): Garden => withPlots({ ...growing(8), stage: "seeded", plantedOn: null, wateredOn: null, grewOn: null });

  it("covers a seeded plot and refuses others", () => {
    const g = seeded();
    expect(plotAt(cover(g, 8), 8)?.stage).toBe("covered");
    const covered = cover(g, 8);
    expect(cover(covered, 8)).toBe(covered);
    expect(cover(g, 3)).toBe(g);
  });

  it("floats the seeds when a seeded plot is watered (unchanged)", () => {
    const g = seeded();
    expect(water(g, 8, P)).toEqual({ garden: g, result: "float" });
    expect(water(g, 8, P).garden).toBe(g);
  });

  it("plants a covered plot: plantedOn = wateredOn = grewOn = day, growth 0", () => {
    const g = cover(seeded(), 8);
    const { garden, result } = water(g, 8, P);
    expect(result).toBe("planted");
    expect(plotAt(garden, 8)).toEqual({
      cell: 8, stage: "growing", seed: "flower", plantedOn: P, wateredOn: P, grewOn: P, growth: 0,
    });
    expect(plotAt(g, 8)?.stage).toBe("covered");
  });

  it("waters a growing plot once a day", () => {
    const g = withPlots(growing(1, { wateredOn: P - 2, grewOn: P - 1, growth: 1 }));
    const once = water(g, 1, P);
    expect(once.result).toBe("watered");
    expect(plotAt(once.garden, 1)?.wateredOn).toBe(P);
    expect(water(once.garden, 1, P)).toEqual({ garden: once.garden, result: "none" });
    expect(water(once.garden, 1, P).garden).toBe(once.garden);
  });

  it("does nothing for a hole or an empty cell", () => {
    const g = dig(newGarden(), 0, false);
    expect(water(g, 0, P)).toEqual({ garden: g, result: "none" });
    expect(water(g, 1, P).garden).toBe(g);
  });
});

describe("growPlots (AC8)", () => {
  const stage = (g: Garden): Growth => plotAt(g, 0)!.growth;

  it("grows one stage on a visit day after watering, and waits when unwatered", () => {
    let g = water(cover(withPlots({ ...growing(0), stage: "seeded", plantedOn: null, wateredOn: null, grewOn: null }), 0), 0, P).garden;
    g = water(g, 0, P).garden;
    g = growPlots(g, P + 1).garden;
    expect(stage(g)).toBe(1);
    g = growPlots(g, P + 2).garden; // not watered on P+1
    expect(stage(g)).toBe(1);
    g = water(g, 0, P + 2).garden;
    g = growPlots(g, P + 3).garden;
    expect(stage(g)).toBe(2);
  });

  it("grows at most once per day and reports how many grew", () => {
    const g = withPlots(growing(0), growing(1, { wateredOn: null }));
    const first = growPlots(g, P + 1);
    expect(first.grew).toBe(1);
    expect(growPlots(first.garden, P + 1)).toEqual({ garden: first.garden, grew: 0 });
    expect(growPlots(first.garden, P + 1).garden).toBe(first.garden);
    expect(plotAt(g, 0)!.growth).toBe(0);
  });

  it("does not grow on the day it was watered", () => {
    const g = withPlots(growing(0));
    expect(growPlots(g, P).garden).toBe(g);
  });

  it("keeps its stage when left 30 days (never withers)", () => {
    let g = withPlots(growing(0, { growth: 2, wateredOn: P - 5, grewOn: P }));
    for (let day = P + 1; day <= P + 30; day++) g = growPlots(g, day).garden;
    expect(plotAt(g, 0)).toMatchObject({ stage: "growing", growth: 2, grewOn: P });
  });

  it("stops at とれごろ (4)", () => {
    let g = withPlots(growing(0, { growth: 3 }));
    for (let day = P + 1; day < P + 6; day++) g = growPlots(water(g, 0, day - 1).garden, day).garden;
    expect(stage(g)).toBe(4);
  });
});

describe("harvest", () => {
  it("harvests a ripe plant to an empty plot and +1 seed of its kind", () => {
    const p = withSeeds({ komatsuna: 2 });
    p.garden = withPlots(growing(3, { seed: "komatsuna", growth: 4 }), growing(4));
    expect(harvest(p, 3, P + 9)).toBe("komatsuna");
    expect(plotAt(p.garden, 3)).toBeUndefined();
    expect(p.garden.harvested).toBe(1);
    expect(seedCount(p, "komatsuna")).toBe(3);
    expect(p.wallet.earned).toBe(3);
  });

  it("pays nothing when nothing was harvested", () => {
    const p = withSeeds({});
    p.garden = withPlots(growing(3, { growth: 3 }));
    harvest(p, 3, P);
    expect(p.wallet.earned).toBe(0);
  });

  it("returns null and changes nothing before とれごろ or on an empty cell", () => {
    const p = withSeeds({});
    p.garden = withPlots(growing(3, { growth: 3 }));
    const before = structuredClone(p);
    expect(harvest(p, 3, P)).toBeNull();
    expect(harvest(p, 5, P)).toBeNull();
    expect(p).toEqual(before);
  });
});

describe("validGarden", () => {
  const opening: Garden = {
    opening: "planting", openingSeed: "flower", openingCell: 8, plantedOn: null, sown: 1, harvested: 0,
    plots: [{ cell: 8, stage: "seeded", seed: "flower", plantedOn: null, wateredOn: null, grewOn: null, growth: 0 }],
  };
  const bad: [string, unknown][] = [
    ["not an object", null],
    ["unknown opening", { ...opening, opening: "sown" }],
    ["openingSeed without an opening", { ...newGarden(), openingSeed: "flower" }],
    ["opening without openingSeed", { ...opening, openingSeed: null }],
    ["unknown openingSeed", { ...opening, openingSeed: "rose" }],
    ["openingCell while choosing", { ...newGarden(), openingCell: 8 }],
    ["openingCell 12", { ...opening, openingCell: 12 }],
    ["planted without plantedOn", { ...opening, opening: "planted" }],
    ["no openingCell once planted", { ...opening, opening: "planted", plantedOn: 1, openingCell: null }],
    ["duplicate cell", { ...opening, plots: [opening.plots[0], opening.plots[0]] }],
    ["cell 12", { ...opening, plots: [{ ...opening.plots[0], cell: 12 }] }],
    ["growth 5", { ...opening, plots: [growing(8, { growth: 5 as Growth })] }],
    ["growth on a seeded plot", { ...opening, plots: [{ ...opening.plots[0], growth: 1 }] }],
    ["growing with null plantedOn", { ...opening, plots: [growing(8, { plantedOn: null })] }],
    ["seeded with null seed", { ...opening, plots: [{ ...opening.plots[0], seed: null }] }],
    ["hole with a seed", { ...opening, plots: [{ ...opening.plots[0], stage: "hole" }] }],
    ["unknown stage", { ...opening, plots: [{ ...opening.plots[0], stage: "ripe" }] }],
    ["fractional wateredOn", { ...opening, plots: [growing(8, { wateredOn: 1.5 })] }],
    ["negative sown", { ...opening, sown: -1 }],
    ["fractional harvested", { ...opening, harvested: 0.5 }],
    ["13 plots", { ...opening, plots: Array.from({ length: 13 }, (_, cell) => ({ ...opening.plots[0], cell })) }],
  ];
  it("accepts a mid-planting opening and a growing plot with no watering yet", () => {
    expect(validGarden(opening)).toBe(true);
    // Step 17: between choosing a packet and the first dig, the opening has no cell yet.
    expect(validGarden({ ...opening, openingCell: null, plots: [], sown: 0 })).toBe(true);
    expect(validGarden({ ...opening, opening: "sprout", plots: [growing(8, { wateredOn: null, growth: 1 })] })).toBe(true);
  });
  for (const [name, value] of bad) {
    it(`rejects ${name}`, () => {
      expect(validGarden(value)).toBe(false);
    });
  }
});

// Step 17, coordinator decision after review round 1: rain waters every growing plot that day, applied lazily when
// growth is computed (nothing is written on load).
describe("rain waters every growing plot", () => {
  const park = (day: number) => ({ variant: "park-closed-01", day, hinted: false, retried: false });
  /** Delivered opening in cell 8 (planted on P, delivered P + 1) and a second plant in cell 2 that grew on day D. */
  const garden = (D: number, cell2: Partial<Plot>): Progress => {
    const p = newProgress(P);
    p.garden = {
      ...withPlots(growing(2, { growth: 1, plantedOn: P, wateredOn: P, grewOn: D, ...cell2 }), growing(8, { growth: 1, wateredOn: P + 1, grewOn: P + 1 })),
      opening: "delivered", openingSeed: "flower", openingCell: 8, plantedOn: P,
    };
    p.evidence.plant = { variant: "mugi-plant-01", day: P, hinted: false, retried: false };
    p.evidence.sprout = { variant: "mugi-rain-01", day: P + 1, hinted: false, retried: false };
    return p;
  };
  const D = P + 5;

  it("knows the rain days: planting day, sprout days to delivery, the park's rain days", () => {
    const p = garden(D, {});
    expect([P - 1, P, P + 1, P + 2].map((d) => gardenRain(p, d))).toEqual([false, true, true, false]);
    p.evidence.parkClosed = park(D);
    expect(gardenRain(p, D)).toBe(true);
    expect(lastRainBefore(p, D)).toBe(P + 1);
    expect(lastRainBefore(p, D + 1)).toBe(D);
    expect(lastRainBefore(p, P)).toBeNull();
  });

  it("while the sprout scene waits, every day since planting is rain", () => {
    const p = garden(D, {});
    p.garden = { ...p.garden, opening: "sprout" };
    delete p.evidence.sprout;
    expect(gardenRain(p, D)).toBe(true);
    expect(lastRainBefore(p, D)).toBe(D - 1);
  });

  it("an unwatered plot on a rain day grows the next day", () => {
    const p = garden(D, {});
    p.evidence.parkClosed = park(D);
    const next = growGarden(p, D + 1);
    expect(plotAt(next.garden, 2)).toMatchObject({ growth: 2, grewOn: D + 1, wateredOn: P });
    expect(next.grew).toBe(2); // the opening plot too: it was watered on its delivery day
  });

  it("an unwatered plot on a dry day does not grow", () => {
    const p = garden(D, {});
    expect(plotAt(growGarden(p, D + 1).garden, 2)!.growth).toBe(1);
  });

  it("rain never skips a stage or ripens early", () => {
    const p = garden(D, { growth: 3 });
    p.evidence.parkClosed = park(D);
    p.evidence.parkInside = { variant: "park-inside-01", day: D + 1, hinted: false, retried: false };
    const once = growGarden(p, D + 2);
    expect(plotAt(once.garden, 2)).toMatchObject({ growth: 4, grewOn: D + 2 });
    p.garden = once.garden;
    expect(growGarden(p, D + 2).grew).toBe(0); // same day again: nothing
    expect(plotAt(growGarden(p, D + 3).garden, 2)!.growth).toBe(4); // ripe is the end
    const young = garden(D, { growth: 0 });
    young.evidence.parkClosed = park(D);
    young.garden = growGarden(young, D + 1).garden;
    expect(plotAt(young.garden, 2)!.growth).toBe(1);
    expect(harvest(young, 2, D + 1)).toBeNull();
  });

  it("rain before a plot was planted does not count", () => {
    const p = garden(D, { plantedOn: D, wateredOn: D, grewOn: D, growth: 0 });
    p.evidence.parkClosed = park(D - 2);
    expect(plotAt(growGarden(p, D + 1).garden, 2)!.growth).toBe(1); // watered on its planting day
    p.garden = growGarden(p, D + 1).garden;
    expect(plotAt(growGarden(p, D + 2).garden, 2)!.growth).toBe(1);
  });
});

describe("harvest and the opening plant", () => {
  const ripeOpening = (opening: Garden["opening"]): Progress => {
    const p = withSeeds({});
    p.garden = { ...withPlots(growing(8, { growth: 4 }), growing(3, { growth: 4 })), opening, openingSeed: "flower", openingCell: 8, plantedOn: P };
    return p;
  };

  it("refuses the opening cell until the opening is delivered, other cells are free", () => {
    for (const opening of ["planted", "sprout"] as const) {
      const p = ripeOpening(opening);
      const before = structuredClone(p);
      expect(harvest(p, 8, P + 9)).toBeNull();
      expect(p).toEqual(before);
      expect(harvest(p, 3, P + 9)).toBe("flower");
    }
  });

  it("harvests the opening plant once delivered; openingPlot is then gone", () => {
    const p = ripeOpening("delivered");
    expect(harvest(p, 8, P + 9)).toBe("flower");
    expect(openingPlot(p.garden)).toBeUndefined();
    expect(p.garden.harvested).toBe(1);
    expect(seedCount(p, "flower")).toBe(1);
  });
});

describe("AC8 growth over several days", () => {
  const plant = (): Garden => water(withPlots({ cell: 3, stage: "covered", seed: "flower", plantedOn: null, wateredOn: null, grewOn: null, growth: 0 }), 3, P).garden;
  const growthOf = (g: Garden): number => plotAt(g, 3)!.growth;

  it("watered on P: め on P+1; unwatered on P+1: still め on P+2; watered on P+2: はっぱ on P+3", () => {
    let g = plant();
    expect(growthOf(g)).toBe(0);
    g = growPlots(g, P + 1).garden;
    expect(growthOf(g)).toBe(1);
    g = growPlots(g, P + 2).garden;
    expect(growthOf(g)).toBe(1);
    g = water(g, 3, P + 2).garden;
    expect(growthOf(growPlots(g, P + 2).garden)).toBe(1); // not on the day it was watered
    expect(growthOf(growPlots(g, P + 3).garden)).toBe(2);
  });

  it("watered daily, ripe on P+4 and not earlier; 30 days away gives one stage", () => {
    let g = plant();
    const stages: number[] = [];
    for (let d = P + 1; d <= P + 5; d++) {
      g = growPlots(g, d).garden;
      stages.push(growthOf(g));
      g = water(g, 3, d).garden;
    }
    expect(stages).toEqual([1, 2, 3, 4, 4]);
    const away = growPlots(plant(), P + 30).garden;
    expect(growthOf(away)).toBe(1);
    expect(growthOf(growPlots(away, P + 31).garden)).toBe(1);
  });
});

describe("waterGrowing (review watering)", () => {
  it("waters every growing plot not watered today and nothing else", () => {
    const covered: Plot = { cell: 4, stage: "covered", seed: "flower", plantedOn: null, wateredOn: null, grewOn: null, growth: 0 };
    const hole: Plot = { cell: 5, stage: "hole", seed: null, plantedOn: null, wateredOn: null, grewOn: null, growth: 0 };
    const seeded: Plot = { ...covered, cell: 6, stage: "seeded" };
    const g = withPlots(growing(1, { wateredOn: P - 3 }), growing(2, { wateredOn: P + 5 }), growing(3, { wateredOn: null }), covered, hole, seeded);
    const out = waterGrowing(g, P + 5);
    expect(out.plots.map((plot) => plot.wateredOn)).toEqual([P + 5, P + 5, P + 5, null, null, null]);
    expect(out.plots.slice(3)).toEqual(g.plots.slice(3));
    expect(g.plots[0].wateredOn).toBe(P - 3); // input untouched
  });

  it("skips the opening plot while the sprout scene is active", () => {
    const g: Garden = { ...withPlots(growing(8, { wateredOn: null }), growing(2, { wateredOn: null })), opening: "sprout", openingSeed: "flower", openingCell: 8 };
    expect(waterGrowing(g, P + 1).plots.map((plot) => plot.wateredOn)).toEqual([null, P + 1]);
  });

  it("returns the same object when nothing needed water", () => {
    const g = withPlots(growing(1, { wateredOn: P + 2 }));
    expect(waterGrowing(g, P + 2)).toBe(g);
  });
});

describe("a wet review counts as rain, lazily", () => {
  const wet = (day: number) => ({ variant: "mugi-wet-review-01", day, hinted: false, retried: false });

  it("makes its day a rain day and the next visit grows an unwatered plant, writing no watered date", () => {
    const p = newProgress(P);
    const D = P + 6;
    p.garden = withPlots(growing(2, { growth: 1, wateredOn: D - 3, grewOn: D - 2 }));
    expect(gardenRain(p, D)).toBe(false);
    p.evidence.reviewWet = wet(D);
    expect(gardenRain(p, D)).toBe(true);
    expect(lastRainBefore(p, D + 1)).toBe(D);
    const next = growGarden(p, D + 1);
    expect(plotAt(next.garden, 2)).toMatchObject({ growth: 2, grewOn: D + 1, wateredOn: D - 3 });
    expect(growGarden(p, D).grew).toBe(0); // the day itself never grows
  });
});

describe("shopAvailable (step 21 review B1)", () => {
  const at = (opening: Garden["opening"], over: Partial<Progress> = {}): Progress => {
    const p = newProgress(10);
    p.garden = { ...p.garden, opening };
    p.place = "garden";
    p.mapOpen = false;
    return Object.assign(p, over);
  };

  it("is true only in the garden, map closed, once the opening plant has sprouted", () => {
    expect(shopAvailable(at("delivered"))).toBe(true);
    expect(shopAvailable(at("sprout"))).toBe(true);
    expect(shopAvailable(at("planted"))).toBe(false);
    expect(shopAvailable(at("delivered", { place: "park" }))).toBe(false);
    expect(shopAvailable(at("delivered", { place: "brush" }))).toBe(false);
    expect(shopAvailable(at("delivered", { mapOpen: true }))).toBe(false);
  });
});
