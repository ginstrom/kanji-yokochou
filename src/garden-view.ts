import soilTile from "./assets/sprites/plot_soil.png";
import holeTile from "./assets/sprites/plot_hole.png";
import seededTile from "./assets/sprites/plot_seeded.png";
import coveredTile from "./assets/sprites/plot_covered.png";
import waterBadge from "./assets/sprites/badge_water.png";
import digFrameA from "./assets/sprites/pup_dig__a.png";
import digFrameB from "./assets/sprites/pup_dig__b.png";
import { choiceButtons } from "./choice-buttons";
import { greetingCard } from "./dialogue";
import { pupName } from "./pup-name";
import { catalog, frontSpots } from "./catalog";
import type { DecorationId, FrontSpot } from "./catalog";
import { doorstepCells, gardenRain, gridCells, move, moveTargets, openingPlot, plotAt, shopOpen, waterAll, waterableCells } from "./garden";
import { balancePop, gainHtml } from "./balance-view";
import { balance, grant, owns, place, placedAt, spotOf, takeBackPayNote, unplace, unplacedDecorations } from "./rewards";
import type { Spot } from "./rewards";
import { grantCardHtml, letterHtml } from "./grant-view";
import { inventoryCopy } from "./inventory-view";
import { shopCopy } from "./shop-view";
import { plantSprite } from "./plant-art";
import type { Garden, Plot, Seed } from "./garden";
import {
  act, canDecorate, cellButtons, cellDecoration, cellLocked, cellName, cellStatus, choosePacket, decorationCopy, decorationName, decorationTargets, deliver,
  frontName, fullBoardLine, growthLine, harvestLine, moveButton, moveCopy, moveName, moveState, needsWater, pickerSeeds, stageLabel,
} from "./plot-board";
import type { BoardAction, Outcome } from "./plot-board";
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
}

export const puddleMessage = `あっ、${ruby("水", "みず")}たまり！ メモの お${ruby("休", "やす")}みを ${ruby("確", "たし")}かめよう。`;
export const gardenTitle = `むぎの ${ruby("畑", "はたけ")}`;
const firstGardenTitle = `${ruby("初", "はじ")}めての ${ruby("畑", "はたけ")}`;
const seedLabels = { flower: ruby("花", "はな"), komatsuna: ruby("小松菜", "こまつな") };

// Design §A.3 (provisional).
export const boardCopy = {
  pocket: `もう ${ruby("一", "ひと")}つの ${ruby("袋", "ふくろ")}は ポケットに ${ruby("入", "い")}れたよ。`,
  pickSpot: `どこに ${ruby("植", "う")}える？`,
  lock: `まずは ${ruby("一", "ひと")}つ ${ruby("植", "う")}えてみよう`,
  sown: `${ruby("種", "たね")}を まいたよ。`,
  float: `${ruby("種", "たね")}が ${ruby("浮", "う")}いてきた！ むぎが ${ruby("土", "つち")}を ${ruby("寄", "よ")}せてくれたよ。`,
  noSeeds: inventoryCopy.noSeeds,
  delivered: `むぎに ${ruby("苗", "なえ")}を ${ruby("一", "ひと")}つ ${ruby("届", "とど")}けたよ。${ruby("残", "のこ")}りは きみの ${ruby("畑", "はたけ")}で ${ruby("育", "そだ")}てようね。`,
  quit: "やめる",
  // Step 22, design §A.4 (provisional).
  sprinkler: `スプリンクラーで <span class="keep">${ruby("全部", "ぜんぶ")} ${ruby("水", "みず")}やり</span>`,
  sprinkled: (n: number): string => `${n}つの ${ruby("畑", "はたけ")}に ${ruby("水", "みず")}を あげたよ。`,
};

type OpeningPacket = keyof typeof packets;
const openingPacket = (garden: Garden): OpeningPacket => (garden.openingSeed === "flower" ? "flower" : "komatsuna");
const tiles = { hole: holeTile, seeded: seededTile, covered: coveredTile, growing: coveredTile };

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

