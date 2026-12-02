import { describe, expect, it } from "vitest";
import {
  collarBadge, emptyPending, trialId, validBadges, validErrand, validTrialRecords, validTrialState,
} from "./trial";
import { maxInk, smallInk, v3Save } from "./test-support/fixtures/saves";

const run = () => v3Save().trial;
const records = () => v3Save().trials;
const errand = () => v3Save().errand;
const patch = <T extends object>(value: T, change: Record<string, unknown>): T => ({ ...value, ...change });

describe("constants", () => {
  it("names the town trial and the collar badge", () => {
    expect(trialId).toBe("trial-k10-town");
    expect(collarBadge).toBe("collar-10");
  });
});

describe("emptyPending", () => {
  it("starts with no tries, no draft and no hint", () => {
    expect(emptyPending()).toEqual({ tries: 0, deferred: false, uncertain: false, draft: [], tiles: [], choice: null, hinted: false });
  });
  it("is valid inside a valid run", () => {
    expect(validTrialState({ ...run(), pending: emptyPending() })).toBe(true);
  });
});

describe("validTrialState", () => {
  it("accepts null and the fixture run", () => {
    expect(validTrialState(null)).toBe(true);
    expect(validTrialState(run())).toBe(true);
  });
  it("accepts a practice run with run 0 and a hint", () => {
    expect(validTrialState({
      ...run(), kind: "practice", run: 0, order: ["p10-read-ame-01"], current: 0, responses: {},
      pending: { ...emptyPending(), hinted: true },
    })).toBe(true);
  });
  it("accepts a deferred write item listed twice", () => {
    const r = run();
    expect(validTrialState({ ...r, order: [...r.order, "t10-write-ame-01"] })).toBe(true);
  });
  it("accepts unknown but well-formed IDs (sanitizing handles them)", () => {
    const r = run();
    expect(validTrialState({ ...r, order: [...r.order.slice(0, 7), "t10-read-gone-09"] })).toBe(true);
  });
  it("rejects malformed runs", () => {
    const r = run();
    const bad: unknown[] = [
      undefined, "x", [], patch(r, { kind: "mock" }), patch(r, { trial: "trial-k9" }),
      patch(r, { run: 0 }), patch(r, { run: 1.5 }), patch(r, { kind: "practice", run: 1 }),
      patch(r, { current: 8 }), patch(r, { current: -1 }), patch(r, { current: 1.5 }),
      patch(r, { order: [] }), patch(r, { order: [1, 2] }), patch(r, { order: "t10-read-ame-01" }),
      patch(r, { order: [...r.order, "t10-write-ame-01", "t10-write-ame-01"] }),
      patch(r, { responses: { "t10-write-mizu-01": { outcome: "correct", answer: "x", score: null, day: 1 } } }),
      patch(r, { responses: { "t10-read-ame-01": { outcome: "maybe", answer: "x", score: null, day: 1 } } }),
      patch(r, { responses: { "t10-read-ame-01": { outcome: "correct", answer: 3, score: null, day: 1 } } }),
      patch(r, { responses: { "t10-read-ame-01": { outcome: "correct", answer: "x", score: "9", day: 1 } } }),
      patch(r, { responses: { "t10-read-ame-01": { outcome: "correct", answer: "x", score: 101, day: 1 } } }),
      patch(r, { responses: { "t10-read-ame-01": { outcome: "correct", answer: "x", score: null, day: 1.5 } } }),
      patch(r, { responses: { "t10-read-ame-01": { outcome: "correct", answer: "x", score: 50, day: 1, ink: [[{ x: 401, y: 0 }]] } } }),
      patch(r, { restSeen: "yes" }), patch(r, { startedOn: null }),
      patch(r, { pending: undefined }),
      patch(r, { pending: { ...emptyPending(), tries: 3 } }),
      patch(r, { pending: { ...emptyPending(), tries: -1 } }),
      patch(r, { pending: { ...emptyPending(), draft: [[{ x: 1.5, y: 2 }]] } }),
      patch(r, { pending: { ...emptyPending(), draft: [...maxInk(), [{ x: 1, y: 1 }]] } }),
      patch(r, { pending: { ...emptyPending(), tiles: [1] } }),
      patch(r, { pending: { ...emptyPending(), choice: "2" } }),
      patch(r, { pending: { ...emptyPending(), hinted: undefined } }),
      patch(r, { pending: { ...emptyPending(), deferred: 0 } }),
      patch(r, { pending: { ...emptyPending(), uncertain: null } }),
    ];
    for (const value of bad) expect(validTrialState(value), JSON.stringify(value)?.slice(0, 200)).toBe(false);
  });
  it("accepts a max-size draft", () => {
    expect(validTrialState({ ...run(), pending: { ...emptyPending(), draft: maxInk() } })).toBe(true);
  });
});

