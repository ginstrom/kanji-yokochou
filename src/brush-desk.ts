import teacher from "./assets/sprites/brush_teacher.png";
import {
  brushLessons, brushScore, clearDraft, coachBrush, confidentRain, plane, practicePercent, practiceRanks, saveSheet,
  appendStroke, strokeCountMismatch,
} from "./brush";
import type { BrushCharacter, BrushMode, Stroke } from "./brush";
import { kanjiReading } from "./curriculum";
import type { Kanji10 } from "./curriculum";
import { attachInkInput, drawInk, paintInk } from "./ink-pad";
import type { MinigameDeps, MinigameView } from "./minigames/types";
import type { Okeiko } from "./minigames/shuji";
import { chipFor, clearedLine, emptyLine, queueLine } from "./minigames/shuji";
import { rankOf } from "./ranks";
import { ruby } from "./scenes";

/** Step 02 (Q1): tracing clears D and C only. Plan copy, provisional. */
export const traceCapHint = "B からは、なぞらずに かいてみよう。";

// The おけいこ desk (design §4.1): one `order` card at a time, driven by the 習字 adapter's `Okeiko`.
// Order cards offer おてほん and なぞり only; recall writing is the `write` card (step 06).
const modes: [BrushMode, string][] = [["model", "おてほん"], ["trace", "なぞり"]];

function drawGuide(context: CanvasRenderingContext2D, character: BrushCharacter, guideColor: string): void {
  const { guide } = brushLessons[character];
  drawInk(context, guide, guideColor, 10);
  context.fillStyle = "#635b51";
  context.font = "16px system-ui";
  guide.forEach(([start], index) => {
    const offset = character === "雨" && index === 2 ? 10 : -15;
    context.fillText(String(index + 1), start.x + offset, start.y - 10);
  });
}

