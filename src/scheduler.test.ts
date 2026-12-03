import { describe, expect, it } from "vitest";
import type { Kanji10, KanjiSkill, Task } from "./curriculum";
import type { LearningState } from "./learning";
import { emptyLearning } from "./learning";
import {
  cardFromReview, emptySession, emptySrs, gradeCard, introduce, maxEase, maxInterval, minEase, newAllowance, newPerDay,
  nextCard, noteShown, practiceGrade, relearnAfter, remainingToday, startEase, validSrs,
} from "./scheduler";
import type { Card, Grade, QueueFilter, QueueSession, SrsState } from "./scheduler";

const reviewing: Card = { due: 14, interval: 4, ease: 2.5, reps: 2, lapses: 0, lastDay: 10 };
const inSession = { inSession: true };
const outside = { inSession: false };
const grades: Grade[] = ["again", "hard", "good", "easy"];

function card(due: number, extra: Partial<Card> = {}): Card {
  return { due, interval: 1, ease: 2.5, reps: 1, lapses: 0, lastDay: due - 1, ...extra };
}

function srsWith(cards: SrsState["cards"], day = 1): SrsState {
  return { ...emptySrs(day), cards };
}

function filterOf(order: readonly Kanji10[], write: readonly Kanji10[] = [], tasks: readonly Task[] = ["order", "write"]): QueueFilter {
  return {
    tasks,
    playable: (k, t) => (t === "order" ? order.includes(k) : t === "write" ? write.includes(k) : false),
  };
}

function seen(entries: [Kanji10, number][]): LearningState {
  const learning = emptyLearning();
  for (const [k, day] of entries) {
    learning.skills[`${k}:read`] = { exposures: 1, firstSeen: day, lastSeen: day, hinted: 0, unaided: 0, missed: 0, review: null };
  }
  return learning;
}

/** Plays the queue like a caller would: open, introduce new kanji, grade in session, note shown. */
function play(srs: SrsState, learning: LearningState, day: number, filter: QueueFilter, session: QueueSession,
  gradeFor: (skill: KanjiSkill, visit: number) => Grade = () => "good", limit = 50): { skill: KanjiSkill; source: string }[] {
  const order: { skill: KanjiSkill; source: string }[] = [];
  for (let visit = 0; visit < limit; visit++) {
    const next = nextCard({ srs, learning }, day, filter, session);
    if (!next) break;
    order.push(next);
    if (next.source === "new") introduce(srs, next.skill.split(":")[0] as Kanji10, day);
    const grade = gradeFor(next.skill, visit);
    srs.cards[next.skill] = gradeCard(srs.cards[next.skill], grade, day, inSession);
    noteShown(session, next.skill, grade);
  }
  return order;
}

describe("constants and empty state", () => {
  it("exposes the tuning constants from the design", () => {
    expect({ newPerDay, relearnAfter, maxInterval, startEase, minEase, maxEase })
      .toEqual({ newPerDay: 5, relearnAfter: 3, maxInterval: 180, startEase: 2.5, minEase: 1.3, maxEase: 2.8 });
  });

  it("builds an empty srs and session", () => {
    expect(emptySrs(7)).toEqual({ cards: {}, intro: { day: 7, kanji: [] }, done: 0 });
    expect(emptySession()).toEqual({ shown: [], relearn: [], count: 0, skipped: [] });
  });
});

