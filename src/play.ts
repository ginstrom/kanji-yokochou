import { chooseBrushCharacter, hasGuide } from "./brush";
import type { BrushMode } from "./brush";
import type { Kanji10, KanjiSkill, Task } from "./curriculum";
import { practiceWriteItem } from "./curriculum-items";
import { recordAnswer, recordBrushScored } from "./learning";
import type { Progress } from "./progress";
import { balance, earn, grant } from "./rewards";
import { rankOf, recordRankScore, traceCapped } from "./ranks";
import type { MinigameId, PracticeRank, RankProgress } from "./ranks";
import { emptySession, gradeCard, introduce, nextCard, noteShown, remainingToday } from "./scheduler";
import type { CardSource, Grade, QueueFilter, QueueSession } from "./scheduler";
import type { Visit } from "./visit";

// Minigame visits and sessions (design §4.1–§4.2, contract C5): the only writer of evidence, cards and ranks
// for minigame results. Pure: no DOM, no saves; callers persist once after each mutating call.

/** How an attempt was drawn: the desk's saved おてほん or なぞり mode, or "recall" for a write card (じぶんで; never saved). */
export type AttemptMode = BrushMode | "recall";
export interface AttemptInput { score: number | null; correct?: boolean; mode: AttemptMode; peeked: boolean }
export interface AttemptResult { cleared: PracticeRank | null; capped: boolean; acorns: number }   // acorns: どんぐり the clear paid (0 when none)
export interface CommitResult { grade: Grade; due: number; points: number; skill: KanjiSkill }   // points: どんぐり this commit paid

/** The 習字 tasks: a kanji with a card for any of them is not new. */
const shujiTasks: readonly Task[] = ["order", "write"];
const game: MinigameId = "shuji";

const splitSkill = (skill: KanjiSkill): [Kanji10, Task] => skill.split(":") as [Kanji10, Task];

/** Design §4.1 grade table for the whole visit; null = skip (no check yet). */
export function visitGrade(visit: Visit): Grade | null {
  if (visit.checks === 0) return null;
  if (splitSkill(visit.card)[1] === "write") {
    if (visit.revealed || !visit.correct) return "again";
    if (visit.peeked) return "hard";
    return visit.firstCorrect ? "easy" : "good";
  }
  if (visit.best === null) return "again";
  if (visit.traced || visit.best < 50) return "hard";
  return visit.best >= 84 ? "easy" : "good";
}

/** Opens a visit in `brush.study`. Opening introduces nothing: a kanji is introduced when a visit is graded. */
export function openVisit(p: Progress, skill: KanjiSkill, source: CardSource, day: number): Visit {
  const [kanji] = splitSkill(skill);
  const visit: Visit = {
    card: skill, source, checks: 0, best: null, correct: false, firstCorrect: false,
    peeked: false, traced: false, revealed: false,
  };
  void day;   // part of the contract; introduction happens at commit
  p.brush.study = visit;
  if (hasGuide(kanji)) chooseBrushCharacter(p.brush, kanji);
  return visit;
}

/** One check on the open visit. Order checks record hinted evidence; write evidence waits for the commit. */
export function attempt(p: Progress, input: AttemptInput, day: number): AttemptResult {
  const visit = p.brush.study;
  if (!visit) return { cleared: null, capped: false, acorns: 0 };
  const [kanji, task] = splitSkill(visit.card);
  visit.checks++;
  visit.traced ||= input.mode === "trace";
  visit.peeked ||= input.peeked;
  // A write card is never tracing (PD3 applies to order sheets only).
  const traced = task !== "write" && input.mode === "trace";
  if (task === "write" && input.correct && !visit.correct) {
    visit.correct = true;
    visit.firstCorrect = visit.checks === 1 && !visit.peeked;
  }
  if (input.score === null) return { cleared: null, capped: false, acorns: 0 };
  visit.best = Math.max(visit.best ?? 0, input.score);
  if (task !== "write") recordBrushScored(p.learning, kanji);
  const capped = traceCapped(rankOf(p.ranks, game, kanji), traced);
  const cleared = recordRankScore(p.ranks, game, kanji, input.score, { traced });
  // A tier clear pays its rank grant now, so it counts even if the player leaves before つぎへ (once per ID ever).
  const acorns = cleared ? grant(p, `rank:shuji:${kanji}:${cleared}`, day)?.acorns ?? 0 : 0;
  return { cleared, capped, acorns };
}

/** 「お手本を ちらっと 見る」 on the open visit: a later correct check grades `hard` and records hinted evidence. */
export function peek(p: Progress): void {
  if (p.brush.study) p.brush.study.peeked = true;
}

/** 「答えを 見る」 on the open visit: it grades `again`. */
export function reveal(p: Progress): void {
  if (p.brush.study) p.brush.study.revealed = true;
}

