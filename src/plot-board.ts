import { catalog, frontSpots, seedIds } from "./catalog";
import type { DecorationId, FrontSpot, SeedId } from "./catalog";
import { cover, dig, fill, harvest, moveTargets, needsWater, plotAt, shopOpen, sow, water } from "./garden";
import type { Garden, Plot, Seed } from "./garden";
import { markAttempt } from "./progress";
import type { Progress } from "./progress";
import { grant, owns, seedCount, unplacedDecorations } from "./rewards";
import { ruby } from "./scenes";

// The plot board's rules (step 17, design §4.4), DOM-free: what each cell shows and offers, and the board actions.
// Every action goes through a C14 function in garden.ts; the view persists once per action that changed something.

export type BoardAction = "dig" | "fill" | "sow" | "cover" | "water" | "harvest";
export type ButtonAction = BoardAction | "move" | "decorate" | "shift" | "stow";
export interface ActionButton { action: ButtonAction; label: string; disabled: boolean }
/** "plantedOpening": the opening plant went in; the caller completes the `plant` scene. "puddle": the sprout scene's water. */
export type Outcome = "dug" | "filled" | "sown" | "covered" | "float" | "planted" | "plantedOpening" | "watered" | "puddle" | "harvested" | "none";
export type OpeningPacket = "flower" | "komatsuna";

const plainText = (html: string): string => html.replace(/<rt[^>]*>.*?<\/rt>/g, "").replace(/<[^>]+>/g, "");

const labels = {
  dig: `${ruby("穴", "あな")}を ${ruby("掘", "ほ")}る`,
  fill: `${ruby("埋", "う")}める`,
  sow: `${ruby("種", "たね")}を まく`,
  cover: `${ruby("土", "つち")}を かぶせる`,
  water: `${ruby("水", "みず")}を やる`,
  watered: `${ruby("今日", "きょう")}は もう ${ruby("水", "みず")}を あげたよ`,
};
const flowers: readonly Seed[] = ["flower", "red-flower", "blue-flower"];
const flowerLike = (seed: Seed | null): boolean => seed !== null && flowers.includes(seed);
const harvestLabels = { vegetable: `${ruby("収穫", "しゅうかく")} する`, flower: `${ruby("花", "はな")}を つむ` };
const growthLabels = [ruby("種", "たね"), ruby("芽", "め"), `${ruby("葉", "は")}っぱ`, "つぼみ", "とれごろ"];

/** The one-word label under a cell's sprite (ruby HTML); "" for an empty cell. */
export function stageLabel(plot: Plot | undefined): string {
  switch (plot?.stage) {
    case undefined: return "";
    case "hole": return ruby("穴", "あな");
    case "seeded": return ruby("種", "たね");
    case "covered": return ruby("土", "つち");
    case "growing": return growthLabels[plot.growth];
  }
}

export { needsWater };

/** 「{n}番：{状態}」 for the status line, n = cell + 1 (PD19), with ruby. */
export function cellStatus(g: Garden, cell: number, day: number, rain = false): string {
  const plot = plotAt(g, cell);
  const state = !plot ? `${ruby("空", "あ")}いている`
    : plot.stage === "hole" ? ruby("穴", "あな")
    : `${catalog[plot.seed!].name}、${stageLabel(plot)}${needsWater(g, plot, day, rain) ? `、${ruby("水", "みず")}が ほしい` : ""}`;
  return `${cell + 1}${ruby("番", "ばん")}：${state}`;
}

/** The cell's accessible name: the status words with bare kanji. */
export const cellName = (g: Garden, cell: number, day: number, rain = false): string => plainText(cellStatus(g, cell, day, rain));

/** During the opening, once a hole is dug, only that cell is active (design §4.4 step 3). */
export const cellLocked = (g: Garden, cell: number): boolean =>
  g.opening === "planting" && g.openingCell !== null && cell !== g.openingCell;

const button = (action: Exclude<BoardAction, "harvest">, disabled = false): ActionButton => ({ action, label: labels[action], disabled });

/** What the cell can do now, in the §4.4 order. Empty for a locked cell. */
export function cellActions(g: Garden, cell: number, day: number): ActionButton[] {
  if (cellLocked(g, cell)) return [];
  const plot = plotAt(g, cell);
  switch (plot?.stage) {
    case undefined: return [button("dig")];
    case "hole": return [button("sow"), button("fill")];
    case "seeded": return [button("cover"), button("water")];
    case "covered": return [button("cover", true), button("water")];
    case "growing":
      if (plot.growth === 4) return [{ action: "harvest", label: harvestLabels[flowerLike(plot.seed) ? "flower" : "vegetable"], disabled: false }];
      return plot.wateredOn === day && !(g.opening === "sprout" && cell === g.openingCell)
        ? [{ action: "water", label: labels.watered, disabled: true }]
        : [button("water")];
  }
}

