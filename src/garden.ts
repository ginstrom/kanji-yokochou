import { knownSeed } from "./catalog";
import type { SeedId } from "./catalog";
import type { Progress } from "./progress";
import { addSeeds, earn, owns, takeSeed } from "./rewards";

// The garden (contract C14, design §5.6): an opening story beat plus up to 12 plots on a fixed 4×3 grid.
// Actions are pure: they return a new Garden, or the same object when the move is not allowed. `sow` and `harvest`
// touch the inventory through rewards.ts, so they take and mutate the Progress (like trial.ts rules).

export type Seed = SeedId;
export type Opening = "choose" | "planting" | "planted" | "sprout" | "delivered";
export type Growth = 0 | 1 | 2 | 3 | 4; // たね, め, はっぱ, つぼみ, とれごろ
export interface Plot {
  cell: number; stage: "hole" | "seeded" | "covered" | "growing"; seed: Seed | null;
  plantedOn: number | null; wateredOn: number | null; grewOn: number | null; growth: Growth;
}
export interface Garden {
  opening: Opening; openingSeed: Seed | null; openingCell: number | null; plantedOn: number | null;
  plots: Plot[]; sown: number; harvested: number;
}

export const gridCells = 12;
export const doorstepCells: readonly number[] = [8, 9, 10, 11];
const ripe: Growth = 4;

export function newGarden(): Garden {
  return { opening: "choose", openingSeed: null, openingCell: null, plantedOn: null, plots: [], sown: 0, harvested: 0 };
}

export const plotAt = (g: Garden, cell: number): Plot | undefined => g.plots.find((plot) => plot.cell === cell);
export const openingPlot = (g: Garden): Plot | undefined => (g.openingCell === null ? undefined : plotAt(g, g.openingCell));
/** The garden shows もちもの, the shop and the balance once the opening plant has sprouted (steps 18 and 21). */
export const shopOpen = (g: Garden): boolean => g.opening === "sprout" || g.opening === "delivered";
/** The shop sheet may be on screen: in the garden, map closed, shop open (step 21 review B1). Anywhere else it closes. */
export const shopAvailable = (p: Progress): boolean => p.place === "garden" && !p.mapOpen && shopOpen(p.garden);

const inGrid = (cell: unknown): cell is number => Number.isInteger(cell) && (cell as number) >= 0 && (cell as number) < gridCells;
const withPlot = (g: Garden, plot: Plot): Garden => ({ ...g, plots: g.plots.map((p) => (p.cell === plot.cell ? plot : p)) });
const without = (g: Garden, cell: number): Garden => ({ ...g, plots: g.plots.filter((p) => p.cell !== cell) });

/** Empty, unblocked cell → hole. `blocked` is true when a decoration sits in the cell. */
export function dig(g: Garden, cell: number, blocked: boolean): Garden {
  if (blocked || !inGrid(cell) || plotAt(g, cell) || g.plots.length >= gridCells) return g;
  const hole: Plot = { cell, stage: "hole", seed: null, plantedOn: null, wateredOn: null, grewOn: null, growth: 0 };
  return { ...g, plots: [...g.plots, hole].sort((a, b) => a.cell - b.cell) };
}

/** Hole → empty cell. */
export function fill(g: Garden, cell: number): Garden {
  return plotAt(g, cell)?.stage === "hole" ? without(g, cell) : g;
}

/** Hole + one seed from the inventory → seeded; `sown++`. False (nothing changed) without a hole or a seed. */
export function sow(p: Progress, cell: number, seed: Seed): boolean {
  const plot = plotAt(p.garden, cell);
  if (plot?.stage !== "hole" || !knownSeed(seed) || !takeSeed(p, seed)) return false;
  p.garden = { ...withPlot(p.garden, { ...plot, stage: "seeded", seed }), sown: p.garden.sown + 1 };
  return true;
}

