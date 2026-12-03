import { describe, expect, it } from "vitest";
import { hasGuide } from "./brush";
import type { Kanji10, KanjiSkill } from "./curriculum";
import { practiceWriteItem } from "./curriculum-items";
import { attempt, commit, createSession, gradedToday, noteGraded, openVisit, peek, reveal, visitGrade } from "./play";
import type { AttemptInput } from "./play";
import { recordAnswer, recordSceneExposure } from "./learning";
import { items } from "./curriculum-items";
import { newProgress } from "./progress";
import type { Progress } from "./progress";
import { emptySession, gradeCard, newAllowance, nextCard } from "./scheduler";
import type { QueueFilter } from "./scheduler";
import type { Visit } from "./visit";

const day = 10;
const filter: QueueFilter = {
  tasks: ["order", "write"],
  playable: (k, t) => hasGuide(k) && (t === "order" || !!practiceWriteItem(k)),
};
const orderOnly = (kanji: readonly Kanji10[]): QueueFilter => ({
  tasks: ["order", "write"],
  playable: (k, t) => t === "order" && kanji.includes(k),
});

const model = (score: number | null, extra: Partial<AttemptInput> = {}): AttemptInput =>
  ({ score, mode: "model", peeked: false, ...extra });
const trace = (score: number | null): AttemptInput => ({ score, mode: "trace", peeked: false });
const written = (correct: boolean, extra: Partial<AttemptInput> = {}): AttemptInput =>
  ({ score: correct ? 60 : 20, correct, mode: "model", peeked: false, ...extra });

function visit(card: KanjiSkill, extra: Partial<Visit> = {}): Visit {
  return {
    card, source: "queue", checks: 1, best: null, correct: false, firstCorrect: false,
    peeked: false, traced: false, revealed: false, ...extra,
  };
}

function sessionOver(p: Progress | (() => Progress), q: QueueFilter = filter, today: () => number = () => day) {
  return createSession({ current: typeof p === "function" ? p : () => p, day: today, game: "shuji", filter: q });
}

const evidence = (p: Progress, skill: KanjiSkill) => {
  const r = p.learning.skills[skill];
  return r ? { unaided: r.unaided, hinted: r.hinted, missed: r.missed } : undefined;
};

describe("visitGrade (design §4.1 grade table)", () => {
  it("skips a visit with no check, for both card types", () => {
    expect(visitGrade(visit("雨:order", { checks: 0 }))).toBeNull();
    expect(visitGrade(visit("雨:write", { checks: 0 }))).toBeNull();
  });

  it("grades order cards: unscorable → again, traced or < 50 → hard, ≥ 84 → easy, else good", () => {
    expect(visitGrade(visit("雨:order", { checks: 3, best: null }))).toBe("again");
    expect(visitGrade(visit("雨:order", { best: 90, traced: true }))).toBe("hard");
    expect(visitGrade(visit("雨:order", { best: 49 }))).toBe("hard");
    expect(visitGrade(visit("雨:order", { best: 50 }))).toBe("good");
    expect(visitGrade(visit("雨:order", { best: 83 }))).toBe("good");
    expect(visitGrade(visit("雨:order", { best: 84 }))).toBe("easy");
  });

  it("grades write cards: revealed or never correct → again, peeked → hard, first check → easy, else good", () => {
    expect(visitGrade(visit("雨:write", { checks: 2, correct: false }))).toBe("again");
    expect(visitGrade(visit("雨:write", { correct: true, firstCorrect: true, revealed: true }))).toBe("again");
    expect(visitGrade(visit("雨:write", { checks: 2, correct: true, peeked: true }))).toBe("hard");
    expect(visitGrade(visit("雨:write", { checks: 2, correct: true }))).toBe("good");
    expect(visitGrade(visit("雨:write", { checks: 1, correct: true, firstCorrect: true }))).toBe("easy");
  });
});