describe("validTrialRecords", () => {
  it("accepts an empty map and the fixture record", () => {
    expect(validTrialRecords({})).toBe(true);
    expect(validTrialRecords(records())).toBe(true);
  });
  it("accepts a record that has never finished", () => {
    expect(validTrialRecords({
      [trialId]: { runs: 1, lastFinishedOn: null, passedOn: null, last: null, variantsSeen: {}, lastRun: null },
    })).toBe(true);
  });
  it("rejects malformed records", () => {
    const rec = records()[trialId];
    const bad: unknown[] = [
      null, [], { "trial-k9": rec },
      { [trialId]: patch(rec, { runs: -1 }) },
      { [trialId]: patch(rec, { lastFinishedOn: "x" }) },
      { [trialId]: patch(rec, { passedOn: 1.5 }) },
      { [trialId]: patch(rec, { last: { read: { correct: 1, total: 1, unclear: 0 } } }) },
      { [trialId]: patch(rec, { last: { ...rec.last, write: { correct: 3, total: 2, unclear: 0 } } }) },
      { [trialId]: patch(rec, { variantsSeen: { "read-1": { "t10-read-ame-01": "1" } } }) },
      { [trialId]: patch(rec, { variantsSeen: { "read-1": [] } }) },
      { [trialId]: patch(rec, { lastRun: { order: [1], responses: {} } }) },
      { [trialId]: patch(rec, { lastRun: { order: ["t10-read-ame-01"], responses: { "t10-read-mizu-01": { outcome: "correct", answer: "", score: null, day: 1 } } } }) },
    ];
    for (const value of bad) expect(validTrialRecords(value), JSON.stringify(value)?.slice(0, 200)).toBe(false);
  });
});

describe("validBadges", () => {
  it("accepts empty and the collar", () => {
    expect(validBadges({})).toBe(true);
    expect(validBadges({ [collarBadge]: { day: 3, run: 1 } })).toBe(true);
  });
  it("rejects other keys and malformed entries", () => {
    for (const value of [null, [], { "collar-9": { day: 3, run: 1 } }, { [collarBadge]: { day: 3 } },
      { [collarBadge]: { day: 3, run: 0 } }, { [collarBadge]: { day: "3", run: 1 } }, { [collarBadge]: true }]) {
      expect(validBadges(value), JSON.stringify(value)).toBe(false);
    }
  });
});

describe("validErrand", () => {
  it("accepts null and the fixture errand", () => {
    expect(validErrand(null)).toBe(true);
    expect(validErrand(errand())).toBe(true);
  });
  it("rejects malformed errands", () => {
    const e = errand();
    for (const value of [undefined, "x", patch(e, { kanji: "猫" }), patch(e, { task: "draw" }), patch(e, { items: [1] }),
      patch(e, { items: "p10-read-ame-01" }), patch(e, { line: null }), patch(e, { createdOn: 1.5 }),
      patch(e, { done: "no" }), patch(e, { brushLink: undefined })]) {
      expect(validErrand(value), JSON.stringify(value)).toBe(false);
    }
  });
});

describe("fixture inks", () => {
  it("are within the brush caps", () => {
    expect(smallInk(3)).toHaveLength(3);
    expect(maxInk()).toHaveLength(32);
    expect(maxInk().every((stroke) => stroke.length === 161)).toBe(true);
  });
});