/** Seeded → covered. */
export function cover(g: Garden, cell: number): Garden {
  const plot = plotAt(g, cell);
  return plot?.stage === "seeded" ? withPlot(g, { ...plot, stage: "covered" }) : g;
}

/**
 * Covered → growing ("planted"); growing → watered today ("watered", or "none" when already watered today);
 * seeded → unchanged ("float": the caller shows the seeds floating up); a hole or empty cell → "none".
 */
export function water(g: Garden, cell: number, day: number): { garden: Garden; result: "planted" | "watered" | "float" | "none" } {
  const plot = plotAt(g, cell);
  switch (plot?.stage) {
    case "seeded":
      return { garden: g, result: "float" };
    case "covered":
      return {
        garden: withPlot(g, { ...plot, stage: "growing", plantedOn: day, wateredOn: day, grewOn: day, growth: 0 }),
        result: "planted",
      };
    case "growing":
      return plot.wateredOn === day
        ? { garden: g, result: "none" }
        : { garden: withPlot(g, { ...plot, wateredOn: day }), result: "watered" };
    default:
      return { garden: g, result: "none" };
  }
}

/**
 * A growing plot watered after it last grew, on an earlier day, advances one stage; at most one per day, never past 4.
 * `lastRain` is the latest rain day before `day` (`lastRainBefore`): rain counts as watering every growing plot.
 */
export function growPlots(g: Garden, day: number, lastRain: number | null = null): { garden: Garden; grew: number } {
  let grew = 0;
  const plots = g.plots.map((plot) => {
    const { stage, growth, grewOn } = plot;
    const wateredOn = lastRain !== null && lastRain < day && lastRain > (plot.wateredOn ?? -Infinity) ? lastRain : plot.wateredOn;
    if (stage !== "growing" || growth >= ripe || wateredOn === null || wateredOn >= day || grewOn === null || wateredOn < grewOn) {
      return plot;
    }
    grew++;
    return { ...plot, growth: (growth + 1) as Growth, grewOn: day };
  });
  return grew === 0 ? { garden: g, grew } : { garden: { ...g, plots }, grew };
}

/**
 * Review watering (「水を やる」 on the dry review memo): every growing plot not watered today is watered today. Seeded
 * and covered plots are not planted by it, and the opening plot is skipped while its sprout scene owns the watering.
 */
export function waterGrowing(g: Garden, day: number): Garden {
  const thirsty = (plot: Plot): boolean =>
    plot.stage === "growing" && plot.wateredOn !== day && !(g.opening === "sprout" && plot.cell === g.openingCell);
  return g.plots.some(thirsty)
    ? { ...g, plots: g.plots.map((plot) => (thirsty(plot) ? { ...plot, wateredOn: day } : plot)) }
    : g;
}

/** A ripe plant → empty cell, `harvested++` and +1 seed of its kind and +3 どんぐり. Null (nothing changed) otherwise. */
export function harvest(p: Progress, cell: number, day: number): Seed | null {
  const plot = plotAt(p.garden, cell);
  if (plot?.stage !== "growing" || plot.growth !== ripe || plot.seed === null) return null;
  // The opening plant keeps the story intact: it can be picked only once it was delivered to Mugi.
  if (cell === p.garden.openingCell && p.garden.opening !== "delivered") return null;
  p.garden = { ...without(p.garden, cell), harvested: p.garden.harvested + 1 };
  addSeeds(p, plot.seed, 1);
  earn(p, { harvest: true }, day);
  return plot.seed;
}

// Rain (step 17, coordinator decision): the garden's rain days are derived from the opening and scene evidence already
// saved, so rain is applied lazily when growth is computed and nothing is written just because a page was opened.

/** The opening stages after the opening plant went in: each holds its `plantedOn` day. */
const grown = (opening: unknown): boolean => opening === "planted" || opening === "sprout" || opening === "delivered";