describe("openVisit", () => {
  it("stores an empty visit in brush.study without introducing the kanji or creating a card", () => {
    const p = newProgress(day);
    const v = openVisit(p, "雨:order", "new", day);
    expect(v).toEqual({
      card: "雨:order", source: "new", checks: 0, best: null, correct: false, firstCorrect: false,
      peeked: false, traced: false, revealed: false,
    });
    expect(p.brush.study).toEqual(v);
    expect(p.srs.intro).toEqual({ day, kanji: [] });
    expect(p.srs.cards).toEqual({});
  });

  it("selects the kanji's desk draft for a guided kanji", () => {
    const p = newProgress(day);
    openVisit(p, "土:order", "queue", day);
    expect(p.brush.character).toBe("土");
  });
});

describe("attempt", () => {
  it("does nothing without an open visit", () => {
    const p = newProgress(day);
    const before = JSON.stringify(p);
    expect(attempt(p, model(90), day)).toMatchObject({ cleared: null, capped: false });
    expect(JSON.stringify(p)).toBe(before);
  });

  it("records hinted order evidence, the best score and a rank clear for a scored order check", () => {
    const p = newProgress(day);
    openVisit(p, "雨:order", "new", day);
    expect(attempt(p, model(55), day)).toMatchObject({ cleared: "D", capped: false });
    expect(p.learning.skills["雨:order"]?.hinted).toBe(1);
    expect(p.brush.study).toMatchObject({ checks: 1, best: 55, traced: false });
    expect(p.ranks.shuji.雨).toEqual({ cleared: 1, best: 0 });
    attempt(p, model(40), day);
    expect(p.brush.study).toMatchObject({ checks: 2, best: 55 });
    expect(p.learning.skills["雨:order"]?.hinted).toBe(2);
  });

  it("only counts an unscorable order check", () => {
    const p = newProgress(day);
    openVisit(p, "雨:order", "new", day);
    const learning = JSON.stringify(p.learning);
    const ranks = JSON.stringify(p.ranks);
    expect(attempt(p, model(null), day)).toMatchObject({ cleared: null, capped: false });
    expect(p.brush.study).toMatchObject({ checks: 1, best: null });
    expect(JSON.stringify(p.learning)).toBe(learning);
    expect(JSON.stringify(p.ranks)).toBe(ranks);
  });

  it("caps なぞり checks at C, lets おてほん clear B in the same visit, and still grades the visit hard", () => {
    const p = newProgress(day);
    p.ranks.shuji.雨 = { cleared: 2, best: 0 };
    openVisit(p, "雨:order", "queue", day);
    expect(attempt(p, trace(95), day)).toMatchObject({ cleared: null, capped: true });
    expect(p.ranks.shuji.雨).toEqual({ cleared: 2, best: 0 });
    expect(attempt(p, model(80), day)).toMatchObject({ cleared: "B", capped: false });
    expect(p.ranks.shuji.雨).toEqual({ cleared: 3, best: 0 });
    expect(p.brush.study?.traced).toBe(true);
    expect(visitGrade(p.brush.study!)).toBe("hard");
    expect(commit(p, day, emptySession())?.grade).toBe("hard");
  });

  it("lets a traced check clear C below the cap", () => {
    const p = newProgress(day);
    p.ranks.shuji.雨 = { cleared: 1, best: 0 };
    openVisit(p, "雨:order", "queue", day);
    expect(attempt(p, trace(70), day)).toMatchObject({ cleared: "C", capped: false });
  });

  it("marks a write card correct once, first-correct only on an unpeeked first check, and never traced", () => {
    const p = newProgress(day);
    openVisit(p, "雨:write", "queue", day);
    expect(attempt(p, written(true, { score: 55 }), day)).toMatchObject({ cleared: "D", capped: false });
    expect(p.brush.study).toMatchObject({ checks: 1, correct: true, firstCorrect: true, best: 55 });
    expect(p.learning.skills["雨:write"]).toBeUndefined();

    const q = newProgress(day);
    openVisit(q, "雨:write", "queue", day);
    attempt(q, written(false), day);
    attempt(q, written(true), day);
    expect(q.brush.study).toMatchObject({ checks: 2, correct: true, firstCorrect: false });

    const r = newProgress(day);
    openVisit(r, "雨:write", "queue", day);
    attempt(r, written(true, { peeked: true }), day);
    expect(r.brush.study).toMatchObject({ checks: 1, correct: true, firstCorrect: false, peeked: true });
  });
});

