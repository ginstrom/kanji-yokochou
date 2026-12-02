import teacher from "./assets/sprites/brush_teacher.png";
import {
  addPoint, appendStroke, brushCharacters, brushLessons, brushScore, chooseBrushCharacter, clearDraft, coachBrush,
  confidentRain, plane, practicePercent, practiceRanks, rankProgress, recordBrushAttempt, saveSheet, strokeCountMismatch,
} from "./brush";
import type { BrushCharacter, BrushMode, BrushProgress, Ink, Point, Stroke } from "./brush";
import { ruby } from "./scenes";

const modes: Record<BrushMode, string> = {
  model: "おてほん",
  recall: "じぶんで",
  trace: "なぞり",
};

export function paintInk(canvas: HTMLCanvasElement, ink: Ink): void {
  const context = canvas.getContext("2d")!;
  context.setTransform(canvas.width / plane, 0, 0, canvas.height / plane, 0, 0);
  context.clearRect(0, 0, plane, plane);
  drawInk(context, ink, "#292623", 9);
}

function drawInk(context: CanvasRenderingContext2D, ink: Ink, color: string, width: number): void {
  context.lineWidth = width;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.strokeStyle = color;
  context.fillStyle = color;

  for (const stroke of ink) {
    const [start] = stroke;
    context.beginPath();
    if (stroke.length === 1) {
      context.arc(start.x, start.y, width / 2, 0, Math.PI * 2);
      context.fill();
    } else {
      context.moveTo(start.x, start.y);
      for (const point of stroke) context.lineTo(point.x, point.y);
      context.stroke();
    }
  }
}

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