describe("gradeCard", () => {
  it("grades a new card by the new-card row", () => {
    const base = { ease: 2.5, lapses: 0, lastDay: 5 };
    expect(gradeCard(undefined, "again", 5, inSession)).toEqual({ ...base, due: 5, interval: 0, reps: 0 });
    expect(gradeCard(undefined, "again", 5, outside)).toEqual({ ...base, due: 6, interval: 0, reps: 0 });
    expect(gradeCard(undefined, "hard", 5, inSession)).toEqual({ ...base, due: 6, interval: 1, reps: 1 });
    expect(gradeCard(undefined, "good", 5, inSession)).toEqual({ ...base, due: 6, interval: 1, reps: 1 });
    expect(gradeCard(undefined, "easy", 5, inSession)).toEqual({ ...base, due: 8, interval: 3, reps: 1 });
  });

  it("treats a relearning card (reps 0) like a new card and keeps its lapses and ease", () => {
    const relearning: Card = { due: 9, interval: 0, ease: 2.3, reps: 0, lapses: 1, lastDay: 8 };
    expect(gradeCard(relearning, "again", 9, inSession)).toEqual({ due: 9, interval: 0, ease: 2.3, reps: 0, lapses: 1, lastDay: 9 });
    expect(gradeCard(relearning, "good", 9, inSession)).toEqual({ due: 10, interval: 1, ease: 2.3, reps: 1, lapses: 1, lastDay: 9 });
    expect(gradeCard(relearning, "easy", 9, inSession)).toEqual({ due: 12, interval: 3, ease: 2.3, reps: 1, lapses: 1, lastDay: 9 });
  });

  it("grades a reviewing card by the reviewing row", () => {
    expect(gradeCard(reviewing, "again", 14, inSession)).toEqual({ due: 14, interval: 0, ease: 2.3, reps: 0, lapses: 1, lastDay: 14 });
    expect(gradeCard(reviewing, "again", 14, outside)).toEqual({ due: 15, interval: 0, ease: 2.3, reps: 0, lapses: 1, lastDay: 14 });
    expect(gradeCard(reviewing, "hard", 14, inSession)).toEqual({ due: 19, interval: 5, ease: 2.35, reps: 3, lapses: 0, lastDay: 14 });
    expect(gradeCard(reviewing, "good", 14, inSession)).toEqual({ due: 24, interval: 10, ease: 2.5, reps: 3, lapses: 0, lastDay: 14 });
    expect(gradeCard(reviewing, "easy", 14, inSession)).toEqual({ due: 27, interval: 13, ease: 2.65, reps: 3, lapses: 0, lastDay: 14 });
  });

  it("computes the interval with the ease from before the grade's own ease change", () => {
    const low: Card = { due: 20, interval: 10, ease: 2.0, reps: 3, lapses: 0, lastDay: 10 };
    // easy: round(10 × 2.0 × 1.3) = 26; with the raised ease 2.15 it would be 28.
    expect(gradeCard(low, "easy", 20, inSession)).toMatchObject({ interval: 26, ease: 2.15 });
    // good: max(11, round(10 × 2.0)) = 20.
    expect(gradeCard(low, "good", 20, inSession)).toMatchObject({ interval: 20, ease: 2.0 });
  });

  it("uses at least interval + 1 for good on a short interval", () => {
    const short: Card = { due: 3, interval: 1, ease: 1.3, reps: 1, lapses: 2, lastDay: 2 };
    expect(gradeCard(short, "good", 3, inSession)).toMatchObject({ interval: 2, due: 5 });
  });

  it("floors non-again intervals at 1 for a reviewing card with interval 0", () => {
    const odd: Card = { due: 7, interval: 0, ease: 2.5, reps: 1, lapses: 0, lastDay: 5 };
    for (const opts of [inSession, outside]) {
      expect(gradeCard(odd, "hard", 7, opts)).toEqual({ due: 8, interval: 1, ease: 2.35, reps: 2, lapses: 0, lastDay: 7 });
      expect(gradeCard(odd, "easy", 7, opts)).toEqual({ due: 8, interval: 1, ease: 2.65, reps: 2, lapses: 0, lastDay: 7 });
    }
  });

  it("clamps ease to 1.3–2.8", () => {
    expect(gradeCard(card(5, { ease: 1.4 }), "again", 5, inSession).ease).toBe(minEase);
    expect(gradeCard(card(5, { ease: 1.35 }), "hard", 5, inSession).ease).toBe(minEase);
    expect(gradeCard(card(5, { ease: 2.75 }), "easy", 5, inSession).ease).toBe(maxEase);

    let hard = card(1);
    let easy = card(1);
    for (let day = 1; day < 40; day++) {
      hard = gradeCard(hard, "hard", Math.max(day, hard.due), outside);
      easy = gradeCard(easy, "easy", Math.max(day, easy.due), outside);
    }
    expect(hard.ease).toBe(minEase);
    expect(easy.ease).toBe(maxEase);
  });

  it("caps the interval at 180 days", () => {
    const long: Card = { due: 300, interval: 150, ease: 2.5, reps: 6, lapses: 0, lastDay: 150 };
    for (const grade of ["hard", "good", "easy"] as const) {
      const graded = gradeCard(long, grade, 300, inSession);
      expect(graded.interval).toBe(maxInterval);
      expect(graded.due).toBe(300 + maxInterval);
    }
  });

  it("never schedules today when graded outside a session", () => {
    for (const before of [undefined, reviewing, card(14, { reps: 0, interval: 0 })]) {
      for (const grade of grades) expect(gradeCard(before, grade, 14, outside).due).toBeGreaterThan(14);
    }
  });

  it("does not mutate its input and keeps ease at two decimals", () => {
    const before = structuredClone(reviewing);
    const graded = gradeCard(reviewing, "hard", 14, inSession);
    expect(reviewing).toEqual(before);
    expect(graded).not.toBe(reviewing);
    let c = card(1, { ease: 2.5 });
    for (let i = 0; i < 6; i++) c = gradeCard(c, i % 2 ? "hard" : "easy", c.due, outside);
    expect(Math.round(c.ease * 100) / 100).toBe(c.ease);
  });

  describe("same-day guard", () => {
    it("a second good on the same day leaves interval, due, reps and ease unchanged", () => {
      const first = gradeCard(reviewing, "good", 14, inSession);
      expect(gradeCard(first, "good", 14, inSession)).toEqual(first);
      expect(gradeCard(first, "easy", 14, inSession)).toEqual(first);
      expect(gradeCard(first, "hard", 14, inSession)).toEqual(first);
      const fresh = gradeCard(undefined, "good", 5, inSession);
      expect(gradeCard(fresh, "easy", 5, inSession)).toEqual(fresh);
    });

    it("an again on the same day still resets", () => {
      const first = gradeCard(reviewing, "good", 14, inSession);
      expect(gradeCard(first, "again", 14, inSession)).toEqual({ due: 14, interval: 0, ease: 2.3, reps: 0, lapses: 1, lastDay: 14 });
    });

    it("lets a card that is due again today (an in-session relearn) leave today", () => {
      const failed = gradeCard(reviewing, "again", 14, inSession);
      expect(gradeCard(failed, "good", 14, inSession)).toEqual({ due: 15, interval: 1, ease: 2.3, reps: 1, lapses: 1, lastDay: 14 });
    });
  });
});

