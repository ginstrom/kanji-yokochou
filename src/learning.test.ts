import { describe, expect, it } from "vitest";
import { emptyLearning, migrateLearning, recordAnswer, recordBrushScored, recordExposure, validLearning } from "./learning";
import type { LearningState, LegacySkillRecord, SkillRecord } from "./learning";
import type { Item, Pool } from "./curriculum-items";
import type { Kanji10, Task } from "./curriculum";
import { emptyBrush } from "./brush";
import { emptySrs, gradeCard } from "./scheduler";
import type { Grade, SrsState } from "./scheduler";

type Answerable = Pick<Item, "id" | "kanji" | "task" | "pool">;
const prefix = { trial: "t", practice: "p", mock: "m" } as const;
const item = (pool: Pool) => (id: string, kanji: Kanji10 = "雨", task: Task = "read"): Answerable =>
  ({ id: `${prefix[pool]}10-${task}-${id}`, kanji, task, pool });
const trial = item("trial");
const practice = item("practice");
const mock = item("mock");
const first = { outcome: "correct", hinted: false, retried: false } as const;

describe("recordExposure", () => {
  it("counts exposures, keeps the earliest and latest day, and schedules nothing", () => {
    const l = emptyLearning();
    recordExposure(l, "水:read", 105);
    recordExposure(l, "水:read", 100);
    expect(l.skills["水:read"]).toEqual({ exposures: 2, firstSeen: 100, lastSeen: 105, hinted: 0, unaided: 0, missed: 0 });
  });
});

describe("recordBrushScored", () => {
  it("adds hinted evidence on the order task only", () => {
    const l = emptyLearning();
    recordBrushScored(l, "雨");
    expect(Object.keys(l.skills)).toEqual(["雨:order"]);
    expect(l.skills["雨:order"]).toMatchObject({ hinted: 1, unaided: 0 });
    expect(l.skills["雨:order"]).not.toHaveProperty("review");
  });
});

describe("practice answers", () => {
  it("hinted answers count as hinted", () => {
    const l = emptyLearning();
    recordAnswer(l, practice("a"), { outcome: "correct", hinted: true, retried: false }, 100, null);
    expect(l.skills["雨:read"]).toMatchObject({ hinted: 1, unaided: 0 });
  });
  it("a retried correct answer counts as hinted", () => {
    const l = emptyLearning();
    recordAnswer(l, practice("a"), { outcome: "correct", hinted: false, retried: true }, 100, null);
    expect(l.skills["雨:read"]).toMatchObject({ hinted: 1, unaided: 0, missed: 0 });
  });
  it("a first-try correct answer on a new item is unaided", () => {
    const l = emptyLearning();
    recordAnswer(l, practice("a"), first, 100, null);
    expect(l.skills["雨:read"]).toMatchObject({ hinted: 0, unaided: 1 });
  });
  it("a second miss counts as hinted and missed", () => {
    const l = emptyLearning();
    recordAnswer(l, practice("a"), { outcome: "incorrect", hinted: false, retried: true }, 100, null);
    expect(l.skills["雨:read"]).toMatchObject({ hinted: 1, missed: 1, unaided: 0 });
  });
  it("an unclear answer is exposure only", () => {
    const l = emptyLearning();
    recordAnswer(l, practice("a"), { outcome: "unclear", hinted: false, retried: false }, 100, null);
    expect(l.skills["雨:read"]).toEqual({ exposures: 1, firstSeen: 100, lastSeen: 100, hinted: 0, unaided: 0, missed: 0 });
  });
  it("a repeated first-try correct answer does not raise unaided", () => {
    const l = emptyLearning();
    recordAnswer(l, practice("a"), first, 100, null);
    recordAnswer(l, practice("a"), first, 101, null);
    expect(l.skills["雨:read"]?.unaided).toBe(1);
    expect(l.skills["雨:read"]).not.toHaveProperty("review");
    expect(l.items["p10-read-a"]?.day).toBe(101);
  });
  it("a hinted first answer then an unhinted correct one does not raise unaided", () => {
    const l = emptyLearning();
    recordAnswer(l, practice("a"), { outcome: "correct", hinted: true, retried: false }, 100, null);
    recordAnswer(l, practice("a"), first, 101, null);
    expect(l.skills["雨:read"]).toMatchObject({ hinted: 1, unaided: 0 });
  });
  it("an unclear first answer does not count as a prior answer", () => {
    const l = emptyLearning();
    recordAnswer(l, practice("a"), { outcome: "unclear", hinted: false, retried: false }, 100, null);
    recordAnswer(l, practice("a"), first, 101, null);
    expect(l.skills["雨:read"]).toMatchObject({ exposures: 1, unaided: 1 });
  });
});

