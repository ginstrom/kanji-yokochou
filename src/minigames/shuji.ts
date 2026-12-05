import { brushScore, clearDraft } from "../brush";
import type { BrushCharacter, BrushMode, Ink } from "../brush";
import { mountDesk } from "../brush-desk";
import { kanjiReading } from "../curriculum";
import type { Kanji10, KanjiSkill } from "../curriculum";
import { celebration } from "../clear-celebration";
import type { ClearCelebration } from "../clear-celebration";
import { createSession, gradedToday, peek, reveal } from "../play";
import type { AttemptResult, CommitResult } from "../play";
import { gainHtml } from "../balance-view";
import { barChange, firstAttemptLine, isFirstAttempt, praiseLine } from "../rank-bar";
import type { BarChange } from "../rank-bar";
import { practiceRanks, rankOf, traceCapped } from "../ranks";
import type { MinigameId, PracticeRank } from "../ranks";
import type { CardSource, QueueFilter } from "../scheduler";
import { ruby } from "../scenes";
import { writeAcceptScore } from "../trial";
import type { Visit } from "../visit";
import { teacherIntro } from "../dialogue";
import { setGuideFlag } from "../progress";
import type { Progress } from "../progress";
import { content, shujiFilter, tasks } from "./shuji-content";
import type { Minigame, MinigameDeps, MinigameTarget, MinigameView } from "./types";

// 習字 as a minigame (contract C6, design §4.1): おけいこ picks the card, the player writes, つぎへ commits one grade.
// `createOkeiko` is the desk's logic without the DOM; `shuji.mount` renders it through `mountDesk`.

const game: MinigameId = "shuji";
/** The おけいこ queue filter (defined DOM-free in `shuji-content.ts`, which the 手帳 quest also reads). */
export const queueFilter: QueueFilter = shujiFilter;

/** Whether 習字 can open `kanji` on the desk: the 字の 壁's predicate, shared with 川の ずかん's kanji row (C10). */
export const shujiPlayable = (kanji: Kanji10): boolean => content(kanji, "order");

/** A rest card after every this many cards closed by つぎへ in one session (design §4.1). */
export const restEvery = 10;

// Copy: design §A.1 (revised 2026-12-03), provisional. Kanji carry ruby under the global furigana setting.
const appears = `${ruby("出", "で")}るよ`;
const today = ruby("今日", "きょう");
const kanjiRuby = (kanji: Kanji10): string => ruby(kanji, kanjiReading(kanji));

const dayReadings: Partial<Record<number, string>> = {
  2: "ふつか", 3: "みっか", 4: "よっか", 5: "いつか", 6: "むいか", 7: "なのか", 8: "ようか", 9: "ここのか", 10: "とおか",
  14: "じゅうよっか", 20: "はつか", 24: "にじゅうよっか",
};

/** The counting reading of 「{n}日」 (ふつか, みっか…), or null when it reads {n}にち. */
export const dayReading = (n: number): string | null => dayReadings[n] ?? null;

/** 〔{n}日〕: the whole of 「{n}日」 under its counting reading, or bare digits with にち over 日. */
function dayCount(n: number): string {
  const reading = dayReading(n);
  return reading ? ruby(`${n}日`, reading) : `${n}${ruby("日", "にち")}`;
}

export function toastFor(result: CommitResult, day: number): string {
  const days = result.due - day;
  const when = days <= 0 ? `また すぐ ${appears}`
    : days === 1 ? `${ruby("明日", "あした")} また ${appears}`
    : `${dayCount(days)}${ruby("後", "ご")}に また ${appears}`;
  // 「+n」 only when the commit paid: once per card per day, plus the daily bonus when it emptied the queue.
  return result.points > 0 ? `${when} ${gainHtml(result.points)}` : when;
}

export function queueLine({ due, fresh }: { due: number; fresh: number }): string {
  const left = `${today}は あと ${due + fresh}${ruby("枚", "まい")}`;
  return fresh > 0 ? `${left} ・ ${ruby("新", "あたら")}しい ${ruby("字", "じ")} ${fresh}` : left;
}

