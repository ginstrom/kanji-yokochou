import "./clear-celebration.css";
import teacher from "./assets/sprites/brush_teacher.png";
import { kanjiReading } from "./curriculum";
import type { Kanji10 } from "./curriculum";
import type { AttemptResult } from "./play";
import { practiceRanks } from "./ranks";
import type { PracticeRank } from "./ranks";
import { ruby } from "./scenes";
import type { Visit } from "./visit";

// The clear celebration (step 07b, CN0-CN6): confetti, a flashing rank frame with its letter and three choices after a
// check clears a tier. View-only: it reads the `AttemptResult` and changes no scheduling, rank or save.

export const confettiCount = 24;
export const confettiMs = 1600;

export interface ClearCelebration {
  kanji: Kanji10; rank: PracticeRank;
  /** False on a write card whose answer the desk is not showing: the heading then names the letter only. */
  showKanji: boolean;
  wall: "wall" | "back";
  next: "next" | "return";
  /** True on the clear that takes the save from no cleared tier to one (natural play R11). */
  firstClear: boolean;
}

/** Copy (design §A.1, step 07b CN5), provisional. The wall and return labels are the desk's existing ones. */
export const celebrationCopy = {
  sub: `よく ${ruby("書", "か")}けたね！`,
  wall: `${ruby("字", "じ")}の ${ruby("壁", "かべ")}を ${ruby("見", "み")}る`,
  wallBack: `‹ ${ruby("壁", "かべ")}に ${ruby("戻", "もど")}る`,
  keep: `もう ${ruby("少", "すこ")}し ${ruby("練習", "れんしゅう")}`,
  next: `${ruby("次", "つぎ")}へ`,
  nextReturn: `おけいこに ${ruby("戻", "もど")}る ›`,
  /** First rank-up note (natural play Appendix A.2 R1-R4); the ladder label is bare for `aria-label`. */
  teacher: {
    lines: [
      `${ruby("先生", "せんせい")}「はじめての ランクアップ！」`,
      `${ruby("同", "おな")}じ ${ruby("字", "じ")}を また ${ruby("書", "か")}くと、${ruby("次", "つぎ")}の ランクに ${ruby("進", "すす")}めるよ。`,
      `${ruby("字", "じ")}の ${ruby("壁", "かべ")}で、${ruby("全部", "ぜんぶ")}の ${ruby("字", "じ")}の ランクが ${ruby("見", "み")}られるよ。`,
    ],
    ladderLabel: (rank: PracticeRank) => `ランク D、C、B、A、S。今は ${rank}`,
  },
} as const;

/** The heading html: 「{字} {R} クリア！」 (the kanji only when the desk already shows it). */
export function celebrationHeading(c: ClearCelebration): string {
  return `${c.showKanji ? `${ruby(c.kanji, kanjiReading(c.kanji))} ` : ""}${c.rank} クリア！`;
}

/** The panel's accessible name in bare kanji (no ruby text to read twice). */
export function celebrationLabel(c: ClearCelebration): string {
  return `${c.showKanji ? `${c.kanji} ` : ""}${c.rank} クリア！ よく 書けたね！`;
}

/** The panel for a check, or null when it cleared nothing (a capped, unscorable or no-clear check). */
export function celebration(result: AttemptResult, visit: Visit, shown: { kanji: boolean }, firstClear = false): ClearCelebration | null {
  if (result.cleared === null) return null;
  const focus = visit.source === "focus";
  return {
    kanji: visit.card.split(":")[0] as Kanji10, rank: result.cleared, showKanji: shown.kanji,
    wall: focus ? "back" : "wall", next: focus ? "return" : "next",
    firstClear,
  };
}

export interface PanelContent { label: string; heading: string; badge: string; rank: string; wall: string; next: string;
  /** The first rank-up note, or "" unless `c.firstClear`. */
  teacher: string }

/** 先生's note and the D-S ladder with `rank` lit: the first-clear block of the panel. */
export function teacherNote(rank: PracticeRank): string {
  const medals = practiceRanks
    .map((r) => `<span class="rank-medal" data-rank="${r}"${r === rank ? " data-lit" : ""}>${r}</span>`).join("");
  return `<img class="clear-teacher-art" src="${teacher}" width="32" height="32" alt="">` +
    `<div class="clear-teacher-text">${celebrationCopy.teacher.lines.map((l) => `<p>${l}</p>`).join("")}` +
    `<div class="clear-ladder" role="img" aria-label="${celebrationCopy.teacher.ladderLabel(rank)}">${medals}</div></div>`;
}

/** Everything the panel shows for `c`, or nothing at all for null: a hidden panel must not keep a kanji in the DOM. */
export function panelContent(c: ClearCelebration | null): PanelContent {
  if (!c) return { label: "", heading: "", badge: "", rank: "", wall: "", next: "", teacher: "" };
  return {
    label: celebrationLabel(c), heading: celebrationHeading(c), badge: c.rank, rank: c.rank,
    wall: c.wall === "back" ? celebrationCopy.wallBack : celebrationCopy.wall,
    next: c.next === "return" ? celebrationCopy.nextReturn : celebrationCopy.next,
    teacher: c.firstClear ? teacherNote(c.rank) : "",
  };
}