describe("reveal", () => {
  it("marks the open write visit revealed so it grades again, and is a no-op with no visit", () => {
    const p = newProgress(day);
    reveal(p);
    expect(p.brush.study).toBeNull();
    openVisit(p, "雨:write", "queue", day);
    attempt(p, written(true), day);
    reveal(p);
    expect(p.brush.study?.revealed).toBe(true);
    expect(commit(p, day, emptySession())?.grade).toBe("again");
  });
});

describe("commit", () => {
  it("returns null with no open visit", () => {
    expect(commit(newProgress(day), day, emptySession())).toBeNull();
  });

  it("skips a visit with no check: cards, done, learning and ranks unchanged and the visit closed", () => {
    const p = newProgress(day - 1);
    openVisit(p, "雨:order", "new", day - 1);
    attempt(p, model(60), day - 1);
    commit(p, day - 1, emptySession());
    openVisit(p, "雨:order", "queue", day);
    const [srs, learning, ranks] = [JSON.stringify(p.srs), JSON.stringify(p.learning), JSON.stringify(p.ranks)];
    const session = emptySession();
    expect(commit(p, day, session)).toBeNull();
    expect(JSON.stringify(p.srs)).toBe(srs);
    expect(JSON.stringify(p.learning)).toBe(learning);
    expect(JSON.stringify(p.ranks)).toBe(ranks);
    expect(p.brush.study).toBeNull();
    expect(session).toEqual({ shown: ["雨:order"], relearn: [], count: 1, skipped: ["雨:order"] });
  });

  it("introduces a kanji when its first visit is graded, counting toward today's 5", () => {
    const p = newProgress(day);
    openVisit(p, "雨:order", "new", day);
    attempt(p, model(60), day);
    commit(p, day, emptySession());
    expect(p.srs.intro).toEqual({ day, kanji: ["雨"] });
    expect(newAllowance(p.srs, day)).toBe(4);
  });

  it("does not introduce a kanji that already had a 習字 card", () => {
    const p = newProgress(day - 1);
    p.srs.cards["土:order"] = { due: day, interval: 1, ease: 2.5, reps: 1, lapses: 0, lastDay: day - 1 };
    openVisit(p, "土:write", "queue", day);
    attempt(p, written(true), day);
    commit(p, day, emptySession());
    expect(newAllowance(p.srs, day)).toBe(5);
  });

  it("counts a graded kanji against the commit day even with a stale intro list", () => {
    const p = newProgress(day - 1);
    p.srs.intro = { day: day - 1, kanji: ["土"] };
    openVisit(p, "土:order", "focus", day);
    attempt(p, model(60), day);
    commit(p, day, emptySession());
    expect(p.srs.intro).toEqual({ day, kanji: ["土"] });
    expect(newAllowance(p.srs, day)).toBe(4);
  });

  it("grades an おてほん order visit good so it comes back tomorrow, and counts it in srs.done", () => {
    const p = newProgress(day);
    openVisit(p, "雨:order", "new", day);
    attempt(p, model(60), day);
    const session = emptySession();
    expect(commit(p, day, session)).toEqual({ grade: "good", due: day + 1, points: 1, skill: "雨:order" });
    expect(p.srs.cards["雨:order"]).toMatchObject({ due: day + 1, reps: 1, lastDay: day });
    expect(p.srs.done).toBe(1);
    expect(p.brush.study).toBeNull();
    expect(session.shown).toEqual(["雨:order"]);
  });

  it("grades in session: an again card is due today", () => {
    const p = newProgress(day);
    openVisit(p, "雨:order", "new", day);
    attempt(p, model(null), day);
    expect(commit(p, day, emptySession())).toMatchObject({ grade: "again", due: day });
  });

  it("records write evidence once at commit: unaided for a first unpeeked correct check", () => {
    const p = newProgress(day);
    openVisit(p, "雨:write", "queue", day);
    attempt(p, written(true), day);
    expect(commit(p, day, emptySession())?.grade).toBe("easy");
    expect(evidence(p, "雨:write")).toEqual({ unaided: 1, hinted: 0, missed: 0 });
    expect(p.learning.items["p10-write-ame-01"]).toEqual({ day, outcome: "correct", hinted: false });
    expect(p.srs.cards["雨:write"]?.reps).toBe(1);

    openVisit(p, "雨:write", "queue", day + 3);
    attempt(p, written(true), day + 3);
    commit(p, day + 3, emptySession());
    expect(evidence(p, "雨:write")).toEqual({ unaided: 1, hinted: 0, missed: 0 });
    expect(p.srs.cards["雨:write"]?.reps).toBe(2);
  });

  it("records hinted for a peeked write visit and missed for one with no correct check", () => {
    const p = newProgress(day);
    openVisit(p, "雨:write", "queue", day);
    attempt(p, written(true, { peeked: true }), day);
    expect(commit(p, day, emptySession())?.grade).toBe("hard");
    expect(evidence(p, "雨:write")).toEqual({ unaided: 0, hinted: 1, missed: 0 });
    expect(p.srs.cards["雨:write"]?.reps).toBe(1);

    const q = newProgress(day);
    openVisit(q, "土:write", "queue", day);
    attempt(q, written(false), day);
    attempt(q, written(false), day);
    expect(commit(q, day, emptySession())?.grade).toBe("again");
    expect(evidence(q, "土:write")).toEqual({ unaided: 0, hinted: 0, missed: 1 });
    expect(q.srs.cards["土:write"]).toMatchObject({ reps: 0, lastDay: day });
    const r = newProgress(day);
    openVisit(r, "水:write", "queue", day);
    attempt(r, written(false), day);
    reveal(r);
    commit(r, day, emptySession());
    expect(evidence(r, "水:write")).toEqual({ unaided: 0, hinted: 0, missed: 1 });
  });

  it("records a retried write visit as hinted and grades it good", () => {
    const p = newProgress(day);
    openVisit(p, "水:write", "queue", day);
    attempt(p, written(false), day);
    attempt(p, written(true), day);
    expect(commit(p, day, emptySession())?.grade).toBe("good");
    expect(evidence(p, "水:write")).toEqual({ unaided: 0, hinted: 1, missed: 0 });
  });

  it("increments srs.done once per graded commit and not on a skip", () => {
    const p = newProgress(day);
    const session = emptySession();
    openVisit(p, "雨:order", "new", day);
    commit(p, day, session);
    expect(p.srs.done).toBe(0);
    openVisit(p, "雨:order", "new", day);
    attempt(p, model(60), day);
    commit(p, day, session);
    openVisit(p, "土:order", "new", day);
    attempt(p, model(60), day);
    commit(p, day, session);
    expect(p.srs.done).toBe(2);
  });
});

