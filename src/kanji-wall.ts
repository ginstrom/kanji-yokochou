import "./kanji-wall.css";
import corner from "./assets/sprites/rank_s_corner.png";
import { kanjiReading, kanji10 } from "./curriculum";
import type { Kanji10, Task } from "./curriculum";
import type { Progress } from "./progress";
import { bestRank, rankOf } from "./ranks";
import type { MinigameId, PracticeRank } from "./ranks";
import { newPerDay } from "./scheduler";
import { ruby } from "./scenes";

// 字の 壁 (step 07, design §4.2, contract C7): all 80 10級 kanji in ledger order, each locked, untried, tried or
// framed with its best 習字 rank. `wallCells` is pure; `mountWall` draws it and never writes the save.

export type WallState = "locked" | "untried" | "tried" | PracticeRank;
export interface WallCell { kanji: Kanji10; state: WallState; playable: boolean }

/** The tasks each minigame's cards use (kept here so `wallCells` needs no DOM adapter). */
const gameTasks: Record<MinigameId, readonly Task[]> = { shuji: ["order", "write"] };

export function wallCells(p: Progress, game: MinigameId, playable: (kanji: Kanji10) => boolean): WallCell[] {
  return kanji10.map((kanji) => {
    if (!playable(kanji)) return { kanji, state: "locked", playable: false };
    const progress = rankOf(p.ranks, game, kanji);
    const rank = bestRank(progress);
    const tried = gameTasks[game].some((task) => (p.srs.cards[`${kanji}:${task}`]?.lastDay ?? null) !== null)
      || p.ranks[game][kanji] !== undefined;
    return { kanji, state: rank ?? (tried ? "tried" : "untried"), playable: true };
  });
}

/** 「試した n / 80」 counts every playable cell past untried; s counts cells at S. */
export function wallCounts(cells: readonly WallCell[]): { tried: number; s: number } {
  return {
    tried: cells.filter((c) => c.state !== "locked" && c.state !== "untried").length,
    s: cells.filter((c) => c.state === "S").length,
  };
}

/** Copy: design §A.2 (revised 2026-12-03), provisional. Ruby HTML except `legend` plain items and `names`. */
export const wallCopy = {
  tab: `${ruby("字", "じ")}の ${ruby("壁", "かべ")}`,
  lockedTap: `この ${ruby("字", "じ")}の お${ruby("手本", "てほん")}は まだ ${ruby("準備中", "じゅんびちゅう")}だよ。`,
  header: (tried: number, s: number) =>
    `10${ruby("級", "きゅう")}の ${ruby("字", "じ")} ・ ${ruby("試", "ため")}した ${tried}/${kanji10.length} ・ S ${s}`,
  legend: ["まだ", ruby("練習", "れんしゅう"), "D", "C", "B", "A", "S"],
  footer: `${ruby("書", "か")}き${ruby("順", "じゅん")}：KanjiVG（CC BY-SA 3.0）`,
} as const;

/** The cell's accessible name in plain kanji (or `shown`, the reading, while the kanji is hidden). */
export function wallCellName(cell: WallCell, shown: string = cell.kanji): string {
  switch (cell.state) {
    case "locked": return `${shown}、準備中`;
    case "untried": return `${shown}、まだ`;
    case "tried": return `${shown}、練習中`;
    default: return `${shown}、ランク ${cell.state}`;
  }
}

/** The playtest line: due now, kanji introduced today over the daily limit, cards held. */
export function playtestLine(p: Progress, day: number, due: number): string {
  const introduced = p.srs.intro.day === day ? p.srs.intro.kanji.length : 0;
  return `due ${due} ・ new ${introduced}/${newPerDay} ・ cards ${Object.keys(p.srs.cards).length}`;
}

export interface WallDeps {
  current: () => Progress; day: () => number; game: MinigameId;
  playable: (kanji: Kanji10) => boolean; open: (kanji: Kanji10) => void; credits?: () => void; playtest: boolean;
  /** Playtest line: cards due now (the session's `remaining().due`). */
  remaining?: () => { due: number };
  /** PD25: the kanji of a `write` card whose answer is hidden; its cell shows the reading instead. */
  masked?: () => Kanji10 | null;
}

/** S cells that already sparkled on this page load (once per cell). */
const sparkled = new Set<Kanji10>();

export function mountWall(host: HTMLElement, deps: WallDeps): { render(): void } {
  host.classList.add("kanji-wall");
  host.innerHTML = `
    <p class="wall-header"></p>
    <ul class="wall-legend">${wallCopy.legend.map((label, index) => {
      const state = index === 0 ? "untried" : index === 1 ? "tried" : label;
      return `<li><span class="wall-swatch" data-state="${state}"${index > 1 ? ` data-rank="${label}"` : ""} aria-hidden="true"></span>${label}</li>`;
    }).join("")}</ul>
    ${deps.playtest ? '<p class="wall-playtest"></p>' : ""}
    <div class="wall-grid"></div>
    <p class="wall-status" role="status"></p>
    ${deps.credits ? `<button type="button" class="wall-footer">${wallCopy.footer} ›</button>` : ""}`;
  const header = host.querySelector<HTMLElement>(".wall-header")!;
  const grid = host.querySelector<HTMLElement>(".wall-grid")!;
  const status = host.querySelector<HTMLElement>(".wall-status")!;
  const line = host.querySelector<HTMLElement>(".wall-playtest");
  host.querySelector(".wall-footer")?.addEventListener("click", () => deps.credits?.());

  function render(): void {
    const p = deps.current();
    const cells = wallCells(p, deps.game, deps.playable);
    const { tried, s } = wallCounts(cells);
    const hidden = deps.masked?.() ?? null;
    header.innerHTML = wallCopy.header(tried, s);
    if (line) line.textContent = playtestLine(p, deps.day(), deps.remaining?.().due ?? 0);
    grid.replaceChildren(...cells.map((cell) => {
      const masked = cell.kanji === hidden;
      const shown = masked ? kanjiReading(cell.kanji) : cell.kanji;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "wall-cell";
      button.dataset.state = cell.state;
      if (cell.state === "D" || cell.state === "C" || cell.state === "B" || cell.state === "A" || cell.state === "S") {
        button.dataset.rank = cell.state;
      }
      if (!masked) button.dataset.kanji = cell.kanji;
      button.setAttribute("aria-label", wallCellName(cell, shown));
      if (!cell.playable) button.setAttribute("aria-disabled", "true");
      const glyph = document.createElement("span");
      glyph.className = masked ? "wall-glyph wall-glyph-kana" : "wall-glyph";
      glyph.textContent = shown;
      button.append(glyph);
      if (button.dataset.rank) {
        const letter = document.createElement("span");
        letter.className = "wall-letter";
        letter.setAttribute("aria-hidden", "true");
        letter.textContent = cell.state;
        button.append(letter);
      }
      if (cell.state === "S") {
        const sprite = document.createElement("img");
        sprite.className = "wall-corner";
        sprite.src = corner;
        sprite.alt = "";
        sprite.setAttribute("aria-hidden", "true");
        if (!host.hidden && !sparkled.has(cell.kanji)) {
          sparkled.add(cell.kanji);
          button.classList.add("wall-sparkle");
        }
        button.append(sprite);
      }
      button.addEventListener("click", () => {
        if (cell.playable) deps.open(cell.kanji);
        else status.innerHTML = wallCopy.lockedTap;
      });
      return button;
    }));
  }

  return { render };
}