/** 「小松菜が とれたよ！ 種も 一つ とれた。」 or, for flowers, 「花を つんだよ！ …」 (design §4.4; provisional copy for the other seeds). */
export function harvestLine(seed: Seed): string {
  const name = catalog[seed].name;
  const lead = flowerLike(seed) ? `${name}を つんだよ！` : `${name}が とれたよ！`;
  return `${lead} ${ruby("種", "たね")}も ${ruby("一", "ひと")}つ とれた。`;
}

/** 「{n}つ 育ったよ！」: shown once on the first garden render after growth on arrival (PD11). */
export const growthLine = (n: number): string => `${n}つ ${ruby("育", "そだ")}ったよ！`;

/** Mugi's packet: planting starts with no cell chosen, and both packets go in the inventory (`story:first-packets`). */
export function choosePacket(p: Progress, seed: OpeningPacket, day: number): boolean {
  if (p.garden.opening !== "choose" || !p.street.metMugi) return false;
  p.garden = { ...p.garden, opening: "planting", openingSeed: seed, openingCell: null };
  grant(p, "story:first-packets", day);
  return true;
}

const isOpeningCell = (g: Garden, cell: number): boolean => g.openingCell === cell;

/**
 * One board action on `cell`. `seed` is the picker's choice; the opening cell sows the opening packet instead.
 * Returns "none" (nothing changed) for anything not allowed, including any action on a locked cell.
 */
export function act(p: Progress, cell: number, action: BoardAction, day: number, seed?: Seed): Outcome {
  const g = p.garden;
  if (cellLocked(g, cell)) return "none";
  const planting = g.opening === "planting";
  switch (action) {
    case "dig": {
      const dug = dig(g, cell, p.placements.garden[cell] !== undefined);
      if (dug === g) return "none";
      p.garden = planting && g.openingCell === null ? { ...dug, openingCell: cell } : dug;
      return "dug";
    }
    case "fill": {
      const filled = fill(g, cell);
      if (filled === g) return "none";
      p.garden = planting && isOpeningCell(g, cell) ? { ...filled, openingCell: null } : filled;
      return "filled";
    }
    case "sow": {
      const chosen = planting && isOpeningCell(g, cell) ? g.openingSeed : seed;
      return chosen && sow(p, cell, chosen) ? "sown" : "none";
    }
    case "cover": {
      const covered = cover(g, cell);
      if (covered === g) return "none";
      p.garden = covered;
      return "covered";
    }
    case "harvest":
      return harvest(p, cell, day) === null ? "none" : "harvested";
    case "water": {
      if (g.opening === "sprout" && isOpeningCell(g, cell)) {
        markAttempt(p, "sprout", "retried");
        return "puddle";
      }
      const { garden, result } = water(g, cell, day);
      if (result === "float" && planting && isOpeningCell(g, cell)) markAttempt(p, "plant", "retried");
      if (result === "none" || result === "float") return result;
      if (result === "planted" && planting && isOpeningCell(g, cell)) {
        p.garden = { ...garden, opening: "planted", plantedOn: day };
        return "plantedOpening";
      }
      p.garden = garden;
      return result;
    }
  }
}

/** 「むぎに 苗を届ける」: the opening is delivered and the rain counts as watering the plant today. False unless sprouting. */
export function deliver(p: Progress, day: number): boolean {
  const g = p.garden;
  if (g.opening !== "sprout") return false;
  const watered = g.openingCell === null ? g : water(g, g.openingCell, day).garden;
  p.garden = { ...watered, opening: "delivered" };
  return true;
}

export interface PickerSeed { id: SeedId; name: string; art: string; count: number }

/** Seeds with a count above 0, in catalog order (design §4.4 seed picker). */
export function pickerSeeds(p: Progress): PickerSeed[] {
  return seedIds.filter((id) => seedCount(p, id) > 0)
    .map((id) => ({ id, name: catalog[id].name, art: catalog[id].art, count: seedCount(p, id) }));
}

// The trowel's move mode (step 22, design §4.5). The mode itself is view state; these are its rules.

/** Copy: design §A.4 (provisional) plus the step 22 additions (C15): the cell-name suffix and the success line. */
export const moveCopy = {
  start: ruby("植", "う") + "え" + ruby("替", "か") + "える",
  prompt: `どこに ${ruby("移", "うつ")}す？`,
  quit: "やめる",
  target: "、ここに 移せる",
  full: `${ruby("空", "あ")}いている ところが ないよ。${ruby("収穫", "しゅうかく")} するか、こてで ${ruby("動", "うご")}かそう。`,
  moved: (cell: number): string => `${cell + 1}${ruby("番", "ばん")}に ${ruby("移", "うつ")}したよ。`,
};