describe("createSession", () => {
  it("opens 雨 order as new on a fresh save without introducing it yet", () => {
    const p = newProgress(day);
    const s = sessionOver(p);
    const v = s.next();
    expect(v).toMatchObject({ card: "雨:order", source: "new", checks: 0 });
    expect(p.srs.intro.kanji).toEqual([]);
    expect(s.current()).toEqual(v);
  });

  it("resumes the open visit after a reload instead of opening another", () => {
    const p = newProgress(day);
    sessionOver(p).next();
    attempt(p, model(30), day);
    const saved = structuredClone(p.brush.study);
    const reloaded = sessionOver(p);
    expect(reloaded.current()).toEqual(saved);
    expect(reloaded.next()).toEqual(saved);
  });

  it("returns null when nothing is left to study", () => {
    const p = newProgress(day);
    const s = sessionOver(p, orderOnly(["雨"]));
    s.next();
    s.attempt(model(60));
    s.commit();
    expect(s.next()).toBeNull();
    expect(p.brush.study).toBeNull();
  });

  it("brings an again card back after 3 other cards", () => {
    const p = newProgress(day);
    const s = sessionOver(p, orderOnly(["雨", "土", "水", "火", "花"]));
    expect(s.next()?.card).toBe("雨:order");
    s.attempt(model(null));
    expect(s.commit()?.grade).toBe("again");
    const others: KanjiSkill[] = [];
    for (let i = 0; i < 3; i++) {
      others.push(s.next()!.card);
      if (i === 1) s.attempt(model(60));   // one graded, two skipped: both count as cards shown
      s.commit();
    }
    expect(others).not.toContain("雨:order");
    expect(s.next()?.card).toBe("雨:order");
  });

  it("brings an again card back next when fewer than 3 others remain", () => {
    const p = newProgress(day);
    const s = sessionOver(p, orderOnly(["雨", "土"]));
    s.next();
    s.attempt(model(null));
    s.commit();
    expect(s.next()?.card).toBe("土:order");
    s.attempt(model(60));
    s.commit();
    expect(s.next()?.card).toBe("雨:order");
  });

  it("skipping a new card leaves the scheduler untouched; 雨 is offered again on reload and stays first tomorrow", () => {
    const p = newProgress(day);
    recordSceneExposure(p.learning, "plant", day);   // 土 and 水 seen: without 雨-first they would come first
    const srs = JSON.stringify(p.srs);
    const s = sessionOver(p);
    expect(s.next()).toMatchObject({ card: "雨:order", source: "new" });
    expect(s.commit()).toBeNull();
    expect(JSON.stringify(p.srs)).toBe(srs);
    expect(newAllowance(p.srs, day)).toBe(5);
    for (let i = 0; i < 11; i++) {                         // skip every other new card too (step 11: 12 served; skips use no slot)
      expect(s.next()?.source).toBe("new");
      s.commit();
    }
    // Step 05 review B2: with nothing else left, the skipped cards come back in skip order (雨 first).
    expect(s.next()).toMatchObject({ card: "雨:order", source: "new" });
    expect(s.commit()).toBeNull();
    expect(JSON.stringify(p.srs)).toBe(srs);

    expect(sessionOver(p).next()).toMatchObject({ card: "雨:order", source: "new" });
    p.brush.study = null;
    expect(sessionOver(p, filter, () => day + 1).next()).toMatchObject({ card: "雨:order", source: "new" });
  });

  it("focus opens a kanji with no card without using a new slot until a visit is graded", () => {
    const p = newProgress(day);
    const s = sessionOver(p);
    const v = s.focus("土");
    expect(v).toMatchObject({ card: "土:order", source: "focus" });
    expect(s.focus("土")).toBe(p.brush.study);
    expect(newAllowance(p.srs, day)).toBe(5);
    s.focus("水");                                         // leave 土 without a check
    expect(p.srs.intro.kanji).toEqual([]);
    expect(newAllowance(p.srs, day)).toBe(5);
    s.attempt(model(60));
    s.commit();
    expect(p.srs.intro.kanji).toEqual(["水"]);
    expect(newAllowance(p.srs, day)).toBe(4);
  });

  it("focus does not re-introduce a kanji that already has a card", () => {
    const p = newProgress(day - 1);
    const s = sessionOver(p, filter, () => day - 1);
    s.focus("土");
    s.attempt(model(60));
    s.commit();
    const t = sessionOver(p);
    t.focus("土");
    expect(newAllowance(p.srs, day)).toBe(5);
  });

  it("a second focused good visit the same day does not lengthen the interval", () => {
    const p = newProgress(day);
    const s = sessionOver(p);
    s.focus("土");
    s.attempt(model(60));
    s.commit();
    const first = structuredClone(p.srs.cards["土:order"]);
    s.focus("土");
    s.attempt(model(60));
    expect(s.commit()).toMatchObject({ grade: "good", due: first!.due });
    expect(p.srs.cards["土:order"]).toEqual(first);
  });

  it("focus commits an open visit that has checks, and drops one without checks ungraded", () => {
    const p = newProgress(day);
    const s = sessionOver(p);
    s.next();
    s.attempt(model(60));
    s.focus("土");
    expect(p.srs.cards["雨:order"]?.reps).toBe(1);
    expect(p.srs.done).toBe(1);
    expect(p.brush.study?.card).toBe("土:order");

    s.focus("水", "write");
    expect(p.srs.cards["土:order"]).toBeUndefined();
    expect(p.srs.done).toBe(1);
    expect(p.brush.study).toMatchObject({ card: "水:write", source: "focus" });
    expect(s.today().cards).toBe(1);
  });

  it("commits against the day of the commit, not the day the visit opened", () => {
    let today = day;
    const p = newProgress(day);
    const s = sessionOver(p, filter, () => today);
    s.next();
    s.attempt(model(60));
    today = day + 1;
    expect(s.commit()).toMatchObject({ due: day + 2 });
    expect(p.srs.cards["雨:order"]?.lastDay).toBe(day + 1);
  });

  it("reads the current progress on every call", () => {
    let p = newProgress(day);
    const s = sessionOver(() => p);
    s.next();
    p = newProgress(day);
    expect(s.current()).toBeNull();
    expect(s.attempt(model(60))).toMatchObject({ cleared: null, capped: false });
    expect(s.next()?.card).toBe("雨:order");
  });

  it("tallies today's committed cards and rank clears in order", () => {
    const p = newProgress(day);
    const s = sessionOver(p);
    s.next();
    s.attempt(model(55));
    s.commit();
    s.focus("土");
    s.attempt(model(55));
    s.attempt(model(65));
    s.commit();
    s.focus("水");
    s.commit();
    expect(s.today()).toEqual({
      cards: 2,
      cleared: [{ kanji: "雨", rank: "D" }, { kanji: "土", rank: "D" }, { kanji: "土", rank: "C" }],
    });
  });

  it("reports remaining work, ranks and the balance", () => {
    const p = newProgress(day);
    const s = sessionOver(p);
    expect(s.remaining()).toEqual({ due: 0, fresh: 5 });   // step 11: 12 served kanji, 5 new a day
    s.next();
    s.attempt(model(55));
    expect(s.ranks()).toEqual({ 雨: { cleared: 1, best: 0 } });
    expect(s.ranks()).toBe(p.ranks.shuji);
    s.commit();
    expect(s.remaining()).toEqual({ due: 0, fresh: 4 });
    expect(s.balance()).toBe(4);   // D clear 3 + visit 1
  });
});