export function chipFor(source: CardSource): string {
  if (source === "queue") return ruby("復習", "ふくしゅう");
  return `${source === "new" ? `${ruby("新", "あたら")}しい` : `${ruby("選", "えら")}んだ`} ${ruby("字", "じ")}`;
}

/** The teacher's line; with no 習字 visit graded today it drops the count sentence (C16). */
export function emptyLine(cards: number): string {
  const count = cards > 0 ? ` ${cards}${ruby("枚", "まい")} ${ruby("書", "か")}いたね。` : "";
  return `${ruby("先生", "せんせい")}「${today}の おけいこは おしまい！${count}」`;
}

/** 「今日 上がった ランク」 with each kanji once, at the highest tier it reached today; null when none. */
export function clearedLine(cleared: readonly { kanji: Kanji10; rank: PracticeRank }[]): string | null {
  const best = new Map<Kanji10, PracticeRank>();
  for (const { kanji, rank } of cleared) best.set(kanji, rank);   // tiers clear in order, so the last is the highest
  if (best.size === 0) return null;
  const list = [...best].map(([kanji, rank]) => `${kanjiRuby(kanji)} ${rank}`).join(" ・ ");
  return `${today} ${ruby("上", "あ")}がった ランク： ${list}`;
}

export { writeCopy, writePrompt } from "./write-card";

export type OkeikoScreen = "card" | "rest" | "empty";

export interface Okeiko {
  screen(): OkeikoScreen;
  visit(): Visit | null;
  /** Opens a target (see `MinigameView.open`) and persists once. */
  open(target: MinigameTarget): void;
  /** Render path: opens the next card when none is open and no rest card is up; persists only if it opened one. */
  show(): void;
  /** 「せんせいに みせる」 / 「かきつづける」: a check returns its result; going back to writing returns null. */
  check(): AttemptResult | null;
  setMode(mode: BrushMode): void;
  /** つぎへ: commits the visit (a skip when unchecked), then opens the next card or the rest card. */
  next(): void;
  /** 「つづける」 on the rest card. */
  resume(): void;
  /** The open visit came from the wall or a quest (えらんだ 字): it has return buttons instead of つぎへ. */
  isFocus(): boolean;
  /** えらんだ 字 whose kanji also has a `write` card: the 「お手本で / 自分で」 toggle is shown. */
  canToggle(): boolean;
  /** Switches the open focus visit to the kanji's other card: free before a check, committing after one. */
  toggle(): void;
  /** 「‹ 壁に 戻る」: commits the visit (a skip when unchecked), leaves no card open and persists once. */
  leaveToWall(): void;
  /** Tells the chrome mask what is hidden without opening anything (the wall opened over an open visit). */
  sync(): void;
  toast(): string | null;
  clearLine(): string | null;
  /** 07b: the one line a check can add under the card: the first-attempt line or the next personal-best line. */
  cheerLine(): string | null;
  /** 07b: the bar change of the check just made (null for a render with no fresh check). */
  progressChange(): BarChange | null;
  /** 07b: the celebration panel the check just made calls for, or null. */
  celebration(): ClearCelebration | null;
  capHint(): boolean;
  /** 「お手本を ちらっと 見る」 on a write card with the answer hidden: marks the visit peeked and persists. */
  peek(): boolean;
  /** 「答えを 見る」 on a write card after a check, answer hidden: the visit grades again. */
  reveal(): boolean;
  canPeek(): boolean;
  canReveal(): boolean;
  /** A write card whose answer is not shown yet (no correct check, no reveal). */
  answerHidden(): boolean;
  /** The kanji the desk must mask: the open write card's, while its answer is hidden and the card is on screen. */
  hiddenTarget(): Kanji10 | null;
  today(): { cards: number; cleared: { kanji: Kanji10; rank: PracticeRank }[] };
  remaining(): { due: number; fresh: number };
  /** どんぐり earned − spent (step 19). */
  balance(): number;
}