describe("practiceGrade", () => {
  it("maps outcome, hint and retry to a grade", () => {
    for (const hinted of [false, true]) {
      for (const retried of [false, true]) {
        expect(practiceGrade({ outcome: "correct", hinted, retried })).toBe(!hinted && !retried ? "good" : "hard");
        expect(practiceGrade({ outcome: "incorrect", hinted, retried })).toBe("again");
        expect(practiceGrade({ outcome: "unclear", hinted, retried })).toBeNull();
      }
    }
  });
});

describe("cardFromReview", () => {
  it("maps streak 0–3 to intervals 1, 1, 3, 7 and keeps due and lastDay", () => {
    expect([0, 1, 2, 3].map((streak) => cardFromReview({ due: 20, lastDay: 12, streak }))).toEqual([
      { due: 20, interval: 1, ease: 2.5, reps: 0, lapses: 0, lastDay: 12 },
      { due: 20, interval: 1, ease: 2.5, reps: 1, lapses: 0, lastDay: 12 },
      { due: 20, interval: 3, ease: 2.5, reps: 2, lapses: 0, lastDay: 12 },
      { due: 20, interval: 7, ease: 2.5, reps: 3, lapses: 0, lastDay: 12 },
    ]);
  });
});

describe("introduce and newAllowance", () => {
  it("counts kanji introduced today, idempotently, and resets on a new day", () => {
    const srs = emptySrs(1);
    expect(newAllowance(srs, 1)).toBe(5);
    introduce(srs, "雨", 1);
    introduce(srs, "雨", 1);
    introduce(srs, "水", 1);
    expect(srs.intro).toEqual({ day: 1, kanji: ["雨", "水"] });
    expect(newAllowance(srs, 1)).toBe(3);
    expect(newAllowance(srs, 2)).toBe(5);
    introduce(srs, "土", 2);
    expect(srs.intro).toEqual({ day: 2, kanji: ["土"] });
  });

  it("never goes below zero", () => {
    const srs = emptySrs(1);
    for (const k of ["一", "右", "雨", "円", "王", "音", "下"] as const) introduce(srs, k, 1);
    expect(newAllowance(srs, 1)).toBe(0);
  });
});

