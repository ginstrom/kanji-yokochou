import teacher from "./assets/sprites/brush_teacher.png";
import {
  brushScore, clearDraft, coachBrush, plane, practicePercent, practiceRanks, saveSheet,
  appendStroke, strokeCountMismatch,
} from "./brush";
import type { BrushCharacter, BrushCoaching, BrushMode, BrushProgress, Stroke } from "./brush";
import { kanjiReading } from "./curriculum";
import { writeAcceptScore } from "./trial";
import { guideFor } from "./strokes";
import type { Kanji10 } from "./curriculum";
import { attachInkInput, drawInk, paintInk } from "./ink-pad";
import type { MinigameDeps } from "./minigames/types";
import type { DeskView, Okeiko, ShujiIntro } from "./minigames/shuji";
import { balancePop } from "./balance-view";
import { chipFor, clearedLine, emptyLine, queueLine } from "./minigames/shuji";
import { writeCopy, writePrompt } from "./minigames/write-card";
import { maskTarget, plainText } from "./minigames/mask";
import { practiceWriteItem } from "./curriculum-items";
import { rankOf } from "./ranks";
import { celebrationCopy, mountCelebration } from "./clear-celebration";
import { animateValue, holdMs, rankBar } from "./rank-bar";
import type { BarChange, RankBar } from "./rank-bar";
import { ruby } from "./scenes";
import { mountWall, wallCopy } from "./kanji-wall";
import { dialogueCard, teacherCopy, teacherIntro } from "./dialogue";
import { pupName } from "./pup-name";

/** Step 02 (Q1): tracing clears D and C only. Plan copy (C15), provisional. */
export const traceCapHint = `B からは、なぞらずに ${ruby("書", "か")}いてみよう。`;

// Copy: design §A.1 and the step 05 addendum C (revised 2026-12-03), provisional; kanji carry ruby.
// The おけいこ desk (design §4.1): one card at a time, driven by the 習字 adapter's `Okeiko`. Order cards offer
// おてほん and なぞり; a `write` card (step 06) has no modes, a kana prompt and no model until peek, reveal or a
// correct check. While its answer is hidden, every desk string passes through `maskTarget` (index "Copy", exception 2).
const modelWord = `お${ruby("手本", "てほん")}`;
const write = ruby("書", "か");
const paper = ruby("紙", "かみ");
const keepWriting = `${write}き${ruby("続", "つづ")}ける`;
const showTeacher = `${ruby("先生", "せんせい")}に ${ruby("見", "み")}せる`;
const line = ruby("線", "せん");
const modes: [BrushMode, string][] = [["model", "modeModel"], ["trace", "modeTrace"]];
/** Step 07b (PF1, PF3), provisional. */
export const barCopy = {
  best: (best: number, goal: number) => `ベスト ${best} / ${goal}`,
  bestSpoken: (best: number, goal: number, rank: string) => `ベスト ${best}、${rank} ランクの 目標は ${goal}`,
  top: ruby("最高", "さいこう") + "ランク",
  locked: `なぞらずに ${ruby("書", "か")}くと ${ruby("進", "すす")}むよ`,
  /** The kept-sheet line on a write card whose answer is hidden: the sheet is not in the gallery yet. */
  keptHidden: `この ${ruby("紙", "かみ")}を ${ruby("残", "のこ")}したよ。${ruby("答", "こた")}えの あとで ${ruby("見", "み")}られるよ。`,
} as const;
const tierLabel = (rank: string) => `${rank} ランクまでの ${ruby("進", "すす")}み${ruby("具合", "ぐあい")}`;

/**
 * The desk's fixed copy, by key. The template holds only keys (`data-copy` fills an element, `data-copy-label` its
 * `aria-label`), so every string is painted through the mask. Labels are ruby HTML, shown as plain text.
 */
export const deskCopy = {
  title: ruby("習字", "しゅうじ"),
  tab: "おけいこ",
  tabWall: wallCopy.tab,
  toggleOrder: `お${ruby("手本", "てほん")}で`,
  toggleWrite: `${ruby("自分", "じぶん")}で`,
  focusWall: `‹ ${ruby("壁", "かべ")}に ${ruby("戻", "もど")}る`,
  focusQueue: `おけいこに ${ruby("戻", "もど")}る ›`,
  emptyWall: `${ruby("字", "じ")}の ${ruby("壁", "かべ")}を ${ruby("見", "み")}る`,
  ladder: `ランクの ${ruby("見方", "みかた")}`,
  legend: `D→C→B→A→S の ${ruby("順", "じゅん")}に ${ruby("上手", "じょうず")}に なるよ。`,
  capHint: traceCapHint,
  modes: `${write}き${ruby("方", "かた")}`,
  modeModel: modelWord,
  modeTrace: "なぞり",
  peek: writeCopy.peek,
  reveal: writeCopy.reveal,
  example: `${ruby("薄", "うす")}い ${ruby("点線", "てんせん")}が ${modelWord}だよ。`,
  confidence: `${ruby("薄", "うす")}い ${line}が ${modelWord}だよ。${ruby("形", "かたち")}を ${ruby("比", "くら")}べてみよう。`,
  undo: `${ruby("一", "ひと")}つ ${ruby("戻", "もど")}す`,
  clear: `${ruby("新", "あたら")}しい ${paper}`,
  save: "これで よし",
  saveLabel: `これで よし。この ${paper}を ${ruby("残", "のこ")}す`,
  next: `${ruby("次", "つぎ")}へ<span aria-hidden="true"> ›</span>`,
  rest: `ここで ひと${ruby("休", "やす")}み できるよ。`,
  resume: `${ruby("続", "つづ")}ける`,
  restLeave: `${ruby("地図", "ちず")}へ ${ruby("戻", "もど")}る`,
  emptyLeave: `${ruby("地図", "ちず")}へ`,
  gallery: `${ruby("残", "のこ")}した ${paper}`,
} as const;
type CopyKey = keyof typeof deskCopy;

