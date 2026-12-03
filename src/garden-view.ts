import soilTile from "./assets/sprites/plot_soil.png";
import holeTile from "./assets/sprites/plot_hole.png";
import seededTile from "./assets/sprites/plot_seeded.png";
import coveredTile from "./assets/sprites/plot_covered.png";
import waterBadge from "./assets/sprites/badge_water.png";
import digFrameA from "./assets/sprites/pup_dig__a.png";
import digFrameB from "./assets/sprites/pup_dig__b.png";
import { choiceButtons } from "./choice-buttons";
import { greetingCard } from "./dialogue";
import { catalog } from "./catalog";
import { doorstepCells, gardenRain, gridCells, move, moveTargets, openingPlot, plotAt, shopOpen, waterAll, waterableCells } from "./garden";
import { balancePop, gainHtml } from "./balance-view";
import { balance, grant, owns, takeBackPayNote } from "./rewards";
import { grantCardHtml, letterHtml } from "./grant-view";
import { inventoryCopy } from "./inventory-view";
import { shopCopy } from "./shop-view";
import { plantSprite } from "./plant-art";
import type { Garden, Plot, Seed } from "./garden";
import {
  act, cellActions, cellLocked, cellName, cellStatus, choosePacket, deliver, fullBoardLine, growthLine, harvestLine, moveButton, moveCopy, moveName,
  moveState, needsWater, pickerSeeds, stageLabel,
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
}