describe("trial answers", () => {
  it("correct on a new item is unaided", () => {
    const l = emptyLearning();
    recordAnswer(l, trial("a"), first, 100, null);
    expect(l.skills["雨:read"]).toMatchObject({ unaided: 1 });
  });
  it("incorrect counts a miss", () => {
    const l = emptyLearning();
    recordAnswer(l, trial("a"), { outcome: "incorrect", hinted: false, retried: false }, 100, null);
    expect(l.skills["雨:read"]).toMatchObject({ missed: 1, unaided: 0 });
  });
  it("unclear is exposure only", () => {
    const l = emptyLearning();
    recordAnswer(l, trial("a"), { outcome: "unclear", hinted: false, retried: false }, 100, null);
    expect(l.skills["雨:read"]).toMatchObject({ exposures: 1, unaided: 0, missed: 0 });
  });
  it("answering the same item again keeps unaided but updates the item day", () => {
    const l = emptyLearning();
    recordAnswer(l, trial("a"), first, 100, null);
    recordAnswer(l, trial("a"), first, 105, null);
    expect(l.skills["雨:read"]?.unaided).toBe(1);
    expect(l.skills["雨:read"]).not.toHaveProperty("review");
    expect(l.items["t10-read-a"]).toEqual({ day: 105, outcome: "correct", hinted: false });
  });
  it("correct ignores result.hinted and result.retried", () => {
    const l = emptyLearning();
    recordAnswer(l, trial("a"), { outcome: "correct", hinted: true, retried: true }, 100, null);
    expect(l.skills["雨:read"]).toMatchObject({ hinted: 0, unaided: 1, missed: 0 });
  });
  it("correct after an item's only prior record was unclear raises unaided", () => {
    const l = emptyLearning();
    recordAnswer(l, trial("a"), { outcome: "unclear", hinted: false, retried: false }, 100, null);
    expect(l.items["t10-read-a"]).toEqual({ day: 100, outcome: "unclear", hinted: false });
    recordAnswer(l, trial("a"), first, 101, null);
    expect(l.skills["雨:read"]).toMatchObject({ exposures: 1, unaided: 1 });
  });
  it("an unclear answer after a real one keeps the item answered", () => {
    const l = emptyLearning();
    recordAnswer(l, trial("a"), first, 100, null);
    recordAnswer(l, trial("a"), { outcome: "unclear", hinted: false, retried: false }, 101, null);
    expect(l.items["t10-read-a"]).toEqual({ day: 100, outcome: "correct", hinted: false });
    recordAnswer(l, trial("a"), first, 102, null);
    expect(l.skills["雨:read"]?.unaided).toBe(1);
  });
  it("stores the latest result per item", () => {
    const l = emptyLearning();
    recordAnswer(l, trial("a"), { outcome: "incorrect", hinted: false, retried: false }, 100, null);
    expect(l.items["t10-read-a"]).toEqual({ day: 100, outcome: "incorrect", hinted: false });
    recordAnswer(l, trial("a"), first, 102, null);
    expect(l.items["t10-read-a"]).toEqual({ day: 102, outcome: "correct", hinted: false });
  });
});