describe("per-minigame daily counts (C16)", () => {
  it("noteGraded starts, adds to and restarts the day's count; gradedToday reads only today's", () => {
    const p = newProgress(day);
    expect(gradedToday(p, "shuji", day)).toBe(0);
    noteGraded(p, "shuji", day);
    expect(p.daily).toEqual({ shuji: { day: 10, graded: 1 } });
    noteGraded(p, "shuji", day);
    expect(p.daily?.shuji).toEqual({ day: 10, graded: 2 });
    noteGraded(p, "shuji", day + 1);
    expect(p.daily?.shuji).toEqual({ day: 11, graded: 1 });
    p.daily = { shuji: { day: 10, graded: 4 } };
    expect(gradedToday(p, "shuji", 11)).toBe(0);
    expect(gradedToday(p, "shuji", 10)).toBe(4);
  });

  it("counts a graded commit and not a skip, which leaves daily byte-identical", () => {
    const p = newProgress(day);
    const s = sessionOver(p);
    s.next();
    s.commit();   // skip
    expect(p.daily).toBeUndefined();
    s.next();
    s.attempt(model(60));
    s.commit();
    expect(gradedToday(p, "shuji", day)).toBe(1);
    const before = JSON.stringify(p.daily);
    s.next();
    s.commit();   // skip
    expect(JSON.stringify(p.daily)).toBe(before);
  });

  it("counts an again card graded twice in one session twice", () => {
    const p = newProgress(day);
    const s = sessionOver(p, orderOnly(["雨"]));
    expect(s.next()?.card).toBe("雨:order");
    s.attempt(model(null));
    expect(s.commit()?.grade).toBe("again");
    expect(s.next()?.card).toBe("雨:order");
    s.attempt(model(60));
    s.commit();
    expect(gradedToday(p, "shuji", day)).toBe(2);
    expect(Object.keys(p.srs.cards)).toEqual(["雨:order"]);
  });

  it("counts a focus that commits a checked visit once, and the commit's day", () => {
    let today = day;
    const p = newProgress(day);
    const s = sessionOver(p, filter, () => today);
    s.next();
    s.attempt(model(60));
    s.focus("土");
    expect(p.daily?.shuji).toEqual({ day, graded: 1 });
    s.attempt(model(60));
    today = day + 1;
    s.commit();
    expect(p.daily?.shuji).toEqual({ day: day + 1, graded: 1 });
  });

  it("is never written by trial or errand grading, even of a 習字 write card", () => {
    const p = newProgress(day);
    const s = sessionOver(p);
    s.next();
    s.attempt(model(60));
    s.commit();
    p.srs.cards["雨:write"] = { reps: 1, interval: 1, ease: 2.5, lapses: 0, due: day, lastDay: day - 1 };
    const before = JSON.stringify(p.daily);
    recordAnswer(p.learning, items["t10-write-ame-01"], { outcome: "correct", hinted: false, retried: false }, day, p.srs);
    expect(p.srs.cards["雨:write"]?.lastDay).toBe(day);
    expect(JSON.stringify(p.daily)).toBe(before);
    expect(gradedToday(p, "shuji", day)).toBe(1);
  });
});

