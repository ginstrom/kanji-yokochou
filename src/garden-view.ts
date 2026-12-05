import soilTile from "./assets/sprites/plot_soil.png";
import holeTile from "./assets/sprites/plot_hole.png";
import coveredTile from "./assets/sprites/plot_covered.png";
import seededTile from "./assets/sprites/plot_seeded.png";
import waterBadge from "./assets/sprites/badge_water.png";
import wateringCan from "./assets/sprites/watering_can.png";
import digFrameA from "./assets/sprites/pup_dig__a.png";
import digFrameB from "./assets/sprites/pup_dig__b.png";
import { choiceButtons } from "./choice-buttons";
import { greetingCard } from "./dialogue";
import { pupName } from "./pup-name";
import { catalog, frontSpots } from "./catalog";
import type { DecorationId, FrontSpot } from "./catalog";
import { doorstepCells, gardenRain, gridCells, move, moveTargets, openingPlot, plotAt, shopOpen, waterAll, waterableCells } from "./garden";
import { balancePop, gainHtml } from "./balance-view";
import { balance, grant, owns, place, placedAt, seedCount, spotOf, takeBackPayNote, unplace, unplacedDecorations } from "./rewards";
import type { Spot } from "./rewards";
import { grantCardHtml, letterHtml } from "./grant-view";
import { inventoryCopy } from "./inventory-view";
import { shopCopy } from "./shop-view";
import { plantSprite } from "./plant-art";
import type { Garden, Plot } from "./garden";
import {
  canDecorate, cellButtons, cellDecoration, cellLocked, cellName, cellStatus, choosePacket, decorationCopy, decorationName, decorationTargets, deliver,
  frontName, fullBoardLine, growthLine, harvestLine, hintLine, moveCopy, moveName, moveState, needsWater, pickerSeeds, stageLabel, suggestion, toolCopy,
  pickable, tapNudge, toolSuffix, toolTargets, useTool,
} from "./plot-board";
import type { Held, Hint, Tool, ToolOutcome } from "./plot-board";
import type { Progress } from "./progress";
import { packets } from "./seed-packet";
import { ruby, scenes } from "./scenes";
import type { SceneId } from "./scenes";
import { createTapGuard } from "./tap-guard";

/** C12. `render`, `focusTitle`, `renderNote` and `openInventory` are additive deps: the view re-renders, focuses and opens the もちもの dialog through main's own helpers. */
export interface GardenViewDeps {
  current: () => Progress; persist: () => boolean; day: () => number;
  setTitle: (html: string) => void; feedback: (text: string) => void;
  complete: (id: SceneId, message: string) => void; retry: (id: SceneId, message: string) => void;
  render: () => void; focusTitle: () => void; renderNote: (id: SceneId) => void;
  openInventory: (opener: HTMLElement) => void;
  /** Step 21: opens むぎの 納屋 over the garden. */
  openShop: (opener: HTMLElement) => void;
  /** Step 23: the house-front spots to show as buttons in the scene (placement mode), or null for none. Also redraws the placed decorations. */
  setSpots: (spots: readonly FrontSpot[] | null) => void;
  /** Step 23: focus the visible page heading (never <body>) after a save from another tab replaced the page. */
  focusPage: () => void;
}
/**
 * `refresh` renders the garden in place, title included, without re-rendering the rest of the page. `noteGrowth` records,
 * in memory only, the plants that grew on arrival on `day`: the next garden render shows 「{n}つ 育ったよ！」 and bounces them.
 */
export interface GardenView {
  render(): string; handle(action: string, button: HTMLButtonElement): boolean; refresh(): void;
  noteGrowth(day: number, cells: readonly number[]): void;
  /** The player left the garden: Mugi's letter, shown once, is not drawn again on the next visit. */
  leave(): void;
  /** A tap on a house-front spot in the scene (placement mode). */
  pickFront(spot: FrontSpot): void;
  /** Another tab's save was adopted (natural-play §4.1): the held tool is put down. The caller re-renders. */
  adopted(): void;
}

export const puddleMessage = `あっ、${ruby("水", "みず")}たまり！ メモの お${ruby("休", "やす")}みを ${ruby("確", "たし")}かめよう。`;
export const gardenTitle = `むぎの ${ruby("畑", "はたけ")}`;
const firstGardenTitle = `${ruby("初", "はじ")}めての ${ruby("畑", "はたけ")}`;
const seedLabels = { flower: ruby("花", "はな"), komatsuna: ruby("小松菜", "こまつな") };

// Design §A.3 (provisional).
export const boardCopy = {
  pocket: `もう ${ruby("一", "ひと")}つの ${ruby("袋", "ふくろ")}は ポケットに ${ruby("入", "い")}れたよ。`,
  pickSpot: `どこに ${ruby("植", "う")}える？`,
  lock: toolCopy.locked,
  sown: toolCopy.sown,
  noSeeds: inventoryCopy.noSeeds,
  delivered: `むぎに ${ruby("苗", "なえ")}を ${ruby("一", "ひと")}つ ${ruby("届", "とど")}けたよ。${ruby("残", "のこ")}りは きみの ${ruby("畑", "はたけ")}で ${ruby("育", "そだ")}てようね。`,
  quit: "やめる",
  // Step 22, design §A.4 (provisional).
  sprinkler: `スプリンクラーで <span class="keep">${ruby("全部", "ぜんぶ")} ${ruby("水", "みず")}やり</span>`,
  sprinkled: (n: number): string => `${n}つの ${ruby("畑", "はたけ")}に ${ruby("水", "みず")}を あげたよ。`,
};

type OpeningPacket = keyof typeof packets;
const openingPacket = (garden: Garden): OpeningPacket => (garden.openingSeed === "flower" ? "flower" : "komatsuna");
const tiles = { hole: holeTile, covered: coveredTile, growing: coveredTile };

/** The plant drawn on a growing cell (plant-art.ts); nothing while the seed is still under the soil. */
function plantArt(plot: Plot): string {
  const art = plot.stage === "growing" && plot.seed !== null ? plantSprite(plot.seed, plot.growth) : null;
  return art === null ? "" : `<img class="cell-art" src="${art}" width="40" height="40" alt="">`;
}

/** The opening's own lines, unchanged from the first route. */
function openingLine(garden: Garden, puddle: boolean): string {
  const label = packets[openingPacket(garden)].label;
  if (garden.opening === "planted") return `${label}の ${ruby("種", "たね")}を ${ruby("植", "う")}えたよ。むぎが にっこり。`;
  if (garden.opening === "sprout") return puddle ? puddleMessage : `${label}の ${ruby("芽", "め")}が ${ruby("出", "で")}たよ。`;
  return "";
}

/**
 * User decision D12: how to scroll a board status line, written by a tap, into view; null while it is fully on screen.
 * The nearest way, smooth unless reduced motion.
 */
