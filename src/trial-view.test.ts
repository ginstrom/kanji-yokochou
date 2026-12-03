import { describe, expect, it } from "vitest";
import { openingGarden } from "./test-support/fixtures/gardens";
import { beginTrial, hintTiles, retryChoice, pipStates, resultRows, taskStamp, trialScreenFor, uncertainChoices, usedTiles } from "./trial-view";
import { answerItem, currentItem, deferItem, emptyPending, finishRun, giveUpUnclear, retryWriting, startErrand, startRun } from "./trial";
import type { TrialRun } from "./trial";
import { newProgress } from "./progress";
import type { Progress } from "./progress";

const day = 200;
const planted = (): Progress => {
  const p = newProgress();
  p.garden = openingGarden("planted", "flower", 100);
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

describe("beginTrial (the intro's「はじめる」)", () => {
  /** A failed run on `day`, then the errand started and its first item answered: homework left half done. */
  const halfDoneErrand = (): Progress => {
    const p = started();
    p.trial!.responses = Object.fromEntries(p.trial!.order.map((id) => [id, { outcome: "incorrect" as const, answer: "", score: null, day }]));
    finishRun(p, day);
    expect(p.errand).not.toBeNull();
    p.errand = { ...p.errand!, kanji: "雨", task: "read", items: ["p10-read-ame-01", "p10-read-tsuchi-01"] };
    expect(startErrand(p, day)).toBe(true);
    const item = currentItem(p)!;
    if (item.task === "write") throw new Error("fixture expects a non-writing errand");
    const value = item.task === "read" ? item.accepted[0] : item.answer;
    expect(answerItem(p, item.id, value, day)).toBe("advanced");
    return p;
  };

  it("starts the unlocked retry instead of resuming half-done homework, keeping the homework's evidence once", () => {
    const p = halfDoneErrand();
    const learning = JSON.stringify(p.learning);
    expect(beginTrial(p, day + 1)).toBe(true);
    expect(p.trial?.kind).toBe("trial");
    expect(p.trial?.run).toBe(2);
    expect(p.trial?.responses).toEqual({});
    expect(p.errand).toBeNull();
    expect(JSON.stringify(p.learning)).toBe(learning);
  });

  it("does nothing while the retry is still locked, leaving the homework open", () => {
    const p = halfDoneErrand();
    const before = JSON.stringify(p);
    expect(beginTrial(p, day)).toBe(false);
    expect(JSON.stringify(p)).toBe(before);
  });

  it("resumes an active trial run without restarting it", () => {
    const p = started();
    answer(p);
    const run = JSON.stringify(p.trial);
    expect(beginTrial(p, day + 5)).toBe(true);
    expect(JSON.stringify(p.trial)).toBe(run);
  });

  it("starts the first run from no run at all", () => {
    const p = planted();
    expect(beginTrial(p, day)).toBe(true);
    expect(p.trial?.run).toBe(1);
  });
});

describe("retryChoice (round 2: the retry hint and「もういちど うける」)", () => {
  const failed = (): Progress => {
    const p = started();
    p.trial!.responses = Object.fromEntries(p.trial!.order.map((id) => [id, { outcome: "incorrect" as const, answer: "", score: null, day }]));
    finishRun(p, day);
    expect(p.errand).not.toBeNull();
    return p;
  };

  it("hints that the homework unlocks the retry while it is open the same day", () => {
    expect(retryChoice(failed(), day)).toBe("hint");
  });

  it("offers the retry once the homework is done", () => {
    const p = failed();
    p.errand!.done = true;
    expect(retryChoice(p, day)).toBe("offer");
  });

  it("offers the retry on the next day even with the homework open", () => {
    expect(retryChoice(failed(), day + 1)).toBe("offer");
  });

  it("offers nothing after a pass, during a run, or before any run", () => {
    const passed = started();
    passed.trial!.responses = Object.fromEntries(passed.trial!.order.map((id) => [id, { outcome: "correct" as const, answer: "", score: null, day }]));
    finishRun(passed, day);
    expect(retryChoice(passed, day + 1)).toBeNull();
    expect(retryChoice(started(), day + 1)).toBeNull();
    expect(retryChoice(planted(), day)).toBeNull();
  });

  it("still offers the retry while half-done homework is open the next day (B1)", () => {
    const p = failed();
    p.errand = { ...p.errand!, kanji: "雨", task: "read", items: ["p10-read-ame-01", "p10-read-tsuchi-01"] };
    expect(startErrand(p, day)).toBe(true);
    expect(retryChoice(p, day)).toBe("hint");
    expect(retryChoice(p, day + 1)).toBe("offer");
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

describe("taskStamp", () => {
  it("gives ◎ for all correct, ○ for some, △ for none", () => {
    expect(taskStamp({ correct: 3, total: 3, unclear: 0 })).toBe("◎");
    expect(taskStamp({ correct: 1, total: 3, unclear: 0 })).toBe("○");
    expect(taskStamp({ correct: 0, total: 2, unclear: 2 })).toBe("△");
  });
});

describe("resultRows", () => {
  /** Plays a whole run: reading/order/count right, each writing item deferred once and then unclear. */
  const finished = (): Progress => {
    const p = uncertainWriting();
    deferItem(p);
    for (;;) {
      const item = currentItem(p);
      if (!p.trial || !item) break;
      if (item.task !== "write") { answer(p); continue; }
      answerItem(p, item.id, [[{ x: 10, y: 10 }]], day);
      while (retryWriting(p)) answerItem(p, item.id, [[{ x: 10, y: 10 }]], day);
      if (deferItem(p)) continue;
      giveUpUnclear(p, day);
    }
    expect(p.trial).toBeNull();
    return p;
  };

  it("has four rows in task order, with stamps and the unclear count from the tally", () => {
    const rows = resultRows(finished().trials["trial-k10-town"]!);
    expect(rows.map((row) => [row.task, row.stamp, row.tally.unclear])).toEqual([
      ["read", "◎", 0], ["write", "△", 2], ["order", "◎", 0], ["count", "◎", 0],
    ]);
  });

  it("lists each item once in slot order, with its response, even when it was deferred", () => {
    const p = finished();
    const record = p.trials["trial-k10-town"]!;
    expect(record.lastRun!.order).toHaveLength(10); // both writing items were deferred once
    const rows = resultRows(record);
    expect(rows.flatMap((row) => row.items.map(({ item }) => item.id))).toHaveLength(8);
    const write = rows.find((row) => row.task === "write")!;
    expect(write.items.map(({ item }) => item.id)).toEqual(["t10-write-ame-01", "t10-write-tsuchi-02"]);
    expect(write.items.every(({ response }) => response?.outcome === "unclear" && response.ink !== undefined)).toBe(true);
    const read = rows.find((row) => row.task === "read")!;
    expect(read.items.map(({ item }) => item.id)).toEqual(["t10-read-ame-01", "t10-read-do-01", "t10-read-aka-01"]);
  });

  it("is empty without a finished run", () => {
    expect(resultRows({ runs: 0, lastFinishedOn: null, passedOn: null, last: null, variantsSeen: {}, lastRun: null })).toEqual([]);
  });
});

describe("hintTiles", () => {
  it("appends the next answer kana", () => {
    expect(hintTiles("あめ", [])).toEqual(["あ"]);
    expect(hintTiles("あめ", ["あ"])).toEqual(["あ", "め"]);
  });

  it("keeps only the correct start of the chosen tiles before adding the next one", () => {
    expect(hintTiles("やすみ", ["や", "き"])).toEqual(["や", "す"]);
    expect(hintTiles("あめ", ["め"])).toEqual(["あ"]);
  });

  it("is null once the whole answer is in place", () => {
    expect(hintTiles("あめ", ["あ", "め"])).toBeNull();
  });
});