/** Page 3's illustration (PD4): the five rank medals D C B A S in a row; `dialogueCard` marks it aria-hidden. */
export const introLadder = practiceRanks.map((rank) => `<span class="rank-medal" data-rank="${rank}">${rank}</span>`).join("");

/** One page of 先生's scene (natural play C7): 次へ, then はじめる (or 戻る in a replay), on the desk's own actions. */
export function introCard(page: number, replay: boolean, pupLabel: string): string {
  return dialogueCard(teacherIntro, page, {
    last: replay ? teacherCopy.back : teacherCopy.start,
    pupLabel,
    illustration: page === 2 ? introLadder : undefined,
    actions: { next: "shuji-intro-next", skip: "shuji-intro-skip" },
  });
}

/** The desk markup: structure and copy keys only, no Japanese text (so nothing escapes the mask). */
export function deskTemplate(): string {
  return `
    <div class="desk-heading">
      <h2 id="brush-title" tabindex="-1" data-copy="title"></h2>
      <div class="desk-tabs" role="group" aria-labelledby="brush-title">
        <button type="button" class="desk-tab" data-tab="okeiko" aria-pressed="true" data-copy="tab"></button>
        <button type="button" class="desk-tab" data-tab="wall" aria-pressed="false" data-copy="tabWall"></button>
      </div>
      <img class="desk-teacher" src="${teacher}" width="42" height="42" alt="">
    </div>
    <p id="okeiko-queue" class="okeiko-queue" role="status"></p>
    <section id="kanji-wall" aria-labelledby="brush-title" hidden></section>
    <section id="shuji-intro" class="shuji-intro" aria-labelledby="brush-title" hidden>
      <img class="intro-teacher" src="${teacher}" width="84" height="84" alt="">
      <div class="shuji-intro-talk"></div>
    </section>
    <section id="okeiko-card" class="okeiko-card" aria-labelledby="card-heading">
      <div class="card-header">
        <span id="card-chip" class="card-chip"></span>
        <span id="brush-character" class="card-kanji"></span>
      </div>
      <div class="card-progress">
        <span class="card-next">
          <span id="card-next-rank" class="rank-medal"></span>
          <span id="card-next-label"></span>
        </span>
        <progress id="card-meter" value="0" max="100"></progress>
        <span id="card-number" class="card-number"></span>
      </div>
      <p id="okeiko-clear" class="okeiko-clear" role="status"></p>
      <p id="cap-hint" class="cap-hint" hidden data-copy="capHint"></p>
      <details class="practice-ladder">
        <summary><span data-copy="ladder"></span></summary>
        <div class="practice-tiers">
          ${practiceRanks.map((rank) => `<div class="practice-tier" data-rank="${rank}">
            <span class="rank-medal">${rank}</span><progress value="0" max="100"></progress>
          </div>`).join("")}
        </div>
        <p class="ladder-legend" data-copy="legend"></p>
      </details>
      <div class="focus-toggle" role="group" hidden>
        <button type="button" data-task="order" aria-pressed="true" data-copy="toggleOrder"></button>
        <button type="button" data-task="write" aria-pressed="false" data-copy="toggleWrite"></button>
      </div>
      <h3 id="card-heading" class="card-heading" tabindex="-1"></h3>
      <p id="write-prompt" class="write-prompt" hidden></p>
      <div class="brush-modes" role="group" data-copy-label="modes">
        ${modes.map(([id, key]) => `<button type="button" data-mode="${id}" aria-pressed="false" data-copy="${key}"></button>`).join("")}
      </div>
      <div class="choices write-tools" hidden>
        <button type="button" id="peek-model" data-copy="peek"></button>
        <button type="button" id="reveal-answer" data-copy="reveal" hidden></button>
        <div class="write-model-slot"></div>
      </div>
      <div class="desk-work">
        <canvas class="brush-model" width="160" height="160" role="img"></canvas>
        <canvas class="brush-sheet" width="800" height="800" role="img"></canvas>
      </div>
      <p id="write-answer" class="write-answer" role="status" tabindex="-1" hidden></p>
      <div id="brush-feedback" class="brush-feedback" role="status" hidden>
        <p id="brush-correction"></p>
        <p id="brush-example" data-copy="example"></p>
        <p id="brush-confidence" hidden data-copy="confidence"></p>
        <p id="brush-count" hidden></p>
      </div>
      <div class="choices brush-controls">
        <button type="button" id="undo-stroke" data-copy="undo"></button>
        <button type="button" id="check-sheet"></button>
        <button type="button" id="clear-sheet" data-copy="clear"></button>
        <button type="button" id="save-sheet" data-copy="save" data-copy-label="saveLabel"></button>
      </div>
      <button type="button" id="okeiko-next" class="okeiko-next" data-copy="next"></button>
      <div class="focus-actions" hidden>
        <button type="button" id="focus-wall" data-copy="focusWall"></button>
        <button type="button" id="focus-queue" data-copy="focusQueue"></button>
      </div>
      <p id="brush-status" class="feedback" role="status"></p>
    </section>
    <p id="okeiko-toast" class="okeiko-toast" role="status"></p>
    <div id="okeiko-rest" class="okeiko-panel" hidden>
      <p data-copy="rest"></p>
      <div class="choices">
        <button type="button" id="okeiko-resume" data-copy="resume"></button>
        <button type="button" id="okeiko-rest-leave" data-copy="restLeave"></button>
      </div>
    </div>
    <div id="okeiko-empty" class="okeiko-panel" hidden>
      <p id="okeiko-empty-line"></p>
      <p id="okeiko-empty-ranks" hidden></p>
      <div class="choices">
        <button type="button" id="okeiko-empty-wall" data-copy="emptyWall"></button>
        <button type="button" id="okeiko-empty-leave" data-copy="emptyLeave"></button>
      </div>
    </div>
    <section id="sheet-gallery" class="sheet-gallery" aria-labelledby="sheet-gallery-title" hidden>
      <h3 id="sheet-gallery-title" data-copy="gallery"></h3>
      <div id="saved-sheets" class="saved-sheets"></div>
    </section>`;
}

