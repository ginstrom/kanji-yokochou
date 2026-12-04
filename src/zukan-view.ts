import "./zukan.css";
import cornerArt from "./assets/sprites/rank_s_corner.png";
import rodReelArt from "./assets/sprites/rod_reel.png";
import { catalog } from "./catalog";
import type { Kanji10 } from "./curriculum";
import { wallCellName, wallCells, wallCopy } from "./kanji-wall";
import type { WallCell } from "./kanji-wall";
import { plainText } from "./minigames/mask";
import type { Progress } from "./progress";
import { boardCells, creatures, fish, fishHint, riverKanji, riverOpen, rodNeeded, sizeStamps, spotNames } from "./river";
import type { CreatureCell, CreatureId, FishCell, FishId } from "./river";
import { ruby } from "./scenes";
import { createTapGuard } from "./tap-guard";

// 川の ずかん (river fishing step 09, design §4.5, contract C10): a full-screen sheet laid out like the 字の 壁. One space
// for every fish and creature, then the 「川で 見た 字」 row. Hints, spots, stamps and the rod line come from `river.ts`
// (already checked against the 10級 kanji); this file adds none. It reads `Progress` and never writes the save.

/** Appendix A copy. Ruby HTML. */
export const zukanCopy = {
  title: `${ruby("川", "かわ")}の ずかん`,
  back: `‹ ${ruby("川", "かわ")}へ`,
  counts: (n: number, m: number, k: number, l: number): string =>
    `つれた ${ruby("魚", "さかな")} ${n}/${m} ・ ${ruby("見", "み")}つけた ${ruby("生", "い")}きもの ${k}/${l}`,
  fish: `つれた ${ruby("魚", "さかな")}`,
  creatures: `${ruby("見", "み")}つけた ${ruby("生", "い")}きもの`,
  kanji: `${ruby("川", "かわ")}で ${ruby("見", "み")}た ${ruby("字", "じ")}`,
  lockedTap: wallCopy.lockedTap,
} as const;

const rodName = plainText(catalog["rod-reel"].name);

/** 「{name} ・ {spot} ・ {n}ひき つったよ」, 「{spot}に いるよ。」 or that with 「リールの つりざおが いるよ。」. Ruby HTML. */
export function fishTapLine(p: Progress, id: FishId): string {
  const { spot, name } = fish[id];
  const cell = boardCells(p).fish.find((c) => c.id === id)!;
  if (cell.state === "caught") return `${name} ・ ${spotNames[spot]} ・ ${cell.count}ひき つったよ`;
  return cell.state === "needs-rod" ? `${fishHint(spot)}${rodNeeded}` : fishHint(spot);
}

/** 「{name} ・ {hint}」 once found, else the hint alone. Ruby HTML. */
export function creatureTapLine(p: Progress, id: CreatureId): string {
  const { name, hint } = creatures[id];
  return p.fishing.seen[id] !== undefined ? `${name} ・ ${hint}` : hint;
}

/** The accessible name: 「メダカ、中」, 「まだ、草の 中」 or 「まだ、リールの つりざお」. Bare kanji. */
export function fishCellName(cell: FishCell): string {
  if (cell.state === "caught") return `${fish[cell.id].name}、${plainText(sizeStamps[cell.best ?? 0])}`;
  return cell.state === "needs-rod" ? `まだ、${rodName}` : `まだ、${plainText(spotNames[cell.spot])}`;
}

function fishCellHtml(cell: FishCell): string {
  const { name, art } = fish[cell.id];
  const caught = cell.state === "caught";
  const rod = cell.state === "needs-rod" ? `<img class="zukan-rod" src="${rodReelArt}" width="16" height="16" alt="">` : "";
  const stamp = caught ? `<span class="zukan-stamp" aria-hidden="true">${sizeStamps[cell.best ?? 0]}</span>` : "";
  return `<li><button type="button" class="zukan-cell" data-zukan-fish="${cell.id}" data-state="${cell.state}" aria-label="${fishCellName(cell)}">`
    + `<img class="zukan-art" src="${art}" alt="" aria-hidden="true">${rod}${stamp}`
    + `<span class="zukan-name" aria-hidden="true">${caught ? name : "？"}</span></button></li>`;
}

function creatureCellHtml(cell: CreatureCell): string {
  const { name, art } = creatures[cell.id];
  const body = cell.found
    ? `<img class="zukan-art" src="${art}" alt="" aria-hidden="true"><span class="zukan-name" aria-hidden="true">${name}</span>`
    : `<span class="zukan-name zukan-unknown" aria-hidden="true">？</span>`;
  return `<li><button type="button" class="zukan-cell" data-zukan-creature="${cell.id}" data-state="${cell.found ? "found" : "empty"}" `
    + `aria-label="${cell.found ? name : "まだ"}">${body}</button></li>`;
}

function kanjiCellHtml(cell: WallCell): string {
  const rank = cell.state === "D" || cell.state === "C" || cell.state === "B" || cell.state === "A" || cell.state === "S";
  return `<li><button type="button" class="wall-cell" data-zukan-kanji="${cell.kanji}" data-state="${cell.state}"${rank ? ` data-rank="${cell.state}"` : ""}`
    + `${cell.playable ? "" : ' aria-disabled="true"'} aria-label="${wallCellName(cell)}"><span class="wall-glyph">${cell.kanji}</span>`
    + `${rank ? `<span class="wall-letter" aria-hidden="true">${cell.state}</span>` : ""}`
    + `${cell.state === "S" ? `<img class="wall-corner" src="${cornerArt}" alt="" aria-hidden="true">` : ""}</button></li>`;
}

