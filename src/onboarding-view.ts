import hachimakiPup from "./assets/sprites/trainee_hachimaki.png";
import { gradeLabel } from "./chapters";
import type { ChapterEntry } from "./chapters";
import { commitName, pickerOptions, startPicker } from "./onboarding";
import type { Progress } from "./progress";
import { escapeHtml, hasKanji, nameSuggestions, pupName, pupNamePlain, validateName } from "./pup-name";
import type { NameError, PupName } from "./pup-name";
import { ruby } from "./scenes";

// The name sheet (player-onboarding contract C8, design §4.1, §5.2). All copy is design §A.6, approved 2026-12-04; the
// follow-up's reading prompt and N1 wording are provisional. The name stays on the device (R7): this module logs nothing
// and sends nothing, and every typed value is escaped.

export interface SheetState { mode: "new" | "rename"; name: string; reading: string; error: NameError | null }

const name = ruby("名前", "なまえ");
const yomikata = `${ruby("読", "よ")}み${ruby("方", "かた")}`;
const ireru = `${ruby("入", "い")}れ`;
const moji = ruby("文字", "もじ");
/** The rename dialog's heading (appendix B row 185). */
const renameHeading = `${name}を ${ruby("変", "か")}える`;

const errorText: Record<NameError, string> = {
  empty: `${name}を ${ireru}てね`,
  long: `8${moji}までに してね`,
  space: `${ruby("空白", "くうはく")}は ${ireru}ないでね`,
  chars: `${ruby("使", "つか")}えない ${moji}が あるよ`,
  "reading-needed": `${yomikata}も ${ireru}てね`,
  "reading-chars": `${yomikata}は ひらがなで ${ireru}てね`,
  "reading-long": `${yomikata}は 12${moji}までに してね`,
};

/** The §A.6 message for a rejected name. */
export function nameErrorText(error: NameError): string {
  return errorText[error];
}

/** N1: the move-in line (いつか added in the follow-up of 2026-12-04; provisional). */
export function moveInLine(p: { pup: PupName | null }): string {
  return `${pupName(p)}、いつか ${ruby("一級", "いっきゅう")}を めざす。`;
}

/** §A.6 renamed status: 「名前を {名前}に したよ。」 (ruby HTML, name escaped). */
export function renamedLine(p: { pup: PupName | null }): string {
  return `${name}を ${pupName(p)}に したよ。`;
}

/** N2: the move-in stage's accessible name (bare kanji; set it with setAttribute). */
export function moveInStageLabel(p: { pup: PupName | null }): string {
  return `はちまきを した ${pupNamePlain(p, "子犬")}が 荷物を 運んでくる`;
}

/** Attributes for a text field typed with a Japanese IME on a phone. */
const fieldAttributes = 'type="text" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" lang="ja"';

/**
 * The reading block for a kanji name. Follow-up 2026-12-04 (provisional copy): a friendly question above the field
 * replaces the small hint below it, so a child who typed 花子 sees what to do next.
 */
function readingFieldHtml(reading: string): string {
  return `<p id="pup-reading-hint" class="reading-prompt">${ruby("漢字", "かんじ")}の ${name}だね。なんて ${ruby("読", "よ")}むの？ ひらがなで ${ireru}てね。</p>
    <label for="pup-reading">${yomikata}（ひらがな）</label>
    <input id="pup-reading" ${fieldAttributes} aria-describedby="pup-reading-hint pup-error" value="${escapeHtml(reading)}">`;
}

export function nameSheetHtml(state: SheetState): string {
  const valid = validateName(state.name, state.reading).ok;
  const suggestions = nameSuggestions.map((s) => `<button type="button" data-suggest="${s}">${s}</button>`).join("");
  const cancel = state.mode === "rename" ? '<button type="button" id="pup-cancel">やめる</button>' : "";
  return `<div class="onboarding-sheet paper">
    <img src="${hachimakiPup}" class="onboarding-pup" alt="" draggable="false">
    <h2 id="onboarding-title" tabindex="-1">${state.mode === "rename" ? renameHeading : "はじめまして"}</h2>
    <p class="onboarding-prompt">この ${ruby("子犬", "こいぬ")}の ${name}は？</p>
    <label for="pup-name">${name}</label>
    <input id="pup-name" ${fieldAttributes} aria-describedby="pup-name-hint pup-error" value="${escapeHtml(state.name)}">
    <p id="pup-name-hint" class="field-hint">ひらがな・カタカナ・${ruby("漢字", "かんじ")}・ローマ${ruby("字", "じ")}で <span class="keep">8${moji}</span>まで</p>
    <h3 class="sr-only" id="pup-suggest-title">${name}の れい</h3>
    <div class="pup-suggestions" role="group" aria-labelledby="pup-suggest-title">${suggestions}</div>
    <div id="pup-reading-slot">${hasKanji(state.name) ? readingFieldHtml(state.reading) : ""}</div>
    <p id="pup-error" class="feedback" role="status">${state.error ? errorText[state.error] : ""}</p>
    <div class="choices single onboarding-actions"><button type="button" id="pup-commit"${valid ? "" : ' aria-disabled="true"'}>${ruby("決", "き")}める</button>${cancel}</div>
  </div>`;
}