const kanjiOf = (visit: Visit): Kanji10 => visit.card.split(":")[0] as Kanji10;
const isWrite = (visit: Visit | null): visit is Visit => visit?.card.endsWith(":write") ?? false;

export function createOkeiko(deps: MinigameDeps,
  opts: { score?: (kanji: BrushCharacter, ink: Ink) => number | null } = {}): Okeiko {
  const score = opts.score ?? brushScore;
  const start = () => createSession({ current: deps.current, day: deps.day, game, filter: queueFilter });
  let live = start();
  let liveDay = deps.day();
  let resting = false;
  let closed = 0;
  let toast: string | null = null;
  let clearLine: string | null = null;
  let capped = false;
  // Step 07b: view-only feedback of the check just made. Nothing here is saved; each is dropped at the next check,
  // card or tab change.
  let cheer: string | null = null;
  let change: BarChange | null = null;
  let celebrate: ClearCelebration | null = null;
  let praised = 0;
  const welcomed = new Set<Kanji10>();
  const quiet = () => { cheer = null; change = null; celebrate = null; };

  /** The session queue for today: a new day starts a new one (the open visit stays in `brush.study`). */
  const session = () => {
    if (deps.day() !== liveDay) {
      live = start();
      liveDay = deps.day();
      closed = 0;
    }
    return live;
  };
  const brush = () => deps.current().brush;
  const hidden = (visit: Visit | null): visit is Visit => isWrite(visit) && !visit.correct && !visit.revealed;
  /** A new visit starts on a blank, unchecked sheet (review B1): a parked sheet from an earlier visit is dropped. */
  const freshCard = () => {
    quiet();
    clearLine = null;
    capped = false;
    if (session().current()) clearDraft(brush());
  };

  function openNext(): void {
    if (session().next()) {
      freshCard();
    } else {
      quiet();
      clearLine = null;
      capped = false;
    }
  }

  const okeiko: Okeiko = {
    screen: () => resting ? "rest" : session().current() ? "card" : "empty",
    visit: () => session().current(),
    open(target) {
      resting = false;
      toast = null;
      if (typeof target === "object" && content(target.focus, target.task ?? "order")) {
        const skill: KanjiSkill = `${target.focus}:${target.task ?? "order"}`;
        const before = session().current();
        // Step 07 review 3: a wall tap on the kanji whose queue card is already open makes it えらんだ 字 (return buttons).
        if (before?.card === skill) before.source = "focus";
        if (before && before.card !== skill) {
          // The replaced visit closes as つぎへ would close it: graded with its toast, or skipped without one.
          const result = session().commit();
          toast = result ? toastFor(result, deps.day()) : null;
        }
        const visit = session().focus(target.focus, target.task ?? "order");
        if (visit !== before) freshCard();
        if (target.mode) brush().mode = target.mode;
      } else if (!session().current()) {
        openNext();
      }
      deps.persist();
    },
    show() {
      if (resting) return;
      if (session().current()) return;
      openNext();
      if (session().current()) deps.persist();
    },
    check() {
      const visit = session().current();
      const b = brush();
      if (!visit || (!b.checked && b.draft.length === 0)) return null;
      b.checked = !b.checked;
      toast = null;
      quiet();
      clearLine = null;   // a stale 「… クリア！」 must not hide this check's own line
      if (!b.checked) {
        deps.persist();
        return null;
      }
      const scored = score(b.character, b.draft);
      const kanji = kanjiOf(visit);
      const entry = deps.current().ranks[game][kanji];
      const before = { ...rankOf(deps.current().ranks, game, kanji) };
      // Natural play R11: the clear that takes the whole game from no cleared tier to one.
      const firstOfGame = Object.values(deps.current().ranks.shuji).every((r) => r === undefined || r.cleared === 0);
      // A write card is the じぶんで mode: never traced (PD3); correct at the trial's accept score.
      const result = isWrite(visit)
        ? session().attempt({ score: scored, correct: scored !== null && scored >= writeAcceptScore, mode: "recall", peeked: visit.peeked })
        : session().attempt({ score: scored, mode: b.mode === "trace" || !!b.traced ? "trace" : "model", peeked: false });
      capped = result.capped;
      if (result.cleared) {
        b.passedRank = result.cleared;
        clearLine = `${kanjiRuby(kanji)} ${result.cleared} クリア！${result.acorns > 0 ? ` ${gainHtml(result.acorns)}` : ""}`;
      }
      const first = isFirstAttempt(entry, scored, welcomed.has(kanji));
      change = barChange(before, rankOf(deps.current().ranks, game, kanji), result, okeiko.capHint(), game, first);
      celebrate = celebration(result, visit, { kanji: !hidden(visit) }, firstOfGame);
      // One cue per check: a clear, else the first-attempt welcome, else a praised personal best.
      if (celebrate) {
        deps.cue?.("clear");
      } else if (change.first) {
        welcomed.add(kanji);
        cheer = firstAttemptLine;
        deps.cue?.("start");
      } else if (change.kind === "improved" && change.praise) {
        cheer = praiseLine(praised++, change.to.target);
        deps.cue?.("progress");
      }
      deps.persist();
      return result;
    },
    setMode(mode) {
      brush().mode = mode;
      deps.persist();
    },
    next() {
      quiet();
      const had = session().current() !== null;
      const result = session().commit();
      toast = result ? toastFor(result, deps.day()) : null;
      if (had) closed++;
      if (had && closed % restEvery === 0) {
        resting = true;
        clearLine = null;
        capped = false;
      } else openNext();
      deps.persist();
    },
    resume() {
      quiet();
      resting = false;
      toast = null;
      openNext();
      deps.persist();
    },
    isFocus: () => session().current()?.source === "focus",
    canToggle() {
      const visit = session().current();
      return visit?.source === "focus" && content(kanjiOf(visit), "write");
    },
    toggle() {
      const visit = session().current();
      if (!visit || !okeiko.canToggle()) return;
      okeiko.open({ focus: kanjiOf(visit), task: isWrite(visit) ? "order" : "write" });
    },
    leaveToWall() {
      quiet();
      resting = false;
      const result = session().commit();
      toast = result ? toastFor(result, deps.day()) : null;
      clearLine = null;
      capped = false;
      deps.persist();
    },
    sync() { quiet(); },
    toast: () => toast,
    cheerLine: () => cheer,
    progressChange: () => change,
    celebration: () => celebrate,
    // A rank clear on a write card names the kanji, so it waits until the answer is shown.
    clearLine: () => hidden(session().current()) ? null : clearLine,
    capHint() {
      const visit = session().current();
      if (!visit || isWrite(visit)) return false;
      const b = brush();
      const rank = rankOf(deps.current().ranks, game, kanjiOf(visit));
      if (rank.cleared >= practiceRanks.length) return false;   // at S nothing is left to clear
      return (capped && b.checked) || traceCapped(rank, b.mode === "trace" || !!b.traced);
    },
    peek() {
      if (!hidden(session().current())) return false;
      peek(deps.current());
      deps.persist();
      return true;
    },
    reveal() {
      const visit = session().current();
      if (!hidden(visit) || visit.checks === 0) return false;
      reveal(deps.current());
      deps.persist();
      return true;
    },
    canPeek: () => hidden(session().current()),
    canReveal() {
      const visit = session().current();
      return hidden(visit) && visit.checks > 0;
    },
    answerHidden: () => hidden(session().current()),
    hiddenTarget() {
      const visit = session().current();
      return !resting && hidden(visit) ? kanjiOf(visit) : null;
    },
    today: () => ({ cards: gradedToday(deps.current(), game, deps.day()), cleared: session().today().cleared }),
    remaining: () => session().remaining(),
    balance: () => session().balance(),
  };

  // The chrome outside the desk (toolbar, masthead) masks the same target (PD25): report it after every change.
  const report = <R>(result: R): R => {
    deps.maskChrome?.(okeiko.hiddenTarget());
    return result;
  };
  return {
    ...okeiko,
    open: (target) => report(okeiko.open(target)),
    show: () => report(okeiko.show()),
    check: () => report(okeiko.check()),
    setMode: (mode) => report(okeiko.setMode(mode)),
    next: () => report(okeiko.next()),
    resume: () => report(okeiko.resume()),
    toggle: () => report(okeiko.toggle()),
    leaveToWall: () => report(okeiko.leaveToWall()),
    sync: () => { okeiko.sync(); return report(undefined); },
    reveal: () => report(okeiko.reveal()),
  };
}