export function mountDesk(desk: HTMLElement, okeiko: Okeiko, deps: MinigameDeps): MinigameView {
  const brushOf = () => deps.current().brush;
  desk.innerHTML = `
    <div class="desk-heading">
      <h2 id="brush-title" tabindex="-1">${ruby("習字", "しゅうじ")}</h2>
      <div class="desk-tabs" role="group" aria-labelledby="brush-title">
        <button type="button" class="desk-tab" aria-pressed="true">おけいこ</button>
      </div>
      <img class="desk-teacher" src="${teacher}" width="42" height="42" alt="">
    </div>
    <p id="okeiko-queue" class="okeiko-queue" role="status"></p>
    <section id="okeiko-card" class="okeiko-card" aria-labelledby="card-heading">
      <div class="card-header">
        <span id="card-chip" class="card-chip"></span>
        <span id="brush-character" class="card-kanji"></span>
        <span class="card-next">
          <span id="card-next-rank" class="rank-medal"></span>
          <span id="card-next-label"></span>
          <progress id="card-meter" value="0" max="100"></progress>
        </span>
      </div>
      <p id="okeiko-clear" class="okeiko-clear" role="status"></p>
      <p id="cap-hint" class="cap-hint" hidden>${traceCapHint}</p>
      <details class="practice-ladder">
        <summary>ランクの みかた</summary>
        <div class="practice-tiers">
          ${practiceRanks.map((rank) => `<div class="practice-tier" data-rank="${rank}">
            <span class="rank-medal">${rank}</span><progress value="0" max="100" aria-label="${rank} レベルの すすみぐあい"></progress>
          </div>`).join("")}
        </div>
        <p class="ladder-legend">D→C→B→A→S の じゅんに うまく なるよ。</p>
      </details>
      <h3 id="card-heading" class="card-heading">おてほんを ${ruby("見", "み")}て かこう</h3>
      <div class="brush-modes" aria-label="かきかた" role="group">
        ${modes.map(([id, label]) => `<button type="button" data-mode="${id}" aria-pressed="false">${label}</button>`).join("")}
      </div>
      <div class="desk-work">
        <canvas class="brush-model" width="160" height="160" role="img"></canvas>
        <canvas class="brush-sheet" width="800" height="800" role="img"></canvas>
      </div>
      <div id="brush-feedback" class="brush-feedback" role="status" hidden>
        <p id="brush-correction"></p>
        <p id="brush-example">うすい てんせんが おてほんだよ。</p>
        <p id="brush-confidence" hidden>うすい せんが おてほんだよ。かたちを くらべてみよう。</p>
        <p id="brush-count" hidden></p>
      </div>
      <div class="choices brush-controls">
        <button type="button" id="undo-stroke">ひとつ もどす</button>
        <button type="button" id="check-sheet">せんせいに みせる</button>
        <button type="button" id="clear-sheet">あたらしい かみ</button>
        <button type="button" id="save-sheet" aria-label="これで よし。この かみを のこす">これで よし</button>
      </div>
      <button type="button" id="okeiko-next" class="okeiko-next">つぎへ<span aria-hidden="true"> ›</span></button>
      <p id="brush-status" class="feedback" role="status"></p>
    </section>
    <p id="okeiko-toast" class="okeiko-toast" role="status"></p>
    <div id="okeiko-rest" class="okeiko-panel" hidden>
      <p>ここで ひとやすみ できるよ。</p>
      <div class="choices">
        <button type="button" id="okeiko-resume">つづける</button>
        <button type="button" id="okeiko-rest-leave">${ruby("地図", "ちず")}へ もどる</button>
      </div>
    </div>
    <div id="okeiko-empty" class="okeiko-panel" hidden>
      <p id="okeiko-empty-line"></p>
      <p id="okeiko-empty-ranks" hidden></p>
      <div class="choices single">
        <button type="button" id="okeiko-empty-leave">${ruby("地図", "ちず")}へ</button>
      </div>
    </div>
    <section id="sheet-gallery" class="sheet-gallery" aria-labelledby="sheet-gallery-title" hidden>
      <h3 id="sheet-gallery-title">のこした かみ</h3>
      <div id="saved-sheets" class="saved-sheets"></div>
    </section>`;

  const $ = <T extends HTMLElement>(selector: string) => desk.querySelector<T>(selector)!;
  const sheet = $<HTMLCanvasElement>(".brush-sheet");
  const ctx = sheet.getContext("2d")!;
  const model = $<HTMLCanvasElement>(".brush-model");
  const modelCtx = model.getContext("2d")!;
  modelCtx.scale(model.width / plane, model.height / plane);

  const queue = $("#okeiko-queue");
  const card = $("#okeiko-card");
  const chip = $("#card-chip");
  const characterLabel = $("#brush-character");
  const nextMedal = $("#card-next-rank");
  const nextLabel = $("#card-next-label");
  const meter = $<HTMLProgressElement>("#card-meter");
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

  let active: Stroke | null = null;
  let coaching: ReturnType<typeof coachBrush> | undefined;
  let lowConfidence = false;
  let displayedCharacter: BrushCharacter | undefined;
  let displayedCard: string | null = null;

  function draw(): void {
    const brush = brushOf();
    ctx.setTransform(sheet.width / plane, 0, 0, sheet.height / plane, 0, 0);
    ctx.clearRect(0, 0, plane, plane);
    if (brush.mode === "trace" || lowConfidence) drawGuide(ctx, brush.character, "#b1a696");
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

  function renderRank(kanji: Kanji10): void {
    const progress = rankOf(deps.current().ranks, "shuji", kanji);
    const target = practiceRanks[progress.cleared];
    const percent = practicePercent(progress);
    const shown = target ?? "S";
    nextMedal.textContent = shown;
    nextMedal.dataset.rank = shown;
    nextLabel.textContent = target ? `つぎは ${target}` : "";
    nextMedal.setAttribute("aria-hidden", String(!!target));
    meter.value = target ? percent : 100;
    meter.setAttribute("aria-label", `${shown} レベルの すすみぐあい`);
    tiers.forEach((tier, index) => {
      const completed = index < progress.cleared;
      tier.dataset.status = completed ? "cleared" : index === progress.cleared ? "target" : "upcoming";
      tier.querySelector("progress")!.value = completed ? 100 : index === progress.cleared ? percent : 0;
    });
  }

  function renderCard(): void {
    const visit = okeiko.visit()!;
    const brush = brushOf();
    const { character } = brush;
    const kanji = visit.card.split(":")[0] as Kanji10;
    if (character !== displayedCharacter) {
      const { guide } = brushLessons[character];
      model.setAttribute("aria-label", `${character}の おてほん`);
      sheet.setAttribute("aria-label", `${character}を かく かみ`);
      modelCtx.clearRect(0, 0, plane, plane);
      drawInk(modelCtx, guide, "#292623", 10);
      displayedCharacter = character;
    }
    chip.innerHTML = chipFor(visit.source);
    chip.dataset.source = visit.source;
    characterLabel.innerHTML = ruby(kanji, kanjiReading(kanji));
    renderRank(kanji);
    clearLine.textContent = okeiko.clearLine() ?? "";
    capHint.hidden = !okeiko.capHint();

    const score = brush.checked ? brushScore(character, brush.draft) : null;
    const strongShape = score !== null && score >= 96;
    coaching = brush.checked && !strongShape ? coachBrush(character, brush.draft) : undefined;
    const mismatch = brush.checked ? strokeCountMismatch(character, brush.draft) : null;
    lowConfidence = mismatch !== null ||
      brush.checked && (character === "雨" ? !confidentRain(brush.draft) : score === null);
    const hasInk = brush.draft.length > 0;
    model.hidden = brush.mode !== "model";
    undo.disabled = !hasInk;
    clear.disabled = !hasInk;
    save.disabled = !hasInk;
    check.disabled = !hasInk;
    check.textContent = brush.checked ? "かきつづける" : "せんせいに みせる";
    feedback.hidden = !brush.checked;
    confidence.hidden = !lowConfidence || mismatch !== null;
    countHint.hidden = mismatch === null;
    if (mismatch !== null) countHint.textContent = `せんの かずが ちがうみたい。おてほんは ${mismatch}かくだよ。`;
    example.hidden = lowConfidence || strongShape;
    correction.textContent = strongShape ? "せんが きれいに そろったね。" : coaching?.message ?? "";
    correction.classList.toggle("brush-praise", strongShape);
    modeButtons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.mode === brush.mode)));
    draw();
  }

  /** Slides a newly opened card in from the right (CSS keeps it still under reduced motion). */
  function slideIn(): void {
    card.classList.remove("card-slide");
    void card.offsetWidth;
    card.classList.add("card-slide");
  }

  function render(): void {
    const screen = okeiko.screen();
    queue.textContent = queueLine(okeiko.remaining());
    toast.innerHTML = okeiko.toast() ?? "";
    card.hidden = screen !== "card";
    rest.hidden = screen !== "rest";
    empty.hidden = screen !== "empty";
    if (screen === "card") {
      const id = okeiko.visit()!.card;
      if (displayedCard !== null && displayedCard !== id) slideIn();
      displayedCard = id;
      renderCard();
    } else {
      displayedCard = null;
    }
    if (screen === "empty") {
      const today = okeiko.today();
      emptyText.textContent = emptyLine(today.cards);
      const ranks = clearedLine(today.cleared);
      emptyRanks.hidden = ranks === null;
      emptyRanks.textContent = ranks ?? "";
    }
  }

  function renderGallery(): void {
    const { sheets, hanging } = brushOf();
    gallery.hidden = sheets.length === 0;
    galleryList.replaceChildren();
    for (const saved of sheets) {
      const item = document.createElement("div");
      item.className = "sheet-card";
      const thumbnail = document.createElement("canvas");
      thumbnail.width = 160;
      thumbnail.height = 160;
      thumbnail.setAttribute("role", "img");
      thumbnail.setAttribute("aria-label", `${saved.character}の かみ ${saved.id}`);
      paintInk(thumbnail, saved.ink);
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("aria-pressed", String(hanging === saved.id));
      button.textContent = hanging === saved.id ? "かざっている" : "かざる";
      button.addEventListener("click", () => {
        brushOf().hanging = brushOf().hanging === saved.id ? null : saved.id;
        deps.persist();
        renderGallery();
        galleryList.querySelectorAll<HTMLButtonElement>("button")[saved.id - 1]?.focus();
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
    onBlocked: () => { status.textContent = "かきつづける を おすと、また かけるよ。"; },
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
    okeiko.check();
    render();
  });
  save.addEventListener("click", () => {
    pad.cancel();
    active = null;
    saveSheet(brushOf());
    deps.persist();
    render();
    renderGallery();
    status.textContent = "この かみを のこしたよ。";
    galleryList.querySelector<HTMLButtonElement>(".sheet-card:last-child button")?.focus({ preventScroll: true });
  });
  clear.addEventListener("click", () => {
    if (!window.confirm("この かみを けして、あたらしく かく？")) return;
    pad.cancel();
    active = null;
    clearDraft(brushOf());
    deps.persist();
    render();
    status.textContent = "あたらしい かみを だしたよ。";
    $("#brush-title").focus({ preventScroll: true });
  });
  modeButtons.forEach((button) => button.addEventListener("click", () => {
    okeiko.setMode(button.dataset.mode as BrushMode);
    render();
  }));
  next.addEventListener("click", () => {
    reset();
    okeiko.next();
    render();
    renderGallery();
    if (okeiko.screen() === "card") next.focus({ preventScroll: true });
    else (okeiko.screen() === "rest" ? $("#okeiko-resume") : $("#okeiko-empty-leave")).focus({ preventScroll: true });
  });
  $("#okeiko-resume").addEventListener("click", () => {
    reset();
    okeiko.resume();
    render();
    $("#brush-title").focus({ preventScroll: true });
  });
  $("#okeiko-rest-leave").addEventListener("click", () => deps.leave());
  $("#okeiko-empty-leave").addEventListener("click", () => deps.leave());

  return {
    open(target): void {
      reset();
      okeiko.open(target);
      render();
      renderGallery();
    },
    render(): void {
      reset();
      okeiko.show();
      render();
      renderGallery();
    },
  };
}
