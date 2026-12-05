import { catalog, frontSpots, seedIds } from "./catalog";
import type { DecorationId, FrontSpot, SeedId } from "./catalog";
import { dig, fill, gardenRain, gridCells, harvest, moveTargets, needsWater, openingPlot, plotAt, shopOpen, sow, water } from "./garden";
import type { Garden, Plot, Seed } from "./garden";
import { markAttempt } from "./progress";
import type { Progress } from "./progress";
import { grant, seedCount, unplacedDecorations } from "./rewards";
import { ruby } from "./scenes";

// The plot board's rules (step 17, design §4.4), DOM-free: what each cell shows and offers, and the board actions.
// Every action goes through a C14 function in garden.ts; the view persists once per action that changed something.

export type BoardAction = "dig" | "fill" | "sow" | "water" | "harvest";
export type ButtonAction = BoardAction | "move" | "decorate" | "shift" | "stow";
export interface ActionButton { action: ButtonAction; label: string; disabled: boolean }
/** "plantedOpening": the opening plant went in; the caller completes the `plant` scene. "puddle": the sprout scene's water. */
export type Outcome = "dug" | "filled" | "sown" | "planted" | "plantedOpening" | "watered" | "puddle" | "harvested" | "none";
export type OpeningPacket = "flower" | "komatsuna";

const plainText = (html: string): string => html.replace(/<rt[^>]*>.*?<\/rt>/g, "").replace(/<[^>]+>/g, "");