/** The dialog's inner HTML. `status` is ruby HTML (the last tap's line) or null. */
export function zukanHtml(p: Progress, status: string | null, playable: (kanji: Kanji10) => boolean): string {
  const board = boardCells(p);
  const row = wallCells(p, "shuji", playable);
  const kanji = riverKanji.map((k) => row.find((c) => c.kanji === k)!);
  return `<div class="zukan-body">
    <header class="zukan-header">
      <button type="button" class="quiet-button zukan-back" data-zukan-close>${zukanCopy.back}</button>
      <h2 id="zukan-title" tabindex="-1">${zukanCopy.title}</h2>
    </header>
    <p id="zukan-counts" class="zukan-counts">${zukanCopy.counts(board.caught, board.fishTotal, board.found, board.creatureTotal)}</p>
    <section aria-labelledby="zukan-fish-title"><h3 id="zukan-fish-title">${zukanCopy.fish}</h3>
      <ul class="zukan-grid">${board.fish.map(fishCellHtml).join("")}</ul></section>
    <section aria-labelledby="zukan-creatures-title"><h3 id="zukan-creatures-title">${zukanCopy.creatures}</h3>
      <ul class="zukan-grid">${board.creatures.map(creatureCellHtml).join("")}</ul></section>
    <section aria-labelledby="zukan-kanji-title"><h3 id="zukan-kanji-title">${zukanCopy.kanji}</h3>
      <ul class="zukan-row">${kanji.map(kanjiCellHtml).join("")}</ul></section>
  </div>
  <p id="zukan-status" class="zukan-status" role="status">${status ?? ""}</p>`;
}

export interface ZukanDeps {
  current: () => Progress; day: () => number;
  /** The same predicate the 字の 壁 uses. */
  playable: (kanji: Kanji10) => boolean;
  /** follow({ brush: { focus: kanji } }) and close the sheet. */
  open: (kanji: Kanji10) => void;
  /** Focus target on close. */
  opener: () => HTMLElement | null;
}

export interface ZukanView { open(): void; refresh(): void; close(): void; isOpen(): boolean }

export function mountZukan(dialog: HTMLDialogElement, deps: ZukanDeps): ZukanView {
  let status: string | null = null;
  /** True while a kanji tap is taking the player to the desk: the close then leaves focus to the desk. */
  let leaving = false;
  const guard = createTapGuard(() => performance.now());

  /** A selector for the focused control, to find it again after a redraw. */
  function focusedSelector(): string | null {
    const active = dialog.querySelector<HTMLElement>(":focus");
    if (!active) return null;
    const name = active.getAttributeNames().find((n) => n.startsWith("data-zukan-"));
    if (!name) return active.id ? `#${active.id}` : null;
    const value = active.getAttribute(name) ?? "";
    return value === "" ? `[${name}]` : `[${name}="${value}"]`;
  }

  function draw(focus: string | null): void {
    dialog.innerHTML = zukanHtml(deps.current(), status, deps.playable);
    if (focus === null) return;
    (dialog.querySelector<HTMLElement>(focus) ?? dialog.querySelector<HTMLElement>("#zukan-title"))?.focus({ preventScroll: true });
  }

  dialog.addEventListener("click", (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>("button");
    if (!button || !dialog.contains(button) || !guard.allow()) return;
    const { zukanFish, zukanCreature, zukanKanji } = button.dataset;
    const p = deps.current();
    if (button.hasAttribute("data-zukan-close")) {
      dialog.close();
    } else if (zukanFish !== undefined) {
      status = fishTapLine(p, zukanFish as FishId);
      draw(`[data-zukan-fish="${zukanFish}"]`);
    } else if (zukanCreature !== undefined) {
      status = creatureTapLine(p, zukanCreature as CreatureId);
      draw(`[data-zukan-creature="${zukanCreature}"]`);
    } else if (zukanKanji !== undefined) {
      const kanji = zukanKanji as Kanji10;
      if (deps.playable(kanji)) {
        leaving = true;
        deps.open(kanji);
        if (dialog.open) leaving = false;
      } else {
        status = zukanCopy.lockedTap;
        draw(`[data-zukan-kanji="${zukanKanji}"]`);
      }
    }
  });
  dialog.addEventListener("close", () => {
    status = null;
    dialog.innerHTML = ""; // nothing stays in the page while closed
    if (leaving) { leaving = false; return; }
    setTimeout(() => deps.opener()?.focus({ preventScroll: true }));
  });

  return {
    open() {
      if (dialog.open || !riverOpen(deps.current())) return;
      status = null;
      draw(null);
      dialog.showModal();
      dialog.querySelector<HTMLElement>("#zukan-title")!.focus({ preventScroll: true });
    },
    refresh() {
      if (!dialog.open) return;
      if (!riverOpen(deps.current())) { dialog.close(); return; }
      status = null;
      draw(focusedSelector() ?? "#zukan-title");
    },
    close() { if (dialog.open) dialog.close(); },
    isOpen: () => dialog.open,
  };
}
