import "./trial.css";
import teacher from "./assets/sprites/brush_teacher.png";
import collarArt from "./assets/sprites/collar_10.png";
import collarGlint from "./assets/sprites/collar_10__glint.png";
import hanamaru from "./assets/sprites/stamp_hanamaru.png";
import pupArt from "./assets/sprites/trainee.png";
import { plane } from "./brush";
import { guideFor } from "./strokes";
import type { BrushCharacter, BrushMode, Ink, Stroke } from "./brush";
import { itemById, resultLines, tileLayout, trialPrompts } from "./curriculum-items";
import type { Item, OrderItem } from "./curriculum-items";
import { attachInkInput, drawInk } from "./ink-pad";
import type { Progress } from "./progress";
import { ruby } from "./scenes";
import {
  answerItem, answeredCount, collarBadge, currentItem, deferItem, giveUpUnclear, isDeferred, maxWritingRetries, passes, restDue,
  retryUnlocked, retryWriting, startErrand, startRun, trialId, useHint,
} from "./trial";
import type { AnswerResult, AnswerValue, TaskTally, TrialRecord, TrialResponse, TrialRun } from "./trial";
import { tasks } from "./curriculum";
import type { Task } from "./curriculum";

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

/**
 * The intro's「はじめる」: resume an active trial-kind run, otherwise start a new one. An open practice (しゅくだい) run
 * never blocks the unlocked retry: `startRun` replaces it and clears the errand (design §5.5). Its answered items
 * already recorded their evidence when answered, so nothing is lost or counted twice.
 */
export function beginTrial(p: Progress, day: number): boolean {
  return p.trial?.kind === "trial" || startRun(p, day);
}

/**
 * After a run that did not pass: "offer" the retry (「もういちど うける」) once it is unlocked, "hint" that the
 * homework unlocks it while the homework is still open, otherwise nothing (decision a2d1fb0).
 */