describe("nextCard", () => {
  it("starts a fresh save on 雨 order as a new card", () => {
    expect(nextCard({ srs: emptySrs(1), learning: emptyLearning() }, 1, filterOf(["一", "雨", "水"]), emptySession()))
      .toEqual({ skill: "雨:order", source: "new" });
  });

  it("without a playable 雨, introduces kanji by firstSeen, then ledger order", () => {
    const srs = emptySrs(1);
    const learning = seen([["水", 4], ["土", 2]]);
    const order = play(srs, learning, 1, filterOf(["一", "右", "水", "土"], [], ["order"]), emptySession());
    expect(order.map((o) => o.skill)).toEqual(["土:order", "水:order", "一:order", "右:order"]);
    expect(order.every((o) => o.source === "new")).toBe(true);
  });

  it("puts 雨 first only for a save that has never studied", () => {
    const srs = srsWith({ "一:order": card(9) });
    const learning = seen([["水", 3]]);
    const order = play(srs, learning, 1, filterOf(["一", "右", "雨", "水"], [], ["order"]), emptySession());
    expect(order.map((o) => o.skill)).toEqual(["水:order", "右:order", "雨:order"]);
  });

  it("serves due cards before new ones: earliest due, then order before write, then ledger order", () => {
    const srs = srsWith({
      "土:order": card(3), "水:write": card(2), "水:order": card(3), "一:order": card(3), "右:order": card(5),
      "雨:order": card(3, { reps: 2 }), "雨:write": card(3),
    });
    // 雨 is not playable at all; 水 write is the only playable write.
    const filter = filterOf(["一", "右", "水", "土", "円"], ["水"]);
    const order = play(srs, emptyLearning(), 4, filter, emptySession());
    expect(order).toEqual([
      { skill: "水:write", source: "queue" },
      { skill: "一:order", source: "queue" },
      { skill: "水:order", source: "queue" },
      { skill: "土:order", source: "queue" },
      { skill: "円:order", source: "new" },
    ]);
  });

  it("skips cards whose task is outside the filter or not playable", () => {
    const srs = srsWith({ "一:read": card(1), "一:order": card(9), "右:order": card(1) });
    expect(nextCard({ srs, learning: emptyLearning() }, 2, filterOf(["一"], [], ["order"]), emptySession())).toBeNull();
  });

  it("introduces at most 5 new kanji a day and resets the next day", () => {
    const six: Kanji10[] = ["一", "右", "雨", "円", "王", "音"];
    const filter = filterOf(six, [], ["order"]);
    const srs = emptySrs(1);
    const day1 = play(srs, emptyLearning(), 1, filter, emptySession());
    expect(day1.map((o) => o.skill)).toEqual(["雨:order", "一:order", "右:order", "円:order", "王:order"]);
    expect(srs.intro).toEqual({ day: 1, kanji: ["雨", "一", "右", "円", "王"] });
    expect(nextCard({ srs, learning: emptyLearning() }, 1, filter, emptySession())).toBeNull();

    expect(newAllowance(srs, 2)).toBe(5);
    const day2 = play(srs, emptyLearning(), 2, filter, emptySession());
    expect(day2.map((o) => o.skill)).toEqual(["一:order", "右:order", "雨:order", "円:order", "王:order", "音:order"]);
    expect(day2.at(-1)?.source).toBe("new");
  });

  it("counts focus-style introductions toward the daily limit", () => {
    const six: Kanji10[] = ["一", "右", "雨", "円", "王", "音"];
    const srs = emptySrs(1);
    // As play.ts commits a graded focus visit: introduce the kanji and grade its card together.
    introduce(srs, "音", 1);
    srs.cards["音:order"] = gradeCard(undefined, "good", 1, inSession);
    const day1 = play(srs, emptyLearning(), 1, filterOf(six, [], ["order"]), emptySession());
    // 音 holds one of today's 5 slots and has a card, so the save has studied and 雨 is no longer put first.
    expect(day1.map((o) => o.skill)).toEqual(["一:order", "右:order", "雨:order", "円:order"]);
  });

  it("puts 雨 first while the save has no cards, whatever the intro list holds", () => {
    const srs = emptySrs(1);
    srs.intro = { day: 0, kanji: ["土", "水"] };
    const learning = seen([["水", 0], ["土", 0]]);
    expect(nextCard({ srs, learning }, 1, filterOf(["雨", "水", "土"], [], ["order"]), emptySession()))
      .toEqual({ skill: "雨:order", source: "new" });
  });

  describe("write eligibility", () => {
    const filter = filterOf(["雨"], ["雨"]);

    it("is not eligible on the day its order card was first graded, and is the next day", () => {
      const srs = emptySrs(1);
      const day1 = play(srs, emptyLearning(), 1, filter, emptySession());
      expect(day1.map((o) => o.skill)).toEqual(["雨:order"]);
      expect(nextCard({ srs, learning: emptyLearning() }, 2, filter, emptySession())?.skill).toBe("雨:order");
      expect(nextCard({ srs, learning: emptyLearning() }, 2, filter, { shown: ["雨:order"], relearn: [], count: 1, skipped: [] }))
        .toEqual({ skill: "雨:write", source: "queue" });
      // Reviewing the order card today sets lastDay = today, so write waits for a day the order card is not reviewed.
      expect(play(srs, emptyLearning(), 2, filter, emptySession()).map((o) => o.skill)).toEqual(["雨:order"]);
      expect(play(srs, emptyLearning(), 3, filter, emptySession())).toEqual([{ skill: "雨:write", source: "queue" }]);
    });

    it("comes after real due cards, before new kanji, and does not use the new allowance", () => {
      const srs = srsWith({ "雨:order": card(9, { lastDay: 1 }), "水:order": card(2) });
      const order = play(srs, emptyLearning(), 2, filterOf(["雨", "水", "一"], ["雨"]), emptySession());
      expect(order).toEqual([
        { skill: "水:order", source: "queue" },
        { skill: "雨:write", source: "queue" },
        { skill: "一:order", source: "new" },
      ]);
      expect(srs.intro.kanji).toEqual(["一"]);
    });

    it("needs reps ≥ 1 on the order card", () => {
      const srs = srsWith({ "雨:order": card(9, { reps: 0, lastDay: 1 }) });
      expect(nextCard({ srs, learning: emptyLearning() }, 2, filter, emptySession())).toBeNull();
    });

    it("is excluded when write is not a filter task or not playable", () => {
      const srs = srsWith({ "雨:order": card(9, { lastDay: 1 }) });
      expect(nextCard({ srs, learning: emptyLearning() }, 2, filterOf(["雨"], ["雨"], ["order"]), emptySession())).toBeNull();
      expect(nextCard({ srs, learning: emptyLearning() }, 2, filterOf(["雨"], []), emptySession())).toBeNull();
    });
  });

  describe("same-session relearn", () => {
    const five: Kanji10[] = ["一", "右", "雨", "円", "王"];
    const dueFive = (): SrsState => srsWith(Object.fromEntries(five.map((k) => [`${k}:order`, card(3)])));
    const failFirst = (skill: KanjiSkill, visit: number): Grade => (visit === 0 && skill === "一:order" ? "again" : "good");

    it("returns an again card after exactly 3 other cards", () => {
      const order = play(dueFive(), emptyLearning(), 3, filterOf(five, [], ["order"]), emptySession(), failFirst);
      expect(order.map((o) => o.skill)).toEqual(["一:order", "右:order", "雨:order", "円:order", "一:order", "王:order"]);
    });

    it("returns it next when fewer than 3 other cards remain", () => {
      const srs = srsWith({ "一:order": card(3), "右:order": card(3) });
      const order = play(srs, emptyLearning(), 3, filterOf(["一", "右"], [], ["order"]), emptySession(), failFirst);
      expect(order.map((o) => o.skill)).toEqual(["一:order", "右:order", "一:order"]);
    });

    it("keeps the failed card due today after a reload (empty session)", () => {
      const srs = dueFive();
      const session = emptySession();
      play(srs, emptyLearning(), 3, filterOf(five, [], ["order"]), session, () => "again", 1);
      expect(session.relearn).toEqual([{ skill: "一:order", after: relearnAfter }]);
      expect(nextCard({ srs, learning: emptyLearning() }, 3, filterOf(five, [], ["order"]), emptySession()))
        .toEqual({ skill: "一:order", source: "queue" });
    });
  });

  it("is deterministic and does not mutate its arguments", () => {
    const srs = srsWith({ "水:order": card(2), "一:order": card(2) });
    const learning = seen([["土", 1]]);
    const filter = filterOf(["一", "水", "土"], ["一"]);
    const session = emptySession();
    noteShown(session, "水:order", "again");
    const before = structuredClone({ srs, learning, session });
    const a = nextCard({ srs, learning }, 3, filter, session);
    const b = nextCard({ srs, learning }, 3, filter, session);
    expect(a).toEqual(b);
    expect({ srs, learning, session }).toEqual(before);
  });
});