describe("card grading (step 03)", () => {
  const key = "雨:read";
  const grade = (g: Grade, day: number) => gradeCard(undefined, g, day, { inSession: false });
  const answer = (
    srs: SrsState | null, it: Answerable, outcome: "correct" | "incorrect" | "unclear", day = 10,
    flags: { hinted?: boolean; retried?: boolean } = {},
  ) => {
    const l = emptyLearning();
    recordAnswer(l, it, { outcome, hinted: flags.hinted ?? false, retried: flags.retried ?? false }, day, srs);
    return l;
  };

  it("a first-try correct practice answer creates a good card and keeps the evidence", () => {
    const srs = emptySrs(10);
    const l = answer(srs, practice("a"), "correct");
    expect(srs.cards[key]).toEqual(grade("good", 10));
    expect(l.skills[key]).toMatchObject({ unaided: 1, hinted: 0 });
  });
  it("a hinted or retried correct practice answer grades hard", () => {
    for (const flags of [{ hinted: true }, { retried: true }]) {
      const srs = emptySrs(10);
      answer(srs, practice("a"), "correct", 10, flags);
      expect(srs.cards[key]).toEqual(grade("hard", 10));
    }
  });
  it("an incorrect practice answer grades again, due tomorrow and never today", () => {
    const srs = emptySrs(10);
    answer(srs, practice("a"), "incorrect", 10, { retried: true });
    expect(srs.cards[key]).toEqual(grade("again", 10));
    expect(srs.cards[key]?.due).toBe(11);
  });
  it("trial items grade good or again and ignore the hint flags", () => {
    const good = emptySrs(10);
    answer(good, trial("a"), "correct", 10, { hinted: true, retried: true });
    expect(good.cards[key]).toEqual(grade("good", 10));
    const bad = emptySrs(10);
    answer(bad, trial("a"), "incorrect");
    expect(bad.cards[key]).toEqual(grade("again", 10));
    expect(bad.cards[key]?.due).toBe(11);
  });
  it("mock items follow the trial mapping", () => {
    const good = emptySrs(10);
    answer(good, mock("a"), "correct", 10, { hinted: true });
    expect(good.cards[key]).toEqual(grade("good", 10));
    const bad = emptySrs(10);
    answer(bad, mock("a"), "incorrect");
    expect(bad.cards[key]).toEqual(grade("again", 10));
  });
  it("grades an existing card rather than starting over", () => {
    const srs = emptySrs(10);
    const before = { due: 12, interval: 3, ease: 2.5, reps: 2, lapses: 0, lastDay: 9 };
    srs.cards[key] = { ...before };
    answer(srs, trial("a"), "correct", 12);
    expect(srs.cards[key]).toEqual(gradeCard(before, "good", 12, { inSession: false }));
  });
  it("unclear changes no card and counts exposure only", () => {
    for (const it of [trial("a"), practice("a")]) {
      const srs = emptySrs(10);
      srs.cards["土:read"] = { due: 12, interval: 3, ease: 2.5, reps: 2, lapses: 0, lastDay: 9 };
      const before = JSON.stringify(srs);
      const l = answer(srs, it, "unclear");
      expect(JSON.stringify(srs)).toBe(before);
      expect(l.skills[key]).toMatchObject({ exposures: 1, unaided: 0, hinted: 0, missed: 0 });
    }
  });
  it("srs null records the same evidence and writes no card", () => {
    const outcomes = ["correct", "incorrect", "unclear"] as const;
    for (const it of [trial("a"), practice("a"), mock("a")]) {
      for (const outcome of outcomes) {
        const withState = answer(emptySrs(10), it, outcome);
        const without = answer(null, it, outcome);
        expect(without).toEqual(withState);
      }
    }
  });
  it("never writes SkillRecord.review and leaves a legacy value alone", () => {
    const l = emptyLearning();
    const review = { due: 150, lastDay: 140, streak: 2 };
    l.skills[key] = { exposures: 0, firstSeen: null, lastSeen: null, hinted: 0, unaided: 0, missed: 0, review: { ...review } } as SkillRecord;
    const srs = emptySrs(10);
    recordAnswer(l, trial("a"), first, 10, srs);
    recordAnswer(l, practice("b"), { outcome: "incorrect", hinted: false, retried: true }, 11, srs);
    expect((l.skills[key] as LegacySkillRecord).review).toEqual(review);
    const fresh = answer(srs, trial("c", "土"), "correct");
    expect(fresh.skills["土:read"]).not.toHaveProperty("review");
  });
  it("leaves srs.done, srs.intro and other cards alone", () => {
    const srs = emptySrs(10);
    srs.done = 7;
    srs.intro = { day: 10, kanji: ["土"] };
    const other = { due: 12, interval: 3, ease: 2.5, reps: 2, lapses: 0, lastDay: 9 };
    srs.cards["土:read"] = { ...other };
    answer(srs, practice("a"), "correct");
    answer(srs, trial("b"), "incorrect");
    expect(srs.done).toBe(7);
    expect(srs.intro).toEqual({ day: 10, kanji: ["土"] });
    expect(srs.cards["土:read"]).toEqual(other);
  });
  it("a second correct answer on the same day does not lengthen the card", () => {
    const srs = emptySrs(10);
    const l = emptyLearning();
    recordAnswer(l, practice("a"), first, 10, srs);
    const once = { ...srs.cards[key]! };
    recordAnswer(l, practice("b"), first, 10, srs);
    expect(srs.cards[key]).toEqual(once);
  });
});

const fixture = (): Parameters<typeof migrateLearning>[0] => ({
  evidence: {
    plant: { variant: "x", day: 100, hinted: false, retried: false },
    sprout: { variant: "x", day: 101, hinted: false, retried: false },
    paint: { variant: "x", day: 102, hinted: false, retried: false },
  },
  brush: { ...emptyBrush(), practice: { 雨: { cleared: 2, best: 0 }, 土: { cleared: 0, best: 40 } } },
});