/** The opening plant's day: `plantedOn`, which the opening sets on reaching `planted` and keeps from then on. */
function plantingDay(p: Progress): number | null {
  const { opening, plantedOn } = p.garden;
  return grown(opening) ? plantedOn : null;
}

/**
 * The garden's rain days, the day-based part of the scene's rainy rule (design §5.6): the opening's planting day, every
 * day from then while the sprout scene waits (to the delivery day once delivered), and the park's rain days.
 */
export function gardenRain(p: Progress, day: number): boolean {
  const { opening } = p.garden;
  const planted = plantingDay(p);
  const { sprout, parkClosed, parkInside, reviewWet } = p.evidence;
  if (parkClosed?.day === day || parkInside?.day === day || sprout?.day === day || reviewWet?.day === day) return true;
  if (opening === "sprout") return planted === null || day >= planted;
  if (planted === null) return false;
  return day === planted || (opening === "delivered" && sprout !== undefined && day > planted && day <= sprout.day);
}

/** The latest rain day before `day`, or null. */
export function lastRainBefore(p: Progress, day: number): number | null {
  const { opening } = p.garden;
  const planted = plantingDay(p);
  const { sprout, parkClosed, parkInside, reviewWet } = p.evidence;
  const days = [parkClosed?.day, parkInside?.day, sprout?.day, reviewWet?.day, planted ?? undefined];
  if (opening === "sprout" && planted !== null) days.push(day - 1);
  const before = days.filter((d): d is number => d !== undefined && d < day && gardenRain(p, d));
  return before.length === 0 ? null : Math.max(...before);
}

/** Growth for a visit on `day`, with the rain rule. */
export const growGarden = (p: Progress, day: number): { garden: Garden; grew: number } =>
  growPlots(p.garden, day, lastRainBefore(p, day));

/**
 * While the opening is `planted` or `sprout`, the story scenes own the opening plant's watering and no growing plot asks.
 * A covered plot always asks for water (below). A growing plot not watered today asks for water, except on a rain day (`rain`, from `gardenRain` in garden.ts, or the
 * sprout day, whose note says watering is off): rain waters every growing plot (`growGarden`).
 */
export function needsWater(g: Garden, plot: Plot | undefined, day: number, rain = false): boolean {
  // A covered plot is planted only by watering (rain does not plant it): it always asks, except the opening cell while
  // the opening is planted, where a badge would give away the answer to the note's reading test (review round 2, B1).
  if (plot?.stage === "covered") return !(g.opening === "planting" && plot.cell === g.openingCell);
  // A ripe plant has nothing left to drink: the board offers the harvest instead.
  return plot?.stage === "growing" && plot.growth < 4 && plot.wateredOn !== day && !rain &&
    g.opening !== "sprout" && g.opening !== "planted";
}


/** The cells the sprinkler waters on `day`: exactly the plots that ask for water (`needsWater`), in cell order. */
export function waterableCells(g: Garden, day: number, rain = false): number[] {
  return g.plots.filter((plot) => needsWater(g, plot, day, rain)).map((plot) => plot.cell);
}

/**
 * The sprinkler (step 22): every plot that asks for water (`needsWater`) gets `water`'s own transition: a covered plot is
 * planted, a growing one is watered today. Hole and seeded plots, ripe plants, the opening plot while its scenes own the
 * watering, and (with `rain`) growing plots, which the rain already waters, are left alone. The same object and a count
 * of 0 when nothing changes. The caller checks ownership. Watering is never repeated on one day, so a plant cannot grow
 * twice: `growPlots` still advances a plot at most once a day.
 */
export function waterAll(g: Garden, day: number, rain = false): { garden: Garden; count: number } {
  const cells = waterableCells(g, day, rain);
  if (cells.length === 0) return { garden: g, count: 0 };
  const garden = cells.reduce((next, cell) => water(next, cell, day).garden, g);
  return { garden, count: cells.length };
}