describe("skipped cards come back before the queue ends (step 05 review B2)", () => {
  it("keeps skips in skip order: a re-skip moves to the end, a grade removes it", () => {
    const session = emptySession();
    noteShown(session, "一:order", null);
    noteShown(session, "右:order", null);
    noteShown(session, "雨:order", null);
    expect(session.skipped).toEqual(["一:order", "右:order", "雨:order"]);
    noteShown(session, "一:order", null);
    expect(session.skipped).toEqual(["右:order", "雨:order", "一:order"]);
    noteShown(session, "右:order", "good");
    noteShown(session, "雨:order", "again");
    expect(session.skipped).toEqual(["一:order"]);
  });

  it("offers skipped cards in skip order once nothing else is left, with their sources", () => {
    const srs = srsWith({ "水:order": card(2) }, 2);
    const filter = filterOf(["一", "右", "水"], [], ["order"]);
    const state = { srs, learning: emptyLearning() };
    const session = emptySession();
    const order: string[] = [];
    for (let next = nextCard(state, 2, filter, session); next; next = nextCard(state, 2, filter, session)) {
      if (order.length >= 3) break;
      order.push(next.skill);
      noteShown(session, next.skill, null);
    }
    expect(order).toEqual(["水:order", "一:order", "右:order"]);
    expect(nextCard(state, 2, filter, session)).toEqual({ skill: "水:order", source: "queue" });
    noteShown(session, "水:order", null);
    expect(nextCard(state, 2, filter, session)).toEqual({ skill: "一:order", source: "new" });
  });

  it("offers relearn cards first, then skips", () => {
    const filter = filterOf(["一", "右"], [], ["order"]);
    const srs = emptySrs(2);
    const session = emptySession();
    noteShown(session, "一:order", null);
    srs.cards["右:order"] = card(2, { lastDay: 2, reps: 0, interval: 0 });
    introduce(srs, "右", 2);
    noteShown(session, "右:order", "again");
    expect(nextCard({ srs, learning: emptyLearning() }, 2, filter, session)?.skill).toBe("右:order");
  });

  it("does not offer a skipped new kanji once today's new allowance is used", () => {
    const six = ["一", "右", "雨", "円", "王", "音"] as const;
    const filter = filterOf(six, [], ["order"]);
    const srs = emptySrs(2);
    const session = emptySession();
    noteShown(session, "一:order", null);
    for (const k of six.slice(1)) {
      introduce(srs, k, 2);
      srs.cards[`${k}:order`] = card(3, { lastDay: 2 });
      noteShown(session, `${k}:order`, "good");
    }
    expect(newAllowance(srs, 2)).toBe(0);
    expect(nextCard({ srs, learning: emptyLearning() }, 2, filter, session)).toBeNull();
    expect(remainingToday({ srs, learning: emptyLearning() }, 2, filter)).toEqual({ due: 0, fresh: 0 });
  });

  it("does not offer a skip that is no longer due or playable", () => {
    const srs = srsWith({ "水:order": card(2) }, 2);
    const session = emptySession();
    noteShown(session, "水:order", null);
    srs.cards["水:order"] = card(5, { lastDay: 2 });
    expect(nextCard({ srs, learning: emptyLearning() }, 2, filterOf(["水"], [], ["order"]), session)).toBeNull();
    srs.cards["水:order"] = card(2);
    expect(nextCard({ srs, learning: emptyLearning() }, 2, filterOf([], [], ["order"]), session)).toBeNull();
  });
});