export function mountBrush(
  desk: HTMLElement, current: () => BrushProgress, persist: () => void, leave: () => void,
) {
  desk.innerHTML = `
    <div class="desk-heading">
      <h2 id="brush-title" tabindex="-1">${ruby("習字", "しゅうじ")}：<span id="brush-character"></span></h2>
      <img class="desk-teacher" src="${teacher}" width="42" height="42" alt="">
    </div>
    <div class="brush-lessons" aria-label="れんしゅうする かんじ" role="group">
      ${brushCharacters.map((character) => `<button type="button" data-character="${character}" aria-pressed="false">
        ${ruby(character, brushLessons[character].reading)}<span class="lesson-rank"></span></button>`).join("")}
    </div>
    <div class="practice-ladder" aria-label="しゅうじの レベル">
      <p id="practice-status" role="status"></p>
      <div class="practice-tiers">
        ${practiceRanks.map((rank) => `<div class="practice-tier" data-rank="${rank}">
          <span class="rank-medal">${rank}</span><progress value="0" max="100" aria-label="${rank} レベルの すすみぐあい"></progress>
        </div>`).join("")}
      </div>
    </div>
    <div class="brush-modes" aria-label="かきかた" role="group">
      ${Object.entries(modes).map(([id, label]) =>
        `<button type="button" data-mode="${id}" aria-pressed="false">${label}</button>`).join("")}
    </div>
    <div class="desk-work">
      <canvas class="brush-model" width="160" height="160" aria-label="雨の おてほん" role="img"></canvas>
      <canvas class="brush-sheet" width="800" height="800" aria-label="雨を かく かみ" role="img"></canvas>
    </div>
    <div id="brush-feedback" class="brush-feedback" role="status" hidden>
      <p id="brush-correction"></p>
      <p id="brush-example">うすい てんせんが おてほんだよ。</p>
      <p id="brush-confidence" hidden>うすい せんが おてほんだよ。かたちを くらべてみよう。</p>
      <p id="brush-count" hidden></p>
    </div>
    <button type="button" id="finish-practice" class="quiet-button" hidden>${ruby("今日", "きょう")}はここまで</button>
    <div class="choices brush-controls">
      <button type="button" id="undo-stroke">ひとつ もどす</button>
      <button type="button" id="check-sheet">せんせいに みせる</button>
      <button type="button" id="clear-sheet">あたらしい かみ</button>
      <button type="button" id="save-sheet" aria-label="これで よし。この かみを のこす">これで よし</button>
    </div>
    <p id="brush-status" class="feedback" role="status"></p>
    <section id="sheet-gallery" class="sheet-gallery" aria-labelledby="sheet-gallery-title" hidden>
      <h3 id="sheet-gallery-title">のこした かみ</h3>
      <div id="saved-sheets" class="saved-sheets"></div>
    </section>`;

  const sheet = desk.querySelector<HTMLCanvasElement>(".brush-sheet")!;
  const ctx = sheet.getContext("2d")!;
  const model = desk.querySelector<HTMLCanvasElement>(".brush-model")!;
  const modelCtx = model.getContext("2d")!;
  modelCtx.scale(model.width / plane, model.height / plane);

  const characterLabel = desk.querySelector<HTMLElement>("#brush-character")!;
  const practiceStatus = desk.querySelector<HTMLElement>("#practice-status")!;
  const tiers = [...desk.querySelectorAll<HTMLElement>(".practice-tier")];
  const lessonButtons = [...desk.querySelectorAll<HTMLButtonElement>("[data-character]")];
  const finish = desk.querySelector<HTMLButtonElement>("#finish-practice")!;
  const undo = desk.querySelector<HTMLButtonElement>("#undo-stroke")!;
  const check = desk.querySelector<HTMLButtonElement>("#check-sheet")!;
  const correction = desk.querySelector<HTMLElement>("#brush-correction")!;
  const example = desk.querySelector<HTMLElement>("#brush-example")!;
  const confidence = desk.querySelector<HTMLElement>("#brush-confidence")!;
  const countHint = desk.querySelector<HTMLElement>("#brush-count")!;
  const feedback = desk.querySelector<HTMLElement>("#brush-feedback")!;
  const status = desk.querySelector<HTMLElement>("#brush-status")!;
  const save = desk.querySelector<HTMLButtonElement>("#save-sheet")!;
  const clear = desk.querySelector<HTMLButtonElement>("#clear-sheet")!;
  const gallery = desk.querySelector<HTMLElement>("#sheet-gallery")!;
  const galleryList = desk.querySelector<HTMLElement>("#saved-sheets")!;
  const modeButtons = desk.querySelectorAll<HTMLButtonElement>("[data-mode]");

  let active: { pointer: number; stroke: Stroke } | undefined;
  let coaching: ReturnType<typeof coachBrush> | undefined;
  let lowConfidence = false;
  let displayedCharacter: BrushCharacter | undefined;

  function draw(): void {
    const brush = current();
    ctx.setTransform(sheet.width / plane, 0, 0, sheet.height / plane, 0, 0);
    ctx.clearRect(0, 0, plane, plane);
    if (brush.mode === "trace" || lowConfidence) drawGuide(ctx, brush.character, "#b1a696");
    drawInk(ctx, brush.draft, "#292623", 9);
    if (active) drawInk(ctx, [active.stroke], "#292623", 9);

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

  function renderPractice(brush: BrushProgress): void {
    for (const button of lessonButtons) {
      const character = button.dataset.character as BrushCharacter;
      const { cleared } = rankProgress(brush, character);
      const badge = button.querySelector<HTMLElement>(".lesson-rank")!;
      const rank = practiceRanks[Math.max(0, cleared - 1)];
      badge.textContent = rank;
      badge.dataset.rank = rank;
      badge.classList.toggle("rank-medal", cleared > 0);
      button.setAttribute("aria-pressed", String(character === brush.character));
      badge.setAttribute("aria-label", cleared > 0 ? `${rank} クリア` : "D から");
    }

    const progress = rankProgress(brush);
    const target = practiceRanks[progress.cleared];
    const percent = practicePercent(progress);
    const message = target
      ? brush.passedRank ? `${brush.passedRank} クリア！　${ruby("次", "つぎ")}は ${target}`
        : `${target} に${ruby("挑戦", "ちょうせん")}　${percent}%`
      : "S クリア！";
    if (practiceStatus.innerHTML !== message) practiceStatus.innerHTML = message;

    tiers.forEach((tier, index) => {
      const completed = index < progress.cleared;
      tier.dataset.status = completed ? "cleared" : index === progress.cleared ? "target" : "upcoming";
      tier.querySelector("progress")!.value = completed ? 100 : index === progress.cleared ? percent : 0;
    });
    finish.hidden = !brush.passedRank;
  }

  function render(): void {
    const brush = current();
    const { character } = brush;
    if (character !== displayedCharacter) {
      const { guide, reading } = brushLessons[character];
      characterLabel.innerHTML = ruby(character, reading);
      model.setAttribute("aria-label", `${character}の おてほん`);
      sheet.setAttribute("aria-label", `${character}を かく かみ`);
      modelCtx.clearRect(0, 0, plane, plane);
      drawInk(modelCtx, guide, "#292623", 10);
      displayedCharacter = character;
    }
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
    renderPractice(brush);
    draw();
  }

  function renderGallery(): void {
    const { sheets, hanging } = current();
    gallery.hidden = sheets.length === 0;
    galleryList.replaceChildren();
    for (const saved of sheets) {
      const card = document.createElement("div");
      card.className = "sheet-card";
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
        current().hanging = current().hanging === saved.id ? null : saved.id;
        persist();
        renderGallery();
        galleryList.querySelectorAll<HTMLButtonElement>("button")[saved.id - 1]?.focus();
      });
      card.append(thumbnail, button);
      galleryList.append(card);
    }
  }

  function point(event: PointerEvent): Point {
    const rect = sheet.getBoundingClientRect();
    const coordinate = (ratio: number) => Math.round(Math.min(1, Math.max(0, ratio)) * plane);
    return { x: coordinate((event.clientX - rect.left) / rect.width),
      y: coordinate((event.clientY - rect.top) / rect.height) };
  }

  function extendStroke(event: PointerEvent): void {
    if (active?.pointer !== event.pointerId) return;
    const next = point(event);
    const last = active.stroke.at(-1)!;
    if (Math.hypot(next.x - last.x, next.y - last.y) >= 2) addPoint(active.stroke, next);
  }

  sheet.addEventListener("pointerdown", (event) => {
    if (active || event.button !== 0) return;
    if (current().checked) {
      status.textContent = "かきつづける を おすと、また かけるよ。";
      return;
    }
    status.textContent = "";
    active = { pointer: event.pointerId, stroke: [point(event)] };
    sheet.setPointerCapture(event.pointerId);
    draw();
  });
  sheet.addEventListener("pointermove", (event) => {
    if (active?.pointer !== event.pointerId) return;
    extendStroke(event);
    draw();
  });
  sheet.addEventListener("pointerup", (event) => {
    if (active?.pointer !== event.pointerId) return;
    extendStroke(event);
    const stroke = active.stroke;
    active = undefined;
    if (appendStroke(current(), stroke)) persist();
    render();
  });
  function cancelStroke(event: PointerEvent): void {
    if (active?.pointer !== event.pointerId) return;
    active = undefined;
    draw();
  }
  sheet.addEventListener("pointercancel", cancelStroke);
  sheet.addEventListener("lostpointercapture", cancelStroke);

  undo.addEventListener("click", () => {
    const brush = current();
    brush.draft.pop();
    brush.checked = false;
    if (brush.draft.length === 0) clearDraft(brush);
    persist();
    render();
  });
  check.addEventListener("click", () => {
    const brush = current();
    brush.checked = !brush.checked;
    if (brush.checked) recordBrushAttempt(brush);
    persist();
    render();
  });
  save.addEventListener("click", () => {
    active = undefined;
    saveSheet(current());
    persist();
    render();
    renderGallery();
    status.textContent = "この かみを のこしたよ。";
    galleryList.querySelector<HTMLButtonElement>(".sheet-card:last-child button")?.focus({ preventScroll: true });
  });
  clear.addEventListener("click", () => {
    if (!window.confirm("この かみを けして、あたらしく かく？")) return;
    active = undefined;
    clearDraft(current());
    persist();
    render();
    status.textContent = "あたらしい かみを だしたよ。";
    desk.querySelector<HTMLElement>("#brush-title")!.focus({ preventScroll: true });
  });
  finish.addEventListener("click", () => {
    if (!current().passedRank) return;
    active = undefined;
    saveSheet(current());
    persist();
    leave();
  });
  lessonButtons.forEach((button) => button.addEventListener("click", () => {
    const character = button.dataset.character as BrushCharacter;
    if (character === current().character) return;
    active = undefined;
    chooseBrushCharacter(current(), character);
    status.textContent = "";
    persist();
    render();
  }));
  modeButtons.forEach((button) => button.addEventListener("click", () => {
    current().mode = button.dataset.mode as BrushMode;
    persist();
    render();
  }));

  return {
    render(): void {
      active = undefined;
      status.textContent = "";
      render();
      renderGallery();
    },
  };
}
