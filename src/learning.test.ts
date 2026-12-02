import { describe, expect, it } from "vitest";
import { emptyLearning, migrateLearning, recordAnswer, recordBrushScored, recordExposure, validLearning } from "./learning";
import type { LearningState } from "./learning";
import type { Item, Pool } from "./curriculum-items";
import type { Kanji10, Task } from "./curriculum";
import { emptyBrush } from "./brush";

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
    expect(l.skills["水:read"]).toEqual({ exposures: 2, firstSeen: 100, lastSeen: 105, hinted: 0, unaided: 0, missed: 0, review: null });
  });
});

describe("recordBrushScored", () => {
  it("adds hinted evidence on the order task only", () => {
    const l = emptyLearning();
    recordBrushScored(l, "雨");
    expect(Object.keys(l.skills)).toEqual(["雨:order"]);
    expect(l.skills["雨:order"]).toMatchObject({ hinted: 1, review: null, unaided: 0 });
  });
});

describe("practice answers", () => {
  it("hinted answers count as hinted and review tomorrow", () => {
    const l = emptyLearning();
    recordAnswer(l, practice("a"), { outcome: "correct", hinted: true, retried: false }, 100);
    expect(l.skills["雨:read"]).toMatchObject({ hinted: 1, unaided: 0, review: { due: 101, lastDay: 100, streak: 0 } });
  });
  it("a retried correct answer counts as hinted", () => {
    const l = emptyLearning();
    recordAnswer(l, practice("a"), { outcome: "correct", hinted: false, retried: true }, 100);
    expect(l.skills["雨:read"]).toMatchObject({ hinted: 1, unaided: 0, missed: 0 });
  });
  it("a first-try correct answer on a new item is unaided", () => {
    const l = emptyLearning();
    recordAnswer(l, practice("a"), first, 100);
    expect(l.skills["雨:read"]).toMatchObject({ hinted: 0, unaided: 1, review: { due: 101, lastDay: 100, streak: 1 } });
  });
  it("a second miss counts as hinted and missed", () => {
    const l = emptyLearning();
    recordAnswer(l, practice("a"), { outcome: "incorrect", hinted: false, retried: true }, 100);
    expect(l.skills["雨:read"]).toMatchObject({ hinted: 1, missed: 1, unaided: 0, review: { due: 101, streak: 0 } });
  });
  it("an unclear answer is exposure only", () => {
    const l = emptyLearning();
    recordAnswer(l, practice("a"), { outcome: "unclear", hinted: false, retried: false }, 100);
    expect(l.skills["雨:read"]).toEqual({ exposures: 1, firstSeen: 100, lastSeen: 100, hinted: 0, unaided: 0, missed: 0, review: null });
  });
  it("a repeated first-try correct answer does not raise unaided", () => {
    const l = emptyLearning();
    recordAnswer(l, practice("a"), first, 100);
    recordAnswer(l, practice("a"), first, 101);
    expect(l.skills["雨:read"]?.unaided).toBe(1);
    expect(l.skills["雨:read"]?.review).toEqual({ due: 104, lastDay: 101, streak: 2 });
    expect(l.items["p10-read-a"]?.day).toBe(101);
  });
  it("a hinted first answer then an unhinted correct one does not raise unaided", () => {
    const l = emptyLearning();
    recordAnswer(l, practice("a"), { outcome: "correct", hinted: true, retried: false }, 100);
    recordAnswer(l, practice("a"), first, 101);
    expect(l.skills["雨:read"]).toMatchObject({ hinted: 1, unaided: 0 });
  });
  it("an unclear first answer does not count as a prior answer", () => {
    const l = emptyLearning();
    recordAnswer(l, practice("a"), { outcome: "unclear", hinted: false, retried: false }, 100);
    recordAnswer(l, practice("a"), first, 101);
    expect(l.skills["雨:read"]).toMatchObject({ exposures: 1, unaided: 1 });
  });
});

