import { describe, expect, it } from "vitest";
import { pipStates, trialScreenFor, uncertainChoices, usedTiles } from "./trial-view";
import { answerItem, currentItem, deferItem, emptyPending, retryWriting, startRun } from "./trial";
import type { TrialRun } from "./trial";
import { newProgress } from "./progress";
import type { Progress } from "./progress";

const day = 200;
const planted = (): Progress => {
  const p = newProgress();
  p.garden = { stage: "planted", seed: "flower", plantedOn: 100 };
  return p;
};
const started = (): Progress => {
  const p = planted();
  expect(startRun(p, day)).toBe(true);
  return p;
};
/** Answers the current item with something the rules accept (reading/order/count only). */
const answer = (p: Progress): void => {
  const item = currentItem(p)!;
  const value = item.task === "read" ? item.accepted[0] : item.task === "write" ? [] : item.answer;
  if (item.task === "write") throw new Error("not for writing items");
  answerItem(p, item.id, value, day);
};
/** Moves an active run to its first writing item and makes the scorer unsure of it. */
const uncertainWriting = (): Progress => {
  const p = started();
  while (currentItem(p)!.task !== "write") answer(p);
  p.trial!.restSeen = true; // the first writing item comes after the rest card
  const item = currentItem(p)!;
  expect(answerItem(p, item.id, [[{ x: 10, y: 10 }]], day)).toBe("uncertain");
  return p;
};

describe("trialScreenFor", () => {
  it("shows the intro with no run and no finished run", () => {
    expect(trialScreenFor(planted(), "auto")).toBe("intro");
  });

  it("shows the current item of an active run, and the intro only when forced", () => {
    const p = started();
    expect(trialScreenFor(p, "auto")).toBe("item");
    expect(trialScreenFor(p, "intro")).toBe("intro");
  });

  it("shows the rest card after the 4th distinct answer until it has been seen", () => {
    const p = started();
    for (let i = 0; i < 3; i++) answer(p);
    expect(trialScreenFor(p, "auto")).toBe("item");
    answer(p);
    expect(trialScreenFor(p, "auto")).toBe("rest");
    p.trial!.restSeen = true;
    expect(trialScreenFor(p, "auto")).toBe("item");
  });

  it("shows the uncertain card while the writing is unclear", () => {
    expect(trialScreenFor(uncertainWriting(), "auto")).toBe("uncertain");
  });

  it("shows the result once a run has finished and none is active", () => {
    const p = planted();
    p.trials["trial-k10-town"] = {
      runs: 1, lastFinishedOn: day, passedOn: null, last: null, variantsSeen: {},
      lastRun: { order: ["t10-read-ame-01"], responses: {} },
    };
    expect(trialScreenFor(p, "auto")).toBe("result");
    expect(trialScreenFor(p, "intro")).toBe("intro");
  });
});

describe("uncertainChoices", () => {
  it("offers a retry and a deferral first", () => {
    expect(uncertainChoices(uncertainWriting().trial!)).toEqual(["retry", "defer"]);
  });

  it("drops the retry after 2 tries", () => {
    const p = uncertainWriting();
    const id = currentItem(p)!.id;
    for (let i = 0; i < 2; i++) {
      expect(retryWriting(p)).toBe(true);
      answerItem(p, id, [[{ x: 10, y: 10 }]], day);
    }
    expect(uncertainChoices(p.trial!)).toEqual(["defer"]);
  });

  it("drops the deferral once the item has been deferred, and leaves only next when nothing remains", () => {
    const p = uncertainWriting();
    const id = currentItem(p)!.id;
    expect(deferItem(p)).toBe(true);
    const run = p.trial!;
    run.current = run.order.lastIndexOf(id);
    run.pending = { ...emptyPending(), uncertain: true, tries: 2 };
    expect(uncertainChoices(run)).toEqual(["next"]);
    run.pending.tries = 1;
    expect(uncertainChoices(run)).toEqual(["retry"]);
  });
});

describe("pipStates", () => {
  it("has one pip per distinct item, filled for each answered item", () => {
    const p = started();
    expect(pipStates(p.trial!)).toEqual([false, false, false, false, false, false, false, false]);
    answer(p);
    answer(p);
    expect(pipStates(p.trial!).filter(Boolean)).toHaveLength(2);
    expect(pipStates(p.trial!)).toHaveLength(8);
  });

  it("does not count a deferred item twice", () => {
    const p = uncertainWriting();
    deferItem(p);
    const run: TrialRun = p.trial!;
    expect(run.order).toHaveLength(9);
    expect(pipStates(run)).toHaveLength(8);
  });
});

describe("usedTiles", () => {
  it("marks each chosen tile once, left to right, so repeated kana stay distinct", () => {
    expect(usedTiles(["あ", "め", "う", "ま"], [])).toEqual([false, false, false, false]);
    expect(usedTiles(["あ", "め", "う", "ま"], ["め", "あ"])).toEqual([true, true, false, false]);
    expect(usedTiles(["う", "き", "う"], ["う"])).toEqual([true, false, false]);
    expect(usedTiles(["う", "き", "う"], ["う", "う"])).toEqual([true, false, true]);
  });
});