/**
 * Commits one grade for the open visit against `day` and closes it. A kanji with no 習字 card before this grade is
 * introduced now (counts toward today's 5). A skip leaves `srs` byte-identical and returns null.
 */
export function commit(p: Progress, day: number, session: QueueSession, filter?: QueueFilter): CommitResult | null {
  const visit = p.brush.study;
  if (!visit) return null;
  const skill = visit.card;
  const grade = visitGrade(visit);
  p.brush.study = null;
  noteShown(session, skill, grade);
  if (grade === null) return null;
  const [kanji, task] = splitSkill(skill);
  if (!shujiTasks.some((t) => p.srs.cards[`${kanji}:${t}`] !== undefined)) introduce(p.srs, kanji, day);
  const card = gradeCard(p.srs.cards[skill], grade, day, { inSession: true });
  p.srs.cards[skill] = card;
  const item = task === "write" ? practiceWriteItem(kanji) : undefined;
  if (item) {
    // Evidence only (srs null): the card was graded once above. No correct check is a plain miss.
    const result = visit.correct
      ? { outcome: "correct" as const, hinted: visit.peeked || visit.revealed, retried: !visit.firstCorrect }
      : { outcome: "incorrect" as const, hinted: false, retried: false };
    recordAnswer(p.learning, item, result, day, null);
  }
  p.srs.done++;
  let points = earn(p, { visit: skill }, day);
  // The daily bonus needs the session's filter to know the queue is empty; without one only the visit pays.
  const left = filter && remainingToday({ srs: p.srs, learning: p.learning }, day, filter);
  if (left && left.due === 0 && left.fresh === 0) points += earn(p, { bonus: true }, day);
  return { grade, due: card.due, points, skill };
}

/** Visits `game` graded on `day` (C16): 0 when its saved count is from another day or absent. */
export function gradedToday(p: Progress, game: MinigameId, day: number): number {
  const count = p.daily?.[game];
  return count?.day === day ? count.graded : 0;
}

/** Counts one graded visit for `game` on `day` (C16); only `Session.commit()` calls it. */
export function noteGraded(p: Progress, game: MinigameId, day: number): void {
  const count = p.daily?.[game];
  p.daily = { ...p.daily, [game]: count?.day === day ? { day, graded: count.graded + 1 } : { day, graded: 1 } };
}

export interface Session {
  current(): Visit | null;
  next(): Visit | null;                               // opens the next card (or null = empty state); commits nothing
  focus(kanji: Kanji10, task?: Task): Visit;           // from the wall or a quest; introduces the kanji when it has no card
  attempt(input: AttemptInput): AttemptResult;
  commit(): CommitResult | null;
  remaining(): { due: number; fresh: number };
  ranks(): Readonly<Partial<Record<Kanji10, RankProgress>>>;
  balance(): number;                                   // earned − spent
  today(): { cards: number; cleared: { kanji: Kanji10; rank: PracticeRank }[] };   // in memory, this page load
}

export function createSession(deps: { current: () => Progress; day: () => number; game: MinigameId; filter: QueueFilter }): Session {
  const queue = emptySession();
  let cards = 0;
  const cleared: { kanji: Kanji10; rank: PracticeRank }[] = [];

  /** Every graded visit of this minigame commits here, so it also counts toward `daily` (C16). */
  const commitOpen = (): CommitResult | null => {
    const p = deps.current();
    const day = deps.day();
    const result = commit(p, day, queue, deps.filter);
    if (result) {
      cards++;
      noteGraded(p, deps.game, day);
    }
    return result;
  };

  return {
    current: () => deps.current().brush.study,
    next() {
      const p = deps.current();
      if (p.brush.study) return p.brush.study;
      const day = deps.day();
      const found = nextCard({ srs: p.srs, learning: p.learning }, day, deps.filter, queue);
      return found ? openVisit(p, found.skill, found.source, day) : null;
    },
    focus(kanji, task = "order") {
      const skill: KanjiSkill = `${kanji}:${task}`;
      const open = deps.current().brush.study;
      if (open?.card === skill) return open;
      if (open) commitOpen();   // graded when it has checks, dropped ungraded otherwise
      return openVisit(deps.current(), skill, "focus", deps.day());
    },
    attempt(input) {
      const p = deps.current();
      const kanji = p.brush.study ? splitSkill(p.brush.study.card)[0] : null;
      const result = attempt(p, input, deps.day());
      if (kanji && result.cleared) cleared.push({ kanji, rank: result.cleared });
      return result;
    },
    commit: commitOpen,
    remaining() {
      const p = deps.current();
      return remainingToday({ srs: p.srs, learning: p.learning }, deps.day(), deps.filter);
    },
    ranks: () => deps.current().ranks[deps.game],
    balance: () => balance(deps.current()),
    today: () => ({ cards, cleared: [...cleared] }),
  };
}