export const puddleMessage = "あっ、みずたまり！ メモの おやすみを たしかめよう。";
export const gardenTitle = `むぎの${ruby("畑", "はたけ")}`;
const firstGardenTitle = `${ruby("初", "はじ")}めての${ruby("畑", "はたけ")}`;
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
  sprinkler: `スプリンクラーで ${ruby("全部", "ぜんぶ")} ${ruby("水", "みず")}やり`,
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
  if (garden.opening === "planted") return `${label}の たねを うえたよ。むぎが にっこり。`;
  if (garden.opening === "sprout") return puddle ? puddleMessage : `${label}の めが でたよ。`;
  return "";
}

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
  /** Plants that grew on arrival (PD11): shown once, on the first garden render of that day. */
  let grown: { day: number; cells: readonly number[] } | null = null;
  /** Each action redraws the row under the finger: taps on actions, picks and やめる within 400 ms are ignored. */
  const guard = createTapGuard(() => performance.now());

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
    const target = moving !== null && moveTargets(progress).includes(index);
    const attributes = [
      `data-cell="${index}"`, `data-stage="${plot?.stage ?? "empty"}"`, `aria-pressed="${index === selected}"`,
      `aria-label="${moving !== null ? moveName(progress, index, day, rain) : cellName(garden, index, day, rain)}"`,
      locked || (moving !== null && !target) ? 'aria-disabled="true"' : "", target ? "data-move-target" : "",
      doorstepCells.includes(index) ? "data-doorstep" : "", watered ? "data-watered" : "", wet ? "data-wet" : "",
    ].filter(Boolean).join(" ");
    const badge = needsWater(garden, plot, day, rain) ? `<img class="cell-badge" src="${waterBadge}" width="20" height="20" alt="">` : "";
    return `<button type="button" class="cell" ${attributes}>
      <img class="cell-tile" src="${plot ? tiles[plot.stage] : soilTile}" alt="">${plot ? plantArt(plot) : ""}${badge}
      <span class="cell-label">${stageLabel(plot)}</span></button>`;
  }

  function actionRow(progress: Progress, day: number): string {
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
    const buttons = [...cellActions(progress.garden, selected, day), ...(trowel ? [trowel] : [])];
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
          ? `<p class="intro">むぎをタップして${ruby("話", "はな")}そう。</p>`
          : greetingCard(progress.street.greetingLine, false);
      }
      deps.setTitle(`むぎの${ruby("種", "たね")}`);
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
    }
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
    const status = moving !== null ? moveCopy.prompt : line ?? (selected !== null
      ? cellStatus(garden, selected, day, rain) + (full === null ? "" : ` ${full}`) : openingLine(garden, puddle));
    const hint = garden.opening === "planting" && garden.openingCell === null ? " hint-doorstep" : "";
    const sprinkler = moving === null && owns(progress, "sprinkler") && waterableCells(garden, day, rain).length > 0
      ? `<button type="button" class="quiet-button sprinkler-button" data-sprinkler>
        <img src="${catalog.sprinkler.art}" width="32" height="32" alt=""><span>${boardCopy.sprinkler}</span></button>` : "";
    const top = `${letter ?? ""}${garden.opening === "sprout" ? choiceButtons(scenes.sprout.actions) : ""}${sprinkler}
    <div class="board${hint}"${moving !== null ? " data-moving" : ""} role="group" aria-label="${garden.opening === "planting" ? "どこに 植える？" : "畑"}">
      ${Array.from({ length: gridCells }, (_, index) => cell(progress, index, day, rain)).join("")}
    </div>`;
    const shown = shopOpen(garden);
    const coins = shown || progress.wallet.earned > 0 ? coin.html(balance(progress)) : "";
    const inventory = shown || coins
      ? `<div class="garden-tools">${shown ? `<button type="button" class="quiet-button inventory-button" data-inventory>${inventoryCopy.title}</button>`
        + `<button type="button" class="quiet-button inventory-button shop-button" data-shop>${shopCopy.title}</button>` : ""}${coins}</div>` : "";
    const bottom = `${actionRow(progress, day)}${inventory}
    ${garden.opening === "planted" ? `<div class="teacher-invite">
      <p>せんせい「あら。${ruby("雨", "あめ")}の${ruby("字", "じ")}に、ほんとの${ruby("雨", "あめ")}。」</p>
      <button type="button" class="quiet-button" data-action="visit-teacher">${ruby("習字", "しゅうじ")}をのぞく</button>
    </div><p class="after-action">つぎの ひに、はたけを のぞいてみよう。</p>` : ""}`;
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
    const progress = deps.current();
    if (cellLocked(progress.garden, index)) {
      setStatus(boardCopy.lock);
      return;
    }
    if (index === selected) return;
    selected = index;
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
    line = moveCopy.moved(to);
    deps.persist();
    refresh();
    cellButton(to)?.focus({ preventScroll: true });
    animate(to, "bounce");
  }

  /** The sprinkler: one tap waters every plot that asks for water, one save. A second tap finds nothing left to water. */
  function sprinkle(): void {
    const progress = deps.current();
    const day = deps.day();
    if (moving !== null || !owns(progress, "sprinkler")) return;
    const rain = gardenRain(progress, day);
    const cells = waterableCells(progress.garden, day, rain);
    const { garden, count } = waterAll(progress.garden, day, rain);
    if (count === 0) return;
    progress.garden = garden;
    line = boardCopy.sprinkled(count);
    deps.persist();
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
    line = puddleMessage;
    deps.persist();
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
    line = outcome === "harvested" && picked !== null
      ? harvestLine(picked) + (gained > 0 ? ` ${gainHtml(gained)}` : "") + (first ? ` ${grantCardHtml(first)}` : "")
      : lines[outcome] ?? null;
    deps.persist();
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
      ["data-board-close", "data-sprinkler", "data-move-cancel", "data-inventory", "data-shop"].some((a) => button.hasAttribute(a));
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
    if (board === "move") {
      if (selected !== null && moveButton(progress, selected)?.disabled === false) pickUp();
      return true;
    }
    if (board !== undefined) {
      if (cellActions(progress.garden, selected ?? -1, deps.day()).some((b) => b.action === board && !b.disabled)) {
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
    render, handle, refresh, leave() { letter = null; moving = null; },
    noteGrowth(day, cells) { if (cells.length > 0) grown = { day, cells }; },
  };
}