/** none: no trowel or no plant here; locked: the opening plot before it was delivered; full: no empty cell; ok. */
export type MoveState = "none" | "locked" | "full" | "ok";

export function moveState(p: Progress, cell: number): MoveState {
  const { garden } = p;
  if (!owns(p, "trowel") || plotAt(garden, cell)?.stage !== "growing" || cellLocked(garden, cell)) return "none";
  if (cell === garden.openingCell && garden.opening !== "delivered") return "locked";
  return moveTargets(p).length === 0 ? "full" : "ok";
}

/** 「植え替える」: null when the cell has nothing to move; disabled while locked or with no empty cell. */
export function moveButton(p: Progress, cell: number): ActionButton | null {
  const state = moveState(p, cell);
  return state === "none" ? null : { action: "move", label: moveCopy.start, disabled: state !== "ok" };
}

/** The full-board line (design §4.4), shown when a plant is selected and no cell is free. */
export const fullBoardLine = (p: Progress, cell: number): string | null =>
  plotAt(p.garden, cell)?.stage === "growing" && moveTargets(p).length === 0 ? moveCopy.full : null;

/** The cell's accessible name; in move mode an empty cell that can take the plant also says so. */
export function moveName(p: Progress, cell: number, day: number, rain = false): string {
  return cellName(p.garden, cell, day, rain) + (moveTargets(p).includes(cell) ? moveCopy.target : "");
}

// Decorations (step 23, design §4.4, §4.5, §A.4). Placement mode and the picker are view state; these are the rules.

/** Copy: design §A.4 for the three labels and the spot names; the lines are provisional (C15). Ruby HTML. */
export const decorationCopy = {
  place: `${ruby("飾", "かざ")}る`,
  move: `${ruby("動", "うご")}かす`,
  putAway: "しまう",
  prompt: moveCopy.prompt,
  promptNew: `どこに ${ruby("飾", "かざ")}る？`,
  quit: "やめる",
  pickerLabel: "飾る ものを えらぶ",
  frontLabel: "家の 前",
  placed: (name: string): string => `${name}を ${ruby("飾", "かざ")}ったよ。`,
  moved: (name: string): string => `${name}を ${ruby("移", "うつ")}したよ。`,
  putAwayLine: (name: string): string => `${name}を しまったよ。`,
};

const frontNames: Record<FrontSpot, string> = {
  door: `${ruby("玄関", "げんかん")}の ${ruby("横", "よこ")}`,
  post: `ポストの ${ruby("横", "よこ")}`,
  fence: `${ruby("塀", "へい")}の ${ruby("前", "まえ")}`,
};

/** A house-front spot's name (ruby HTML). */
export const frontName = (spot: FrontSpot): string => frontNames[spot];

/** The decoration standing in a garden cell, if any. */
export const cellDecoration = (p: Progress, cell: number): DecorationId | undefined => p.placements.garden[cell];

/** 「{n}番：{名前}」 for a decoration cell (ruby HTML), n = cell + 1. */
export const decorationName = (p: Progress, cell: number): string =>
  `${cell + 1}${ruby("番", "ばん")}：${catalog[cellDecoration(p, cell)!].name}`;

/** Decorations can be placed once the shop is open (opening sprouted or delivered) and one is still in the box. */
export const canDecorate = (p: Progress): boolean => shopOpen(p.garden) && unplacedDecorations(p).length > 0;

/**
 * Every button of a cell: its plot actions (or, with a decoration, 動かす and しまう) and, on an empty cell, 飾る when an
 * owned decoration is unplaced. The trowel's button is added by the view.
 */
export function cellButtons(p: Progress, cell: number, day: number): ActionButton[] {
  if (cellLocked(p.garden, cell)) return [];
  if (cellDecoration(p, cell) !== undefined) {
    return [{ action: "shift", label: decorationCopy.move, disabled: false }, { action: "stow", label: decorationCopy.putAway, disabled: false }];
  }
  const buttons = cellActions(p.garden, cell, day);
  return !plotAt(p.garden, cell) && canDecorate(p) ? [...buttons, { action: "decorate", label: decorationCopy.place, disabled: false }] : buttons;
}

/** Where a decoration can go: the free garden cells (no plant, no decoration) and the free house-front spots. */
export function decorationTargets(p: Progress): { cells: number[]; front: FrontSpot[] } {
  return { cells: moveTargets(p), front: frontSpots.filter((spot) => p.placements.front[spot] === undefined) };
}
