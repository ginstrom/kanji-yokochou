import "./trial.css";
import teacher from "./assets/sprites/brush_teacher.png";
import { brushLessons, plane } from "./brush";
import type { BrushCharacter, BrushMode, Ink, Stroke } from "./brush";
import { resultLines, tileLayout, trialPrompts } from "./curriculum-items";
import type { Item, OrderItem } from "./curriculum-items";
import { attachInkInput, drawInk } from "./ink-pad";
import type { Progress } from "./progress";
import { ruby } from "./scenes";
import {
  answerItem, answeredCount, currentItem, deferItem, giveUpUnclear, isDeferred, maxWritingRetries, restDue,
  retryWriting, startRun, trialId,
} from "./trial";
import type { AnswerResult, AnswerValue, TrialRun } from "./trial";

export type TrialScreen = "auto" | "intro";
export type TrialCard = "intro" | "item" | "uncertain" | "rest" | "result";
export type UncertainChoice = "retry" | "defer" | "next";

// ---------------------------------------------------------------- Pure helpers (tested in trial-view.test.ts)

/** Which card the trial place shows. Renders purely from saved progress. */
export function trialScreenFor(p: Progress, screen: TrialScreen): TrialCard {
  if (screen === "intro") return "intro";
  if (p.trial) {
    if (restDue(p)) return "rest";
    return p.trial.pending.uncertain ? "uncertain" : "item";
  }
  return p.trials[trialId]?.lastRun ? "result" : "intro";
}

/** Buttons on the「よく 見えなかった」 card: retry while tries remain, defer once per item, else only「つぎへ」. */
export function uncertainChoices(run: TrialRun): UncertainChoice[] {
  const choices: UncertainChoice[] = [];
  if (run.pending.tries < maxWritingRetries) choices.push("retry");
  if (!isDeferred(run, run.order[run.current])) choices.push("defer");
  return choices.length > 0 ? choices : ["next"];
}

/** One pip per distinct item in the run; the first `answeredCount` are filled. */
export function pipStates(run: TrialRun): boolean[] {
  const answered = answeredCount(run);
  return [...new Set(run.order)].map((_, index) => index < answered);
}

/** For each tile in the layout, whether one of the chosen kana uses it (repeated kana are matched left to right). */
export function usedTiles(layout: readonly string[], chosen: readonly string[]): boolean[] {
  const remaining = new Map<string, number>();
  for (const kana of chosen) remaining.set(kana, (remaining.get(kana) ?? 0) + 1);
  return layout.map((kana) => {
    const left = remaining.get(kana) ?? 0;
    if (left === 0) return false;
    remaining.set(kana, left - 1);
    return true;
  });
}

// ---------------------------------------------------------------- Copy (design §4.1, content appendix)

const copy = {
  title: `まちの おためし（10${ruby("級", "きゅう")}）`,
  intro: "まちの おためしだよ。8もん あるけど、とちゅうで やめても だいじょうぶ。",
  start: "はじめる",
  erase: "けす",
  submit: "これで こたえる",
  undo: "ひとつ もどす",
  rewrite: "かきなおす",
  retry: "もういちど かく",
  defer: "あとで かく",
  next: "つぎへ",
  resume: "つづける",
  toMap: `${ruby("地図", "ちず")}へ もどる`,
  done: "おつかれさま！",
  doneToMap: `${ruby("地図", "ちず")}へ`,
  sheet: "こたえを かく かみ",
  order: "ふとい あかい せんが ある かん字の え",
  answer: "こたえ",
  emptyAnswer: "まだ えらんで いないよ",
  tiles: "もじ",
  numbers: "かず",
};

const inkColor = "#292623";

function pipsLabel(run: TrialRun): string {
  const states = pipStates(run);
  return `${states.length}もんの うち ${states.filter(Boolean).length}もん おわったよ`;
}

// ---------------------------------------------------------------- Stamp sound

function makeStamp() {
  let context: AudioContext | undefined;
  return async function play(): Promise<void> {
    try {
      const audio = context ??= new AudioContext();
      if (audio.state !== "running") await audio.resume();
      if (audio.state !== "running") return;
      const at = audio.currentTime + 0.01;
      for (const [frequency, peak] of [[392, 0.07], [196, 0.05]] as const) {
        const source = audio.createOscillator();
        const volume = audio.createGain();
        source.type = "sine";
        source.frequency.setValueAtTime(frequency, at);
        source.frequency.exponentialRampToValueAtTime(frequency * 0.7, at + 0.12);
        volume.gain.setValueAtTime(0, at);
        volume.gain.linearRampToValueAtTime(peak, at + 0.008);
        volume.gain.exponentialRampToValueAtTime(0.0005, at + 0.14);
        source.connect(volume);
        volume.connect(audio.destination);
        source.addEventListener("ended", () => { source.disconnect(); volume.disconnect(); }, { once: true });
        source.start(at);
        source.stop(at + 0.15);
      }
    } catch {
      // The trial stays playable when the browser cannot play audio.
    }
  };
}

