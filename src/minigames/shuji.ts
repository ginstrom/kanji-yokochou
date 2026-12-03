import { brushScore, clearDraft, hasGuide } from "../brush";
import type { BrushCharacter, BrushMode, Ink } from "../brush";
import { mountDesk } from "../brush-desk";
import type { Kanji10, KanjiSkill, Task } from "../curriculum";
import { practiceWriteItem } from "../curriculum-items";
import { createSession } from "../play";
import type { AttemptResult, CommitResult } from "../play";
import { practiceRanks, rankOf, traceCapped } from "../ranks";
import type { MinigameId, PracticeRank } from "../ranks";
import type { Progress } from "../progress";
import type { Card, CardSource, QueueFilter } from "../scheduler";
import { ruby } from "../scenes";
import type { Visit } from "../visit";
import type { Minigame, MinigameDeps, MinigameTarget, MinigameView } from "./types";

// 習字 as a minigame (contract C6, design §4.1): おけいこ picks the card, the player writes, つぎへ commits one grade.
// `createOkeiko` is the desk's logic without the DOM; `shuji.mount` renders it through `mountDesk`.

const game: MinigameId = "shuji";
const tasks: readonly Task[] = ["order", "write"];

function content(kanji: Kanji10, task: Task): boolean {
  if (task === "order") return hasGuide(kanji);
  return task === "write" && hasGuide(kanji) && !!practiceWriteItem(kanji);
}

/** This step's queue (until step 06 builds `write` cards): `order` cards only. */
export const orderFilter: QueueFilter = { tasks: ["order"], playable: (k, t) => content(k, t) };

/** A rest card after every this many cards closed by つぎへ in one session (design §4.1). */
export const restEvery = 10;

// Copy: design §A.1, provisional.
export function toastFor(result: CommitResult, day: number): string {
  const days = result.due - day;
  if (days <= 0) return "また すぐ でるよ";
  return days === 1 ? "あした また" : `${days}${ruby("日", "にち")}ご に また`;
}

export function queueLine({ due, fresh }: { due: number; fresh: number }): string {
  return `きょう あと ${due + fresh}まい${fresh > 0 ? ` ・ あたらしい ${fresh}` : ""}`;
}

export function chipFor(source: CardSource): string {
  if (source === "queue") return "ふくしゅう";
  return `${source === "new" ? "あたらしい" : "えらんだ"} ${ruby("字", "じ")}`;
}

export const emptyLine = (cards: number): string => `せんせい「きょうの おけいこは おしまい！ ${cards}まい かいたね。」`;

/** 「きょう あがった ランク」 with each kanji once, at the highest tier it reached today; null when none. */
export function clearedLine(cleared: readonly { kanji: Kanji10; rank: PracticeRank }[]): string | null {
  const best = new Map<Kanji10, PracticeRank>();
  for (const { kanji, rank } of cleared) best.set(kanji, rank);   // tiers clear in order, so the last is the highest
  if (best.size === 0) return null;
  return `きょう あがった ランク: ${[...best].map(([kanji, rank]) => `${kanji} ${rank}`).join(" ・ ")}`;
}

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
  toast(): string | null;
  clearLine(): string | null;
  capHint(): boolean;
  today(): { cards: number; cleared: { kanji: Kanji10; rank: PracticeRank }[] };
  remaining(): { due: number; fresh: number };
}

const kanjiOf = (visit: Visit): Kanji10 => visit.card.split(":")[0] as Kanji10;

/**
 * 習字 cards graded on `day`, read from the save so 「{n}まい かいたね」 survives a reload (coordinator override of PD9,
 * step 05 review). A card graded twice today counts once.
 */
export function gradedToday(p: Progress, day: number): number {
  return (Object.entries(p.srs.cards) as [KanjiSkill, Card][])
    .filter(([skill, card]) => tasks.includes(skill.split(":")[1] as Task) && card.lastDay === day).length;
}

export function createOkeiko(deps: MinigameDeps,
  opts: { score?: (kanji: BrushCharacter, ink: Ink) => number | null } = {}): Okeiko {
  const score = opts.score ?? brushScore;
  const start = () => createSession({ current: deps.current, day: deps.day, game, filter: orderFilter });
  let live = start();
  let liveDay = deps.day();
  let resting = false;
  let closed = 0;
  let toast: string | null = null;
  let clearLine: string | null = null;
  let capped = false;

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
  /** Order cards offer おてほん and なぞり only: the legacy じぶんで mode reads as おてほん. */
  const orderMode = () => { if (brush().mode === "recall") brush().mode = "model"; };
  /** A new visit starts on a blank, unchecked sheet (review B1): a parked sheet from an earlier visit is dropped. */
  const freshCard = () => {
    clearLine = null;
    capped = false;
    if (session().current()) clearDraft(brush());
  };

  function openNext(): void {
    if (session().next()) {
      freshCard();
      orderMode();
    } else {
      clearLine = null;
      capped = false;
    }
  }

  return {
    screen: () => resting ? "rest" : session().current() ? "card" : "empty",
    visit: () => session().current(),
    open(target) {
      resting = false;
      toast = null;
      if (typeof target === "object" && content(target.focus, target.task ?? "order")) {
        const skill: KanjiSkill = `${target.focus}:${target.task ?? "order"}`;
        const before = session().current();
        if (before && before.card !== skill) {
          // The replaced visit closes as つぎへ would close it: graded with its toast, or skipped without one.
          const result = session().commit();
          toast = result ? toastFor(result, deps.day()) : null;
        }
        const visit = session().focus(target.focus, target.task ?? "order");
        if (visit !== before) freshCard();
        if (target.mode) brush().mode = target.mode;
        orderMode();
      } else if (!session().current()) {
        openNext();
      } else {
        orderMode();
      }
      deps.persist();
    },
    show() {
      if (resting) return;
      if (session().current()) {
        orderMode();
        return;
      }
      openNext();
      if (session().current()) deps.persist();
    },
    check() {
      const visit = session().current();
      const b = brush();
      if (!visit || (!b.checked && b.draft.length === 0)) return null;
      b.checked = !b.checked;
      toast = null;
      if (!b.checked) {
        deps.persist();
        return null;
      }
      const traced = b.mode === "trace" || !!b.traced;
      const result = session().attempt({ score: score(b.character, b.draft), mode: traced ? "trace" : "model", peeked: false });
      capped = result.capped;
      if (result.cleared) {
        b.passedRank = result.cleared;
        clearLine = `${kanjiOf(visit)} ${result.cleared} クリア！`;
      }
      deps.persist();
      return result;
    },
    setMode(mode) {
      brush().mode = mode;
      orderMode();
      deps.persist();
    },
    next() {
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
      resting = false;
      toast = null;
      openNext();
      deps.persist();
    },
    toast: () => toast,
    clearLine: () => clearLine,
    capHint() {
      const visit = session().current();
      if (!visit) return false;
      const b = brush();
      const rank = rankOf(deps.current().ranks, game, kanjiOf(visit));
      if (rank.cleared >= practiceRanks.length) return false;   // at S nothing is left to clear
      return (capped && b.checked) || traceCapped(rank, b.mode === "trace" || !!b.traced);
    },
    today: () => ({ cards: gradedToday(deps.current(), deps.day()), cleared: session().today().cleared }),
    remaining: () => session().remaining(),
  };
}

export const shuji: Minigame = {
  id: game,
  place: "brush",
  tasks,
  content,
  mount(host: HTMLElement, deps: MinigameDeps): MinigameView {
    const okeiko = createOkeiko(deps);
    return mountDesk(host, okeiko, deps);
  },
};