describe("noteShown", () => {
  it("counts every visit, decrements relearn counters and queues an again", () => {
    const session = emptySession();
    noteShown(session, "一:order", "again");
    noteShown(session, "右:order", null);
    expect(session).toEqual({
      shown: ["一:order", "右:order"], relearn: [{ skill: "一:order", after: 2 }], count: 2, skipped: ["右:order"],
    });
    noteShown(session, "雨:order", "good");
    noteShown(session, "円:order", "hard");
    noteShown(session, "王:order", "easy");
    expect(session.relearn).toEqual([{ skill: "一:order", after: 0 }]);
    noteShown(session, "一:order", "good");
    expect(session.relearn).toEqual([]);
    expect(session.count).toBe(6);
  });

  it("re-queues a relearn card that fails again", () => {
    const session = emptySession();
    noteShown(session, "一:order", "again");
    noteShown(session, "一:order", "again");
    expect(session.relearn).toEqual([{ skill: "一:order", after: relearnAfter }]);
  });
});

describe("remainingToday", () => {
  const filter = filterOf(["一", "右", "雨", "円", "王", "音", "水"], ["一", "右"]);
  const cards = {
    "一:order": card(5, { lastDay: 2 }),
    "右:order": card(9, { lastDay: 2 }),
    "雨:order": card(4, { lastDay: 2 }),
  };

  it("counts due cards, eligible write cards and fresh kanji capped by the allowance", () => {
    const srs: SrsState = { cards, intro: { day: 5, kanji: ["雨", "一"] }, done: 0 };
    expect(remainingToday({ srs, learning: emptyLearning() }, 5, filter)).toEqual({ due: 4, fresh: 3 });
  });

  it("caps fresh by the kanji still available", () => {
    const srs: SrsState = { cards, intro: { day: 5, kanji: [] }, done: 0 };
    expect(remainingToday({ srs, learning: emptyLearning() }, 5, filter)).toEqual({ due: 4, fresh: 4 });
    const tight: SrsState = { cards, intro: { day: 5, kanji: ["一", "右", "雨", "水"] }, done: 0 };
    expect(remainingToday({ srs: tight, learning: emptyLearning() }, 5, filter)).toEqual({ due: 4, fresh: 1 });
  });

  it("is zero for an empty filter", () => {
    expect(remainingToday({ srs: emptySrs(1), learning: emptyLearning() }, 1, filterOf([], [])))
      .toEqual({ due: 0, fresh: 0 });
  });
});