describe("write cards (step 06)", () => {
  const recall = (score: number | null): AttemptInput =>
    ({ score, correct: score !== null && score >= 40, mode: "recall", peeked: false });

  it("peek marks the open visit peeked before any check, so a first correct check grades hard; no-op with no visit", () => {
    const p = newProgress(day);
    peek(p);
    expect(p.brush.study).toBeNull();
    openVisit(p, "雨:write", "queue", day);
    peek(p);
    expect(p.brush.study).toMatchObject({ peeked: true, checks: 0 });
    attempt(p, recall(60), day);
    expect(p.brush.study).toMatchObject({ correct: true, firstCorrect: false });
    expect(commit(p, day, emptySession())?.grade).toBe("hard");
    expect(evidence(p, "雨:write")).toEqual({ unaided: 0, hinted: 1, missed: 0 });
  });

  it("grades a reveal after an incorrect check, then a correct check, again", () => {
    const p = newProgress(day);
    openVisit(p, "雨:write", "queue", day);
    attempt(p, recall(null), day);
    reveal(p);
    attempt(p, recall(70), day);
    expect(commit(p, day, emptySession())?.grade).toBe("again");
  });

  it("skips a write visit with no check: the card JSON is identical", () => {
    const p = newProgress(day);
    openVisit(p, "雨:order", "new", day);
    attempt(p, model(60), day);
    commit(p, day, emptySession());
    const before = JSON.stringify({ srs: p.srs, learning: p.learning, ranks: p.ranks });
    openVisit(p, "雨:write", "queue", day + 1);
    peek(p);
    expect(commit(p, day + 1, emptySession())).toBeNull();
    expect(JSON.stringify({ srs: p.srs, learning: p.learning, ranks: p.ranks })).toBe(before);
  });

  it("grades the write card exactly once per committed visit, as one gradeCard call would", () => {
    const p = newProgress(day);
    openVisit(p, "雨:write", "queue", day);
    attempt(p, recall(30), day);
    attempt(p, recall(65), day);
    commit(p, day, emptySession());
    expect(p.srs.cards["雨:write"]).toEqual(gradeCard(undefined, "good", day, { inSession: true }));
    expect(p.learning.items["p10-write-ame-01"]).toEqual({ day, outcome: "correct", hinted: false });
    expect(evidence(p, "雨:write")).toEqual({ unaided: 0, hinted: 1, missed: 0 });   // retried counts as hinted
  });

  it("lets an untraced write check clear B with no なぞり cap", () => {
    const p = newProgress(day);
    p.ranks.shuji["雨"] = { cleared: 2, best: 70 };
    openVisit(p, "雨:write", "queue", day);
    expect(attempt(p, recall(75), day)).toMatchObject({ cleared: "B", capped: false });
    expect(p.brush.study?.traced).toBe(false);
  });

  it("never touches the trial, trials, badges, chapter or errand", () => {
    const p = newProgress(day);
    const before = structuredClone({ trial: p.trial, trials: p.trials, badges: p.badges, chapter: p.chapter, errand: p.errand });
    openVisit(p, "雨:write", "queue", day);
    attempt(p, recall(80), day);
    commit(p, day, emptySession());
    openVisit(p, "土:write", "queue", day);
    attempt(p, recall(null), day);
    commit(p, day, emptySession());
    expect({ trial: p.trial, trials: p.trials, badges: p.badges, chapter: p.chapter, errand: p.errand }).toEqual(before);
  });

  it("makes 雨 write eligible from the queue the day after its order card, without using a new slot", () => {
    const p = newProgress(day);
    openVisit(p, "雨:order", "new", day);
    attempt(p, model(60), day);
    expect(commit(p, day, emptySession())?.grade).toBe("good");
    const allowance = newAllowance(p.srs, day + 1);
    const writeOnly: QueueFilter = { tasks: ["order", "write"], playable: (k, t) => t === "write" && filter.playable(k, t) };
    expect(nextCard({ srs: p.srs, learning: p.learning }, day + 1, writeOnly, emptySession()))
      .toEqual({ skill: "雨:write", source: "queue" });
    expect(nextCard({ srs: p.srs, learning: p.learning }, day, writeOnly, emptySession())).toBeNull();
    expect(newAllowance(p.srs, day + 1)).toBe(allowance);
  });
});