export function retryChoice(p: Progress, day: number): "offer" | "hint" | null {
  const record = p.trials[trialId];
  if (!record || record.runs === 0 || p.badges[collarBadge] || p.trial?.kind === "trial") return null;
  if (retryUnlocked(p, day)) return "offer";
  return p.errand && !p.errand.done ? "hint" : null;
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

export type Stamp = "◎" | "○" | "△";

/** A task row's stamp on the result screen: all correct ◎, some ○, none △ (an unclear item counts as not correct). */
export function taskStamp(tally: TaskTally): Stamp {
  if (tally.correct === tally.total) return "◎";
  return tally.correct > 0 ? "○" : "△";
}

export interface ResultRow {
  task: Task; tally: TaskTally; stamp: Stamp;
  items: { item: Item; response: TrialResponse | undefined }[];
}

/** The result screen's four rows (よみ, かく, かきじゅん, かくすう) from the last finished trial run, items in slot order. */
export function resultRows(record: TrialRecord): ResultRow[] {
  const { last, lastRun } = record;
  if (!last || !lastRun) return [];
  const runItems = [...new Set(lastRun.order)].map((id) => itemById(id)).filter((item) => item !== undefined);
  return tasks.map((task) => ({
    task, tally: last[task], stamp: taskStamp(last[task]),
    items: runItems.filter((item) => item.task === task).map((item) => ({ item, response: lastRun.responses[item.id] })),
  }));
}

/** Practice「ヒント」: the correct start of the chosen tiles plus the next answer kana; null once the answer is complete. */
export function hintTiles(answer: string, chosen: readonly string[]): string[] | null {
  const kana = [...answer];
  let keep = 0;
  while (keep < chosen.length && keep < kana.length && chosen[keep] === kana[keep]) keep++;
  if (keep === kana.length && chosen.length === kana.length) return null;
  return kana.slice(0, Math.min(keep, kana.length - 1) + 1);
}

// ---------------------------------------------------------------- Copy (design §4.1, content appendix)

export const trialCopy = {
  title: `${ruby("町", "まち")}の おためし（10${ruby("級", "きゅう")}）`,
  intro: `${ruby("町", "まち")}の おためしだよ。8${ruby("問", "もん")} あるけど、${ruby("途中", "とちゅう")}で やめても ${ruby("大丈夫", "だいじょうぶ")}。`,
  start: `${ruby("始", "はじ")}める`,
  erase: `${ruby("消", "け")}す`,
  submit: `これで ${ruby("答", "こた")}える`,
  undo: `${ruby("一", "ひと")}つ ${ruby("戻", "もど")}す`,
  rewrite: `${ruby("書", "か")}き${ruby("直", "なお")}す`,
  retry: `もう ${ruby("一度", "いちど")} ${ruby("書", "か")}く`,
  defer: `${ruby("後", "あと")}で ${ruby("書", "か")}く`,
  next: `${ruby("次", "つぎ")}へ`,
  resume: `${ruby("続", "つづ")}ける`,
  toMap: `${ruby("地図", "ちず")}へ ${ruby("戻", "もど")}る`,
  doneToMap: `${ruby("地図", "ちず")}へ`,
  emptyAnswer: `まだ ${ruby("選", "えら")}んで いないよ`,
  // Step 12: result screen, pass ceremony and しゅくだい (design §4.1, §4.3; appendix copy is in curriculum-items).
  rows: {
    read: `${ruby("読", "よ")}み`, write: `${ruby("書", "か")}き`, order: `${ruby("書", "か")}き${ruby("順", "じゅん")}`, count: `${ruby("画数", "かくすう")}`,
  } as Record<Task, string>,
  unclearNote: `${ruby("見", "み")}えなかった`,
  mine: `きみの ${ruby("字", "じ")}`,
  model: `お${ruby("手本", "てほん")}`,
  readingAnswer: (kana: string) => `${ruby("答", "こた")}え：${kana}`,
  orderAnswer: (n: number) => `${ruby("答", "こた")}え：${n}${ruby("画目", "かくめ")}`,
  countAnswer: (n: number) => `${ruby("答", "こた")}え：${n}${ruby("画", "かく")}`,
  wear: `${ruby("首輪", "くびわ")}を つける`,
  homework: `${ruby("宿題", "しゅくだい")}を する`,
  tryIt: "やってみる",
  homeworkTitle: `${ruby("宿題", "しゅくだい")}`,
  homeworkDone: `${ruby("宿題", "しゅくだい")} できた`,
  // Round 2 (decision a2d1fb0), provisional copy listed in the content appendix.
  retryHint: `${ruby("宿題", "しゅくだい")}を したら、また ${ruby("受", "う")}けられるよ。`,
  retryTrial: `もう ${ruby("一度", "いちど")} ${ruby("受", "う")}ける`,
  stampLegend: [`◎ ${ruby("全部", "ぜんぶ")} できた`, "○ いくつか できた", "△ これから"],
  again: `もう ${ruby("一度", "いちど")} ${ruby("見", "み")}てみよう。`,
  reveal: `${ruby("答", "こた")}えは これだよ。`,
  hint: "ヒント",
  peek: `お${ruby("手本", "てほん")}を ちらっと ${ruby("見", "み")}る`,
  trace: `${ruby("習字", "しゅうじ")}で なぞる`,
  /** Attribute text (`aria-label`): the same wording with bare kanji, never ruby (design R13). */
  aria: {
    sheet: "答えを 書く 紙",
    order: "太い 赤い 線が ある 漢字の 絵",
    answer: "答え",
    tiles: "文字",
    numbers: "数",
    stampNames: { "◎": "全部 できた", "○": "できた ものが ある", "△": "これから" } as Record<Stamp, string>,
    mine: "きみの 字",
    model: "お手本",
    collar: "10級の 首輪",
    pips: (total: number, done: number): string => `${total}問の うち ${done}問 終わったよ`,
  },
};
const copy = trialCopy;

/** How long「おてほんを ちらっと 見る」 shows the model. */
const peekMs = 1500;

const inkColor = "#292623";
const modelColor = "#c9bba4";

function pipsLabel(run: TrialRun): string {
  const states = pipStates(run);
  return copy.aria.pips(states.length, states.filter(Boolean).length);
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
      <span class="trial-teacher-art"><img src="${teacher}" width="42" height="42" alt="">
        <img class="trial-hanamaru" src="${hanamaru}" width="26" height="26" alt="はなまる" hidden></span>
      <p class="trial-say" id="trial-say"></p>
    </div>
    <div class="trial-body" id="trial-body"></div>`;

  const heading = section.querySelector<HTMLElement>("#trial-title")!;
  const pips = section.querySelector<HTMLOListElement>(".trial-pips")!;
  const say = section.querySelector<HTMLElement>("#trial-say")!;
  const body = section.querySelector<HTMLElement>("#trial-body")!;
  const stamp = section.querySelector<HTMLImageElement>(".trial-hanamaru")!;
  const playStamp = makeStamp();

  // Transient UI state only; everything else comes from `deps.current()` on every render.
  let screen: TrialScreen = "auto";
  let handling = false;
  // A double tap must not land on the next card's buttons (for example「あとで かく」 right after「これで こたえる」).
  let settleUntil = 0;
  let active: Stroke | null = null;
  let shownPips = -1;
  let sheet: HTMLCanvasElement | null = null;
  // Practice: the answer shown after a second miss (then「つぎへ」), and the closing card once the errand is done. Both
  // are view-only; a reload lands on the next item or the result screen, which is fine (task file §4.5).
  let reveal: { item: Item; errand: number } | null = null;
  let closing: number | null = null; // the finished errand's createdOn
  let peekUntil = 0;
  let peekTimer = 0;
  const opened = new Set<Task>();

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
    return `<div class="number-grid" role="group" aria-label="${copy.aria.numbers}">${values.map((n) =>
      `<button type="button" data-choice="${n}" aria-pressed="${n === chosen}">${n}</button>`).join("")}</div>`;
  }

  function itemHtml(item: Item, trial: TrialRun): string {
    const { pending } = trial;
    const practice = trial.kind === "practice";
    switch (item.task) {
      case "read": {
        const layout = tileLayout(item);
        const used = usedTiles(layout, pending.tiles);
        const cells = pending.tiles.map((kana) => `<span class="answer-cell">${kana}</span>`).join("");
        const hint = practice
          ? `<div class="practice-tools"><button type="button" data-act="hint" ${hintTiles(item.answer, pending.tiles) ? "" : "disabled"}>${copy.hint}</button></div>`
          : "";
        return `${sentence(item)}${hint}
          <div class="answer-cells" role="group" aria-label="${copy.aria.answer}">${cells ||
            `<span class="answer-empty">${copy.emptyAnswer}</span>`}</div>
          <div class="tile-grid" role="group" aria-label="${copy.aria.tiles}">${layout.map((kana, index) =>
            `<button type="button" data-tile="${index}" ${used[index] ? "disabled" : ""}>${kana}</button>`).join("")}</div>
          <div class="choices">
            <button type="button" data-act="erase" ${pending.tiles.length ? "" : "disabled"}>${copy.erase}</button>
            ${submitButton(item, pending.tiles.length > 0)}
          </div>`;
      }
      case "order": {
        const errand = deps.current().errand;
        const trace = practice && errand?.brushLink
          ? `<div class="practice-tools"><button type="button" data-act="trace">${copy.trace}</button></div>` : "";
        return `<canvas class="order-canvas" width="400" height="400" role="img" aria-label="${copy.aria.order}"></canvas>${trace}
          ${numberButtons(guideFor(item.kanji)!.strokes.map((_, index) => index + 1), pending.choice)}
          <div class="choices single">${submitButton(item, pending.choice !== null)}</div>`;
      }
      case "count":
        return `<p class="count-glyph">${item.kanji}</p>
          ${numberButtons(item.choices, pending.choice)}
          <div class="choices single">${submitButton(item, pending.choice !== null)}</div>`;
      case "write": {
        const uncertain = pending.uncertain;
        const choices = uncertain ? uncertainChoices(trial) : [];
        const card = choices.map((choice) => `<button type="button" data-act="${choice}">${copy[choice]}</button>`).join("");
        const peek = practice ? `<div class="practice-tools"><button type="button" data-act="peek">${copy.peek}</button></div>` : "";
        return `${sentence(item)}${peek}
          <canvas class="trial-sheet" width="800" height="800" role="img" aria-label="${copy.aria.sheet}"></canvas>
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
    if (canvas) drawOrderOn(canvas, item);
  }

  function drawOrderOn(canvas: HTMLCanvasElement, item: OrderItem): void {
    const context = canvas.getContext("2d")!;
    context.setTransform(canvas.width / plane, 0, 0, canvas.height / plane, 0, 0);
    context.clearRect(0, 0, plane, plane);
    const guide = guideFor(item.kanji)!.strokes;
    drawInk(context, guide, "#b1a696", 10);
    drawInk(context, [guide[item.stroke - 1]], "#b53c31", 18);
  }

  function drawSheet(): void {
    const trial = run();
    if (!sheet || !trial) return;
    const context = sheet.getContext("2d")!;
    context.setTransform(sheet.width / plane, 0, 0, sheet.height / plane, 0, 0);
    context.clearRect(0, 0, plane, plane);
    const item = currentItem(deps.current());
    if (item?.task === "write" && performance.now() < peekUntil) drawInk(context, guideFor(item.answer)!.strokes, modelColor, 9);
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

  // ---------------------------------------------------------------- Result screen (design §4.1)

  function resultItemHtml(item: Item, index: number): string {
    switch (item.task) {
      case "read":
        // The term is no longer assessed here, so it carries ruby.
        return `<p class="trial-sentence">${item.before}<span class="assessed">${ruby(item.term, item.answer)}</span>${item.after}</p>
          <p class="result-answer">${copy.readingAnswer(item.answer)}</p>`;
      case "write":
        return `<p class="trial-sentence">${item.before}${ruby(item.answer, item.kana)}${item.after}</p>
          <div class="ink-pair">
            <figure><canvas class="mini-sheet" width="240" height="240" data-mine="${index}" role="img" aria-label="${copy.aria.mine}"></canvas><figcaption>${copy.mine}</figcaption></figure>
            <figure><canvas class="mini-sheet" width="240" height="240" data-model="${item.answer}" role="img" aria-label="${copy.aria.model}"></canvas><figcaption>${copy.model}</figcaption></figure>
          </div>`;
      case "order":
        return `<canvas class="order-canvas mini" width="240" height="240" data-order="${item.id}" role="img" aria-label="${copy.aria.order}"></canvas>
          <p class="result-answer">${copy.orderAnswer(item.answer)}</p>`;
      case "count":
        return `<p class="count-glyph mini">${item.kanji}</p><p class="result-answer">${copy.countAnswer(item.answer)}</p>`;
    }
  }

  function resultHtml(p: Progress, rows: ResultRow[], passed: boolean): string {
    const errand = p.errand;
    const rowsHtml = rows.map((row) => {
      const id = `result-${row.task}`;
      const open = opened.has(row.task);
      const note = row.task === "write" && row.tally.unclear > 0 ? `<span class="result-note">${copy.unclearNote}</span>` : "";
      return `<li class="result-row">
        <button type="button" class="result-toggle" data-row="${row.task}" aria-expanded="${open}" aria-controls="${id}">
          <span class="result-label">${copy.rows[row.task]}</span>${note}
          <span class="result-stamp" role="img" aria-label="${copy.aria.stampNames[row.stamp]}">${row.stamp}</span>
        </button>
        <ol class="result-items" id="${id}" ${open ? "" : "hidden"}>${row.items.map(({ item }, index) =>
          `<li data-task="${item.task}">${resultItemHtml(item, index)}</li>`).join("")}</ol>
      </li>`;
    }).join("");
    const ceremony = passed
      ? `<div class="collar-ceremony" role="img" aria-label="${copy.aria.collar}">
          <span class="collar-pup"><img src="${pupArt}" alt=""><img src="${collarArt}" alt=""><img class="collar-glint" src="${collarGlint}" alt=""></span>
        </div>` : "";
    // On a pass the suggestion line is already in the teacher's words, so the card holds only the button.
    const retry = passed ? null : retryChoice(p, deps.day());
    const retryHtml = retry === "offer" ? `<button type="button" data-act="start">${copy.retryTrial}</button>`
      : retry === "hint" ? `<p class="retry-hint">${copy.retryHint}</p>` : "";
    const card = errand
      ? `<div class="suggestion-card">${passed ? "" : `<p>${errand.line}</p>`}${errand.done
        ? `<p class="suggestion-done">${copy.homeworkDone}</p>`
        : `<button type="button" data-act="errand">${passed ? copy.tryIt : copy.homework}</button>`}${retryHtml}</div>`
      : retryHtml ? `<div class="suggestion-card">${retryHtml}</div>` : "";
    const leave = passed
      ? `<div class="choices single"><button type="button" class="wear-collar" data-act="leave">${copy.wear}</button></div>`
      : `<div class="choices single"><button type="button" data-act="leave">${copy.doneToMap}</button></div>`;
    return `${ceremony}<ul class="result-rows">${rowsHtml}</ul><p class="stamp-legend">${copy.stampLegend.map((entry) => `<span>${entry}</span>`).join("")}</p>${card}${leave}`;
  }

  function drawResult(rows: ResultRow[]): void {
    const write = rows.find((row) => row.task === "write");
    for (const canvas of body.querySelectorAll<HTMLCanvasElement>(".mini-sheet")) {
      const context = canvas.getContext("2d")!;
      context.setTransform(canvas.width / plane, 0, 0, canvas.height / plane, 0, 0);
      context.clearRect(0, 0, plane, plane);
      const { mine, model } = canvas.dataset;
      if (model) drawInk(context, guideFor(model as BrushCharacter)!.strokes, inkColor, 12);
      if (mine !== undefined) drawInk(context, write?.items[Number(mine)]?.response?.ink ?? [], inkColor, 12);
    }
    for (const canvas of body.querySelectorAll<HTMLCanvasElement>("[data-order]")) {
      const item = itemById(canvas.dataset.order ?? "");
      if (item?.task === "order") drawOrderOn(canvas, item);
    }
  }

  function renderResult(p: Progress): void {
    const record = p.trials[trialId]!;
    const rows = resultRows(record);
    const passed = !!record.last && passes(record.last);
    stamp.hidden = !passed;
    say.innerHTML = !passed ? resultLines.notPassed
      : p.errand ? resultLines.passWithMisses.replace("{suggestion}", p.errand.line) : resultLines.perfect;
    body.innerHTML = resultHtml(p, rows, passed);
    drawResult(rows);
  }

  // ---------------------------------------------------------------- Practice reveal and closing cards (design §4.3)

  function revealHtml(item: Item): string {
    switch (item.task) {
      case "read":
        return `<p class="trial-sentence">${item.before}<span class="assessed">${ruby(item.term, item.answer)}</span>${item.after}</p>
          <p class="result-answer big">${copy.readingAnswer(item.answer)}</p>`;
      case "write":
        return `<p class="trial-sentence">${item.before}${ruby(item.answer, item.kana)}${item.after}</p>
          <canvas class="mini-sheet reveal-model" width="240" height="240" data-model="${item.answer}" role="img" aria-label="${copy.aria.model}"></canvas>
          <p class="result-answer big">${ruby(item.answer, item.kana)}</p>`;
      case "order":
        return `<canvas class="order-canvas" width="400" height="400" data-order="${item.id}" role="img" aria-label="${copy.aria.order}"></canvas>
          <p class="result-answer big">${copy.orderAnswer(item.answer)}</p>`;
      case "count":
        return `<p class="count-glyph">${item.kanji}</p><p class="result-answer big">${copy.countAnswer(item.answer)}</p>`;
    }
  }

  /** Drops view-only practice cards that no longer match the saved progress (another tab, a reload, a new errand). */
  function settleTransient(p: Progress): void {
    const createdOn = p.errand?.createdOn;
    if (closing !== null && (p.trial !== null || !p.errand?.done || createdOn !== closing)) closing = null;
    if (reveal && (createdOn !== reveal.errand ||
      (p.trial?.kind === "practice" ? p.trial.responses[reveal.item.id] === undefined : closing === null))) reveal = null;
  }

  function render(next: TrialScreen = screen): void {
    screen = next;
    const p = deps.current();
    settleTransient(p);
    const card = trialScreenFor(p, screen);
    const trial = p.trial;
    const practice = trial?.kind === "practice" || reveal !== null || closing !== null;
    heading.innerHTML = practice && screen !== "intro" ? copy.homeworkTitle : copy.title;
    renderPips(practice && !trial ? null : trial, card);
    section.dataset.card = reveal ? "reveal" : closing !== null ? "homework-done" : card;
    section.dataset.kind = practice ? "practice" : "trial";
    sheet = null;
    active = null;
    stamp.hidden = true;
    delete body.dataset.task;

    if (screen !== "intro" && reveal) {
      say.innerHTML = copy.reveal;
      body.dataset.task = reveal.item.task;
      body.innerHTML = `${revealHtml(reveal.item)}
        <div class="choices single"><button type="button" data-act="reveal-next">${copy.next}</button></div>`;
      drawResult([]);
      return;
    }
    if (screen !== "intro" && closing !== null) {
      say.innerHTML = copy.homeworkDone;
      body.innerHTML = retryChoice(p, deps.day()) === "offer"
        ? `<div class="choices single"><button type="button" data-act="start">${copy.retryTrial}</button></div>
          <div class="choices single"><button type="button" data-act="leave">${copy.doneToMap}</button></div>`
        : `<div class="choices single"><button type="button" data-act="leave">${copy.doneToMap}</button></div>`;
      return;
    }
    if (card === "intro") {
      say.innerHTML = copy.intro;
      body.innerHTML = `<div class="choices single"><button type="button" data-act="start">${copy.start}</button></div>`;
      return;
    }
    if (card === "result" || !trial) {
      renderResult(p);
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
    say.innerHTML = card === "uncertain" ? resultLines.uncertain
      : trial.kind === "practice" && trial.pending.tries > 0 ? copy.again : trialPrompts[item.task];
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
    const errand = p.errand;
    const result: AnswerResult = answerItem(p, item.id, value, deps.day());
    if (result === "ignored") return;
    if (trial.kind === "practice") {
      // A second miss records `incorrect`: show the answer before moving on (design §4.3). Practice never stamps.
      if (result !== "missed-once" && trial.responses[item.id]?.outcome === "incorrect" && errand) {
        reveal = { item, errand: errand.createdOn };
      }
      if (result === "finished" && errand) closing = errand.createdOn;
      clearPeek();
    } else if ((result === "advanced" || result === "finished") && deps.soundOn()) void playStamp();
    transition();
  }

  function clearPeek(): void {
    peekUntil = 0;
    window.clearTimeout(peekTimer);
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
      if (beginTrial(p, deps.day())) transition();
      else render("auto");
      return;
    }
    if (act === "leave") {
      reveal = null;
      closing = null;
      deps.leave();
      return;
    }
    if (act === "reveal-next") {
      reveal = null;
      render("auto");
      focusHeading();
      settleUntil = performance.now() + 400;
      return;
    }
    if (button.dataset.row) {
      const task = button.dataset.row as Task;
      const open = !opened.has(task);
      if (open) opened.add(task);
      else opened.delete(task);
      button.setAttribute("aria-expanded", String(open));
      const panel = section.querySelector<HTMLElement>(`#result-${task}`);
      if (panel) panel.hidden = !open;
      return;
    }
    if (act === "errand") {
      opened.clear();
      if (startErrand(p, deps.day())) transition();
      else render("auto");
      return;
    }
    if (!trial) return;
    const item = currentItem(p);

    switch (act) {
      case "hint": {
        if (trial.kind !== "practice" || item?.task !== "read") return;
        const tiles = hintTiles(item.answer, trial.pending.tiles);
        if (!tiles) return;
        trial.pending.tiles = tiles;
        useHint(p);
        deps.persist();
        refocus('[data-act="hint"]');
        return;
      }
      case "peek":
        if (trial.kind !== "practice" || item?.task !== "write") return;
        useHint(p);
        deps.persist();
        peekUntil = performance.now() + peekMs;
        window.clearTimeout(peekTimer);
        peekTimer = window.setTimeout(() => { peekUntil = 0; drawSheet(); }, peekMs);
        drawSheet();
        return;
      case "trace": {
        const errand = p.errand;
        if (trial.kind !== "practice" || !errand?.brushLink) return;
        deps.brush(errand.kanji as BrushCharacter, "trace");
        return;
      }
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