/** The scene is due: no flag, no 習字 work (srs.done === 0 and no ranks.shuji entry). Natural play C7. */
export function shujiIntroDue(p: Progress): boolean {
  return !p.guide?.shujiIntro && p.srs.done === 0 && Object.keys(p.ranks.shuji ?? {}).length === 0;
}

/** What a page tap or >> did: showed the next page, ended the first visit on an open card, or ended a replay. */
export type IntroStep = "page" | "opened" | "replayEnded";

/**
 * 先生's first-visit scene (natural play C7), without the DOM. The page is view state only: never saved, so a reload
 * mid-scene starts again at page 1. A replay writes nothing.
 */
export interface ShujiIntro {
  /** The page on screen (0–5), or null when the scene is not showing. */
  page(): number | null;
  replaying(): boolean;
  showing(): boolean;
  /**
   * Arrival at the desk (the place is already set). Due: page 1 shows and the place is saved once; true. Otherwise
   * the flag is set silently, unsaved, for the caller's open to save with its card; false.
   */
  arrive(): boolean;
  /** Render path: true while the scene shows; a due save (a reload on the desk) starts it at page 1 and saves nothing. */
  resume(): boolean;
  /** The 手帳 replay: page 1 in replay mode. */
  replay(): void;
  /** 次へ / はじめる / 戻る. */
  next(): IntroStep;
  /** >>: ends the scene from any page. */
  skip(): IntroStep;
  /** Leaves a replay without its end (the back button). */
  stop(): void;
}