describe("どんぐり (step 19)", () => {
  const only = (kanji: readonly Kanji10[]) => orderOnly(kanji);

  it("a skip leaves the wallet byte-identical and pays 0", () => {
    const p = newProgress(day);
    openVisit(p, "雨:order", "new", day);
    const before = JSON.stringify(p.wallet);
    expect(commit(p, day, emptySession())).toBeNull();
    expect(JSON.stringify(p.wallet)).toBe(before);
  });

  it("a graded visit pays 1 and points equals the change in earned", () => {
    const p = newProgress(day);
    openVisit(p, "雨:order", "new", day);
    attempt(p, model(40), day);
    p.wallet.earned = 0;   // ignore the clear grant
    const result = commit(p, day, emptySession());
    expect(result?.points).toBe(p.wallet.earned);
  });

  it("the same card twice on a day pays once; the last card of the queue adds the bonus", () => {
    const p = newProgress(day);
    const s = sessionOver(p, only(["雨"]));
    s.next();
    s.attempt(model(40));
    const first = s.commit();
    expect(s.remaining()).toEqual({ due: 0, fresh: 0 });
    expect(first?.points).toBe(6);
    const wallet = p.wallet.earned;
    s.focus("雨");
    s.attempt(model(40));
    expect(s.commit()?.points).toBe(0);
    expect(p.wallet.earned).toBe(wallet);
    expect(s.balance()).toBe(p.wallet.earned - p.wallet.spent);
  });

  it("a commit that leaves cards in the queue pays only the visit", () => {
    const p = newProgress(day);
    const s = sessionOver(p, only(["雨", "花"]));
    s.next();
    s.attempt(model(40));
    expect(s.remaining().due + s.remaining().fresh).toBeGreaterThan(0);
    expect(s.commit()?.points).toBe(1);
  });

  it("an untraced clear grants the rank once, with the acorns in the result", () => {
    const p = newProgress(day);
    openVisit(p, "雨:order", "new", day);
    const r = attempt(p, model(55), day);
    expect(r).toMatchObject({ cleared: "D", acorns: 3 });
    expect(p.grants["rank:shuji:雨:D"]).toBe(day);
    expect(p.wallet.earned).toBe(3);
    attempt(p, model(55), day);
    expect(p.wallet.earned).toBe(3);
  });

  it("tracing pays only D and C; an untraced attempt then pays B", () => {
    const p = newProgress(day);
    openVisit(p, "雨:order", "new", day);
    attempt(p, trace(99), day);
    attempt(p, trace(99), day);
    expect(p.wallet.earned).toBe(8);
    const capped = attempt(p, trace(99), day);
    expect(capped).toMatchObject({ cleared: null, capped: true, acorns: 0 });
    expect(p.wallet.earned).toBe(8);
    expect(attempt(p, model(99), day)).toMatchObject({ cleared: "B", acorns: 8 });
    expect(p.wallet.earned).toBe(16);
  });

  it("Session.balance reflects earned minus spent", () => {
    const p = newProgress(day);
    const s = sessionOver(p);
    expect(s.balance()).toBe(0);
    s.next();
    s.attempt(model(40));
    s.commit();
    p.wallet.spent = 1;
    expect(s.balance()).toBe(p.wallet.earned - 1);
  });
});