/**
 * The trowel (step 22): a growing or ripe plant goes to an empty cell with every field but `cell`, so its stage, dates and
 * watered state are untouched. Refused (false, nothing changed) without the trowel, for a plot that is not growing, onto
 * the same, an occupied, a decorated or an out-of-range cell, and for the opening plot before it was delivered.
 */
export function move(p: Progress, from: number, to: number): boolean {
  const g = p.garden;
  const plot = plotAt(g, from);
  if (!owns(p, "trowel") || plot?.stage !== "growing" || !inGrid(to) || to === from) return false;
  if (plotAt(g, to) || p.placements.garden[to] !== undefined) return false;
  if (from === g.openingCell && g.opening !== "delivered") return false;
  const plots = g.plots.map((q) => (q === plot ? { ...plot, cell: to } : q)).sort((a, b) => a.cell - b.cell);
  p.garden = { ...g, plots, openingCell: from === g.openingCell ? to : g.openingCell };
  return true;
}

/** The empty, undecorated cells a plant could move to. */
export const moveTargets = (p: Progress): number[] =>
  Array.from({ length: gridCells }, (_, cell) => cell).filter((cell) => !plotAt(p.garden, cell) && p.placements.garden[cell] === undefined);

const record = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const day = (v: unknown): boolean => Number.isSafeInteger(v);
const dayOrNull = (v: unknown): boolean => v === null || day(v);
const count = (v: unknown): boolean => Number.isSafeInteger(v) && (v as number) >= 0;
const openings: readonly string[] = ["choose", "planting", "planted", "sprout", "delivered"];
// `seeded` stays valid: a stored v8 save may hold it (natural-play D5); `normalizePlots` repairs it on read.
const stages: readonly string[] = ["hole", "seeded", "covered", "growing"];

function validPlot(v: unknown): boolean {
  if (!record(v) || !inGrid(v.cell) || !stages.includes(v.stage as string)) return false;
  const { stage, seed, plantedOn, wateredOn, grewOn, growth } = v;
  const growingPlot = stage === "growing";
  return (stage === "hole" ? seed === null : typeof seed === "string" && knownSeed(seed)) &&
    Number.isInteger(growth) && (growth as number) >= 0 && (growth as number) <= ripe && (growingPlot || growth === 0) &&
    (growingPlot
      ? day(plantedOn) && day(grewOn) && dayOrNull(wateredOn)
      : plantedOn === null && wateredOn === null && grewOn === null);
}

/**
 * Rewrites every stored `seeded` plot to `covered`, every other field kept; the same object when there is none
 * (natural-play C1, D5). A `seeded` plot is a hole with a seed that was never watered, and `sown` already counted the sow,
 * so `covered` is its exact successor. Older tabs may still write `seeded`; `readSave` repairs it on every read.
 */
export function normalizePlots(g: Garden): Garden {
  const seeded = (plot: Plot): boolean => (plot.stage as string) === "seeded";
  if (!g.plots.some(seeded)) return g;
  return { ...g, plots: g.plots.map((plot) => (seeded(plot) ? { ...plot, stage: "covered" } : plot)) };
}

/** Rejects, never repairs (design §5.11). Placements are checked by progress.ts, which also knows the inventory. */
export function validGarden(v: unknown): v is Garden {
  if (!record(v) || !openings.includes(v.opening as string)) return false;
  const { opening, openingSeed, openingCell, plantedOn, plots, sown, harvested } = v;
  const choosing = opening === "choose";
  return (choosing ? openingSeed === null && openingCell === null
    : typeof openingSeed === "string" && knownSeed(openingSeed) &&
      (inGrid(openingCell) || (opening === "planting" && openingCell === null))) &&
    (grown(opening) ? day(plantedOn) : plantedOn === null) &&
    Array.isArray(plots) && plots.length <= gridCells && plots.every(validPlot) &&
    new Set(plots.map((plot: Plot) => plot.cell)).size === plots.length &&
    count(sown) && count(harvested);
}