/** Labels of the desk's canvases and saved sheets (bare kanji; masked like every other string). */
export const canvasLabels = {
  model: (kanji: Kanji10, hidden: boolean) => hidden ? modelWord : `${kanji}の ${modelWord}`,
  sheet: (kanji: Kanji10) => `${kanji}を ${write}く ${paper}`,
  saved: (kanji: Kanji10, id: number) => `${kanji}の ${paper} ${id}`,
};

/** 「正解！」 and the kanji with its reading after a correct check; the kanji alone after 「答えを 見る」. */
export function writeAnswer(kanji: Kanji10, correct: boolean): string {
  const word = ruby(kanji, kanjiReading(kanji));
  return correct ? `${writeCopy.correct} ${word}` : word;
}

type SavedSheet = BrushProgress["sheets"][number];

/**
 * The saved sheets the gallery may show: while a write answer is hidden, none of its kanji, since the player's own
 * ink would be a model (review round 2). They come back on reveal or a correct check.
 */
export function visibleSheets(sheets: readonly SavedSheet[], hidden: Kanji10 | null): readonly SavedSheet[] {
  return hidden ? sheets.filter((sheet) => sheet.character !== hidden) : sheets;
}

/** How long 「お手本を ちらっと 見る」 shows the model, also under reduced motion (shown and hidden instantly). */
export const peekMs = 1500;

function drawGuide(context: CanvasRenderingContext2D, character: BrushCharacter, guideColor: string): void {
  const { strokes, numbers } = guideFor(character)!;
  drawInk(context, strokes, guideColor, 10);
  context.fillStyle = "#635b51";
  context.font = "16px system-ui";
  numbers.forEach((at, index) => context.fillText(String(index + 1), at.x, at.y));
}