/** The 級 picker (design §2.1 R9, §A.6): one button per option, none preselected, a tap commits. */
export function pickerHtml(options: readonly ChapterEntry[]): string {
  const buttons = options.map((entry) => `<button type="button" class="grade-option" data-grade="${entry.grade}">
      <span class="grade-line">${gradeLabel(entry.grade)}の ${ruby("漢字", "かんじ")}</span>
      <span class="grade-detail">${entry.schoolYear}で ${ruby("習", "なら")}う ${entry.newKanji}${ruby("字", "じ")}</span>
    </button>`).join("");
  return `<div class="onboarding-sheet paper grade-picker">
    <h2 id="onboarding-title" tabindex="-1">どの ${ruby("級", "きゅう")}から はじめる？</h2>
    <div class="grade-options">${buttons}</div>
    <p class="field-hint grade-footer">ほかの ${ruby("級", "きゅう")}は ${ruby("準備中", "じゅんびちゅう")}だよ。</p>
  </div>`;
}

export interface OnboardingDeps {
  current: () => Progress;
  persist: () => boolean;
  registry: () => readonly ChapterEntry[];
  owned: () => ReadonlySet<string>;
  /** After a new-player commit (name or grade): main re-renders and moves focus. */
  done: () => void;
}

/**
 * The onboarding section's one owner (overall review B1): the sheet's ids (`#pup-name`, `#pup-error`,
 * `#onboarding-title` …) exist in one place at a time, so the rename dialog's labels always point at its own fields.
 */
export interface OnboardingView {
  /** Shows the section with the step's sheet, drawn anew; closes a rename dialog left open (another tab's restart). */
  render(step: "name" | "grade"): void;
  /** Hides and empties the section. Every path that stops showing the sheet calls this. */
  hide(): void;
  /** Opens the sheet in `dialog` prefilled with the current name; `onClose(true)` after a saved rename. */
  openRename(dialog: HTMLDialogElement, onClose: (renamed: boolean) => void): void;
}

const readingErrors: readonly NameError[] = ["reading-needed", "reading-chars", "reading-long"];

interface SheetBinding {
  /** Forgets typing state; call when the sheet is drawn anew. */
  reset(): void;
}

/**
 * Binds the sheet's behaviour to `section`. IME-safe (R2): nothing validates or re-renders between compositionstart and
 * compositionend, Enter during composition is ignored, and the fields are never re-rendered while typing, so the caret
 * and the IME state survive. Only the reading block is added or removed as the name gains or loses a kanji.
 * `live` says whether the sheet is on screen (a second scripted click after it closed does nothing); `onValid` gets the
 * validated name; `onCancel` handles やめる.
 */