export function statusReveal(rect: { top: number; bottom: number }, viewHeight: number, reduced: boolean): ScrollIntoViewOptions | null {
  if (rect.top >= 0 && rect.bottom <= viewHeight) return null;
  return { block: "nearest", behavior: reduced ? "instant" : "smooth" };
}

const plainText = (html: string): string => html.replace(/<rt[^>]*>.*?<\/rt>/g, "").replace(/<[^>]+>/g, "");
const reducedMotion = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function mountGarden(actions: HTMLElement, deps: GardenViewDeps): GardenView {
  /** In memory only (design §4.4): the selected cell, the day it was chosen, the latest action line and the open picker. */
  let selected: number | null = null;
  let selectedDay: number | null = null;
  let line: string | null = null;
  const coin = balancePop();
  /** Mugi's back-pay letter (step 20), in memory: the save's flag is cleared the moment it is first drawn. */
  let letter: string | null = null;
  /** True after a draw took the letter's flag from the save: the draw's caller persists it once. */
  let flagTaken = false;
  /** The seed sheet (natural-play §4.1): which kind 種 picks up. */
  let picking = false;
  /**
   * The tool in hand (natural-play C4) and the hole the last tool action dug, which answers the next こて tap with a hint
   * instead of filling it. View state only: a new day, leaving the garden or another tab's save puts the tool down.
   */
  let held: Held = null;
  let fresh: number | null = null;
  /**
   * Feedback state (natural-play §4.2, §4.4), in memory only. `hinted`: the tool a wrong-tool tap points at, glowing for 2 s
   * (one timer, a new hint replaces it). `pulseSig`: the suggestion whose 2-cycle pulse already played. `ripeSig`: the ripe
   * cells whose bounce already played.
   */
  let hinted: Tool | null = null;
  let hintTimer: ReturnType<typeof setTimeout> | undefined;
  let pulseSig = "";
  let ripeSig = "";
  /** Move mode (step 22): the cell whose plant the trowel holds. View state only: a reload, a new day or a leave ends it. */
  let moving: number | null = null;
  /**
   * Decorations (step 23), view state only. `picker`: the かざる sheet is open, for the selected cell ("cell") or for any free
   * spot ("any"). `placing`: placement mode, the decoration that will be put at the next free cell or spot tapped.
   * `selectedFront`: a house-front decoration is selected. `modeSig` is the decoration state when one of these began: a
   * save adopted from another tab that changed it ends them.
   */
  let picker: "cell" | "any" | null = null;
  let placing: DecorationId | null = null;
  let selectedFront: FrontSpot | null = null;
  let modeSig = "";
  /** Plants that grew on arrival (PD11): shown once, on the first garden render of that day. */
  let grown: { day: number; cells: readonly number[] } | null = null;
  /** Each action redraws the row under the finger: taps on actions, picks and やめる within 400 ms are ignored. */
  const guard = createTapGuard(() => performance.now());

  /** What decoration modes depend on: the owned decorations and where each stands. */
  const decorationSig = (progress: Progress): string => JSON.stringify([progress.inventory.decorations, progress.placements]);
  function endDecorating(): void {
    picker = null;
    placing = null;
    selectedFront = null;
  }
  /** Starts a decoration mode (the sheet, placement, a front selection) and remembers the state it began from. */
  function beginDecorating(): void { modeSig = decorationSig(deps.current()); }

  function title(progress: Progress): string {
    const { garden } = progress;
    switch (garden.opening) {
      case "planting": {
        const stage = openingPlot(garden)?.stage;
        return stage === "covered" ? scenes.plant.title : boardCopy.pickSpot;
      }
      case "sprout": return scenes.sprout.title;
      default: return firstGardenTitle;
    }
  }

  /** What the board shows for the held tool and the next step, computed once per draw. */
  interface Marks { targets: readonly number[]; ripe: boolean }

  function cell(progress: Progress, index: number, day: number, rain: boolean, marks: Marks): string {
    const { garden } = progress;
    const plot = plotAt(garden, index);
    const locked = cellLocked(garden, index);
    const wet = garden.opening === "sprout" && index === garden.openingCell && progress.attempts.sprout?.retried === true;
    const watered = plot?.stage === "growing" && plot.wateredOn === day;
    const decoration = cellDecoration(progress, index);
    const target = (moving !== null && moveTargets(progress).includes(index)) || (placing !== null && decorationTargets(progress).cells.includes(index));
    const toolTarget = marks.targets.includes(index);
    const label = decoration !== undefined ? plainText(decorationName(progress, index)) + (target ? moveCopy.target : "")
      : moving !== null ? moveName(progress, index, day, rain)
      : placing !== null ? cellName(garden, index, day, rain) + (target ? moveCopy.target : "")
      : cellName(garden, index, day, rain) + (toolTarget ? toolSuffix(progress, held, index, day, fresh) : "");
    const attributes = [
      `data-cell="${index}"`, `data-stage="${plot?.stage ?? (decoration !== undefined ? "decoration" : "empty")}"`, `aria-pressed="${index === selected}"`,
      `aria-label="${label}"`, decoration !== undefined ? `data-decoration="${decoration}"` : "",
      locked || ((moving !== null || placing !== null) && !target) ? 'aria-disabled="true"' : "", target ? "data-move-target" : "",
      doorstepCells.includes(index) ? "data-doorstep" : "", watered ? "data-watered" : "", wet ? "data-wet" : "",
      toolTarget ? "data-tool-target" : "", marks.ripe && pickable(garden, plot) ? "data-ripe" : "",
    ].filter(Boolean).join(" ");
    const badge = needsWater(garden, plot, day, rain) ? `<img class="cell-badge" src="${waterBadge}" width="20" height="20" alt="">` : "";
    return `<button type="button" class="cell" ${attributes}>
      <img class="cell-tile" src="${plot ? tiles[plot.stage] : soilTile}" alt="">${plot ? plantArt(plot) : ""}${decoration !== undefined
        ? `<img class="cell-art cell-deco" src="${catalog[decoration].art}" width="30" height="40" alt="">` : ""}${badge}
      <span class="cell-label">${decoration !== undefined ? catalog[decoration].name : stageLabel(plot)}</span></button>`;
  }

  /** The かざる sheet: the unplaced decorations (sprite, ruby name, 48 px rows) and 「やめる」. */
  function decorationSheet(progress: Progress): string {
    const rows = unplacedDecorations(progress).map((id) => `<button type="button" class="seed-pick deco-pick" data-deco-pick="${id}">
      <img src="${catalog[id].art}" width="24" height="32" alt=""><span>${catalog[id].name}</span></button>`).join("");
    return `<div class="seed-sheet deco-sheet" role="group" aria-label="${decorationCopy.pickerLabel}">${rows}
      <button type="button" class="quiet-button" data-deco-close>${decorationCopy.quit}</button></div>`;
  }

  function actionRow(progress: Progress, day: number): string {
    if (picker !== null) return decorationSheet(progress);
    if (placing !== null) {
      // The free house-front spots are also buttons here, so a small screen that shows the board and not the scene can still reach them.
      const spots = decorationTargets(deps.current()).front.map((spot) => `<button type="button" data-place-front="${spot}">${frontName(spot)}</button>`).join("");
      return `<div class="choices board-actions">${spots}<button type="button" data-place-cancel>${decorationCopy.quit}</button></div>`;
    }
    if (moving !== null) {
      return `<div class="choices board-actions"><button type="button" data-move-cancel>${moveCopy.quit}</button></div>`;
    }
    if (picking) {
      // The seed sheet (natural-play §4.1): which kind 種 picks up.
      const seeds = pickerSeeds(progress);
      const shop = shopOpen(progress.garden) ? `<br>${shopCopy.pickerLine}` : "";
      const list = seeds.length === 0 ? `<p class="picker-empty">${boardCopy.noSeeds}${shop}</p>`
        : seeds.map((seed) => `<button type="button" class="seed-pick" data-pick="${seed.id}">
          <img src="${seed.art}" width="32" height="32" alt=""><span>${seed.name} ×${seed.count}</span></button>`).join("");
      return `<div class="seed-sheet" role="group" aria-label="${plainText(toolCopy.sheet)}">${list}
        <button type="button" class="quiet-button" data-board-close>${boardCopy.quit}</button></div>`;
    }
    if (selectedFront !== null) {
      return `<div class="choices board-actions">${[["shift", decorationCopy.move], ["stow", decorationCopy.putAway]].map(([action, label]) =>
        `<button type="button" data-board="${action}">${label}</button>`).join("")}</div>`;
    }
    const buttons = selected === null ? [] : cellButtons(progress, selected);
    return buttons.length === 0 ? "" : `<div class="choices board-actions">${buttons.map(({ action, label, disabled }) =>
      `<button type="button" data-board="${action}" ${disabled ? "disabled" : ""}>${label}</button>`).join("")}</div>`;
  }

  /** The seed packet the 種 button shows: the held kind, else the first owned kind, else any packet. */
  function seedArt(progress: Progress): string {
    if (held?.tool === "seed") return catalog[held.seed].art;
    return pickerSeeds(progress)[0]?.art ?? catalog.flower.art;
  }

  /**
   * The tool bar (natural-play §4.1, C4): こて, 種 and じょうろ as toggle buttons, and the sprinkler as a plain action when it
   * has something to water. In move or placement mode every button stays, disabled, so nothing shifts under a double tap.
   */
  function toolBar(progress: Progress, day: number, rain: boolean, glow: Tool | null, pulse: boolean): string {
    const off = moving !== null || placing !== null ? " disabled" : "";
    const tools: Array<[Tool, string, string]> = [
      ["trowel", catalog.trowel.art, toolCopy.names.trowel],
      ["seed", seedArt(progress), held?.tool === "seed" ? toolCopy.seedHeld(catalog[held.seed].name, seedCount(progress, held.seed)) : toolCopy.names.seed],
      ["can", wateringCan, toolCopy.names.can],
    ];
    const buttons = tools.map(([tool, art, name]) => {
      const on = held?.tool === tool;
      return `<button type="button" class="tool" data-tool="${tool}" aria-pressed="${on}"${on ? " data-held" : ""}${glow === tool ? ` data-suggested${pulse ? " data-pulse" : ""}` : ""}${hinted === tool ? " data-hinted" : ""}${off}>
        <img src="${art}" width="32" height="32" alt=""><span class="tool-label">${name}</span></button>`;
    }).join("");
    const sprinkler = owns(progress, "sprinkler") && waterableCells(progress.garden, day, rain).length > 0
      ? `<button type="button" class="tool sprinkler-button" data-sprinkler aria-label="${plainText(boardCopy.sprinkler)}"${off}>
        <img src="${catalog.sprinkler.art}" width="32" height="32" alt=""><span class="tool-label">${catalog.sprinkler.name}</span></button>` : "";
    return `<div class="tool-bar" role="group" aria-label="${toolCopy.group}">${buttons}${sprinkler}</div>`;
  }

  /** The status line while a tool is held (H6–H8). */
  function pickLine(tool: Exclude<Held, null>): string {
    return tool.tool === "seed" ? toolCopy.pick.seed(catalog[tool.seed].name) : toolCopy.pick[tool.tool];
  }

  function render(): string {
    const view = parts();
    const html = typeof view === "string" ? view : view.top + statusElement(view.status) + view.bottom;
    settleLetter();
    return html;
  }

  /** Saves the cleared back-pay flag once, after the letter was drawn. */
  function settleLetter(): void {
    if (!flagTaken) return;
    flagTaken = false;
    deps.persist();
  }

  const statusElement = (html: string): string => `<p id="board-status" class="board-status" role="status">${html}</p>`;

  type Suggestion = ReturnType<typeof suggestion>;

  /**
   * The suggestion's glow for this draw, and whether its pulse plays now. While a tool is pointed at (D9, a hint's 2 s)
   * it is the only one lit: the suggestion's glow waits for the next draw. The pulse plays on the render where a glow
   * first shows for this suggestion; later renders keep the static ring.
   */
  function glowFor(next: Suggestion, idle: boolean): { glow: Tool | null; pulse: boolean } {
    const glow = idle && hinted === null && next.glow !== "ripe" && next.glow !== "shop" ? next.glow : null;
    const signature = `${next.glow}|${next.line}`;
    const lit = glow !== null || (idle && next.glow === "shop");
    const pulse = lit && signature !== pulseSig;
    if (lit) pulseSig = signature;
    return { glow, pulse };
  }

  /** Bounces the ripe plants once, when the set of ripe cells changes and the board marks them. */
  function bounceNewRipe(progress: Progress, marks: Marks): void {
    const { garden } = progress;
    const ripeCells = marks.ripe ? Array.from({ length: gridCells }, (_, index) => index).filter((index) => pickable(garden, plotAt(garden, index))) : [];
    const ripeNow = ripeCells.join(",");
    if (ripeNow === ripeSig) return;
    ripeSig = ripeNow;
    if (ripeCells.length > 0) requestAnimationFrame(() => { for (const index of ripeCells) animate(index, "bounce"); });
  }

  /** The decorations standing in front of the garden, as selectable buttons. */
  function frontRowHtml(progress: Progress): string {
    const { front } = progress.placements;
    const standing = frontSpots.filter((spot) => front[spot] !== undefined);
    return standing.length === 0 ? "" : `<div class="front-row" role="group" aria-label="${plainText(decorationCopy.frontLabel)}">${standing.map((spot) =>
      `<button type="button" class="front-item" data-front-select="${spot}" aria-pressed="${spot === selectedFront}"
        aria-label="${plainText(frontName(spot))}：${plainText(catalog[front[spot]!].name)}">
        <img src="${catalog[front[spot]!].art}" width="24" height="32" alt=""><span class="front-item-text"><small>${frontName(spot)}</small>${catalog[front[spot]!].name}</span></button>`).join("")}</div>`;
  }

  /** The inventory, shop and decorate buttons and the coin count; the shop button carries the suggestion's mark. */
  function toolsRowHtml(progress: Progress, shopSuggested: boolean, pulse: boolean): string {
    const shown = shopOpen(progress.garden);
    const coins = shown || progress.wallet.earned > 0 ? coin.html(balance(progress)) : "";
    const decorate = placing === null && picker === null && canDecorate(progress)
      ? `<button type="button" class="quiet-button inventory-button decorate-button" data-decorate-any>${decorationCopy.place}</button>` : "";
    return shown || coins
      ? `<div class="garden-tools">${shown ? `<button type="button" class="quiet-button inventory-button" data-inventory>${inventoryCopy.title}</button>`
        + `<button type="button" class="quiet-button inventory-button shop-button" data-shop${shopSuggested ? ` data-suggested${pulse ? " data-pulse" : ""}` : ""}>${shopCopy.title}</button>` : ""}${decorate}${coins}</div>` : "";
  }

  /** The garden as a string, or, for the board, the parts around the status line (which `refresh` keeps in place). */
  function parts(): string | { top: string; status: string; bottom: string } {
    const progress = deps.current();
    const { garden } = progress;
    const day = deps.day();

    if (garden.opening === "choose") {
      selected = null;
      moving = null;
      line = null;
      putToolDown();
      if (!progress.street.metMugi) {
        deps.setTitle(gardenTitle);
        return progress.street.greetingLine === null
          ? `<p class="intro">むぎを タップして ${ruby("話", "はな")}そう。</p>`
          : greetingCard(progress.street.greetingLine, false, pupName(progress));
      }
      deps.setTitle(`むぎの ${ruby("種", "たね")}`);
      return `<div class="choices">
        ${(["flower", "komatsuna"] as const).map((seed) => `
          <button class="seed" data-seed="${seed}" type="button">
            <img src="${packets[seed].art}" width="48" height="48" alt="">
            <strong>${seedLabels[seed]}</strong>
          </button>`).join("")}
      </div>`;
    }

    if (selectedDay !== day) {
      selected = null;
      line = null;
      picking = false;
      moving = null;
      putToolDown();
      letter = null;
      endDecorating();
    }
    // The decoration modes end when the decorations changed under them (another tab's save was adopted) or can no longer act.
    if ((picker !== null || placing !== null || selectedFront !== null) && (decorationSig(progress) !== modeSig || !shopOpen(garden))) endDecorating();
    if (placing !== null && !owns(progress, placing)) placing = null;
    if (picker !== null && !canDecorate(progress)) picker = null;
    if (selectedFront !== null && progress.placements.front[selectedFront] === undefined) selectedFront = null;
    if (progress.notes.backPay !== null) {
      const arrived = takeBackPayNote(progress);
      letter = arrived.length > 0 ? letterHtml(arrived, progress) : null;
      flagTaken = true;
    }
    if (selected !== null && cellLocked(garden, selected)) selected = null;
    // Move mode ends when its plant can no longer move (another tab's save was adopted or the plant is gone).
    if (moving !== null && moveState(progress, moving) !== "ok") moving = null;
    if (moving !== null) selected = moving;
    selectedDay = day;
    deps.setTitle(title(progress));
    if (grown !== null && grown.day === day) {
      const { cells } = grown;
      line = growthLine(cells.length);
      requestAnimationFrame(() => { for (const index of cells) animate(index, "bounce"); });
    }
    if (grown !== null && grown.day <= day) grown = null;

    const puddle = progress.attempts.sprout?.retried === true;
    const rain = gardenRain(progress, day);
    const full = selected === null ? null : fullBoardLine(progress, selected);
    const front = progress.placements.front;
    const modal = moving !== null || placing !== null;
    // The board's next step (natural-play §4.4): its line and glow only while nothing is held, selected or being moved.
    const next = suggestion(progress, day);
    const idle = held === null && !modal && selected === null && selectedFront === null;
    const idleLine = next.line === "opening" || toolCopy.idle[next.line] === "" ? openingLine(garden, puddle) : toolCopy.idle[next.line];
    const status = placing !== null ? (spotOf(progress, placing) === null ? decorationCopy.promptNew : decorationCopy.prompt)
      : moving !== null ? moveCopy.prompt
      : line ?? (held !== null ? pickLine(held) : selectedFront !== null && front[selectedFront] !== undefined
        ? `${frontName(selectedFront)}：${catalog[front[selectedFront]!].name}` : selected !== null
      ? (cellDecoration(progress, selected) !== undefined ? decorationName(progress, selected) : cellStatus(garden, selected, day, rain))
        + (full === null ? "" : ` ${full}`) : idleLine);
    const hint = garden.opening === "planting" && garden.openingCell === null ? " hint-doorstep" : "";
    const marks: Marks = { targets: held === null || modal ? [] : toolTargets(progress, held, day, fresh), ripe: !modal && next.glow === "ripe" };
    const { glow, pulse } = glowFor(next, idle);
    bounceNewRipe(progress, marks);
    const top = `${letter ?? ""}${garden.opening === "sprout" ? choiceButtons(scenes.sprout.actions) : ""}
    <div class="board${hint}"${modal ? " data-moving" : ""}${held !== null ? ` data-tool="${held.tool}"` : ""} role="group" aria-label="${garden.opening === "planting" ? "どこに 植える？" : "畑"}">
      ${Array.from({ length: gridCells }, (_, index) => cell(progress, index, day, rain, marks)).join("")}
    </div>${toolBar(progress, day, rain, glow, pulse)}`;
    const bottom = `${frontRowHtml(progress)}${actionRow(progress, day)}${toolsRowHtml(progress, idle && next.glow === "shop", pulse)}
    ${garden.opening === "planted" ? `<div class="teacher-invite">
      <p>${ruby("先生", "せんせい")}「あら。${ruby("雨", "あめ")}の ${ruby("字", "じ")}に、ほんとの ${ruby("雨", "あめ")}。」</p>
      <button type="button" class="quiet-button" data-action="visit-teacher">${ruby("習字", "しゅうじ")}を のぞく</button>
    </div><p class="after-action">${ruby("次", "つぎ")}の ${ruby("日", "ひ")}に、${ruby("畑", "はたけ")}を のぞいてみよう。</p>` : ""}`;
    deps.setSpots(placing === null ? null : decorationTargets(progress).front);
    return { top, status, bottom };
  }

  /**
   * Re-renders the garden in place, title included. A status line already on screen stays the same element (a live
   * region announces changes to its text, not a freshly inserted one); only its content changes, and only when new.
   */
  function refresh(): void {
    const view = parts();
    const status = actions.querySelector<HTMLElement>(":scope > #board-status");
    if (typeof view === "string" || !status) {
      actions.innerHTML = typeof view === "string" ? view : view.top + statusElement(view.status) + view.bottom;
      settleLetter();
      return;
    }
    for (const child of [...actions.childNodes]) if (child !== status) child.remove();
    status.insertAdjacentHTML("beforebegin", view.top);
    status.insertAdjacentHTML("afterend", view.bottom);
    if (status.innerHTML !== view.status) status.innerHTML = view.status;
    settleLetter();
  }

  const cellButton = (index: number): HTMLButtonElement | null =>
    actions.querySelector<HTMLButtonElement>(`.cell[data-cell="${index}"]`);

  const toolButton = (tool: Tool): HTMLButtonElement | null => actions.querySelector<HTMLButtonElement>(`button.tool[data-tool="${tool}"]`);

  /** Puts the held tool down (natural-play C4): a new day, leaving the garden, another tab's save. */
  function putToolDown(): void {
    held = null;
    fresh = null;
    hint(null);
  }

  /** The wrong-tool glow (§4.2): the right tool's ring for 2 s. A new hint replaces the old one; no save is involved. */
  function hint(tool: Tool | null): void {
    clearTimeout(hintTimer);
    hinted = tool;
    if (tool === null) return;
    hintTimer = setTimeout(() => {
      hinted = null;
      toolButton(tool)?.removeAttribute("data-hinted");
    }, 2000);
  }

  function setStatus(html: string): void {
    const status = actions.querySelector("#board-status");
    if (status) status.innerHTML = html;
  }

  const sprite = (src: string, className = ""): HTMLImageElement => {
    const img = document.createElement("img");
    img.src = src;
    img.alt = "";
    img.className = className;
    return img;
  };

  /**
   * Feedback animations (natural-play §4.3), 200 to 520 ms: none at all under reduced motion, and none create an element
   * then. The state change is already drawn by `refresh`; an overlay only plays on top of it and removes itself.
   * `art` is the sprite the action carries: the sown packet, or the plant that was picked.
   */
  function animate(index: number, kind: "dig" | "fill" | "sow" | "water" | "harvest" | "bounce" | "shake", art?: string): void {
    const target = cellButton(index);
    if (!target || reducedMotion()) return;
    if (kind === "bounce") {
      target.querySelector(".cell-art")?.animate(
        [{ transform: "scale(1)" }, { transform: "scale(1.14)", offset: 0.35 }, { transform: "scale(1)" }],
        { duration: 360, easing: "ease-out" },
      );
      return;
    }
    if (kind === "shake") {
      target.animate([0, -3, 3, -3, 3, 0].map((x) => ({ transform: `translateX(${x === 0 ? "0" : `${x}px`})` })), { duration: 240, easing: "linear" });
      return;
    }
    const overlay = document.createElement("span");
    overlay.className = { dig: "cell-dig", fill: "cell-fill", sow: "cell-sow", water: "cell-shimmer", harvest: "cell-harvest" }[kind];
    overlay.setAttribute("aria-hidden", "true");
    const runs: Animation[] = [];
    const dip = (img: HTMLElement, frames: Keyframe[], duration: number, easing = "ease-out"): void => { runs.push(img.animate(frames, { duration, easing })); };
    if (kind === "dig") {
      const frameB = sprite(digFrameB);
      const trowel = sprite(catalog.trowel.art, "cell-tool");
      overlay.append(sprite(digFrameA), frameB, trowel);
      target.append(overlay);
      dip(frameB, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }, { opacity: 1 }, { opacity: 0 }], 480, "steps(1, end)");
      dip(trowel, [{ transform: "translateY(0)" }, { transform: "translateY(4px)" }, { transform: "translateY(0)" }], 480);
    } else if (kind === "fill") {
      const hole = sprite(holeTile, "cell-fx-tile");
      overlay.append(hole);
      target.append(overlay);
      dip(hole, [{ opacity: 1 }, { opacity: 0 }], 200);
    } else if (kind === "sow") {
      const seeded = sprite(seededTile, "cell-fx-tile");
      const packet = sprite(art ?? catalog.flower.art, "cell-packet");
      overlay.append(seeded, packet);
      target.append(overlay);
      dip(packet, [{ transform: "translateY(-8px) rotate(0deg)", opacity: 1 }, { transform: "translateY(-2px) rotate(-70deg)", offset: 0.4 },
        { transform: "translateY(2px) rotate(-70deg)", opacity: 0 }], 480);
      dip(seeded, [{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], 480, "linear");
    } else if (kind === "water") {
      const can = sprite(wateringCan, "cell-can");
      overlay.append(can);
      target.append(overlay);
      dip(overlay, [{ opacity: 0, transform: "translateY(-6px)" }, { opacity: 1, offset: 0.3 }, { opacity: 0, transform: "translateY(6px)" }], 520);
      dip(can, [{ transform: "rotate(0deg)" }, { transform: "rotate(-32deg)", offset: 0.4 }, { transform: "rotate(-32deg)", offset: 0.7 }, { transform: "rotate(0deg)" }], 520);
    } else {
      if (art === undefined) return;
      const plant = sprite(art);
      overlay.append(plant);
      target.append(overlay);
      dip(plant, [{ transform: "translateY(0)", opacity: 1 }, { transform: "translateY(-12px)", opacity: 0 }], 420);
    }
    void Promise.allSettled(runs.map((run) => run.finished)).then(() => overlay.remove());
  }

  function select(index: number): void {
    if (moving !== null) {
      putDown(index);
      return;
    }
    if (placing !== null) {
      putDecoration({ cell: index });
      return;
    }
    const progress = deps.current();
    if (cellLocked(progress.garden, index)) {
      setStatus(boardCopy.lock);
      return;
    }
    if (index === selected && selectedFront === null && picker === null) return;
    selected = index;
    selectedFront = null;
    picker = null;
    line = null;
    picking = false;
    refresh();
    cellButton(index)?.focus({ preventScroll: true });
  }

  /** 「やめる」 (or Escape): the lifted plant stays where it was, nothing changed; こて is still in hand. */
  function cancelMove(): void {
    const from = moving;
    moving = null;
    selected = null;
    refresh();
    (from === null ? null : cellButton(from))?.focus({ preventScroll: true });
  }

  /** A tap in move mode: an empty, undecorated cell takes the plant; anything else does nothing. */
  function putDown(to: number): void {
    const progress = deps.current();
    const from = moving;
    if (from === null || !moveTargets(progress).includes(to) || !guard.allow()) return;
    if (!move(progress, from, to)) return;
    moving = null;
    selected = held === null ? to : null;
    deps.persist();
    if (adoptedElsewhere(progress)) return;
    line = moveCopy.moved(to);
    refresh();
    cellButton(to)?.focus({ preventScroll: true });
    animate(to, "bounce");
  }

  /** 「飾る」 (an empty cell) or the garden's 「飾る」 (any free spot): opens the sheet of unplaced decorations. */
  function openDecorations(kind: "cell" | "any"): void {
    const progress = deps.current();
    if (!canDecorate(progress) || (kind === "cell" && (selected === null || !cellButtons(progress, selected).some((b) => b.action === "decorate")))) return;
    beginDecorating();
    picker = kind;
    picking = false;
    line = null;
    refresh();
    actions.querySelector<HTMLButtonElement>(".deco-pick")?.focus({ preventScroll: true });
  }

  function closeDecorations(): void {
    const kind = picker;
    picker = null;
    refresh();
    (kind === "cell" ? actions.querySelector<HTMLButtonElement>('[data-board="decorate"]') : actions.querySelector<HTMLButtonElement>("[data-decorate-any]"))
      ?.focus({ preventScroll: true });
  }

  /** What is selected, as the decoration it holds: a decoration cell or a selected house-front decoration. */
  function selectedDecoration(progress: Progress): DecorationId | undefined {
    if (selectedFront !== null) return progress.placements.front[selectedFront];
    return selected === null ? undefined : cellDecoration(progress, selected);
  }

  /** A choice in the sheet: from a cell it is placed there at once; from the garden button it starts placement mode. */
  function pickDecoration(id: DecorationId): void {
    const progress = deps.current();
    if (picker === null || !unplacedDecorations(progress).includes(id)) return;
    if (picker === "cell") {
      if (selected !== null) putDecoration({ cell: selected }, id, false);
      return;
    }
    picker = null;
    placing = id;
    selected = null;
    selectedFront = null;
    beginDecorating();
    refresh();
    actions.querySelector<HTMLButtonElement>("[data-place-cancel]")?.focus({ preventScroll: true });
  }

  /** 「動かす」: the selected decoration is picked up; free cells and spots show where it can go. */
  function pickUpDecoration(): void {
    const progress = deps.current();
    const id = selectedDecoration(progress);
    if (id === undefined) return;
    placing = id;
    beginDecorating();
    line = null;
    refresh();
    actions.querySelector<HTMLButtonElement>("[data-place-cancel]")?.focus({ preventScroll: true });
  }

  function cancelPlacing(): void {
    const progress = deps.current();
    const id = placing;
    placing = null;
    refresh();
    const standing = id === null ? null : spotOf(progress, id);
    const back = standing !== null && "front" in standing
      ? actions.querySelector<HTMLButtonElement>(`[data-front-select="${standing.front}"]`)
      : actions.querySelector<HTMLButtonElement>('[data-board="shift"]') ?? (selected === null ? null : cellButton(selected));
    (back ?? actions.querySelector<HTMLButtonElement>("[data-decorate-any]"))?.focus({ preventScroll: true });
  }

  /**
   * True when the save just written was refused because another tab's was ahead: `persist` adopted it and re-rendered the
   * whole page (possibly away from the garden), so nothing here may draw again or leave focus on a vanished button.
   */
  function adoptedElsewhere(before: Progress): boolean {
    if (deps.current() === before) return false;
    endDecorating();
    line = null;
    selected = null;
    moving = null;
    picking = false;
    putToolDown();
    const now = deps.current();
    // Away from the garden nothing of it may stay in the page (a hidden write card's target must not show beside a decoration sheet).
    if (now.place !== "garden" || now.mapOpen) actions.replaceChildren();
    deps.focusPage();
    return true;
  }

  /** Puts `id` (default: the one in hand) at `spot`: one save. Taps that cannot place do nothing; the guard drops a chained tap. */
  function putDecoration(spot: Spot, id: DecorationId | null = placing, tapped = true): void {
    const progress = deps.current();
    if (id === null || (tapped && !guard.allow())) return; // a sheet choice was already guarded by `handle`
    const was = spotOf(progress, id);
    if (!place(progress, id, spot)) return;
    placing = null;
    picker = null;
    if ("front" in spot) { selectedFront = spot.front; selected = null; } else { selected = spot.cell; selectedFront = null; }
    const name = catalog[id].name;
    deps.persist();
    if (adoptedElsewhere(progress)) return;
    modeSig = decorationSig(deps.current()); // the selection follows our own change; only another tab's change ends it
    line = was === null ? decorationCopy.placed(name) : decorationCopy.moved(name);
    refresh();
    (selectedFront !== null ? actions.querySelector<HTMLButtonElement>(`[data-front-select="${selectedFront}"]`) : selected === null ? null : cellButton(selected))
      ?.focus({ preventScroll: true });
    if (selected !== null) animate(selected, "bounce");
  }

  /** 「しまう」: the selected decoration goes back to もちもの (it stays owned). */
  function putAway(): void {
    const progress = deps.current();
    const id = selectedDecoration(progress);
    if (id === undefined || !unplace(progress, id)) return;
    const wasFront = selectedFront !== null;
    selectedFront = null;
    deps.persist();
    if (adoptedElsewhere(progress)) return;
    line = decorationCopy.putAwayLine(catalog[id].name);
    refresh();
    (wasFront ? actions.querySelector<HTMLButtonElement>("[data-decorate-any]") : selected === null ? null : cellButton(selected))
      ?.focus({ preventScroll: true });
  }

  /** A house-front decoration is selected from the row under the board. */
  function selectFront(spot: FrontSpot): void {
    const progress = deps.current();
    if (placing !== null || progress.placements.front[spot] === undefined) return;
    selectedFront = spot;
    selected = null;
    picker = null;
    picking = false;
    line = null;
    beginDecorating();
    refresh();
    actions.querySelector<HTMLButtonElement>(`[data-front-select="${spot}"]`)?.focus({ preventScroll: true });
  }

  /** The sprinkler: one tap waters every plot that asks for water, one save. A second tap finds nothing left to water. */
  function sprinkle(): void {
    const progress = deps.current();
    const day = deps.day();
    if (moving !== null || placing !== null || !owns(progress, "sprinkler")) return;
    putToolDown();
    const rain = gardenRain(progress, day);
    const cells = waterableCells(progress.garden, day, rain);
    const { garden, count } = waterAll(progress.garden, day, rain);
    if (count === 0) return;
    progress.garden = garden;
    deps.persist();
    if (adoptedElsewhere(progress)) return;
    line = boardCopy.sprinkled(count);
    refresh();
    (selected === null ? cellButton(cells[0]) : cellButton(selected))?.focus({ preventScroll: true });
    for (const index of cells) animate(index, "water");
  }

  /** The sprout scene's water (the scene choice, or the opening cell's own 「水を やる」): the puddle retry. */
  function sceneWater(): void {
    const progress = deps.current();
    const cell = progress.garden.openingCell;
    if (cell !== null && useTool(progress, { tool: "can" }, cell, deps.day(), null) === "puddle") puddle(cell);
  }

  /** After the puddle retry was recorded: save, show the puddle and the reread hint on the note. */
  function puddle(cell: number): void {
    const progress = deps.current();
    deps.persist();
    if (adoptedElsewhere(progress)) return;
    line = puddleMessage;
    deps.renderNote("sprout");
    refresh();
    animate(cell, "bounce");
  }

  /** A tool-bar tap (natural-play §4.1): picks the tool up, puts it down, or swaps; 種 may open the seed sheet first. */
  function tapTool(tool: Tool): void {
    pickUp(tool);
    revealStatus();
  }

  function pickUp(tool: Tool): void {
    if (moving !== null || placing !== null) return;
    const progress = deps.current();
    selected = null;
    selectedFront = null;
    picker = null;
    line = null;
    picking = false;
    if (held?.tool === tool) held = null;
    else if (tool !== "seed") held = { tool };
    else if (progress.garden.opening === "planting" && progress.garden.openingSeed !== null) {
      held = { tool: "seed", seed: progress.garden.openingSeed }; // PD16: the opening sows its own packet
    } else {
      const seeds = pickerSeeds(progress);
      if (seeds.length === 1) held = { tool: "seed", seed: seeds[0].id };
      else {
        picking = true;
        if (seeds.length > 0) line = toolCopy.sheet;
        refresh();
        actions.querySelector<HTMLButtonElement>(".seed-sheet button")?.focus({ preventScroll: true });
        return;
      }
    }
    refresh();
    toolButton(tool)?.focus({ preventScroll: true });
  }

  /** A kind picked in the seed sheet: 種 holds it. */
  function pickSeed(id: string): void {
    const seed = pickerSeeds(deps.current()).find((s) => s.id === id);
    if (!picking || seed === undefined) return;
    picking = false;
    line = null;
    held = { tool: "seed", seed: seed.id };
    refresh();
    toolButton("seed")?.focus({ preventScroll: true });
  }

  function closePicker(): void {
    picking = false;
    line = null;
    refresh();
    toolButton("seed")?.focus({ preventScroll: true });
  }

  /** D12: after a tap wrote the status line, an off-screen line scrolls into view. */
  function revealStatus(): void {
    const status = actions.querySelector<HTMLElement>("#board-status");
    if (!status) return;
    const options = statusReveal(status.getBoundingClientRect(), window.innerHeight, reducedMotion());
    if (options) status.scrollIntoView(options);
  }

  /**
   * A cell tap (natural-play §5.3). In move or placement mode it puts the plant or decoration down. With no tool on a
   * cell with nothing to pick it selects (unguarded: nothing is saved) and, where a tool would act, points at that tool,
   * or gives H20b on the undelivered opening plant (D9).
   * Anything else can act, so it waits out the tap guard.
   */
  function tapCell(index: number): void {
    tapCellOnly(index);
    revealStatus();
  }

  /** The tap itself, without scrolling the status line into view. */
  function tapCellOnly(index: number): void {
    if (moving !== null || placing !== null) {
      select(index);
      return;
    }
    const progress = deps.current();
    const { garden } = progress;
    if (held === null && !pickable(garden, plotAt(garden, index))) {
      const nudge = tapNudge(progress, index, deps.day());
      if (nudge === null) select(index);
      else pointAt(index, nudge);
      return;
    }
    if (!guard.allow()) return;
    applyTool(index);
  }

  /**
   * A tap with no tool on a cell a tool would act on (user decision D9): the line says to tap that tool, which is
   * highlighted for 2 s and bounces (no motion under reduced motion). The undelivered opening plant gives H20b. The cell
   * is still selected (its outline, and the decoration row's 飾る), nothing is saved, and focus stays on the cell.
   */
  function pointAt(index: number, nudge: Tool | "openingLocked"): void {
    selected = index;
    selectedFront = null;
    picker = null;
    picking = false;
    line = nudge === "openingLocked" ? toolCopy.openingLocked : toolCopy.tapTool(nudge);
    hint(nudge === "openingLocked" ? null : nudge);
    refresh();
    cellButton(index)?.focus({ preventScroll: true });
    if (nudge !== "openingLocked" && !reducedMotion()) {
      toolButton(nudge)?.animate(
        [{ transform: "translateY(0)" }, { transform: "translateY(-8px)", offset: 0.3 }, { transform: "translateY(0)", offset: 0.6 }, { transform: "translateY(-3px)", offset: 0.8 }, { transform: "translateY(0)" }],
        { duration: 480, easing: "ease-out" },
      );
    }
  }

  /** The tool a wrong-tool hint points at: the one the cell needs, else the board's suggestion when that is a tool. */
  function rightTool(why: Exclude<Hint, "noTool" | "locked" | "openingLocked">, progress: Progress, day: number): Tool | null {
    if (why === "needHole") return "trowel";
    if (why === "needSeed") return "seed";
    const { glow } = suggestion(progress, day);
    return glow === "trowel" || glow === "seed" || glow === "can" ? glow : null;
  }

  /** The status line for a change (natural-play Appendix A.1). */
  function resultLine(outcome: Exclude<ToolOutcome, { hint: unknown }>, progress: Progress, day: number): string | null {
    switch (outcome) {
      case "dug": return toolCopy.dug;
      case "filled": return toolCopy.filled;
      case "sown": return toolCopy.sown;
      case "planted": return toolCopy.watered;
      case "watered": return waterableCells(progress.garden, day, gardenRain(progress, day)).length === 0 ? toolCopy.wateredAll : toolCopy.watered;
      default: return null;
    }
  }

  /** The held tool (or none, on a ripe plant) applied to `index` through `useTool`: one save per change, none for a hint. */
  function applyTool(index: number): void {
    const progress = deps.current();
    const day = deps.day();
    const tool = held;
    const plot = plotAt(progress.garden, index);
    const picked = plot?.seed ?? null;
    const plantArtSrc = plot?.stage === "growing" && plot.seed !== null ? plantSprite(plot.seed, plot.growth) ?? undefined : undefined;
    const before = balance(progress);
    const outcome = useTool(progress, tool, index, day, fresh);
    picking = false;
    picker = null;
    selectedFront = null;
    if (typeof outcome === "object") {
      if (outcome.hint === "noTool") {
        select(index);
        return;
      }
      selected = null;
      fresh = null;
      line = hintLine(outcome.hint);
      if (outcome.hint !== "locked" && outcome.hint !== "openingLocked") hint(rightTool(outcome.hint, progress, day));
      refresh();
      cellButton(index)?.focus({ preventScroll: true });
      animate(index, "shake");
      return;
    }
    selected = null;
    if (outcome === "lifted") {
      selected = index;
      moving = index;
      line = null;
      refresh();
      actions.querySelector<HTMLButtonElement>("[data-move-cancel]")?.focus({ preventScroll: true });
      animate(index, "bounce");
      return;
    }
    fresh = outcome === "dug" ? index : null;
    if (outcome === "puddle") {
      puddle(index);
      return;
    }
    if (outcome === "plantedOpening") {
      line = openingLine(progress.garden, false);
      deps.complete("plant", ""); // persists, re-renders, focuses the title
      animate(index, "water");
      return;
    }
    const gained = balance(progress) - before;
    // The first harvest gives a 大根 packet (once, by its grant ID); a later harvest finds the grant already recorded.
    const first = outcome === "harvested" ? grant(progress, "quest:first-harvest", day) : null;
    let done = outcome === "harvested" && picked !== null
      ? harvestLine(picked) + (gained > 0 ? ` ${gainHtml(gained)}` : "") + (first ? ` ${grantCardHtml(first)}` : "")
      : resultLine(outcome, progress, day);
    if (outcome === "sown" && tool?.tool === "seed" && seedCount(progress, tool.seed) === 0) {
      held = null;
      done = toolCopy.ranOut(catalog[tool.seed].name);
    }
    deps.persist();
    if (adoptedElsewhere(progress)) return;
    line = done;
    if (outcome === "harvested" && index === progress.garden.openingCell) deps.render(); // the scene's crop was this plant
    else refresh();
    cellButton(index)?.focus({ preventScroll: true });
    if (outcome === "dug") animate(index, "dig");
    else if (outcome === "filled") animate(index, "fill");
    else if (outcome === "sown") animate(index, "sow", tool?.tool === "seed" ? catalog[tool.seed].art : undefined);
    else if (outcome === "planted" || outcome === "watered") animate(index, "water");
    else if (outcome === "harvested") animate(index, "harvest", plantArtSrc);
    else animate(index, "bounce");
  }

  /** Garden buttons: Mugi's packets, cells, board actions, the seed picker, and the sprout scene's answers. */
  function handle(action: string, button: HTMLButtonElement): boolean {
    const progress = deps.current();
    const { seed, cell, board, pick, tool } = button.dataset;
    if (seed !== undefined) {
      if ((seed !== "flower" && seed !== "komatsuna") || !choosePacket(progress, seed, deps.day())) return false;
      deps.persist();
      line = boardCopy.pocket;
      selectedDay = deps.day();
      deps.render();
      deps.focusTitle();
      return true;
    }
    if (progress.garden.opening === "choose") return false;
    // The action row changes height with the mode, so the next button can land under the finger of a double tap: the
    // もちもの and 納屋 buttons wait out the same quiet period as the board's own buttons (step 22).
    const guarded = board !== undefined || pick !== undefined || tool !== undefined ||
      ["data-board-close", "data-sprinkler", "data-move-cancel", "data-inventory", "data-shop", "data-deco-pick", "data-deco-close", "data-place-cancel",
        "data-front-select", "data-decorate-any", "data-place-front"].some((a) => button.hasAttribute(a));
    if (guarded && !guard.allow()) return true;
    if (button.hasAttribute("data-inventory")) {
      deps.openInventory(button);
      return true;
    }
    if (button.hasAttribute("data-shop")) {
      if (shopOpen(progress.garden)) deps.openShop(button);
      return true;
    }
    if (cell !== undefined) {
      tapCell(Number(cell));
      return true;
    }
    if (tool === "trowel" || tool === "seed" || tool === "can") {
      tapTool(tool);
      return true;
    }
    if (button.hasAttribute("data-sprinkler")) {
      sprinkle();
      return true;
    }
    if (button.hasAttribute("data-move-cancel")) {
      cancelMove();
      return true;
    }
    if (button.hasAttribute("data-place-front")) {
      if (placing !== null) putDecoration({ front: button.dataset.placeFront as FrontSpot }, placing, false);
      return true;
    }
    if (button.hasAttribute("data-place-cancel")) {
      cancelPlacing();
      return true;
    }
    if (button.hasAttribute("data-deco-close")) {
      closeDecorations();
      return true;
    }
    if (button.hasAttribute("data-deco-pick")) {
      pickDecoration(button.dataset.decoPick as DecorationId);
      return true;
    }
    if (button.hasAttribute("data-decorate-any")) {
      openDecorations("any");
      return true;
    }
    if (button.hasAttribute("data-front-select")) {
      selectFront(button.dataset.frontSelect as FrontSpot);
      return true;
    }
    if (board === "decorate") {
      openDecorations("cell");
      return true;
    }
    if (board === "shift" || board === "stow") {
      if (selectedDecoration(progress) !== undefined) (board === "shift" ? pickUpDecoration : putAway)();
      return true;
    }
    if (board !== undefined) return true;
    if (pick !== undefined) {
      pickSeed(pick);
      return true;
    }
    if (button.hasAttribute("data-board-close")) {
      closePicker();
      return true;
    }
    if (progress.garden.opening !== "sprout" || !(scenes.sprout.actions as readonly string[]).includes(action)) return false;
    if (action !== scenes.sprout.answer) {
      sceneWater();
    } else if (deliver(progress, deps.day())) {
      const thanks = grant(progress, "quest:sprout", deps.day());
      line = boardCopy.delivered + (thanks ? ` ${grantCardHtml(thanks)}` : "");
      deps.complete("sprout", "");
    }
    return true;
  }

  actions.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && moving !== null) {
      event.preventDefault();
      cancelMove();
    } else if (event.key === "Escape" && placing !== null) {
      event.preventDefault();
      cancelPlacing();
    } else if (event.key === "Escape" && picker !== null) {
      event.preventDefault();
      closeDecorations();
    } else if (event.key === "Escape" && picking) {
      event.preventDefault();
      closePicker();
    } else if (event.key === "Escape" && held !== null) {
      event.preventDefault();
      const tool = held.tool;
      held = null;
      line = null;
      refresh();
      toolButton(tool)?.focus({ preventScroll: true });
    }
  });
  return {
    render, handle, refresh, leave() { letter = null; moving = null; picking = false; putToolDown(); endDecorating(); deps.setSpots(null); },
    adopted: putToolDown,
    pickFront(spot) { if (placing !== null && !deps.current().placements.front[spot]) putDecoration({ front: spot }); },
    noteGrowth(day, cells) { if (cells.length > 0) grown = { day, cells }; },
  };
}