export function mountDesk(desk: HTMLElement, okeiko: Okeiko, intro: ShujiIntro, deps: MinigameDeps,
  playable: (kanji: Kanji10) => boolean = () => true): DeskView {
  const brushOf = () => deps.current().brush;
  desk.innerHTML = deskTemplate();

  const $ = <T extends HTMLElement>(selector: string) => desk.querySelector<T>(selector)!;
  const sheet = $<HTMLCanvasElement>(".brush-sheet");
  const ctx = sheet.getContext("2d")!;
  const model = $<HTMLCanvasElement>(".brush-model");
  const modelCtx = model.getContext("2d")!;
  modelCtx.scale(model.width / plane, model.height / plane);

  const queue = $("#okeiko-queue");
  const balance = balancePop();
  const card = $("#okeiko-card");
  const chip = $("#card-chip");
  const characterLabel = $("#brush-character");
  const nextMedal = $("#card-next-rank");
  const nextLabel = $("#card-next-label");
  const meter = $<HTMLProgressElement>("#card-meter");
  const meterNumber = $("#card-number");
  const progressRow = $(".card-progress");
  const clearLine = $("#okeiko-clear");
  const capHint = $("#cap-hint");
  const tiers = [...desk.querySelectorAll<HTMLElement>(".practice-tier")];
  const undo = $<HTMLButtonElement>("#undo-stroke");
  const check = $<HTMLButtonElement>("#check-sheet");
  const correction = $("#brush-correction");
  const example = $("#brush-example");
  const confidence = $("#brush-confidence");
  const countHint = $("#brush-count");
  const feedback = $("#brush-feedback");
  const status = $("#brush-status");
  const save = $<HTMLButtonElement>("#save-sheet");
  const clear = $<HTMLButtonElement>("#clear-sheet");
  const next = $<HTMLButtonElement>("#okeiko-next");
  const toast = $("#okeiko-toast");
  const rest = $("#okeiko-rest");
  const empty = $("#okeiko-empty");
  const emptyText = $("#okeiko-empty-line");
  const emptyRanks = $("#okeiko-empty-ranks");
  const gallery = $("#sheet-gallery");
  const galleryList = $("#saved-sheets");
  const modeButtons = desk.querySelectorAll<HTMLButtonElement>("[data-mode]");
  const modeGroup = $(".brush-modes");
  const heading = $("#card-heading");
  const prompt = $("#write-prompt");
  const writeTools = $(".write-tools");
  const peekButton = $<HTMLButtonElement>("#peek-model");
  const revealButton = $<HTMLButtonElement>("#reveal-answer");
  const answer = $("#write-answer");
  const wallHost = $("#kanji-wall");
  const tabButtons = desk.querySelectorAll<HTMLButtonElement>("[data-tab]");
  const toggle = $(".focus-toggle");
  const focusActions = $(".focus-actions");
  const introHost = $("#shuji-intro");
  const introTalk = $(".shuji-intro-talk");
  const deskTeacher = $(".desk-teacher");
  /** The replay's way back to `main.ts`, while a replay shows. */
  let replayDone: (() => void) | null = null;

  // The wall is a view, not saved state: `tab` resets to おけいこ on every page load.
  let tab: "okeiko" | "wall" = "okeiko";
  let wallToast = false;
  const wall = mountWall(wallHost, {
    current: deps.current, day: deps.day, game: "shuji", playable, playtest: deps.playtest ?? false, credits: deps.credits,
    remaining: () => okeiko.remaining(),
    masked: () => okeiko.hiddenTarget(),
    open: (kanji) => {
      reset();
      tab = "okeiko";
      okeiko.open({ focus: kanji });
      render();
      renderGallery();
      // Step 07 review 1: focus lands on the card, not on BODY (the wall cell that held it is hidden now).
      if (okeiko.screen() === "card") heading.focus({ preventScroll: true });
    },
  });

  // The clear celebration (step 07b): the choices call the same handlers as the desk's own buttons.
  const celebrate = mountCelebration(desk, {
    reduced: () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    onWall: () => goWall(),
    onKeep: () => {
      render();
      check.focus({ preventScroll: true });
    },
    onNext: () => goNext(),
  });
  // Leaving the desk (地図へ, the map pins, any other place) with the panel open leaves no panel, Escape listener or confetti.
  // Leaving mid-scene drops the page too (it is never saved): the next arrival starts at page 1.
  new MutationObserver(() => {
    if (!desk.hidden) return;
    celebrate.hide();
    intro.stop();
  }).observe(desk, { attributes: true, attributeFilter: ["hidden"] });

  let active: Stroke | null = null;
  let coaching: BrushCoaching | undefined;
  let lowConfidence = false;
  let displayedCharacter: BrushCharacter | undefined;
  let displayedCard: string | null = null;
  let onWriteCard = false;
  let peekTimer: number | undefined;

  // Masking (step 06): `maskedFor` is the write card whose answer is hidden, or null. Every string goes through
  // `put` (HTML) or `label` (aria-label), and the keyed copy is repainted whenever `maskedFor` changes.
  let maskedFor: Kanji10 | null | undefined;
  const mask = (html: string): string => maskedFor ? maskTarget(html, maskedFor) : html;
  const put = (element: HTMLElement, html: string): void => { element.innerHTML = mask(html); };
  const label = (element: Element, html: string): void => element.setAttribute("aria-label", plainText(mask(html)));

  function paintCopy(): void {
    desk.querySelectorAll<HTMLElement>("[data-copy]").forEach((element) => put(element, deskCopy[element.dataset.copy as CopyKey]));
    desk.querySelectorAll<HTMLElement>("[data-copy-label]").forEach((element) =>
      label(element, deskCopy[element.dataset.copyLabel as CopyKey]));
  }

  /** Repaints the fixed copy and the saved sheets when the card to mask changes. */
  function maskFor(target: Kanji10 | null): void {
    if (target === maskedFor) return;
    maskedFor = target;
    paintCopy();
    renderGallery();
  }

  function draw(): void {
    const brush = brushOf();
    ctx.setTransform(sheet.width / plane, 0, 0, sheet.height / plane, 0, 0);
    ctx.clearRect(0, 0, plane, plane);
    // A write card never shows the guide on the sheet: it would give the answer.
    if (!onWriteCard && (brush.mode === "trace" || lowConfidence)) drawGuide(ctx, brush.character, "#b1a696");
    drawInk(ctx, brush.draft, "#292623", 9);
    if (active) drawInk(ctx, [active], "#292623", 9);

    if (coaching) {
      const { stroke, guide } = coaching;
      if (!lowConfidence) {
        ctx.save();
        ctx.setLineDash([5, 7]);
        drawInk(ctx, [guide], "#b37e61", 3.5);
        ctx.restore();
      }

      const xs = stroke.map(({ x }) => x);
      const ys = stroke.map(({ y }) => y);
      const pad = 12;
      const left = Math.max(5, Math.min(...xs) - pad);
      const right = Math.min(plane - 5, Math.max(...xs) + pad);
      const top = Math.max(5, Math.min(...ys) - pad);
      const bottom = Math.min(plane - 5, Math.max(...ys) + pad);
      ctx.beginPath();
      ctx.roundRect(left, top, right - left, bottom - top, 10);
      ctx.strokeStyle = "#b53c31";
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }
  }

  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const frames = { request: (cb: (t: number) => void) => requestAnimationFrame(cb), cancel: (h: number) => cancelAnimationFrame(h), now: () => performance.now() };
  let barRun: { stop(): void } | null = null;
  let holdTimer: number | undefined;
  /** Cancels a running bar move and the hold before a redraw; the next draw lands on the final value. */
  function stopBar(): void {
    barRun?.stop();
    barRun = null;
    window.clearTimeout(holdTimer);
    holdTimer = undefined;
  }

  /** Draws the medal, number label and bar at `bar` (`value` is the length shown now). */
  function paintBar(bar: RankBar, value: number, locked: boolean, shownBest = bar.best): void {
    const shown = bar.target ?? "S";
    nextMedal.textContent = shown;
    nextMedal.dataset.rank = shown;
    put(nextLabel, bar.target ? `${ruby("次", "つぎ")}は ${bar.target}` : "");
    nextMedal.setAttribute("aria-hidden", String(!!bar.target));
    meter.value = value;
    label(meter, tierLabel(shown));
    progressRow.dataset.locked = String(locked && !!bar.target);
    let spoken: string;
    if (!bar.target) {
      put(meterNumber, barCopy.top);
      spoken = plainText(barCopy.top);
    } else if (locked) {
      put(meterNumber, barCopy.locked);
      spoken = plainText(barCopy.locked);
    } else {
      put(meterNumber, barCopy.best(shownBest, bar.goal!));
      spoken = barCopy.bestSpoken(shownBest, bar.goal!, bar.target);
    }
    meter.setAttribute("aria-valuetext", plainText(mask(spoken)));
  }

  function renderRank(kanji: Kanji10, change: BarChange | null = null): void {
    stopBar();
    const progress = rankOf(deps.current().ranks, "shuji", kanji);
    const bar = rankBar(progress);
    const locked = okeiko.capHint();
    const settle = () => { paintBar(bar, bar.percent, locked); };
    settle();
    tiers.forEach((tier, index) => {
      const completed = index < progress.cleared;
      tier.dataset.status = completed ? "cleared" : index === progress.cleared ? "target" : "upcoming";
      const tierBar = tier.querySelector("progress")!;
      tierBar.value = completed ? 100 : index === progress.cleared ? bar.percent : 0;
      label(tierBar, tierLabel(practiceRanks[index]));
    });
    // After a fresh check the bar moves from its old length to the new (PF2); any other render draws it still.
    if (!change || change.kind === "same" || reduced()) return;
    paintBar(change.from, change.from.percent, false, change.to.best);
    barRun = animateValue(frames, {
      from: change.from.percent, to: change.to.percent, reduced: false, set: (value) => { meter.value = value; },
      done: () => {
        barRun = null;
        // A clear holds at full for a moment, then the row shows the next tier.
        if (change.kind === "cleared") holdTimer = window.setTimeout(settle, holdMs);
        else settle();
      },
    });
  }

  function stopPeek(): void {
    window.clearTimeout(peekTimer);
    peekTimer = undefined;
  }

  function renderCard(change: BarChange | null = null): void {
    const visit = okeiko.visit()!;
    const brush = brushOf();
    const { character } = brush;
    const kanji = visit.card.split(":")[0] as Kanji10;
    const writing = visit.card.endsWith(":write");
    const hidden = okeiko.answerHidden();
    if (!writing || !hidden) stopPeek();
    onWriteCard = writing;
    card.dataset.task = writing ? "write" : "order";
    if (character !== displayedCharacter) {
      modelCtx.clearRect(0, 0, plane, plane);
      drawInk(modelCtx, guideFor(character)!.strokes, "#292623", 10);
      displayedCharacter = character;
    }
    label(model, canvasLabels.model(kanji, writing && hidden));
    label(sheet, canvasLabels.sheet(kanji));
    put(chip, chipFor(visit.source));
    chip.dataset.source = visit.source;
    put(characterLabel, writing && hidden ? "" : ruby(kanji, kanjiReading(kanji)));
    renderRank(kanji, change);
    // The panel's heading carries the clear line while it is open (CN6); the cheer line is the other status message.
    put(clearLine, celebrate.open() ? "" : okeiko.clearLine() ?? okeiko.cheerLine() ?? "");
    capHint.hidden = !okeiko.capHint();

    const score = brush.checked ? brushScore(character, brush.draft) : null;
    const hasInk = brush.draft.length > 0;
    undo.disabled = !hasInk;
    clear.disabled = !hasInk;
    save.disabled = !hasInk;
    check.disabled = !hasInk;
    put(check, brush.checked ? keepWriting : showTeacher);
    const focused = okeiko.isFocus();
    next.hidden = focused;
    focusActions.hidden = !focused;
    toggle.hidden = !okeiko.canToggle();
    toggle.querySelectorAll("button").forEach((button) =>
      button.setAttribute("aria-pressed", String(button.dataset.task === (writing ? "write" : "order"))));
    modeGroup.hidden = writing;
    // The write-tools row keeps its height after the reveal (buttons hidden, model shown), so the sheet never moves.
    writeTools.hidden = !writing;
    // A write card's model lives in that row; every other card keeps it beside the sheet.
    const home = writing ? $(".write-model-slot") : $(".desk-work");
    if (model.parentElement !== home) writing ? home.append(model) : home.prepend(model);
    prompt.hidden = !writing;

    if (writing) {
      // design §4.1 `write` column: no overlay, no coaching, no stroke count (each would give the answer away).
      coaching = undefined;
      lowConfidence = false;
      put(heading, writeCopy.heading);
      put(prompt, writePrompt(practiceWriteItem(kanji)!));
      model.hidden = hidden && peekTimer === undefined;
      peekButton.hidden = !hidden || !okeiko.canPeek();
      peekButton.disabled = peekTimer !== undefined;
      revealButton.hidden = !hidden || !okeiko.canReveal();
      answer.hidden = hidden;
      put(answer, hidden ? "" : writeAnswer(kanji, visit.correct));
      const correctNow = score !== null && score >= writeAcceptScore;
      feedback.hidden = !brush.checked || correctNow;
      put(correction, brush.checked && !correctNow ? writeCopy.unclear : "");
      correction.classList.remove("brush-praise");
      example.hidden = true;
      confidence.hidden = true;
      countHint.hidden = true;
    } else {
      const strongShape = score !== null && score >= 96;
      coaching = brush.checked && !strongShape ? coachBrush(character, brush.draft) : undefined;
      const mismatch = brush.checked ? strokeCountMismatch(character, brush.draft) : null;
      lowConfidence = mismatch !== null || brush.checked && score === null;
      put(heading, `${modelWord}を ${ruby("見", "み")}て ${write}こう`);
      model.hidden = brush.mode !== "model";
      answer.hidden = true;
      feedback.hidden = !brush.checked;
      confidence.hidden = !lowConfidence || mismatch !== null;
      countHint.hidden = mismatch === null;
      if (mismatch !== null) {
        put(countHint, `${line}の ${ruby("数", "かず")}が ${ruby("違", "ちが")}うみたい。${modelWord}は ${mismatch}${ruby("画", "かく")}だよ。`);
      }
      example.hidden = lowConfidence || strongShape;
      put(correction, strongShape ? `${line}が きれいに そろったね。` : coaching?.message ?? "");
      correction.classList.toggle("brush-praise", strongShape);
    }
    modeButtons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.mode === brush.mode)));
    draw();
  }

  /** Slides a newly opened card in from the right (CSS keeps it still under reduced motion). */
  function slideIn(): void {
    card.classList.remove("card-slide");
    void card.offsetWidth;
    card.classList.add("card-slide");
  }

  /**
   * 先生's scene in place of the おけいこ card (C7): heading visible, tabs shown but disabled (PD6), nothing else of the
   * desk on screen. It never calls `okeiko.show()`, so no card opens and nothing is saved while it shows.
   */
  function renderIntro(): void {
    celebrate.hide();
    stopPeek();
    stopBar();
    if (maskedFor === undefined) maskFor(null);   // paints the heading and tabs on a first render
    tabButtons.forEach((button) => { button.disabled = true; });
    for (const part of [queue, wallHost, card, rest, empty, gallery, toast, deskTeacher]) part.hidden = true;
    introHost.hidden = false;
    put(introTalk, introCard(intro.page()!, intro.replaying(), pupName(deps.current())));
  }

  function render(change: BarChange | null = null): void {
    introHost.hidden = true;
    deskTeacher.hidden = false;
    toast.hidden = false;
    tabButtons.forEach((button) => { button.disabled = false; });
    const screen = okeiko.screen();
    maskFor(screen === "card" ? okeiko.hiddenTarget() : null);
    const onWall = tab === "wall";
    tabButtons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.tab === tab)));
    wallHost.hidden = !onWall;
    queue.hidden = onWall;
    put(queue, `${queueLine(okeiko.remaining())} ${balance.html(okeiko.balance())}`);
    put(toast, !onWall || wallToast ? okeiko.toast() ?? "" : "");
    card.hidden = onWall || screen !== "card";
    rest.hidden = onWall || screen !== "rest";
    empty.hidden = onWall || screen !== "empty";
    // Off the wall, a hidden write answer still masks the (display: none) wall cells, so no stale kanji stays in the page.
    if (onWall || okeiko.hiddenTarget()) wall.render();
    if (onWall || screen !== "card" || !brushOf().checked) celebrate.hide();
    if (onWall) {
      stopPeek();
      stopBar();
      return;
    }
    if (screen === "card") {
      const id = okeiko.visit()!.card;
      if (displayedCard !== null && displayedCard !== id) {
        stopPeek();
        celebrate.hide();
        slideIn();
      }
      displayedCard = id;
      renderCard(change);
    } else {
      stopPeek();
      stopBar();
      displayedCard = null;
    }
    if (screen === "empty") {
      const today = okeiko.today();
      put(emptyText, emptyLine(today.cards));
      const ranks = clearedLine(today.cleared);
      emptyRanks.hidden = ranks === null;
      put(emptyRanks, ranks ?? "");
    }
  }

  function renderGallery(): void {
    const { hanging } = brushOf();
    const sheets = visibleSheets(brushOf().sheets, maskedFor ?? null);
    gallery.hidden = sheets.length === 0;
    galleryList.replaceChildren();
    for (const saved of sheets) {
      const item = document.createElement("div");
      item.className = "sheet-card";
      const thumbnail = document.createElement("canvas");
      thumbnail.width = 160;
      thumbnail.height = 160;
      thumbnail.setAttribute("role", "img");
      label(thumbnail, canvasLabels.saved(saved.character, saved.id));
      paintInk(thumbnail, saved.ink);
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.sheet = String(saved.id);
      button.setAttribute("aria-pressed", String(hanging === saved.id));
      put(button, hanging === saved.id ? `${ruby("飾", "かざ")}っている` : `${ruby("飾", "かざ")}る`);
      button.addEventListener("click", () => {
        brushOf().hanging = brushOf().hanging === saved.id ? null : saved.id;
        deps.persist();
        renderGallery();
        galleryList.querySelector<HTMLButtonElement>(`[data-sheet="${saved.id}"]`)?.focus();
      });
      item.append(thumbnail, button);
      galleryList.append(item);
    }
  }

  /** Drops any stroke in progress and transient lines before the desk shows another state. */
  function reset(): void {
    pad.cancel();
    active = null;
    status.textContent = "";
  }

  const pad = attachInkInput(sheet, {
    canDraw: () => okeiko.screen() === "card" && !brushOf().checked,
    onBlocked: () => { put(status, `「${keepWriting}」を ${ruby("押", "お")}すと、また ${write}けるよ。`); },
    onRedraw: (stroke) => {
      if (stroke && !active) status.textContent = "";
      active = stroke;
      draw();
    },
    onStroke: (stroke) => {
      active = null;
      if (appendStroke(brushOf(), stroke)) deps.persist();
      render();
    },
  });

  undo.addEventListener("click", () => {
    const brush = brushOf();
    brush.draft.pop();
    brush.checked = false;
    if (brush.draft.length === 0) clearDraft(brush);
    deps.persist();
    render();
  });
  check.addEventListener("click", () => {
    status.textContent = "";
    celebrate.hide();
    const result = okeiko.check();
    const panel = result ? okeiko.celebration() : null;
    if (panel) celebrate.show(panel);
    render(result ? okeiko.progressChange() : null);
  });
  peekButton.addEventListener("click", () => {
    if (peekTimer !== undefined || !okeiko.peek()) return;
    // The model shows for 1.5 s on its canvas only; it is shown and hidden instantly (also under reduced motion).
    peekTimer = window.setTimeout(() => {
      peekTimer = undefined;
      render();
    }, peekMs);
    render();
  });
  revealButton.addEventListener("click", () => {
    if (!okeiko.reveal()) return;
    render();
    renderGallery();
    answer.focus({ preventScroll: true });
  });
  save.addEventListener("click", () => {
    pad.cancel();
    active = null;
    saveSheet(brushOf());
    deps.persist();
    render();
    renderGallery();
    put(status, okeiko.answerHidden() ? barCopy.keptHidden : `この ${paper}を ${ruby("残", "のこ")}したよ。`);
    galleryList.querySelector<HTMLButtonElement>(".sheet-card:last-child button")?.focus({ preventScroll: true });
  });
  clear.addEventListener("click", () => {
    pad.cancel();
    active = null;
    clearDraft(brushOf());
    deps.persist();
    render();
    put(status, `${ruby("新", "あたら")}しい ${paper}を ${ruby("出", "だ")}したよ。`);
    $("#brush-title").focus({ preventScroll: true });
  });
  modeButtons.forEach((button) => button.addEventListener("click", () => {
    okeiko.setMode(button.dataset.mode as BrushMode);
    render();
  }));
  /** つぎへ and 「おけいこに 戻る ›」: commits the visit, then the next card, the rest card or the empty state. */
  function goNext(): void {
    celebrate.hide();
    reset();
    okeiko.next();
    render();
    renderGallery();
    if (okeiko.screen() === "card") next.focus({ preventScroll: true });
    else (okeiko.screen() === "rest" ? $("#okeiko-resume") : $("#okeiko-empty-leave")).focus({ preventScroll: true });
  }
  /** 「‹ 壁に 戻る」 and 「字の 壁を 見る」: commits the visit, then the wall with focus on this kanji's cell. */
  function goWall(): void {
    celebrate.hide();
    const kanji = okeiko.visit()?.card.split(":")[0];
    reset();
    okeiko.leaveToWall();
    tab = "wall";
    wallToast = true;
    render();
    renderGallery();
    wallHost.querySelector<HTMLElement>(`[data-kanji="${kanji}"]`)?.focus({ preventScroll: true });
  }
  next.addEventListener("click", goNext);
  tabButtons.forEach((button) => button.addEventListener("click", () => {
    const target = button.dataset.tab as typeof tab;
    if (target === tab) return;
    celebrate.hide();
    reset();
    tab = target;
    wallToast = false;
    okeiko.sync();
    if (target === "okeiko") {
      okeiko.show();
      render();
      renderGallery();
    } else render();
  }));
  toggle.querySelectorAll("button").forEach((button) => button.addEventListener("click", () => {
    if (button.getAttribute("aria-pressed") === "true") return;
    reset();
    okeiko.toggle();
    render();
    renderGallery();
  }));
  $("#focus-wall").addEventListener("click", goWall);
  $("#focus-queue").addEventListener("click", goNext);
  $("#okeiko-empty-wall").addEventListener("click", () => {
    tab = "wall";
    wallToast = false;
    render();
  });
  $("#okeiko-resume").addEventListener("click", () => {
    reset();
    okeiko.resume();
    render();
    $("#brush-title").focus({ preventScroll: true });
  });
  introTalk.addEventListener("click", (event) => {
    const action = (event.target as Element).closest<HTMLElement>("[data-action]")?.dataset.action;
    if (action !== "shuji-intro-next" && action !== "shuji-intro-skip") return;
    const step = action === "shuji-intro-skip" ? intro.skip() : intro.next();
    if (step === "page") {
      renderIntro();
      const page = introTalk.querySelector<HTMLElement>(".dialogue-page")!;
      page.focus({ preventScroll: true });
      if (page.getBoundingClientRect().bottom > innerHeight) page.scrollIntoView({ block: "nearest" });
    } else if (step === "opened") {
      // The flag and the first card were saved together; the desk shows the card as after any open.
      tab = "okeiko";
      render();
      renderGallery();
      (okeiko.screen() === "card" ? heading : $("#brush-title")).focus({ preventScroll: true });
    } else {
      const done = replayDone;
      replayDone = null;
      done?.();
    }
  });
  $("#okeiko-rest-leave").addEventListener("click", () => deps.leave());
  $("#okeiko-empty-leave").addEventListener("click", () => deps.leave());

  return {
    open(target): void {
      celebrate.hide();
      reset();
      wallToast = false;
      // A due save shows 先生's scene (one save, no card; a `focus` or `wall` target is dropped, the end opens おけいこ).
      // Otherwise the flag is set silently and saved with this open's own single save.
      if (intro.arrive()) {
        tab = "okeiko";
        renderIntro();
        return;
      }
      tab = target === "wall" ? "wall" : "okeiko";
      if (target === "wall") {
        okeiko.sync();
        deps.persist();   // the place changed: one save, like every other way into the desk
      } else okeiko.open(target);
      render();
      renderGallery();
    },
    render(): void {
      reset();
      if (intro.resume()) {
        renderIntro();
        return;
      }
      if (tab === "wall") okeiko.sync();
      else okeiko.show();
      render();
      renderGallery();
    },
    replayIntro(done): void {
      reset();
      replayDone = done;
      intro.replay();
      renderIntro();
    },
    stopIntro(): void {
      replayDone = null;
      intro.stop();
    },
    introShowing: () => intro.showing(),
  };
}