describe("trial answers", () => {
  it("correct on a new item is unaided with a streak-1 review", () => {
    const l = emptyLearning();
    recordAnswer(l, trial("a"), first, 100);
    expect(l.skills["雨:read"]).toMatchObject({ unaided: 1, review: { due: 101, lastDay: 100, streak: 1 } });
  });
  it("incorrect counts a miss and reviews tomorrow", () => {
    const l = emptyLearning();
    recordAnswer(l, trial("a"), { outcome: "incorrect", hinted: false, retried: false }, 100);
    expect(l.skills["雨:read"]).toMatchObject({ missed: 1, unaided: 0, review: { due: 101, streak: 0 } });
  });
  it("unclear is exposure only", () => {
    const l = emptyLearning();
    recordAnswer(l, trial("a"), { outcome: "unclear", hinted: false, retried: false }, 100);
    expect(l.skills["雨:read"]).toMatchObject({ exposures: 1, unaided: 0, missed: 0, review: null });
  });
  it("answering the same item again keeps unaided but updates review and item day", () => {
    const l = emptyLearning();
    recordAnswer(l, trial("a"), first, 100);
    recordAnswer(l, trial("a"), first, 105);
    expect(l.skills["雨:read"]?.unaided).toBe(1);
    expect(l.skills["雨:read"]?.review?.lastDay).toBe(105);
    expect(l.items["t10-read-a"]).toEqual({ day: 105, outcome: "correct", hinted: false });
  });
  it("stretches reviews over three new items", () => {
    const l = emptyLearning();
    const dues = [100, 101, 104].map((day, i) => {
      recordAnswer(l, trial(`n${i}`), first, day);
      return l.skills["雨:read"]?.review?.due;
    });
    expect(dues).toEqual([101, 104, 111]);
    expect(l.skills["雨:read"]?.review?.streak).toBe(3);
  });
  it("correct ignores result.hinted and result.retried", () => {
    const l = emptyLearning();
    recordAnswer(l, trial("a"), { outcome: "correct", hinted: true, retried: true }, 100);
    expect(l.skills["雨:read"]).toMatchObject({ hinted: 0, unaided: 1, missed: 0, review: { due: 101, lastDay: 100, streak: 1 } });
  });
  it("correct after an item's only prior record was unclear raises unaided", () => {
    const l = emptyLearning();
    recordAnswer(l, trial("a"), { outcome: "unclear", hinted: false, retried: false }, 100);
    expect(l.items["t10-read-a"]).toEqual({ day: 100, outcome: "unclear", hinted: false });
    recordAnswer(l, trial("a"), first, 101);
    expect(l.skills["雨:read"]).toMatchObject({ exposures: 1, unaided: 1, review: { due: 102, streak: 1 } });
  });
  it("an unclear answer after a real one keeps the item answered", () => {
    const l = emptyLearning();
    recordAnswer(l, trial("a"), first, 100);
    recordAnswer(l, trial("a"), { outcome: "unclear", hinted: false, retried: false }, 101);
    expect(l.items["t10-read-a"]).toEqual({ day: 100, outcome: "correct", hinted: false });
    recordAnswer(l, trial("a"), first, 102);
    expect(l.skills["雨:read"]?.unaided).toBe(1);
  });
  it("stores the latest result per item", () => {
    const l = emptyLearning();
    recordAnswer(l, trial("a"), { outcome: "incorrect", hinted: false, retried: false }, 100);
    expect(l.items["t10-read-a"]).toEqual({ day: 100, outcome: "incorrect", hinted: false });
    recordAnswer(l, trial("a"), first, 102);
    expect(l.items["t10-read-a"]).toEqual({ day: 102, outcome: "correct", hinted: false });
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
    recordAnswer(l, mock("a"), { outcome: "correct", hinted: true, retried: false }, 100);
    expect(l.skills["雨:read"]).toMatchObject({ hinted: 0, unaided: 1, review: { due: 101, streak: 1 } });
  });
  it("follow the trial rules: incorrect counts a miss without hinted", () => {
    const l = emptyLearning();
    recordAnswer(l, mock("a"), { outcome: "incorrect", hinted: false, retried: false }, 100);
    expect(l.skills["雨:read"]).toMatchObject({ hinted: 0, missed: 1, review: { due: 101, streak: 0 } });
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
    expect(Object.values(s).every((r) => r?.unaided === 0 && r.review === null)).toBe(true);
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
  const record = { exposures: 0, firstSeen: null, lastSeen: null, hinted: 0, unaided: 0, missed: 0, review: null };
  const withSkill = (key: string, patch: object = {}): unknown => ({ skills: { [key]: { ...record, ...patch } }, items: {} });
  it("accepts empty and migrated states", () => {
    expect(validLearning(emptyLearning())).toBe(true);
    expect(validLearning(migrateLearning(fixture()))).toBe(true);
    const l: LearningState = emptyLearning();
    recordAnswer(l, trial("a"), first, 100);
    expect(validLearning(l)).toBe(true);
  });
  it("rejects malformed values", () => {
    expect(validLearning(withSkill("猫:read"))).toBe(false);
    expect(validLearning(withSkill("雨:draw"))).toBe(false);
    expect(validLearning(withSkill("雨:read", { missed: -1 }))).toBe(false);
    expect(validLearning(withSkill("雨:read", { firstSeen: 1.5 }))).toBe(false);
    expect(validLearning(withSkill("雨:read", { review: { due: 2, lastDay: 1, streak: 4 } }))).toBe(false);
    expect(validLearning({ skills: {}, items: { "t10-read-a": { day: 1, outcome: "maybe", hinted: false } } })).toBe(false);
    expect(validLearning({ skills: {}, items: { "t10-read-a": { day: 1.5, outcome: "correct", hinted: false } } })).toBe(false);
    expect(validLearning({ skills: {}, items: { nonsense: { day: 1, outcome: "correct", hinted: false } } })).toBe(false);
    expect(validLearning("x")).toBe(false);
    expect(validLearning(null)).toBe(false);
  });
});