const labels = {
  dig: `${ruby("穴", "あな")}を ${ruby("掘", "ほ")}る`,
  fill: `${ruby("埋", "う")}める`,
  sow: `${ruby("種", "たね")}を まく`,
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
    case "covered": return [button("water")];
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
    case "harvest":
      return harvest(p, cell, day) === null ? "none" : "harvested";
    case "water": {
      if (g.opening === "sprout" && isOpeningCell(g, cell)) {
        markAttempt(p, "sprout", "retried");
        return "puddle";
      }
      const { garden, result } = water(g, cell, day);
      if (result === "none") return result;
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

/** none: no plant here; locked: the opening plot before it was delivered; full: no empty cell; ok. */
export type MoveState = "none" | "locked" | "full" | "ok";

export function moveState(p: Progress, cell: number): MoveState {
  const { garden } = p;
  if (plotAt(garden, cell)?.stage !== "growing" || cellLocked(garden, cell)) return "none";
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
  pickerLabel: "飾る ものを 選ぶ",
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

// The 畑 tools (natural-play step 03, contract C3, design §4.2, §4.4, Appendix A.1). Which tool is held is view state;
// these are the rules: what a held tool (or none) does to a cell, which cells it can act on, and the board's next step.

export type Tool = "trowel" | "seed" | "can";
export type Held = { tool: "trowel" } | { tool: "seed"; seed: SeedId } | { tool: "can" } | null;
export type Hint = "needHole" | "needSeed" | "freshHole" | "alreadyWatered" | "planted" | "decorated" | "locked"
  | "openingLocked" | "full" | "noTool";
export type ToolOutcome =
  | "dug" | "filled" | "sown" | "planted" | "plantedOpening" | "watered" | "puddle" | "harvested" | "lifted"
  | { hint: Hint };   // nothing changed
export type IdleKey = "openingDig" | "openingSow" | "openingNote" | "opening" | "ripe" | "water" | "sow" | "dig" | "shop" | "rest";
type Change = Exclude<ToolOutcome, { hint: Hint }>;

const seedWord = ruby("種", "たね");
const holeWord = ruby("穴", "あな");
const digWord = ruby("掘", "ほ");
const fieldWord = ruby("畑", "はたけ");
const waterWord = ruby("水", "みず");
const tomorrow = ruby("明日", "あした");

/** Appendix A.1 (H1–H28) plus the PD1 suffixes (provisional). Ruby HTML, except the bare-kanji aria strings `group` and `suffix`. */
export const toolCopy = {
  group: "どうぐ",
  names: { trowel: "こて", seed: seedWord, can: "じょうろ" },
  seedHeld: (name: string, n: number): string => `${name}×${n}`,
  pick: {
    trowel: `こてで、${fieldWord}に ${holeWord}を ${digWord}ろう。`,
    seed: (name: string): string => `${name}の ${seedWord}。${holeWord}に まこう。`,
    can: `じょうろで、${fieldWord}に ${waterWord}を やろう。`,
  },
  sheet: `どの ${seedWord}を まく？`,
  dug: `${holeWord}を ${digWord}ったよ。`,
  freshHole: `${holeWord}が できたよ。${seedWord}を まこう！`,
  filled: `${holeWord}を ${ruby("埋", "う")}めたよ。`,
  sown: `${seedWord}を まいたよ。`,
  watered: `${waterWord}を やったよ。`,
  wateredAll: `${ruby("今日", "きょう")}の ${waterWord}やりは ${ruby("終", "お")}わり。${tomorrow}が ${ruby("楽", "たの")}しみ！`,
  alreadyWatered: labels.watered,
  needHole: `まず こてで ${holeWord}を ${digWord}ろう。`,
  needSeed: `${ruby("先", "さき")}に ${seedWord}を まこう。`,
  planted: `もう ${ruby("植", "う")}えて あるよ。`,
  openingLocked: `むぎに ${ruby("届", "とど")}ける ${ruby("苗", "なえ")}だよ。`,
  decorated: `ここは ${ruby("飾", "かざ")}りの ${ruby("場所", "ばしょ")}だよ。`,
  ranOut: (name: string): string => `${name}の ${seedWord}を ${ruby("全部", "ぜんぶ")} まいたよ。`,
  locked: `まずは ${ruby("一", "ひと")}つ ${ruby("植", "う")}えてみよう`,
  idle: {
    openingDig: `こてで、${ruby("植", "う")}える ${ruby("場所", "ばしょ")}に ${holeWord}を ${digWord}ろう。`,
    openingSow: `${seedWord}を ${ruby("持", "も")}って、${holeWord}に まこう。`,
    openingNote: `むぎの メモを ${ruby("読", "よ")}んでみよう。`,
    opening: "",
    ripe: `とれごろの ${fieldWord}を タップして、${ruby("収穫", "しゅうかく")}しよう！`,
    water: `じょうろで ${waterWord}を やろう。`,
    sow: `${seedWord}を ${ruby("持", "も")}って、${holeWord}に まこう。`,
    dig: `こてで ${holeWord}を ${digWord}って、${seedWord}を まこう。`,
    shop: `${seedWord}は むぎの ${ruby("納屋", "なや")}で ${ruby("買", "か")}えるよ。`,
    rest: `${tomorrow} また ${ruby("見", "み")}に ${ruby("来", "こ")}よう。`,
  } satisfies Record<IdleKey, string>,
  suffix: { dig: "、穴を 掘れる", sow: "、種を まける", water: "、水を やれる", harvest: "、収穫 できる", fill: "、埋められる", lift: "、植え替えられる" },
};

const suffixes: Record<Change, string> = {
  dug: toolCopy.suffix.dig, sown: toolCopy.suffix.sow, planted: toolCopy.suffix.water, plantedOpening: toolCopy.suffix.water,
  watered: toolCopy.suffix.water, puddle: toolCopy.suffix.water, harvested: toolCopy.suffix.harvest, filled: toolCopy.suffix.fill,
  lifted: toolCopy.suffix.lift,
};

/** The status line for a hint; null for `noTool`, which the view turns into a selection. */
export function hintLine(h: Hint): string | null {
  switch (h) {
    case "full": return moveCopy.full;
    case "noTool": return null;
    default: return toolCopy[h];
  }
}

/** A ripe plant `harvest` would pick: not the opening plant before it was delivered (R4). */
const pickable = (g: Garden, plot: Plot): boolean =>
  plot.stage === "growing" && plot.growth === 4 && plot.seed !== null && !(plot.cell === g.openingCell && g.opening !== "delivered");

/** The kind a 種 tap sows: the opening hole always takes the opening packet (R7). */
const sowKind = (g: Garden, cell: number, held: SeedId): SeedId =>
  g.opening === "planting" && cell === g.openingCell && g.openingSeed !== null ? g.openingSeed : held;

/** The §4.2 rules, first match wins, without changing anything: what `held` would do to `cell`. */
function judge(p: Progress, held: Held, cell: number, day: number, fresh: number | null): ToolOutcome {
  const g = p.garden;
  if (cellLocked(g, cell)) return { hint: "locked" };
  const plot = plotAt(g, cell);
  if (plot?.stage === "growing" && plot.growth === 4) return pickable(g, plot) ? "harvested" : { hint: "openingLocked" };
  if (held === null) return { hint: "noTool" };
  if (cellDecoration(p, cell) !== undefined) return { hint: "decorated" };
  switch (held.tool) {
    case "trowel": {
      if (!plot) return "dug";
      if (plot.stage === "hole") return cell === fresh ? { hint: "freshHole" } : "filled";
      if (plot.stage === "covered") return { hint: "planted" };
      const state = moveState(p, cell);
      return state === "ok" ? "lifted" : { hint: state === "full" ? "full" : "openingLocked" };
    }
    case "seed":
      if (!plot) return { hint: "needHole" };
      if (plot.stage !== "hole") return { hint: "planted" };
      return seedCount(p, sowKind(g, cell, held.seed)) > 0 ? "sown" : { hint: "needSeed" };
    case "can":
      if (!plot) return { hint: "needHole" };
      if (plot.stage === "hole") return { hint: "needSeed" };
      if (g.opening === "sprout" && cell === g.openingCell) return "puddle";
      if (plot.stage === "covered") return g.opening === "planting" && cell === g.openingCell ? "plantedOpening" : "planted";
      return plot.wateredOn === day ? { hint: "alreadyWatered" } : "watered";
  }
}

/** Applies `held` to `cell`. Mutates `p` only for non-hint outcomes other than "lifted". `fresh` is the cell dug by the view's last action. */
export function useTool(p: Progress, held: Held, cell: number, day: number, fresh: number | null): ToolOutcome {
  const outcome = judge(p, held, cell, day, fresh);
  if (typeof outcome === "object" || outcome === "lifted") return outcome;
  const g = p.garden;
  const planting = g.opening === "planting";
  switch (outcome) {
    case "dug": {
      const dug = dig(g, cell, false);
      p.garden = planting && g.openingCell === null ? { ...dug, openingCell: cell } : dug;
      break;
    }
    case "filled": {
      const filled = fill(g, cell);
      p.garden = planting && cell === g.openingCell ? { ...filled, openingCell: null } : filled;
      break;
    }
    case "sown":
      if (held?.tool !== "seed" || !sow(p, cell, sowKind(g, cell, held.seed))) return { hint: "needSeed" };
      break;
    case "puddle":
      markAttempt(p, "sprout", "retried");
      break;
    case "planted":
    case "watered":
      p.garden = water(g, cell, day).garden;
      break;
    case "plantedOpening":
      p.garden = { ...water(g, cell, day).garden, opening: "planted", plantedOn: day };
      break;
    case "harvested":
      if (harvest(p, cell, day) === null) return { hint: "openingLocked" };
      break;
  }
  return outcome;
}

const allCells = Array.from({ length: gridCells }, (_, cell) => cell);

/** The cells `held` would change (non-hint outcomes, "lifted" included), ascending. `fresh` as in useTool (PD2). */
export function toolTargets(p: Progress, held: Exclude<Held, null>, day: number, fresh: number | null = null): number[] {
  return allCells.filter((cell) => typeof judge(p, held, cell, day, fresh) === "string");
}

/** The accessible-name suffix (bare kanji) for `cell` under `held`, or "" (null held, or not a target). */
export function toolSuffix(p: Progress, held: Held, cell: number, day: number, fresh: number | null = null): string {
  if (held === null) return "";
  const outcome = judge(p, held, cell, day, fresh);
  return typeof outcome === "string" ? suffixes[outcome] : "";
}

/** The board's next step (design §4.4 table, first match wins). */
export function suggestion(p: Progress, day: number): { glow: Tool | "shop" | "ripe" | null; line: IdleKey } {
  const g = p.garden;
  if (g.opening === "planting") {
    const plot = openingPlot(g);
    if (!plot) return { glow: "trowel", line: "openingDig" };
    return plot.stage === "hole" ? { glow: "seed", line: "openingSow" } : { glow: "can", line: "openingNote" };
  }
  if (g.opening === "sprout") return { glow: null, line: "opening" };
  if (g.plots.some((plot) => pickable(g, plot))) return { glow: "ripe", line: "ripe" };
  const rain = gardenRain(p, day);
  if (g.plots.some((plot) => needsWater(g, plot, day, rain))) return { glow: "can", line: "water" };
  const seeds = pickerSeeds(p).length > 0;
  if (seeds && g.plots.some((plot) => plot.stage === "hole")) return { glow: "seed", line: "sow" };
  if (seeds && moveTargets(p).length > 0) return { glow: "trowel", line: "dig" };
  if (!seeds && shopOpen(g)) return { glow: "shop", line: "shop" };
  return { glow: null, line: "rest" };
}
