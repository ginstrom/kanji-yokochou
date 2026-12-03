import { describe, expect, it } from "vitest";
import { openingGarden } from "./test-support/fixtures/gardens";
import { guideFor } from "./strokes";
import {
  answerItem, answeredCount, collarBadge, currentItem, deferItem, emptyPending, finishRun, giveUpUnclear,
  grantCollar, isDeferred, markUncertain, maxWritingRetries, passes, pickVariants, restAfter, restDue, retryUnlocked, retryWriting, startRun,
  trialId, trialReady, validBadges, validErrand, validTrialRecords, validTrialState, writeAcceptScore,
} from "./trial";
import type { AnswerResult, AnswerValue } from "./trial";
import { itemById, trialSlots } from "./curriculum-items";
import type { Item, ItemId } from "./curriculum-items";
import { brushScore } from "./brush";
import type { Ink } from "./brush";
import { newProgress } from "./progress";
import { canVisit } from "./street";
import { maxInk, smallInk, v3Save, v4FullSave } from "./test-support/fixtures/saves";
import trialSource from "./trial.ts?raw";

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

// ---------------------------------------------------------------- Step 06: run rules and collar grant

describe("trial rules", () => {
  type P = ReturnType<typeof newProgress>;
  const day0 = 300;
  const planted = (): P => {
    const p = newProgress();
    p.garden = openingGarden("planted", "flower", 100);
    return p;
  };
  const clone = (p: P): P => JSON.parse(JSON.stringify(p)) as P;
  const good = (item: Item): AnswerValue => {
    switch (item.task) {
      case "read": return item.accepted[0];
      case "write": return guideFor(item.answer)!.strokes;
      default: return item.answer;
    }
  };
  const bad = (item: Item): AnswerValue => (item.task === "read" ? "ちがう" : item.task === "write" ? [] : item.answer + 1);
  /** Writing cannot be "incorrect": drive it to unclear through 2 retries, a deferral and 2 more retries. */
  const failWriting = (p: P, day: number): AnswerResult => {
    const item = currentItem(p)!;
    expect(answerItem(p, item.id, bad(item), day)).toBe("uncertain");
    for (;;) {
      if (retryWriting(p)) {
        expect(answerItem(p, item.id, bad(item), day)).toBe("uncertain");
        continue;
      }
      if (deferItem(p)) return "advanced";
      return giveUpUnclear(p, day);
    }
  };
  /** Plays the active run to the end; `ok(item, i)` says which items to answer correctly. */
  const play = (p: P, day: number, ok: (item: Item, i: number) => boolean = () => true): void => {
    let i = 0;
    while (p.trial) {
      const item = currentItem(p)!;
      if (item.task === "write" && !ok(item, i)) failWriting(p, day);
      else answerItem(p, item.id, ok(item, i) ? good(item) : bad(item), day);
      i++;
      expect(i).toBeLessThan(40);
    }
  };
  const started = (day = day0): P => {
    const p = planted();
    expect(startRun(p, day)).toBe(true);
    return p;
  };
  const slotIds = (variant: 0 | 1) => trialSlots.map((slot) => slot.variants[variant]);

  it("exports the pilot constants and the bank is ready", () => {
    expect([writeAcceptScore, maxWritingRetries, restAfter]).toEqual([40, 2, 4]);
    expect(trialReady()).toBe(true);
  });

  describe("variants", () => {
    it("runs 1, 2, 3 pick variants a, b, a in slot order", () => {
      const p = planted();
      const seen: ItemId[][] = [];
      for (const [n, day] of [[1, day0], [2, day0 + 1], [3, day0 + 2]] as const) {
        expect(startRun(p, day)).toBe(true);
        expect(p.trial!.run).toBe(n);
        seen.push([...p.trial!.order]);
        play(p, day, (item) => item.task !== "read"); // 5 correct: no pass, so the next run can start
        expect(p.badges[collarBadge]).toBeUndefined();
      }
      expect(seen).toEqual([slotIds(0), slotIds(1), slotIds(0)]);
    });

    it("from run 3 picks each slot's least-recently answered variant (unseen is oldest, tie is a)", () => {
      const [a, b] = trialSlots[0].variants;
      const record = {
        runs: 3, lastFinishedOn: 1, passedOn: null, last: null, lastRun: null,
        variantsSeen: { [trialSlots[0].id]: { [a]: 3, [b]: 2 }, [trialSlots[1].id]: { [trialSlots[1].variants[0]]: 1 } },
      };
      const order = pickVariants(record, 4);
      expect(order[0]).toBe(b);
      expect(order[1]).toBe(trialSlots[1].variants[1]);
      expect(order[2]).toBe(trialSlots[2].variants[0]);
      expect(pickVariants(undefined, 1)).toEqual(slotIds(0));
    });
  });

  describe("startRun", () => {
    it("starts run 1, clears the errand and moves to the trial place", () => {
      const p = planted();
      p.errand = v3Save().errand as P["errand"];
      expect(startRun(p, day0)).toBe(true);
      expect(p.errand).toBeNull();
      expect(p.place).toBe("trial");
      expect(p.trial).toEqual({
        kind: "trial", trial: trialId, run: 1, order: slotIds(0), current: 0, responses: {}, pending: emptyPending(),
        restSeen: false, startedOn: day0,
      });
    });

    it("refuses before planting, with the badge, during a run, or while retry is locked", () => {
      const fresh = newProgress();
      const before = clone(fresh);
      expect(startRun(fresh, day0)).toBe(false);
      expect(fresh).toEqual(before);

      const badge = planted();
      badge.badges[collarBadge] = { day: 1, run: 1 };
      expect(startRun(badge, day0)).toBe(false);

      const active = started();
      const snapshot = clone(active);
      expect(startRun(active, day0)).toBe(false);
      expect(active).toEqual(snapshot);

      const locked = started();
      play(locked, day0, () => false);
      expect(startRun(locked, day0)).toBe(false);
    });

    it("starts over a practice session", () => {
      const p = planted();
      p.trial = { ...v3Save().trial, kind: "practice", run: 0, order: ["p10-read-ame-01"], current: 0, responses: {} } as P["trial"];
      expect(startRun(p, day0)).toBe(true);
      expect(p.trial!.kind).toBe("trial");
    });
  });

  describe("retryUnlocked", () => {
    it("is true when never run, false the same day after a failed run, true after the errand or on the next day", () => {
      const p = planted();
      expect(retryUnlocked(p, day0)).toBe(true);
      startRun(p, day0);
      play(p, day0, () => false);
      expect(retryUnlocked(p, day0)).toBe(false);
      expect(retryUnlocked(p, day0 + 1)).toBe(true);
      p.errand = { ...(v3Save().errand as NonNullable<P["errand"]>), done: true };
      expect(retryUnlocked(p, day0)).toBe(true);
    });
  });

  describe("answerItem", () => {
    it("ignores a non-current ID, a repeat, a mismatched answer type and a trial item on a practice run, leaving state equal", () => {
      const p = started();
      const [first, second] = p.trial!.order;
      let before = clone(p);
      expect(answerItem(p, second, "あめ", day0)).toBe("ignored");
      expect(answerItem(p, first, 3, day0)).toBe("ignored");
      expect(p).toEqual(before);
      expect(answerItem(p, first, "あめ", day0)).toBe("advanced");
      before = clone(p);
      expect(answerItem(p, first, "あめ", day0)).toBe("ignored");
      expect(p).toEqual(before);

      const practice = planted();
      practice.trial = { ...clone(p).trial!, kind: "practice", run: 0, order: ["p10-read-ame-01"], current: 0, responses: {} };
      const snap = clone(practice);
      expect(answerItem(practice, first, "あめ", day0)).toBe("ignored"); // not the practice run's current item
      expect(practice).toEqual(snap);
      expect(answerItem(planted(), first, "あめ", day0)).toBe("ignored");
    });

    it("scores reading by accepted answers and order/count by number", () => {
      const p = started();
      const read = currentItem(p)!;
      answerItem(p, read.id, "ちがう", day0);
      expect(p.trial!.responses[read.id]).toEqual({ outcome: "incorrect", answer: "ちがう", score: null, day: day0 });
      play(p, day0, (_, i) => i < 2); // finish
    });

    it("accepts the model ink for 雨, 土 and 水 and stores ink and score", () => {
      const p = started();
      for (let i = 0; i < 4; i++) answerItem(p, currentItem(p)!.id, good(currentItem(p)!), day0);
      const write = currentItem(p)!;
      expect(write.task).toBe("write");
      const ink = good(write) as Ink;
      expect(answerItem(p, write.id, ink, day0)).toBe("advanced");
      const response = p.trial!.responses[write.id]!;
      expect(response).toMatchObject({ outcome: "correct", answer: "", ink, day: day0 });
      expect(response.score).toBeGreaterThanOrEqual(writeAcceptScore);
      for (const c of ["雨", "土", "水"] as const) {
        expect(brushScore(c, guideFor(c)!.strokes)).toBeGreaterThanOrEqual(writeAcceptScore);
      }
    });

    const atWrite = (): { p: P; item: Item } => {
      const p = started();
      for (let i = 0; i < 4; i++) answerItem(p, currentItem(p)!.id, good(currentItem(p)!), day0);
      return { p, item: currentItem(p)! };
    };

    it("accepts a trial 雨 written in another stroke order (shape only, decision a2d1fb0)", () => {
      const { p, item } = atWrite();
      expect(item.id).toBe("t10-write-ame-01");
      const g = guideFor("雨")!.strokes;
      const ink = [g[0], g[3], g[1], g[2], g[4], g[6], g[5], g[7]]; // centre vertical second, dots row by row
      expect(brushScore("雨", ink)).toBeNull();
      expect(answerItem(p, item.id, ink, day0)).toBe("advanced");
      expect(p.trial!.responses[item.id]).toMatchObject({ outcome: "correct" });
      expect(p.trial!.responses[item.id]!.score).toBeGreaterThanOrEqual(writeAcceptScore);
    });

    it("marks another character's shape and wrong-count ink uncertain without advancing", () => {
      const p = planted();
      p.trials = {}; // run 2 puts 水 in write-2; play to it directly with variant b
      expect(startRun(p, day0)).toBe(true);
      p.trial!.order = slotIds(1);
      for (let i = 0; i < 6; i++) {
        const item = currentItem(p)!;
        answerItem(p, item.id, good(item), day0);
      }
      const mizu = currentItem(p)!;
      expect(mizu.id).toBe("t10-write-mizu-01");
      const soil = guideFor("土")!.strokes;
      const reversed = [soil[0], soil[1], [soil[2][0], { x: 200, y: 300 }], [{ x: 200, y: 300 }, soil[2][1]]]; // 土 in 4 strokes
      expect(answerItem(p, mizu.id, reversed, day0)).toBe("uncertain");
      expect(p.trial!.current).toBe(6);
      expect(p.trial!.pending).toMatchObject({ uncertain: true, draft: reversed });
      expect(p.trial!.responses[mizu.id]).toBeUndefined();
      expect(answerItem(p, mizu.id, good(mizu), day0)).toBe("ignored");

      const { p: q, item } = atWrite();
      const missing = (good(item) as Ink).slice(1);
      expect(answerItem(q, item.id, missing, day0)).toBe("uncertain");
      expect(q.trial!.current).toBe(4);
    });

    it("ignores ink the save could not hold", () => {
      const { p, item } = atWrite();
      const before = clone(p);
      expect(answerItem(p, item.id, maxInk().concat(maxInk()), day0)).toBe("ignored");
      expect(p).toEqual(before);
    });

    it("caps retries at 2, clearing the paper each time", () => {
      const { p, item } = atWrite();
      expect(retryWriting(p)).toBe(false); // not uncertain yet
      for (let n = 1; n <= 2; n++) {
        expect(answerItem(p, item.id, smallInk(1), day0)).toBe("uncertain");
        expect(retryWriting(p)).toBe(true);
        expect(p.trial!.pending).toMatchObject({ tries: n, uncertain: false, draft: [] });
      }
      expect(answerItem(p, item.id, smallInk(1), day0)).toBe("uncertain");
      expect(retryWriting(p)).toBe(false);
    });

    it("defers a write item exactly once, surviving reload, and gives up only when nothing remains", () => {
      const { p, item } = atWrite();
      expect(deferItem(p)).toBe(false); // not uncertain
      answerItem(p, item.id, smallInk(1), day0);
      expect(giveUpUnclear(p, day0)).toBe("ignored"); // retries remain
      expect(deferItem(p)).toBe(true);
      expect(p.trial!.order).toEqual([...slotIds(0), item.id]);
      expect(p.trial!.current).toBe(5);
      expect(p.trial!.responses[item.id]).toBeUndefined();
      const reloaded = clone(p);
      expect(isDeferred(reloaded.trial!, item.id)).toBe(true);
      // Answer the remaining slots, reaching the deferred occurrence.
      while (currentItem(reloaded)!.id !== item.id || reloaded.trial!.current < 8) {
        const next = currentItem(reloaded)!;
        if (next.task === "write") answerItem(reloaded, next.id, good(next), day0);
        else answerItem(reloaded, next.id, good(next), day0);
      }
      expect(reloaded.trial!.current).toBe(8);
      expect(reloaded.trial!.pending.deferred).toBe(true);
      expect(answerItem(reloaded, item.id, smallInk(1), day0)).toBe("uncertain");
      expect(deferItem(reloaded)).toBe(false);
      expect(giveUpUnclear(reloaded, day0)).toBe("ignored");
      retryWriting(reloaded); answerItem(reloaded, item.id, smallInk(1), day0);
      retryWriting(reloaded); answerItem(reloaded, item.id, smallInk(1), day0);
      const draft = reloaded.trial!.pending.draft;
      expect(giveUpUnclear(reloaded, day0)).toBe("finished");
      expect(reloaded.trials[trialId]!.lastRun!.responses[item.id]).toEqual({
        outcome: "unclear", answer: "", score: null, ink: draft, day: day0,
      });
    });

    it("markUncertain and retryWriting do nothing outside a write item awaiting an answer", () => {
      const none = planted();
      markUncertain(none);
      expect(retryWriting(none)).toBe(false);
      expect(none.trial).toBeNull();

      const practice = started();
      practice.trial!.kind = "practice";
      const before = clone(practice);
      markUncertain(practice);
      expect(practice).toEqual(before);
      practice.trial!.pending.uncertain = true;
      const flagged = clone(practice);
      expect(retryWriting(practice)).toBe(false);
      expect(practice).toEqual(flagged);

      const reading = started();
      expect(currentItem(reading)!.task).not.toBe("write");
      const fresh = clone(reading);
      markUncertain(reading);
      expect(reading).toEqual(fresh);
      reading.trial!.pending.uncertain = true;
      const stuck = clone(reading);
      expect(retryWriting(reading)).toBe(false);
      expect(reading).toEqual(stuck);

      const { p, item } = atWrite();
      p.trial!.responses[item.id] = { outcome: "correct", answer: "", score: 90, day: day0 };
      const answered = clone(p);
      markUncertain(p);
      expect(p).toEqual(answered);
    });

    it("deferring both writing items sends both to the end, each with 2 fresh retries, and grants one badge", () => {
      const p = started();
      const writes: ItemId[] = [];
      while (writes.length < 2) {
        const item = currentItem(p)!;
        if (item.task !== "write") { answerItem(p, item.id, good(item), day0); continue; }
        writes.push(item.id);
        expect(answerItem(p, item.id, bad(item), day0)).toBe("uncertain");
        expect(deferItem(p)).toBe(true);
      }
      while (p.trial!.current < 8) answerItem(p, currentItem(p)!.id, good(currentItem(p)!), day0);
      expect(p.trial!.order.slice(-2)).toEqual(writes);
      expect(p.trial!.order).toHaveLength(10);
      expect(p.trial!.order.slice(0, 8).filter((id) => writes.includes(id))).toHaveLength(2);

      const [first, second] = writes.map((id) => itemById(id)!);
      expect(currentItem(p)!.id).toBe(first.id);
      expect(p.trial!.pending).toMatchObject({ tries: 0, deferred: true, uncertain: false });
      for (let n = 0; n < 2; n++) {
        expect(answerItem(p, first.id, bad(first), day0)).toBe("uncertain");
        expect(retryWriting(p)).toBe(true);
      }
      expect(answerItem(p, first.id, bad(first), day0)).toBe("uncertain");
      expect(retryWriting(p)).toBe(false);
      expect(giveUpUnclear(p, day0)).toBe("advanced");

      expect(currentItem(p)!.id).toBe(second.id);
      expect(p.trial!.pending).toMatchObject({ tries: 0, deferred: true, uncertain: false });
      for (let n = 0; n < 2; n++) {
        expect(answerItem(p, second.id, bad(second), day0)).toBe("uncertain");
        expect(retryWriting(p)).toBe(true);
      }
      expect(answerItem(p, second.id, good(second), day0)).toBe("finished");
      expect(p.trial).toBeNull();
      expect(p.trials[trialId]!.passedOn).toBe(day0);
      expect(Object.keys(p.badges)).toEqual([collarBadge]);
      expect(p.badges[collarBadge]).toEqual({ day: day0, run: 1 });
    });

    it("signals rest after the 4th distinct answer until it is seen", () => {
      const p = started();
      for (let i = 0; i < 3; i++) answerItem(p, currentItem(p)!.id, good(currentItem(p)!), day0);
      expect(restDue(p)).toBe(false);
      answerItem(p, currentItem(p)!.id, good(currentItem(p)!), day0);
      expect(answeredCount(p.trial!)).toBe(4);
      expect(restDue(p)).toBe(true);
      p.trial!.restSeen = true;
      expect(restDue(p)).toBe(false);
    });
  });

  describe("pass rule", () => {
    const tally = (c: number, t: number, u = 0) => ({ correct: c, total: t, unclear: u });

    it("passes 6 correct with every domain", () => {
      const p = started();
      play(p, day0, (item, i) => !(item.task === "read" && i < 2)); // 2 reads wrong
      const record = p.trials[trialId]!;
      expect(record.last).toEqual({ read: tally(1, 3), write: tally(2, 2), order: tally(2, 2), count: tally(1, 1) });
      expect(record.passedOn).toBe(day0);
    });

    it("fails 6 correct with both writing items unclear, and counts unclear in the tally", () => {
      const p = started();
      play(p, day0, (item) => item.task !== "write");
      const record = p.trials[trialId]!;
      expect(record.last).toEqual({ read: tally(3, 3), write: tally(0, 2, 2), order: tally(2, 2), count: tally(1, 1) });
      expect(record.passedOn).toBeNull();
      expect(p.badges[collarBadge]).toBeUndefined();
      expect(passes({ read: tally(3, 3), write: tally(0, 0), order: tally(3, 3), count: tally(1, 1) })).toBe(false);
    });

    it("fails 5 correct, and needs reading and order-or-count", () => {
      const p = started();
      play(p, day0, (item) => item.task !== "read");
      expect(p.trials[trialId]!.passedOn).toBeNull();
      expect(passes({ read: tally(0, 3), write: tally(2, 2), order: tally(2, 2), count: tally(1, 1) })).toBe(false);
      expect(passes({ read: tally(3, 3), write: tally(2, 2), order: tally(0, 2), count: tally(0, 1) })).toBe(false);
      expect(passes({ read: tally(3, 3), write: tally(1, 2), order: tally(0, 2), count: tally(1, 1) })).toBe(false);
      expect(passes({ read: tally(3, 3), write: tally(1, 2), order: tally(1, 2), count: tally(1, 1) })).toBe(true);
    });
  });

  describe("collar grant", () => {
    const finishedPass = () => {
      const p = started();
      const items = p.trial!.order.length;
      for (let i = 0; i < items - 1; i++) answerItem(p, currentItem(p)!.id, good(currentItem(p)!), day0);
      const preFinish = clone(p);
      const last = currentItem(p)!;
      expect(answerItem(p, last.id, good(last), day0)).toBe("finished");
      return { p, preFinish, last };
    };

    it("grants once on a pass: badge, chapter 9, run closed, lastRun and record set", () => {
      const { p } = finishedPass();
      expect(p.badges).toEqual({ [collarBadge]: { day: day0, run: 1 } });
      expect(p.chapter).toBe(9);
      expect(p.trial).toBeNull();
      expect(p.errand).toBeNull();
      const record = p.trials[trialId]!;
      expect(record).toMatchObject({ runs: 1, lastFinishedOn: day0, passedOn: day0 });
      expect(record.lastRun!.order).toEqual(slotIds(0));
      expect(Object.keys(record.lastRun!.responses)).toHaveLength(8);
      expect(record.variantsSeen).toEqual(Object.fromEntries(trialSlots.map((s) => [s.id, { [s.variants[0]]: 1 }])));
      expect(startRun(p, day0 + 5)).toBe(false);
    });

    it("never grants twice: repeat finish, stale second tab, repeated grant", () => {
      const { p, preFinish, last } = finishedPass();
      const after = clone(p);
      finishRun(p, day0 + 1);
      expect(p).toEqual(after);
      grantCollar(p, day0 + 2, 7);
      expect(p).toEqual(after);

      // A second tab holding the pre-finish state finishes too: whichever save wins holds exactly one badge.
      answerItem(preFinish, last.id, good(last), day0);
      expect(preFinish.badges).toEqual(p.badges);
      expect(preFinish.chapter).toBe(9);
      expect(answerItem(preFinish, last.id, good(last), day0)).toBe("ignored");
      expect(preFinish.badges).toEqual({ [collarBadge]: { day: day0, run: 1 } });
    });

    it("finishRun is a no-op before every item is answered", () => {
      const p = started();
      const before = clone(p);
      finishRun(p, day0);
      expect(p).toEqual(before);
    });

    it("ignores studyGrade and the existing chapter value", () => {
      const p = started();
      (p as { studyGrade: number }).studyGrade = 9;
      p.chapter = 9;
      play(p, day0);
      expect(p.badges[collarBadge]).toEqual({ day: day0, run: 1 });
      expect(p.chapter).toBe(9);
      const q = planted();
      grantCollar(q, day0, 1);
      expect(q.chapter).toBe(9);
    });
  });

  describe("evidence", () => {
    it("records unaided once per item, misses with a next-day review, and unclear as exposure only", () => {
      const p = started();
      p.reviews = v3Save().reviews as P["reviews"];
      p.evidence = v3Save().evidence as P["evidence"];
      const reviews = JSON.stringify(p.reviews);
      const evidence = JSON.stringify(p.evidence);
      const missed = ["t10-read-do-01", "t10-read-aka-01", "t10-write-tsuchi-02"]; // 5 correct: no pass, runs continue
      play(p, day0, (item) => !missed.includes(item.id));
      expect(p.badges[collarBadge]).toBeUndefined();
      expect(p.learning.skills["雨:read"]).toMatchObject({ unaided: 1, missed: 0 });
      expect(p.learning.skills["土:read"]).toMatchObject({ unaided: 0, missed: 1 });
      expect(p.srs.cards["土:read"]).toMatchObject({ due: day0 + 1, reps: 0 });
      expect(p.srs.cards["雨:read"]).toMatchObject({ reps: 1, lastDay: day0 });
      expect(p.srs.cards["土:write"]).toBeUndefined(); // unclear grades nothing
      expect(p.srs.done).toBe(0);
      expect(p.learning.skills["雨:write"]).toMatchObject({ unaided: 1, missed: 0 }); // write-1 (雨) correct
      expect(p.learning.skills["土:write"]).toMatchObject({ exposures: 1, unaided: 0, missed: 0 }); // write-2 unclear
      expect(p.learning.items["t10-write-tsuchi-02"]).toMatchObject({ outcome: "unclear" });
      expect(JSON.stringify(p.reviews)).toBe(reviews);
      expect(JSON.stringify(p.evidence)).toBe(evidence);

      // Run 3 repeats variant a: a correct repeat of the same item adds no unaided.
      startRun(p, day0 + 1); play(p, day0 + 1, (item) => item.task !== "read"); // run 2, b, no pass
      startRun(p, day0 + 2);
      expect(p.trial!.order[0]).toBe("t10-read-ame-01");
      answerItem(p, "t10-read-ame-01", "あめ", day0 + 2);
      expect(p.learning.skills["雨:read"]!.unaided).toBe(1);
    });

    it("an unclear-only skill gets exposure and no review", () => {
      const p = started();
      play(p, day0, (item) => item.task !== "write");
      expect(p.learning.skills["雨:write"]).toMatchObject({ exposures: 1, unaided: 0, missed: 0 });
    });
  });

  describe("card grading and isolation", () => {
    const trialFields = (p: P) => JSON.stringify({ trial: p.trial, trials: p.trials, badges: p.badges, chapter: p.chapter, errand: p.errand });

    it("a correct trial item grades a good card and an incorrect one grades again", () => {
      const p = started();
      const [first, second] = p.trial!.order;
      const a = itemById(first)!;
      answerItem(p, a.id, good(a), day0);
      const b = itemById(second)!;
      answerItem(p, b.id, bad(b), day0);
      expect(p.srs.cards[`${a.kanji}:${a.task}`]).toMatchObject({ reps: 1, lastDay: day0, due: day0 + 1 });
      expect(p.srs.cards[`${b.kanji}:${b.task}`]).toMatchObject({ reps: 0, lapses: 0, due: day0 + 1, lastDay: day0 });
    });

    it("AC4: the trial fields are byte-identical with and without srs, ranks and wallet state", () => {
      const fresh = (): P => { const q = planted(); return q; };
      const populated = (): P => {
        const q = planted();
        const full = v4FullSave();
        q.srs = structuredClone(full.srs) as P["srs"];
        q.ranks = structuredClone(full.ranks) as P["ranks"];
        q.wallet = structuredClone(full.wallet) as P["wallet"];
        q.grants = structuredClone(full.grants) as P["grants"];
        return q;
      };
      const a = fresh();
      const b = populated();
      const same = (label: string) => expect(trialFields(b), label).toBe(trialFields(a));
      expect(startRun(a, day0)).toBe(true);
      expect(startRun(b, day0)).toBe(true);
      same("startRun");
      const wrong = ["t10-read-do-01", "t10-order-ame-01"];
      let i = 0;
      while (a.trial) {
        const item = currentItem(a)!;
        expect(currentItem(b)!.id).toBe(item.id);
        for (const q of [a, b]) {
          if (item.task === "write" && i % 2 === 1) failWriting(q, day0);
          else answerItem(q, item.id, wrong.includes(item.id) ? bad(item) : good(item), day0);
        }
        same(`answer ${i}`);
        i++;
        expect(i).toBeLessThan(40);
      }
      expect(b.trial).toBeNull();
      same("finishRun");
      expect(Object.keys(b.srs.cards).length).toBeGreaterThan(2); // b really did grade cards
    });

    it("trial.ts imports nothing from the scheduler, ranks, play, rewards, catalog or garden", () => {
      const imports = [...trialSource.matchAll(/from\s+"(\.[^"]+)"/g)].map((m) => m[1]);
      for (const banned of ["./scheduler", "./ranks", "./play", "./rewards", "./catalog", "./garden"]) {
        expect(imports).not.toContain(banned);
      }
    });
  });

  describe("canVisit trial", () => {
    it("follows the street, the badge, an active run and an open errand", () => {
      const p = newProgress();
      expect(canVisit("trial", p, p.chapter)).toBe(false);
      const open = planted();
      expect(canVisit("trial", open, open.chapter)).toBe(true);
      open.badges[collarBadge] = { day: 1, run: 1 };
      expect(canVisit("trial", open, 9)).toBe(false);
      open.errand = v3Save().errand as P["errand"];
      expect(canVisit("trial", open, 9)).toBe(true);
      open.errand = null;
      open.trial = v3Save().trial as P["trial"];
      expect(canVisit("trial", open, 9)).toBe(true);
    });
  });
});