export interface ConfettiPiece { left: number; delayMs: number; durationMs: number; color: string; turn: number; drift: number }

/** Rank-frame colours (iron, bronze, silver, gold, diamond) plus paper and ink greens: never red and green only. */
const palette = ["#aab2ad", "#cf9468", "#b7c5d0", "#e3b54d", "#a4cfe2", "#f3e6c8", "#65795d", "#b37e61"];

/** The pieces of one burst: none under reduced motion. Deterministic spread, so it is testable. */
export function confettiPieces(reduced: boolean): ConfettiPiece[] {
  if (reduced) return [];
  return Array.from({ length: confettiCount }, (_, i) => ({
    left: Math.round(((i * 37 + 11) % 97) + 1),
    delayMs: (i % 6) * 40,
    durationMs: confettiMs - 100 - (i % 4) * 100,
    color: palette[i % palette.length],
    turn: 180 + (i % 5) * 90,
    drift: ((i % 7) - 3) * 14,
  }));
}

export interface CelebrationDeps {
  reduced: () => boolean;
  onWall: () => void;
  onKeep: () => void;
  onNext: () => void;
}

/** Builds the panel and confetti layer inside `host`. Every choice hides the panel first, so a second tap does nothing. */
export function mountCelebration(host: HTMLElement, deps: CelebrationDeps) {
  const root = document.createElement("div");
  root.className = "clear-panel";
  root.hidden = true;
  root.setAttribute("role", "group");
  root.innerHTML = `
    <div class="clear-head">
      <span class="clear-badge" aria-hidden="true"></span>
      <div class="clear-text">
        <h3 class="clear-heading" tabindex="-1"></h3>
        <p class="clear-sub">${celebrationCopy.sub}</p>
      </div>
    </div>
    <div class="clear-teacher" hidden></div>
    <div class="clear-choices">
      <button type="button" class="clear-wall"></button>
      <button type="button" class="clear-keep">${celebrationCopy.keep}</button>
      <button type="button" class="clear-next"></button>
    </div>`;
  host.append(root);
  const $ = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const badge = $("span.clear-badge");
  const heading = $("h3.clear-heading");
  const teacherSlot = $("div.clear-teacher");
  let layer: HTMLElement | null = null;
  let timer: number | undefined;

  function clearConfetti(): void {
    window.clearTimeout(timer);
    timer = undefined;
    layer?.remove();
    layer = null;
  }

  function burst(): void {
    clearConfetti();
    const pieces = confettiPieces(deps.reduced());
    if (pieces.length === 0) return;
    const made = document.createElement("div");
    made.className = "confetti-layer";
    made.setAttribute("aria-hidden", "true");
    let ended = 0;
    for (const piece of pieces) {
      const bit = document.createElement("i");
      bit.className = "confetti-piece";
      bit.style.cssText = `left:${piece.left}%;background:${piece.color};animation-delay:${piece.delayMs}ms;` +
        `animation-duration:${piece.durationMs}ms;--turn:${piece.turn}deg;--drift:${piece.drift}px`;
      bit.addEventListener("animationend", () => { if (++ended === pieces.length) clearConfetti(); }, { once: true });
      made.append(bit);
    }
    layer = made;
    host.append(made);
    timer = window.setTimeout(clearConfetti, confettiMs + 300);
  }

  function paint(c: ClearCelebration | null): void {
    const content = panelContent(c);
    if (content.label) root.setAttribute("aria-label", content.label); else root.removeAttribute("aria-label");
    badge.textContent = content.badge;
    if (content.rank) badge.dataset.rank = content.rank; else delete badge.dataset.rank;
    heading.innerHTML = content.heading;
    teacherSlot.innerHTML = content.teacher;
    teacherSlot.hidden = content.teacher === "";
    $("button.clear-wall").innerHTML = content.wall;
    $("button.clear-next").innerHTML = content.next;
  }

  function hide(): void {
    root.hidden = true;
    paint(null);
    clearConfetti();
    document.removeEventListener("keydown", onKey, true);
  }
  function onKey(event: KeyboardEvent): void {
    if (event.key !== "Escape") return;
    event.preventDefault();
    choose(deps.onKeep)();
  }
  const choose = (action: () => void) => () => {
    if (root.hidden) return;
    hide();
    action();
  };
  $("button.clear-wall").addEventListener("click", choose(() => deps.onWall()));
  $("button.clear-keep").addEventListener("click", choose(() => deps.onKeep()));
  $("button.clear-next").addEventListener("click", choose(() => deps.onNext()));

  return {
    show(c: ClearCelebration): void {
      paint(c);
      root.hidden = false;
      // The flash restarts for every show; under reduced motion CSS shows the badge in its final framed state.
      root.classList.remove("clear-in");
      void root.offsetWidth;
      root.classList.add("clear-in");
      burst();
      document.addEventListener("keydown", onKey, true);
      heading.focus({ preventScroll: true });
    },
    hide,
    open: () => !root.hidden,
  };
}