export function createShujiIntro(deps: Pick<MinigameDeps, "current" | "persist">, okeiko: Pick<Okeiko, "open">): ShujiIntro {
  let page: number | null = null;
  let replay = false;
  const last = teacherIntro.length - 1;

  function end(): IntroStep {
    page = null;
    if (replay) {
      replay = false;
      return "replayEnded";
    }
    // One save for both: the flag and the first card (okeiko.open persists once).
    setGuideFlag(deps.current(), "shujiIntro");
    okeiko.open("study");
    return "opened";
  }

  return {
    page: () => page,
    replaying: () => replay,
    showing: () => page !== null,
    arrive() {
      replay = false;
      if (shujiIntroDue(deps.current())) {
        page = 0;
        deps.persist();
        return true;
      }
      page = null;
      setGuideFlag(deps.current(), "shujiIntro");
      return false;
    },
    resume() {
      if (page === null && shujiIntroDue(deps.current())) page = 0;
      return page !== null;
    },
    replay() {
      page = 0;
      replay = true;
    },
    next() {
      if (page !== null && page < last) {
        page++;
        return "page";
      }
      return end();
    },
    skip: () => end(),
    stop() {
      page = null;
      replay = false;
    },
  };
}

/** The desk's view, with the scene's controls for `main.ts` (C7). */
export interface DeskView extends MinigameView {
  /** Shows the scene in replay mode from page 1; `done` runs when its last page or >> ends it. Writes nothing. */
  replayIntro(done: () => void): void;
  /** Ends a replay without `done` (the back button). */
  stopIntro(): void;
  /** The scene (first visit or replay) is the desk's current screen. */
  introShowing(): boolean;
}

export const shuji = {
  id: game,
  place: "brush",
  tasks,
  content,
  mount(host: HTMLElement, deps: MinigameDeps): DeskView {
    const okeiko = createOkeiko(deps);
    return mountDesk(host, okeiko, createShujiIntro(deps, okeiko), deps, shujiPlayable);
  },
} satisfies Minigame;