function bindSheet(section: HTMLElement, live: () => boolean, onValid: (value: PupName) => void, onCancel: () => void): SheetBinding {
  let composing = false;
  /** Fields the player has typed into: an emptied one may say so, an untouched one stays quiet. */
  const touched = new Set<string>();
  /** The error `#pup-error` shows. The live region is written only when it changes, so it is not re-announced per key. */
  let shownError: NameError | null = null;

  const field = (id: string) => section.querySelector<HTMLInputElement>(`#${id}`);
  const nameValue = () => field("pup-name")?.value ?? "";
  const readingValue = () => field("pup-reading")?.value ?? "";
  const showError = (error: NameError | null) => {
    const line = section.querySelector<HTMLElement>("#pup-error");
    if (!line || error === shownError) return;
    shownError = error;
    line.innerHTML = error ? errorText[error] : "";
  };

  /** Recomputes the sheet from the fields. `submitting` shows any error, else only those of a touched, non-empty field. */
  function refresh(submitting = false) {
    const slot = section.querySelector<HTMLElement>("#pup-reading-slot");
    const commit = section.querySelector<HTMLButtonElement>("#pup-commit");
    if (!slot || !commit) return null;
    const kanji = hasKanji(nameValue());
    if (kanji && !field("pup-reading")) {
      slot.innerHTML = readingFieldHtml("");
      // Follow-up 2026-12-04: bring the new question into view without moving focus (refresh never runs mid-composition,
      // and focus stays in the name field, so the IME is not disturbed).
      slot.scrollIntoView({ block: "nearest" });
    }
    if (!kanji && field("pup-reading")) {
      slot.innerHTML = "";
      touched.delete("pup-reading");
    }
    const result = validateName(nameValue(), readingValue());
    // aria-disabled, not disabled: a tap on an invalid 決める still reaches submit(), which says what is missing.
    if (result.ok) commit.removeAttribute("aria-disabled");
    else commit.setAttribute("aria-disabled", "true");
    if (result.ok) showError(null);
    else {
      const owner = readingErrors.includes(result.error) ? "pup-reading" : "pup-name";
      const quiet = !touched.has(owner) && (result.error === "empty" || result.error === "reading-needed");
      showError(submitting || !quiet ? result.error : null);
    }
    return result;
  }

  function submit() {
    // Once committed the sheet closes: a second (scripted) click on the detached button must not save again.
    if (!live()) return;
    const result = refresh(true);
    if (!result) return;
    if (!result.ok) {
      const owner = readingErrors.includes(result.error) ? field("pup-reading") : field("pup-name");
      owner?.focus();
      return;
    }
    // Save exactly what validateName returns (normalised, reading in hiragana): validCurrent rejects anything else.
    onValid(result.value);
  }

  // Review N3: on a short screen the reading field and 決める sit low; WebKit's focus() leaves a field partly below
  // the fold. Centre the focused field (the on-screen keyboard's overlap is checked on a real phone).
  section.addEventListener("focusin", (event) => {
    if (event.target instanceof HTMLInputElement) event.target.scrollIntoView({ block: "center" });
  });
  section.addEventListener("compositionstart", () => { composing = true; });
  section.addEventListener("compositionend", (event) => {
    composing = false;
    const target = event.target as HTMLElement;
    if (target.id) touched.add(target.id);
    refresh();
  });
  section.addEventListener("input", (event) => {
    if (composing || (event as InputEvent).isComposing) return;
    const target = event.target as HTMLElement;
    if (target.id === "pup-name" || target.id === "pup-reading") {
      touched.add(target.id);
      refresh();
    }
  });
  section.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || !(event.target instanceof HTMLInputElement)) return;
    // keyCode 229: Safari's Enter that confirms an IME conversion arrives after compositionend.
    if (composing || event.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    submit();
  });
  section.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button");
    if (!button || !section.contains(button)) return;
    const suggestion = button.dataset.suggest;
    if (suggestion) {
      const input = field("pup-name");
      if (!input) return;
      input.value = suggestion;
      touched.add("pup-name");
      refresh();
      section.querySelector<HTMLButtonElement>("#pup-commit")?.focus();
    } else if (button.id === "pup-commit") submit();
    else if (button.id === "pup-cancel") onCancel();
  });

  return {
    reset() {
      composing = false;
      touched.clear();
      shownError = null;
    },
  };
}

export function mountOnboarding(section: HTMLElement, deps: OnboardingDeps): OnboardingView {
  const sheet = bindSheet(section, () => !section.hidden, (value) => {
    commitName(deps.current(), value, deps.registry(), deps.owned());
    deps.persist();
    deps.done();
  }, () => {});
  const picker = startPicker(deps);
  section.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-grade]");
    if (!button || !section.contains(button) || section.hidden) return;
    picker.choose(button.dataset.grade);
  });
  let renameBinding: SheetBinding | null = null;
  let renameDialog: HTMLDialogElement | null = null;
  let closeRename: ((renamed: boolean) => void) | null = null;

  return {
    render(step) {
      sheet.reset();
      picker.reset();
      // The dialog draws the same ids: close it (no rename) before the section draws them.
      closeRename?.(false);
      section.hidden = false;
      section.innerHTML = step === "grade"
        ? pickerHtml(pickerOptions(deps.registry(), deps.owned()))
        : nameSheetHtml({ mode: "new", name: "", reading: "", error: null });
      section.querySelector<HTMLElement>("#onboarding-title")?.focus({ preventScroll: true });
    },
    hide() {
      section.hidden = true;
      if (!section.firstChild) return;
      section.innerHTML = "";
      sheet.reset();
      picker.reset();
    },
    openRename(dialog, onClose) {
      const close = closeRename = (renamed: boolean) => {
        if (!dialog.open) return;
        closeRename = null;
        dialog.close();
        dialog.innerHTML = "";
        onClose(renamed);
      };
      // Escape (and Android's back) fires `cancel`: close through the same path, with no mutation.
      dialog.oncancel = (event) => { event.preventDefault(); close(false); };
      if (!renameBinding || renameDialog !== dialog) {
        renameDialog = dialog;
        renameBinding = bindSheet(dialog, () => dialog.open, (value) => {
          // A rename changes only the name (commitName on a started save); a failed save keeps the sheet open.
          commitName(deps.current(), value, deps.registry(), deps.owned());
          if (deps.persist()) close(true);
        }, () => close(false));
      }
      renameBinding.reset();
      const p = deps.current();
      dialog.innerHTML = nameSheetHtml({ mode: "rename", name: p.pup?.name ?? "", reading: p.pup?.reading ?? "", error: null });
      dialog.showModal();
      dialog.querySelector<HTMLElement>("#onboarding-title")?.focus({ preventScroll: true });
    },
  };
}