const plainText = (html: string): string => html.replace(/<rt[^>]*>.*?<\/rt>/g, "").replace(/<[^>]+>/g, "");
const reducedMotion = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function mountGarden(actions: HTMLElement, deps: GardenViewDeps): GardenView {
  let soilSwipe: { pointer: number; x: number; y: number } | undefined;
  /** In memory only (design §4.4): the selected cell, the day it was chosen, the latest action line and the open picker. */
  let selected: number | null = null;
  let selectedDay: number | null = null;
  let line: string | null = null;
  const coin = balancePop();
  /** Mugi's back-pay letter (step 20), in memory: the save's flag is cleared the moment it is first drawn. */
  let letter: string | null = null;
  /** True after a draw took the letter's flag from the save: the draw's caller persists it once. */
  let flagTaken = false;
  let picking = false;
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
        return stage === "seeded" || stage === "covered" ? scenes.plant.title : boardCopy.pickSpot;
      }
      case "sprout": return scenes.sprout.title;
      default: return firstGardenTitle;
    }
  }

  function cell(progress: Progress, index: number, day: number, rain: boolean): string {
    const { garden } = progress;
    const plot = plotAt(garden, index);
    const locked = cellLocked(garden, index);
    const wet = garden.opening === "sprout" && index === garden.openingCell && progress.attempts.sprout?.retried === true;
    const watered = plot?.stage === "growing" && plot.wateredOn === day;
    const decoration = cellDecoration(progress, index);
    const target = (moving !== null && moveTargets(progress).includes(index)) || (placing !== null && decorationTargets(progress).cells.includes(index));
    const label = decoration !== undefined ? plainText(decorationName(progress, index)) + (target ? moveCopy.target : "")
      : moving !== null ? moveName(progress, index, day, rain)
      : placing !== null ? cellName(garden, index, day, rain) + (target ? moveCopy.target : "")
      : cellName(garden, index, day, rain);
    const attributes = [
      `data-cell="${index}"`, `data-stage="${plot?.stage ?? (decoration !== undefined ? "decoration" : "empty")}"`, `aria-pressed="${index === selected}"`,
      `aria-label="${label}"`, decoration !== undefined ? `data-decoration="${decoration}"` : "",
      locked || ((moving !== null || placing !== null) && !target) ? 'aria-disabled="true"' : "", target ? "data-move-target" : "",
      doorstepCells.includes(index) ? "data-doorstep" : "", watered ? "data-watered" : "", wet ? "data-wet" : "",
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
    if (selectedFront !== null) {
      return `<div class="choices board-actions">${[["shift", decorationCopy.move], ["stow", decorationCopy.putAway]].map(([action, label]) =>
        `<button type="button" data-board="${action}">${label}</button>`).join("")}</div>`;
    }
    if (selected === null) return "";
    if (moving !== null) {
      return `<div class="choices board-actions"><button type="button" data-move-cancel>${moveCopy.quit}</button></div>`;
    }
    if (picking) {
      const seeds = pickerSeeds(progress);
      const shop = shopOpen(progress.garden) ? `<br>${shopCopy.pickerLine}` : "";
      const list = seeds.length === 0 ? `<p class="picker-empty">${boardCopy.noSeeds}${shop}</p>`
        : seeds.map((seed) => `<button type="button" class="seed-pick" data-pick="${seed.id}">
          <img src="${seed.art}" width="32" height="32" alt=""><span>${seed.name} ×${seed.count}</span></button>`).join("");
      return `<div class="seed-sheet" role="group" aria-label="種を まく">${list}
        <button type="button" class="quiet-button" data-board-close>${boardCopy.quit}</button></div>`;
    }
    const trowel = moveButton(progress, selected);
    const buttons = [...cellButtons(progress, selected, day), ...(trowel ? [trowel] : [])];
    return `<div class="choices board-actions">${buttons.map(({ action, label, disabled }) =>
      `<button type="button" data-board="${action}" ${disabled ? "disabled" : ""}>${label}</button>`).join("")}</div>`;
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

  /** The garden as a string, or, for the board, the parts around the status line (which `refresh` keeps in place). */
  function parts(): string | { top: string; status: string; bottom: string } {
    const progress = deps.current();
    const { garden } = progress;
    const day = deps.day();

    if (garden.opening === "choose") {
      selected = null;
      moving = null;
      line = null;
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
    // While planting, the opening cell is the only one that can act: keep it selected (also after a reload).
    if (garden.opening === "planting" && garden.openingCell !== null) selected = garden.openingCell;
    if (selected !== null && cellLocked(garden, selected)) selected = null;
    // Move mode ends when its plant can no longer move (another tab's save was adopted, the trowel or the plant is gone).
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
    const status = placing !== null ? (spotOf(progress, placing) === null ? decorationCopy.promptNew : decorationCopy.prompt)
      : moving !== null ? moveCopy.prompt
      : line ?? (selectedFront !== null && front[selectedFront] !== undefined
        ? `${frontName(selectedFront)}：${catalog[front[selectedFront]!].name}` : selected !== null
      ? (cellDecoration(progress, selected) !== undefined ? decorationName(progress, selected) : cellStatus(garden, selected, day, rain))
        + (full === null ? "" : ` ${full}`) : openingLine(garden, puddle));
    const hint = garden.opening === "planting" && garden.openingCell === null ? " hint-doorstep" : "";
    // In placement mode the button stays (disabled) so the board does not shift under a double tap (step 23).
    const sprinkler = moving === null && owns(progress, "sprinkler") && waterableCells(garden, day, rain).length > 0
      ? `<button type="button" class="quiet-button sprinkler-button" data-sprinkler ${placing !== null ? "disabled" : ""}>
        <img src="${catalog.sprinkler.art}" width="32" height="32" alt=""><span>${boardCopy.sprinkler}</span></button>` : "";
    const top = `${letter ?? ""}${garden.opening === "sprout" ? choiceButtons(scenes.sprout.actions) : ""}${sprinkler}
    <div class="board${hint}"${moving !== null || placing !== null ? " data-moving" : ""} role="group" aria-label="${garden.opening === "planting" ? "どこに 植える？" : "畑"}">
      ${Array.from({ length: gridCells }, (_, index) => cell(progress, index, day, rain)).join("")}
    </div>`;
    const shown = shopOpen(garden);
    const coins = shown || progress.wallet.earned > 0 ? coin.html(balance(progress)) : "";
    const decorate = placing === null && picker === null && canDecorate(progress)
      ? `<button type="button" class="quiet-button inventory-button decorate-button" data-decorate-any>${decorationCopy.place}</button>` : "";
    const inventory = shown || coins
      ? `<div class="garden-tools">${shown ? `<button type="button" class="quiet-button inventory-button" data-inventory>${inventoryCopy.title}</button>`
        + `<button type="button" class="quiet-button inventory-button shop-button" data-shop>${shopCopy.title}</button>` : ""}${decorate}${coins}</div>` : "";
    const standing = frontSpots.filter((spot) => front[spot] !== undefined);
    const frontRow = standing.length === 0 ? "" : `<div class="front-row" role="group" aria-label="${plainText(decorationCopy.frontLabel)}">${standing.map((spot) =>
      `<button type="button" class="front-item" data-front-select="${spot}" aria-pressed="${spot === selectedFront}"
        aria-label="${plainText(frontName(spot))}：${plainText(catalog[front[spot]!].name)}">
        <img src="${catalog[front[spot]!].art}" width="24" height="32" alt=""><span class="front-item-text"><small>${frontName(spot)}</small>${catalog[front[spot]!].name}</span></button>`).join("")}</div>`;
    const bottom = `${frontRow}${actionRow(progress, day)}${inventory}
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

  /** After an action, focus the next sensible step: the first enabled action, else the cell itself. */
  function focusNext(): void {
    const next = actions.querySelector<HTMLButtonElement>(".board-actions button:not(:disabled), .seed-sheet button")
      ?? (selected === null ? null : cellButton(selected));
    next?.focus({ preventScroll: true });
  }

  function setStatus(html: string): void {
    const status = actions.querySelector("#board-status");
    if (status) status.innerHTML = html;
  }

  /** Feedback animations: none at all under reduced motion; the state change is already on screen. */
  function animate(index: number, kind: "dig" | "water" | "bounce"): void {
    const target = cellButton(index);
    if (!target || reducedMotion()) return;
    if (kind === "bounce") {
      target.querySelector(".cell-art")?.animate(
        [{ transform: "scale(1)" }, { transform: "scale(1.14)", offset: 0.35 }, { transform: "scale(1)" }],
        { duration: 360, easing: "ease-out" },
      );
      return;
    }
    const overlay = document.createElement("span");
    overlay.className = kind === "dig" ? "cell-dig" : "cell-shimmer";
    overlay.setAttribute("aria-hidden", "true");
    if (kind === "dig") overlay.innerHTML = `<img src="${digFrameA}" alt=""><img src="${digFrameB}" alt="">`;
    target.append(overlay);
    const run = kind === "dig"
      ? overlay.lastElementChild!.animate([{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }, { opacity: 1 }, { opacity: 0 }],
        { duration: 480, easing: "steps(1, end)" })
      : overlay.animate([{ opacity: 0, transform: "translateY(-6px)" }, { opacity: 1, offset: 0.3 }, { opacity: 0, transform: "translateY(6px)" }],
        { duration: 520, easing: "ease-out" });
    run.finished.then(() => overlay.remove(), () => overlay.remove());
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

  /** The trowel picked the selected plant up: the board shows where it can go, and only 「やめる」 acts. */
  function pickUp(): void {
    const progress = deps.current();
    if (selected === null || moveState(progress, selected) !== "ok") return;
    moving = selected;
    picking = false;
    line = null;
    refresh();
    actions.querySelector<HTMLButtonElement>("[data-move-cancel]")?.focus({ preventScroll: true });
  }

  /** 「やめる」 (or Escape): back to the plant's own buttons, nothing changed. */
  function cancelMove(): void {
    const from = moving;
    moving = null;
    refresh();
    (actions.querySelector<HTMLButtonElement>('[data-board="move"]') ?? (from === null ? null : cellButton(from)))?.focus({ preventScroll: true });
  }

  /** A tap in move mode: an empty, undecorated cell takes the plant; anything else does nothing. */
  function putDown(to: number): void {
    const progress = deps.current();
    const from = moving;
    if (from === null || !moveTargets(progress).includes(to) || !guard.allow()) return;
    if (!move(progress, from, to)) return;
    moving = null;
    selected = to;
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
    if (!canDecorate(progress) || (kind === "cell" && (selected === null || !cellButtons(progress, selected, deps.day()).some((b) => b.action === "decorate")))) return;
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
    if (cell !== null && act(progress, cell, "water", deps.day()) === "puddle") puddle(cell);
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

  const lines: Partial<Record<Outcome, string>> = { sown: boardCopy.sown, float: boardCopy.float };

  function boardAction(action: BoardAction, seed?: Seed): void {
    const progress = deps.current();
    const day = deps.day();
    const cell = selected;
    if (cell === null) return;
    const opening = progress.garden.opening === "planting" && progress.garden.openingCell === cell;
    if (action === "sow" && seed === undefined && !opening) {
      picking = true;
      refresh();
      focusNext();
      return;
    }
    const picked = plotAt(progress.garden, cell)?.seed ?? null;
    const before = balance(progress);
    const outcome = act(progress, cell, action, day, seed);
    if (outcome === "none") {
      if (action === "sow" && seed === undefined) {
        picking = true; // the opening packet is gone: the picker says how to get seeds
        refresh();
        focusNext();
      }
      return;
    }
    if (outcome === "puddle") {
      puddle(cell);
      return;
    }
    picking = false;
    if (outcome === "plantedOpening") {
      line = openingLine(progress.garden, false);
      deps.complete("plant", ""); // persists, re-renders, focuses the title
      animate(cell, "water");
      return;
    }
    const gained = balance(progress) - before;
    // The first harvest gives the trowel (once, by its grant ID); a later harvest finds the grant already recorded.
    const first = outcome === "harvested" ? grant(progress, "quest:first-harvest", day) : null;
    const done = outcome === "harvested" && picked !== null
      ? harvestLine(picked) + (gained > 0 ? ` ${gainHtml(gained)}` : "") + (first ? ` ${grantCardHtml(first)}` : "")
      : lines[outcome] ?? null;
    deps.persist();
    if (adoptedElsewhere(progress)) return;
    line = done;
    if (outcome === "harvested" && cell === progress.garden.openingCell) deps.render(); // the scene's crop was this plant
    else refresh();
    if (outcome === "harvested") cellButton(cell)?.focus({ preventScroll: true });
    else focusNext();
    if (outcome === "dug") animate(cell, "dig");
    if (outcome === "planted" || outcome === "watered") animate(cell, "water");
  }

  function closePicker(): void {
    picking = false;
    refresh();
    actions.querySelector<HTMLButtonElement>('[data-board="sow"]')?.focus({ preventScroll: true });
  }

  /** Garden buttons: Mugi's packets, cells, board actions, the seed picker, and the sprout scene's answers. */
  function handle(action: string, button: HTMLButtonElement): boolean {
    const progress = deps.current();
    const { seed, cell, board, pick } = button.dataset;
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
    const guarded = board !== undefined || pick !== undefined ||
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
      select(Number(cell));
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
    if (board === "move") {
      if (selected !== null && moveButton(progress, selected)?.disabled === false) pickUp();
      return true;
    }
    if (board !== undefined) {
      if (cellButtons(progress, selected ?? -1, deps.day()).some((b) => b.action === board && !b.disabled)) {
        boardAction(board as BoardAction);
      }
      return true;
    }
    if (pick !== undefined) {
      boardAction("sow", pick as Seed);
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
    }
  });
  // The soil swipe: a drag of 24 px or more across the selected seeded cell covers it. The cell keeps vertical page
  // scrolling (touch-action: pan-y); 「土を かぶせる」 is its button.
  actions.addEventListener("pointerdown", (event) => {
    if (!(event.target as Element).closest('.cell[aria-pressed="true"][data-stage="seeded"]') || event.button !== 0) return;
    soilSwipe = { pointer: event.pointerId, x: event.clientX, y: event.clientY };
    actions.setPointerCapture(event.pointerId);
  });
  actions.addEventListener("pointerup", (event) => {
    if (soilSwipe?.pointer !== event.pointerId) return;
    const distance = Math.hypot(event.clientX - soilSwipe.x, event.clientY - soilSwipe.y);
    soilSwipe = undefined;
    if (distance < 24 || selected === null) return;
    if (plotAt(deps.current().garden, selected)?.stage !== "seeded") return;
    guard.arm();
    boardAction("cover");
  });
  actions.addEventListener("pointercancel", () => { soilSwipe = undefined; });
  actions.addEventListener("lostpointercapture", () => { soilSwipe = undefined; });

  return {
    render, handle, refresh, leave() { letter = null; moving = null; endDecorating(); deps.setSpots(null); },
    pickFront(spot) { if (placing !== null && !deps.current().placements.front[spot]) putDecoration({ front: spot }); },
    noteGrowth(day, cells) { if (cells.length > 0) grown = { day, cells }; },
  };
}