// ---------------------------------------------------------------- View

export function mountTrial(section: HTMLElement, deps: {
  current: () => Progress; persist: () => void; leave: () => void; day: () => number;
  soundOn: () => boolean; brush: (character: BrushCharacter, mode: BrushMode) => void;
}): { render(screen?: TrialScreen): void } {
  section.innerHTML = `
    <div class="trial-heading">
      <h2 id="trial-title" tabindex="-1">${copy.title}</h2>
      <ol class="trial-pips" role="img" hidden></ol>
    </div>
    <div class="trial-teacher">
      <img src="${teacher}" width="42" height="42" alt="">
      <p class="trial-say" id="trial-say"></p>
    </div>
    <div class="trial-body" id="trial-body"></div>`;

  const heading = section.querySelector<HTMLElement>("#trial-title")!;
  const pips = section.querySelector<HTMLOListElement>(".trial-pips")!;
  const say = section.querySelector<HTMLElement>("#trial-say")!;
  const body = section.querySelector<HTMLElement>("#trial-body")!;
  const playStamp = makeStamp();

  // Transient UI state only; everything else comes from `deps.current()` on every render.
  let screen: TrialScreen = "auto";
  let handling = false;
  // A double tap must not land on the next card's buttons (for example「あとで かく」 right after「これで こたえる」).
  let settleUntil = 0;
  let active: Stroke | null = null;
  let shownPips = -1;
  let sheet: HTMLCanvasElement | null = null;

  function run(): TrialRun | null { return deps.current().trial; }

  function renderPips(trial: TrialRun | null, card: TrialCard): void {
    pips.hidden = !trial || card === "intro";
    if (!trial || pips.hidden) {
      shownPips = -1;
      return;
    }
    const states = pipStates(trial);
    const filled = states.filter(Boolean).length;
    pips.setAttribute("aria-label", pipsLabel(trial));
    pips.innerHTML = states.map((on, index) =>
      `<li class="pip${on ? " on" : ""}${on && index === filled - 1 && shownPips >= 0 && filled > shownPips ? " just" : ""}"></li>`,
    ).join("");
    shownPips = filled;
  }

  function sentence(item: Item): string {
    if (item.task === "read") return `<p class="trial-sentence">${item.before}<span class="assessed">${item.term}</span>${item.after}</p>`;
    if (item.task === "write") {
      return `<p class="trial-sentence">${item.before}<span class="write-box"><span aria-hidden="true">□</span><small class="write-kana">${item.kana}</small></span>${item.after}</p>`;
    }
    return "";
  }

  function submitButton(item: Item, enabled: boolean): string {
    return `<button type="button" class="trial-submit" data-act="submit" data-item="${item.id}" ${enabled ? "" : "disabled"}>${copy.submit}</button>`;
  }

  function numberButtons(values: readonly number[], chosen: number | null): string {
    return `<div class="number-grid" role="group" aria-label="${copy.numbers}">${values.map((n) =>
      `<button type="button" data-choice="${n}" aria-pressed="${n === chosen}">${n}</button>`).join("")}</div>`;
  }

  function itemHtml(item: Item, trial: TrialRun): string {
    const { pending } = trial;
    switch (item.task) {
      case "read": {
        const layout = tileLayout(item);
        const used = usedTiles(layout, pending.tiles);
        const cells = pending.tiles.map((kana) => `<span class="answer-cell">${kana}</span>`).join("");
        return `${sentence(item)}
          <div class="answer-cells" role="group" aria-label="${copy.answer}">${cells ||
            `<span class="answer-empty">${copy.emptyAnswer}</span>`}</div>
          <div class="tile-grid" role="group" aria-label="${copy.tiles}">${layout.map((kana, index) =>
            `<button type="button" data-tile="${index}" ${used[index] ? "disabled" : ""}>${kana}</button>`).join("")}</div>
          <div class="choices">
            <button type="button" data-act="erase" ${pending.tiles.length ? "" : "disabled"}>${copy.erase}</button>
            ${submitButton(item, pending.tiles.length > 0)}
          </div>`;
      }
      case "order":
        return `<canvas class="order-canvas" width="400" height="400" role="img" aria-label="${copy.order}"></canvas>
          ${numberButtons(brushLessons[item.kanji].guide.map((_, index) => index + 1), pending.choice)}
          <div class="choices single">${submitButton(item, pending.choice !== null)}</div>`;
      case "count":
        return `<p class="count-glyph">${item.kanji}</p>
          ${numberButtons(item.choices, pending.choice)}
          <div class="choices single">${submitButton(item, pending.choice !== null)}</div>`;
      case "write": {
        const uncertain = pending.uncertain;
        const choices = uncertain ? uncertainChoices(trial) : [];
        const card = choices.map((choice) => `<button type="button" data-act="${choice}">${copy[choice]}</button>`).join("");
        return `${sentence(item)}
          <canvas class="trial-sheet" width="800" height="800" role="img" aria-label="${copy.sheet}"></canvas>
          ${uncertain ? `<div class="choices uncertain-card${choices.length === 1 ? " single" : ""}">${card}</div>`
            : `<div class="choices write-controls">
              <button type="button" data-act="undo" ${pending.draft.length ? "" : "disabled"}>${copy.undo}</button>
              <button type="button" data-act="rewrite" ${pending.draft.length ? "" : "disabled"}>${copy.rewrite}</button>
              ${submitButton(item, pending.draft.length > 0)}
            </div>`}`;
      }
    }
  }

  function drawOrder(item: OrderItem): void {
    const canvas = body.querySelector<HTMLCanvasElement>(".order-canvas");
    if (!canvas) return;
    const context = canvas.getContext("2d")!;
    context.setTransform(canvas.width / plane, 0, 0, canvas.height / plane, 0, 0);
    context.clearRect(0, 0, plane, plane);
    const { guide } = brushLessons[item.kanji];
    drawInk(context, guide, "#b1a696", 10);
    drawInk(context, [guide[item.stroke - 1]], "#b53c31", 18);
  }

  function drawSheet(): void {
    const trial = run();
    if (!sheet || !trial) return;
    const context = sheet.getContext("2d")!;
    context.setTransform(sheet.width / plane, 0, 0, sheet.height / plane, 0, 0);
    context.clearRect(0, 0, plane, plane);
    const ink: Ink = active ? [...trial.pending.draft, active] : trial.pending.draft;
    drawInk(context, ink, inkColor, 9);
  }

  function attachSheet(): void {
    sheet = body.querySelector<HTMLCanvasElement>(".trial-sheet");
    if (!sheet) return;
    active = null;
    attachInkInput(sheet, {
      canDraw: () => {
        if (performance.now() < settleUntil) return false; // the second tap of a double tap on「これで こたえる」
        const trial = run();
        return !!trial && !trial.pending.uncertain && currentItem(deps.current())?.task === "write";
      },
      onRedraw: (stroke) => {
        active = stroke;
        drawSheet();
      },
      onStroke: (stroke) => {
        active = null;
        const trial = run();
        if (!trial || trial.pending.uncertain) return;
        trial.pending.draft.push(stroke);
        deps.persist();
        refreshWriting();
      },
    });
    drawSheet();
  }

  /** After a stroke: redraw and update the buttons without rebuilding the sheet. */
  function refreshWriting(): void {
    const trial = run();
    if (!trial) return;
    const hasInk = trial.pending.draft.length > 0;
    for (const act of ["undo", "rewrite", "submit"]) {
      const button = body.querySelector<HTMLButtonElement>(`[data-act="${act}"]`);
      if (button) button.disabled = !hasInk;
    }
    drawSheet();
  }

  function render(next: TrialScreen = screen): void {
    screen = next;
    const p = deps.current();
    const card = trialScreenFor(p, screen);
    const trial = p.trial;
    renderPips(trial, card);
    section.dataset.card = card;
    sheet = null;
    active = null;

    if (card === "intro") {
      say.innerHTML = copy.intro;
      body.innerHTML = `<div class="choices single"><button type="button" data-act="start">${copy.start}</button></div>`;
      return;
    }
    if (card === "result" || !trial) {
      // step 12 replaces this: the result screen, pass ceremony and suggestion card.
      say.innerHTML = copy.done;
      body.innerHTML = `<div class="choices single"><button type="button" data-act="leave">${copy.doneToMap}</button></div>`;
      return;
    }
    if (card === "rest") {
      say.innerHTML = resultLines.rest;
      body.innerHTML = `<div class="choices rest-card">
        <button type="button" data-act="resume">${copy.resume}</button>
        <button type="button" data-act="rest-leave">${copy.toMap}</button></div>`;
      return;
    }
    const item = currentItem(p);
    if (!item) {
      say.innerHTML = "";
      body.innerHTML = "";
      return;
    }
    say.innerHTML = card === "uncertain" ? resultLines.uncertain : trialPrompts[item.task];
    body.dataset.task = item.task;
    body.innerHTML = itemHtml(item, trial);
    if (item.task === "order") drawOrder(item);
    if (item.task === "write") attachSheet();
  }

  function focusHeading(): void {
    heading.focus({ preventScroll: true });
    if (heading.getBoundingClientRect().top < 0) heading.scrollIntoView({ block: "start" });
  }

  /** Re-renders after an edit inside the item and puts focus back on the matching control. */
  function refocus(selector: string): void {
    render();
    const target = [selector, '[data-act="submit"]', "button:not(:disabled)"]
      .map((query) => body.querySelector<HTMLButtonElement>(query))
      .find((button) => button && !button.disabled);
    target?.focus({ preventScroll: true });
  }

  /** A step that changes the card: save, render the next card, focus its heading. */
  function transition(): void {
    deps.persist();
    // A save adopted from another tab may have moved the player elsewhere; that place's render owns the screen.
    if (deps.current().place !== "trial" || section.hidden) return;
    render("auto");
    focusHeading();
    settleUntil = performance.now() + 400;
  }

  function submit(itemId: string): void {
    const p = deps.current();
    const item = currentItem(p);
    const trial = p.trial;
    if (!item || !trial || item.id !== itemId) return;
    let value: AnswerValue | null = null;
    if (item.task === "read" && trial.pending.tiles.length > 0) value = trial.pending.tiles.join("");
    if ((item.task === "order" || item.task === "count") && trial.pending.choice !== null) value = trial.pending.choice;
    if (item.task === "write" && trial.pending.draft.length > 0) value = trial.pending.draft;
    if (value === null) return;
    const result: AnswerResult = answerItem(p, item.id, value, deps.day());
    if (result === "ignored") return;
    if ((result === "advanced" || result === "finished") && deps.soundOn()) void playStamp();
    transition();
  }

  section.addEventListener("click", (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>("button");
    if (!button || button.disabled || handling || performance.now() < settleUntil) return;
    handling = true;
    try {
      handle(button);
    } finally {
      handling = false;
    }
  });

  function handle(button: HTMLButtonElement): void {
    const p = deps.current();
    const trial = p.trial;
    const { act, tile, choice } = button.dataset;

    if (act === "start") {
      if (trial || startRun(p, deps.day())) transition();
      else render("auto");
      return;
    }
    if (act === "leave") {
      deps.leave();
      return;
    }
    if (!trial) return;
    const item = currentItem(p);

    switch (act) {
      case "submit":
        button.disabled = true;
        submit(button.dataset.item ?? "");
        return;
      case "resume":
      case "rest-leave":
        if (!restDue(p)) return;
        trial.restSeen = true;
        if (act === "resume") transition();
        else {
          deps.persist();
          deps.leave();
        }
        return;
      case "retry":
        if (retryWriting(p)) transition();
        return;
      case "defer":
        if (deferItem(p)) transition();
        return;
      case "next":
        if (giveUpUnclear(p, deps.day()) !== "ignored") transition();
        return;
      case "erase":
        if (item?.task !== "read" || trial.pending.tiles.length === 0) return;
        trial.pending.tiles.pop();
        deps.persist();
        refocus('[data-act="erase"]');
        return;
      case "undo":
      case "rewrite":
        if (item?.task !== "write" || trial.pending.uncertain || trial.pending.draft.length === 0) return;
        if (act === "undo") trial.pending.draft.pop();
        else trial.pending.draft = [];
        deps.persist();
        refocus(`[data-act="${act}"]`);
        return;
    }
    if (tile !== undefined && item?.task === "read") {
      const layout = tileLayout(item);
      const index = Number(tile);
      if (usedTiles(layout, trial.pending.tiles)[index] !== false) return;
      trial.pending.tiles.push(layout[index]);
      deps.persist();
      refocus(`[data-tile="${index}"]`);
      return;
    }
    if (choice !== undefined && (item?.task === "order" || item?.task === "count")) {
      trial.pending.choice = Number(choice);
      deps.persist();
      refocus(`[data-choice="${choice}"]`);
    }
  }

  return { render };
}
