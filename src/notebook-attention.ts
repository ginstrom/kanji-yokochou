import { markNotebookSeen, setGuideFlag } from "./progress";
import type { Progress } from "./progress";
import { attentionKeys, questCopy, unseenKeys } from "./quests";
import { isStreetOpen } from "./street";

/**
 * The 手帳 that calls for attention (natural play step 10, C10). The dot shows unseen attention keys (D6); a new key set
 * wiggles the visible 手帳 button once, 600 ms after the render, unless a quiet time applies (R15); opening the 手帳 marks
 * every current key seen (R14); the first open explains the 手帳 (R16). The DOM is reached only through the small
 * element shapes below, so the rules are tested over stubs (PD7).
 */

/** What main knows about the screen that a save does not (R15). */
export interface QuietView {
  /** An onboarding step (naming, grade) is on screen. */
  onboarding: boolean;
  replayingMoveIn: boolean;
  /** Mugi's greeting is being replayed from the 手帳. */
  greetingReplay: boolean;
  /** 先生's scene (first visit or replay) is on screen (C7 `teacherSceneShowing`). */
  teacherScene: boolean;
  /** Any `dialog[open]`. */
  dialogOpen: boolean;
  reducedMotion: boolean;
}

/** R15: no attention during onboarding, the move-in, Mugi's greeting, the opening (D7), 先生's scene, a dialog or reduced motion. */
export function notebookQuiet(p: Progress, view: QuietView): boolean {
  const greeting = p.street.greetingLine !== null && !p.street.metMugi;
  return view.onboarding || !p.introSeen || view.replayingMoveIn || greeting || view.greetingReplay
    || !isStreetOpen(p.garden) || view.teacherScene || view.dialogOpen || view.reducedMotion;
}

/** A 手帳 button (`[data-open-notebook]`), as far as the attention needs it. */
export interface AttentionOpener {
  classList: { add(name: string): void; remove(name: string): void; toggle(name: string, force: boolean): unknown };
  getClientRects(): { length: number };
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
  addEventListener(type: "animationend", listener: () => void, options: { once: true }): void;
}

export interface AttentionDeps {
  current: () => Progress;
  day: () => number;
  quiet: () => boolean;
  openers: () => Iterable<AttentionOpener>;
  persist: () => void;
  /** The dot's aria label, bare kanji. */
  label: string;
}

export const attentionDelay = 600;

export function mountNotebookAttention(deps: AttentionDeps) {
  /** Keys this page has wiggled for; in memory only, so a reload may wiggle once more (R13). */
  const wiggled = new Set<string>();
  let timer: ReturnType<typeof setTimeout> | null = null;

  const fresh = (): string[] => unseenKeys(deps.current(), deps.day()).filter((key) => !wiggled.has(key));

  function play(): void {
    timer = null;
    if (deps.quiet() || fresh().length === 0) return;
    const button = [...deps.openers()].find((opener) => opener.getClientRects().length > 0);
    if (!button) return;
    for (const key of unseenKeys(deps.current(), deps.day())) wiggled.add(key);
    button.classList.add("attention");
    button.addEventListener("animationend", () => button.classList.remove("attention"), { once: true });
  }

  /** The dot on every 手帳 button, and the wiggle when a key is new to this page. Call after every save and render. */
  function refresh(): void {
    const unseen = unseenKeys(deps.current(), deps.day()).length > 0;
    for (const opener of deps.openers()) {
      opener.classList.toggle("has-new", unseen);
      if (unseen) opener.setAttribute("aria-label", deps.label);
      else opener.removeAttribute("aria-label");
    }
    if (timer === null && fresh().length > 0 && !deps.quiet()) timer = setTimeout(play, attentionDelay);
  }

  /** The 手帳 is opening: every current key is seen, in one save (PD12). Old keys are pruned. */
  function open(): void {
    const p = deps.current();
    if (markNotebookSeen(p, attentionKeys(p, deps.day()))) deps.persist();
    refresh();
  }

  return { refresh, open };
}

/** An element of the intro block, as far as the intro needs it. */
export interface IntroElement {
  hidden: HTMLElement["hidden"];
  innerHTML: string;
  focus(options?: FocusOptions): void;
  addEventListener(type: string, listener: () => void): void;
}

export interface IntroElements {
  block: IntroElement;
  /** N1–N3; the first has tabindex="-1". */
  lines: readonly IntroElement[];
  /** The わかった button. */
  ok: IntroElement;
  /** The 手帳 dialog (its `close` event). */
  dialog: Pick<IntroElement, "addEventListener">;
  /** Where focus goes after わかった: the first quest row, else the 手帳 heading. */
  afterOk: () => Pick<IntroElement, "focus"> | null;
}

/** The first-open explanation (R16): shown until わかった or the dialog closes, one persist each, never again. */
export function mountNotebookIntro(els: IntroElements, current: () => Progress, persist: () => void) {
  els.lines.forEach((line, i) => { line.innerHTML = questCopy.intro.lines[i] ?? ""; });
  els.ok.innerHTML = questCopy.intro.ok;
  els.block.hidden = true;

  function seen(): void {
    els.block.hidden = true;
    if (setGuideFlag(current(), "notebookIntro")) persist();
  }

  els.ok.addEventListener("click", () => {
    seen();
    els.afterOk()?.focus({ preventScroll: true });
  });
  els.dialog.addEventListener("close", () => {
    if (!els.block.hidden) seen();
  });

  return {
    /** Shows the block while the flag is unset. */
    render(): void {
      els.block.hidden = current().guide?.notebookIntro === true;
    },
    /** Focuses the first line when the block shows; false when it does not. */
    focus(): boolean {
      if (els.block.hidden) return false;
      els.lines[0]?.focus({ preventScroll: true });
      return true;
    },
  };
}