describe("mock answers", () => {
  it("follow the trial rules: correct is unaided and ignores hints", () => {
    const l = emptyLearning();
    recordAnswer(l, mock("a"), { outcome: "correct", hinted: true, retried: false }, 100, null);
    expect(l.skills["雨:read"]).toMatchObject({ hinted: 0, unaided: 1 });
  });
  it("follow the trial rules: incorrect counts a miss without hinted", () => {
    const l = emptyLearning();
    recordAnswer(l, mock("a"), { outcome: "incorrect", hinted: false, retried: false }, 100, null);
    expect(l.skills["雨:read"]).toMatchObject({ hinted: 0, missed: 1 });
  });
});

describe("migrateLearning", () => {
  it("rebuilds exposures and hinted brush evidence", () => {
    const l = migrateLearning(fixture());
    const s = l.skills;
    expect(s["土:read"]).toMatchObject({ exposures: 1, firstSeen: 100, lastSeen: 100 });
    expect(s["水:read"]).toMatchObject({ exposures: 2, firstSeen: 100, lastSeen: 101 });
    expect(s["雨:read"]).toMatchObject({ exposures: 1, firstSeen: 101, lastSeen: 101 });
    expect(s["休:read"]?.exposures).toBe(1);
    for (const k of ["白", "赤", "花", "一"] as const) expect(s[`${k}:read`]).toMatchObject({ exposures: 1, firstSeen: 102 });
    expect(s["雨:order"]?.hinted).toBe(2);
    expect(s["土:order"]).toBeUndefined();
    expect(Object.values(s).every((r) => r?.unaided === 0 && !("review" in r!))).toBe(true);
  });
  it("returns an empty state for an empty save", () => {
    expect(migrateLearning({ evidence: {}, brush: emptyBrush() })).toEqual(emptyLearning());
  });
  it("does not mutate its input", () => {
    const input = fixture();
    const copy = structuredClone(input);
    migrateLearning(input);
    expect(input).toEqual(copy);
  });
});

describe("validLearning", () => {
  const record = { exposures: 0, firstSeen: null, lastSeen: null, hinted: 0, unaided: 0, missed: 0 };
  const withSkill = (key: string, patch: object = {}): unknown => ({ skills: { [key]: { ...record, ...patch } }, items: {} });
  it("accepts empty and migrated states", () => {
    expect(validLearning(emptyLearning())).toBe(true);
    expect(validLearning(migrateLearning(fixture()))).toBe(true);
    const l: LearningState = emptyLearning();
    recordAnswer(l, trial("a"), first, 100, null);
    expect(validLearning(l)).toBe(true);
  });
  it("checks the legacy review for v1–v4 saves and ignores a stray one in v5 (step 16 review N3)", () => {
    const legacy = withSkill("雨:read", { review: { due: 2, lastDay: 1, streak: 3 } });
    expect(validLearning(legacy, true)).toBe(true);
    expect(validLearning(withSkill("雨:read", { review: null }), true)).toBe(true);
    expect(validLearning(withSkill("雨:read"), true)).toBe(true);
    expect(validLearning(withSkill("雨:read", { review: { due: 2, lastDay: 1, streak: 9 } }), true)).toBe(false);
    expect(validLearning(legacy)).toBe(true);
    expect(validLearning(withSkill("雨:read", { review: "junk" }))).toBe(true);
  });
  it("rejects malformed values", () => {
    expect(validLearning(withSkill("猫:read"))).toBe(false);
    expect(validLearning(withSkill("雨:draw"))).toBe(false);
    expect(validLearning(withSkill("雨:read", { missed: -1 }))).toBe(false);
    expect(validLearning(withSkill("雨:read", { firstSeen: 1.5 }))).toBe(false);
    expect(validLearning(withSkill("雨:read", { review: { due: 2, lastDay: 1, streak: 4 } }), true)).toBe(false);
    expect(validLearning({ skills: {}, items: { "t10-read-a": { day: 1, outcome: "maybe", hinted: false } } })).toBe(false);
    expect(validLearning({ skills: {}, items: { "t10-read-a": { day: 1.5, outcome: "correct", hinted: false } } })).toBe(false);
    expect(validLearning({ skills: {}, items: { nonsense: { day: 1, outcome: "correct", hinted: false } } })).toBe(false);
    expect(validLearning("x")).toBe(false);
    expect(validLearning(null)).toBe(false);
  });
});