describe("validSrs", () => {
  const populated = (): SrsState => ({
    cards: { "雨:order": reviewing, "水:write": { due: 3, interval: 0, ease: 1.3, reps: 0, lapses: 2, lastDay: null } },
    intro: { day: 4, kanji: ["雨", "水"] },
    done: 7,
  });

  it("accepts an empty and a populated state", () => {
    expect(validSrs(emptySrs(0))).toBe(true);
    expect(validSrs(populated())).toBe(true);
  });

  it("rejects malformed states", () => {
    const bad: ((s: Record<string, any>) => void)[] = [
      (s) => { s.cards["猫:order"] = reviewing; },
      (s) => { s.cards["雨:draw"] = reviewing; },
      (s) => { s.cards["雨"] = reviewing; },
      (s) => { s.cards["雨:order"].ease = 2.9; },
      (s) => { s.cards["雨:order"].ease = 1.2; },
      (s) => { s.cards["雨:order"].ease = Number.NaN; },
      (s) => { s.cards["雨:order"].reps = -1; },
      (s) => { s.cards["雨:order"].lapses = -1; },
      (s) => { s.cards["雨:order"].interval = maxInterval + 1; },
      (s) => { s.cards["雨:order"].due = 1.5; },
      (s) => { s.cards["雨:order"].lastDay = "1"; },
      (s) => { s.intro.kanji = ["雨", "雨"]; },
      (s) => { s.intro.kanji = ["猫"]; },
      (s) => { s.intro.day = null; },
      (s) => { s.done = -1; },
      (s) => { delete s.cards; },
    ];
    for (const breakIt of bad) {
      const s = structuredClone(populated()) as unknown as Record<string, any>;
      breakIt(s);
      expect(validSrs(s)).toBe(false);
    }
    expect(validSrs(null)).toBe(false);
    expect(validSrs("srs")).toBe(false);
  });
});
