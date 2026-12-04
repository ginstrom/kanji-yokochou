import { describe, expect, it } from "vitest";
import { openingGarden } from "./test-support/fixtures/gardens";
import { guideFor, registerGuidesForTest } from "./strokes";

import type { Ink } from "./brush";
import { itemById, trialSlots } from "./curriculum-items";
import type { ItemId } from "./curriculum-items";
import type { Kanji10, Task } from "./curriculum";
import { newProgress } from "./progress";
import {
  answerItem, collarBadge, currentItem, deferItem, errandLine, finishRun, pickVariants, retryUnlocked, retryWriting,
  startErrand, startRun, suggest, trialId, useHint,
} from "./trial";
import type { Errand, TrialResponse } from "./trial";
import { smallInk } from "./test-support/fixtures/saves";

type P = ReturnType<typeof newProgress>;
const day0 = 300;
const planted = (): P => {
  const p = newProgress();
  p.garden = openingGarden("planted", "flower", 100);
  return p;
};
const clone = (p: P): P => JSON.parse(JSON.stringify(p)) as P;
const slotIds = (variant: 0 | 1): ItemId[] => trialSlots.map((slot) => slot.variants[variant]);
const response = (outcome: TrialResponse["outcome"]): TrialResponse => ({ outcome, answer: "", score: null, day: day0 });

/** Starts a trial run on the given variant and finishes it with every item correct except the listed ones. */
function finished(variant: 0 | 1, misses: Partial<Record<ItemId, "incorrect" | "unclear">>, tweak?: (p: P) => void): P {
  const p = planted();
  expect(startRun(p, day0)).toBe(true);
  p.trial!.order = slotIds(variant);
  p.trial!.responses = Object.fromEntries(p.trial!.order.map((id) => [id, response(misses[id] ?? "correct")]));
  tweak?.(p);
  finishRun(p, day0);
  return p;
}

const errandOf = (kanji: Kanji10, task: Task, items: ItemId[], done = false): Errand =>
  ({ kanji, task, items, line: "", createdOn: day0, done, brushLink: false });

function practising(items: ItemId[], hold: Kanji10 = "雨"): P {
  const p = planted();
  p.errand = errandOf(hold, "read", items);
  expect(startErrand(p, day0)).toBe(true);
  return p;
}

describe("suggest (worked expectations)", () => {
  const rows: {
    name: string; variant: 0 | 1; misses: Partial<Record<ItemId, "incorrect" | "unclear">>; passed: boolean;
    expected: { kanji: Kanji10; task: Task; items: ItemId[]; brushLink: boolean } | null; known?: boolean; unaided?: number;
  }[] = [
    { name: "run 1 count 花", variant: 0, misses: { "t10-count-hana-01": "incorrect" }, passed: true,
      expected: { kanji: "花", task: "count", items: ["p10-count-ame-01", "p10-count-inu-01"], brushLink: false } },
    { name: "run 2 count 青", variant: 1, misses: { "t10-count-ao-01": "incorrect" }, passed: true,
      expected: { kanji: "青", task: "count", items: ["p10-count-ame-01", "p10-count-inu-01"], brushLink: false } },
    { name: "run 1 read 赤", variant: 0, misses: { "t10-read-aka-01": "incorrect" }, passed: true,
      expected: { kanji: "赤", task: "read", items: ["p10-read-ame-01", "p10-read-tsuchi-01"], brushLink: false } },
    { name: "run 2 read 白", variant: 1, misses: { "t10-read-shiro-01": "incorrect" }, passed: true,
      expected: { kanji: "白", task: "read", items: ["p10-read-ame-01", "p10-read-tsuchi-01"], brushLink: false } },
    { name: "run 2 read 水", variant: 1, misses: { "t10-read-mizu-01": "incorrect" }, passed: true,
      expected: { kanji: "水", task: "read", items: ["p10-read-mizu-01", "p10-read-sui-01"], brushLink: false } },
    { name: "run 2 read 休", variant: 1, misses: { "t10-read-yasu-01": "incorrect" }, passed: true,
      expected: { kanji: "休", task: "read", items: ["p10-read-yasu-01"], brushLink: false } },
    { name: "write 雨, reading correct this run", variant: 0, misses: { "t10-write-ame-01": "incorrect" }, passed: true,
      expected: { kanji: "雨", task: "write", items: ["p10-write-ame-01"], brushLink: false }, known: true },
    { name: "write 雨, reading also missed", variant: 0,
      misses: { "t10-write-ame-01": "incorrect", "t10-read-ame-01": "incorrect" }, passed: true,
      expected: { kanji: "雨", task: "write", items: ["p10-write-ame-01"], brushLink: false }, known: false },
    { name: "write 雨, reading known from before", variant: 0,
      misses: { "t10-write-ame-01": "incorrect", "t10-read-ame-01": "incorrect" }, passed: true,
      expected: { kanji: "雨", task: "write", items: ["p10-write-ame-01"], brushLink: false }, known: true, unaided: 1 },
    { name: "unclear 土 writing outranks order", variant: 0,
      misses: { "t10-write-tsuchi-02": "unclear", "t10-order-ame-01": "incorrect" }, passed: true,
      expected: { kanji: "土", task: "write", items: ["p10-write-tsuchi-01"], brushLink: false }, known: true },
    { name: "order 土 links to the brush desk", variant: 0, misses: { "t10-order-tsuchi-01": "incorrect" }, passed: true,
      expected: { kanji: "土", task: "order", items: ["p10-order-tsuchi-01"], brushLink: true } },
    { name: "slot order read-1 before read-3", variant: 0,
      misses: { "t10-read-ame-01": "incorrect", "t10-read-aka-01": "incorrect" }, passed: true,
      expected: { kanji: "雨", task: "read", items: ["p10-read-ame-01"], brushLink: false } },
    { name: "read outranks order (5/8)", variant: 0,
      misses: { "t10-read-ame-01": "incorrect", "t10-read-do-01": "incorrect", "t10-order-ame-01": "incorrect" }, passed: false,
      expected: { kanji: "雨", task: "read", items: ["p10-read-ame-01"], brushLink: false } },
    { name: "all correct", variant: 0, misses: {}, passed: true, expected: null },
  ];

  for (const row of rows) {
    it(row.name, () => {
      const p = finished(row.variant, row.misses, (q) => {
        if (row.unaided) q.learning.skills["雨:read"] = { exposures: 0, firstSeen: null, lastSeen: null, hinted: 0, unaided: row.unaided!, missed: 0 };
      });
      expect(p.trial).toBeNull();
      expect(!!p.badges[collarBadge]).toBe(row.passed);
      if (!row.expected) {
        expect(p.errand).toBeNull();
        return;
      }
      const { kanji, task, items, brushLink } = row.expected;
      expect(p.errand).toEqual({
        kanji, task, items, brushLink, done: false, createdOn: day0, line: errandLine({ kanji, task }, row.known ?? false),
      });
    });
  }

  it("fills the line with ruby, using the first kun reading without okurigana", () => {
    expect(errandLine({ kanji: "花", task: "count" }, false)).toBe("<ruby>花<rt aria-hidden=\"true\">はな</rt></ruby>は なんかくかな？ ゆびで かぞえてみよう。");
    expect(errandLine({ kanji: "休", task: "read" }, false)).toBe("<ruby>休<rt aria-hidden=\"true\">やす</rt></ruby>の よみかた、もういちど たしかめよう。");
    expect(errandLine({ kanji: "雨", task: "write" }, false)).toContain("<ruby>雨<rt aria-hidden=\"true\">あめ</rt></ruby>を ");
    expect(errandLine({ kanji: "雨", task: "write" }, true)).toContain("<ruby>雨<rt aria-hidden=\"true\">あめ</rt></ruby>は ");
    expect(errandLine({ kanji: "土", task: "order" }, false)).toBe("<ruby>土<rt aria-hidden=\"true\">つち</rt></ruby>の かきじゅんを、なぞって おぼえよう。");
  });

  it("ranks by slot order, not by position in a run a deferral reordered", () => {
    const p = planted();
    const order = slotIds(0);
    const [tsuchi, ame] = [order.indexOf("t10-write-tsuchi-02"), order.indexOf("t10-write-ame-01")];
    order.splice(tsuchi, 1);
    order.splice(order.indexOf("t10-write-ame-01"), 1, "t10-write-tsuchi-02", "t10-write-ame-01");
    expect(tsuchi).toBeGreaterThan(ame);
    const responses = Object.fromEntries(slotIds(0).map((id) => [id, response(id.startsWith("t10-write") ? "unclear" : "correct")]));
    expect(suggest(p, { order, responses }, true, day0)).toMatchObject({ kanji: "雨", task: "write" });
  });

  it("targets the first failing domain's first item when nothing was missed but the run did not pass", () => {
    const p = planted();
    const order = slotIds(0);
    const reads = Object.fromEntries(order.filter((id) => itemById(id)!.task === "read").map((id) => [id, response("correct")]));
    expect(suggest(p, { order, responses: reads }, false, day0)).toMatchObject({
      kanji: "雨", task: "write", items: ["p10-write-ame-01"],
    });
    const withWrite = { ...reads, "t10-write-ame-01": response("correct") };
    expect(suggest(p, { order, responses: withWrite }, false, day0)).toMatchObject({
      kanji: "雨", task: "order", items: ["p10-order-ame-01"], brushLink: true,
    });
  });
});

describe("errand brush link (PD5, stroke guides step 03: hasGuide, not a hand list)", () => {
  const orderIds = [...new Set(trialSlots.flatMap((slot) => slot.variants))].filter((id) => itemById(id)!.task === "order");
  const missing = (id: ItemId) => {
    const order = slotIds(slotIds(0).includes(id) ? 0 : 1);
    return suggest(planted(), { order, responses: Object.fromEntries(order.map((o) => [o, response(o === id ? "incorrect" : "correct")])) }, false, day0);
  };

  it("links every order item of the trial bank to the brush", () => {
    expect(orderIds.length).toBeGreaterThan(0);
    for (const id of orderIds) expect(missing(id), id).toMatchObject({ task: "order", kanji: itemById(id)!.kanji, brushLink: true });
  });

  it("does not link a read or count errand", () => {
    const other = slotIds(0).filter((id) => ["read", "count"].includes(itemById(id)!.task));
    expect(other.length).toBeGreaterThan(0);
    for (const id of other) expect(missing(id), id).toMatchObject({ brushLink: false });
  });

  it("does not link an order errand on a kanji with no guide", () => {
    const id = orderIds[0];
    const restore = registerGuidesForTest({ [itemById(id)!.kanji]: null });
    try {
      expect(missing(id)).toMatchObject({ task: "order", brushLink: false });
    } finally {
      restore();
    }
  });
});

describe("finishRun errand", () => {
  it("leaves no errand after a flawless pass and sets one after a 5/8 run", () => {
    expect(finished(0, {}).errand).toBeNull();
    const p = finished(0, { "t10-read-ame-01": "incorrect", "t10-read-do-01": "incorrect", "t10-order-ame-01": "incorrect" });
    expect(p.errand).toMatchObject({ done: false, createdOn: day0, kanji: "雨", task: "read" });
    expect(p.trials[trialId]!.passedOn).toBeNull();
  });
});

describe("startErrand", () => {
  it("fails with no errand, a done errand, or an active trial run, changing nothing", () => {
    const none = planted();
    const done = planted();
    done.errand = errandOf("雨", "read", ["p10-read-ame-01"], true);
    const active = planted();
    startRun(active, day0);
    active.errand = errandOf("雨", "read", ["p10-read-ame-01"]);
    for (const p of [none, done, active]) {
      const before = clone(p);
      expect(startErrand(p, day0)).toBe(false);
      expect(p).toEqual(before);
    }
  });

  it("starts a practice run on the trial place", () => {
    const p = planted();
    p.errand = errandOf("雨", "read", ["p10-read-ame-01", "p10-read-tsuchi-01"]);
    expect(startErrand(p, day0 + 2)).toBe(true);
    expect(p.place).toBe("trial");
    expect(p.trial).toEqual({
      kind: "practice", trial: trialId, run: 0, order: ["p10-read-ame-01", "p10-read-tsuchi-01"], current: 0,
      responses: {}, pending: { tries: 0, deferred: false, uncertain: false, draft: [], tiles: [], choice: null, hinted: false },
      restSeen: true, startedOn: day0 + 2,
    });
    expect(p.trial!.order).not.toBe(p.errand.items);
  });
});

describe("practice answering", () => {
  const ame = "p10-read-ame-01";
  const tsuchi = "p10-read-tsuchi-01";

  it("a first-try correct answer counts as unaided once per item, ever", () => {
    const p = practising([ame, tsuchi]);
    expect(answerItem(p, ame, "あめ", day0)).toBe("advanced");
    expect(p.learning.skills["雨:read"]!.unaided).toBe(1);
    expect(p.trial!.current).toBe(1);
    expect(p.trial!.responses[ame]).toMatchObject({ outcome: "correct" });
    expect(answerItem(p, tsuchi, "つち", day0)).toBe("finished");

    p.errand = errandOf("雨", "read", [ame]);
    expect(startErrand(p, day0 + 1)).toBe(true);
    expect(answerItem(p, ame, "あめ", day0 + 1)).toBe("finished");
    expect(p.learning.skills["雨:read"]!.unaided).toBe(1);
  });

  it("grades the card good for a first-try answer, hard after a miss or a hint", () => {
    const first = practising([ame]);
    answerItem(first, ame, "あめ", day0);
    expect(first.srs.cards["雨:read"]).toMatchObject({ reps: 1, due: day0 + 1, lastDay: day0 });
    const hardOf = (p: P) => p.srs.cards["雨:read"]!;
    const missed = practising([ame]);
    answerItem(missed, ame, "ちがう", day0);
    expect(missed.srs.cards["雨:read"]).toBeUndefined();
    answerItem(missed, ame, "あめ", day0);
    const hinted = practising([ame]);
    useHint(hinted);
    answerItem(hinted, ame, "あめ", day0);
    expect(hardOf(missed)).toEqual(hardOf(hinted));
    expect(hardOf(missed).ease).toBeLessThan(2.5 + 1e-9); // hard on a new card keeps the start ease
    expect(missed.srs.done).toBe(0);
  });

  it("the first miss nudges without evidence, the second reveals and records", () => {
    const p = practising([ame, tsuchi]);
    Object.assign(p.trial!.pending, { tiles: ["あ"], choice: 2, draft: smallInk(1) });
    expect(answerItem(p, ame, "ちがう", day0)).toBe("missed-once");
    expect(p.trial!.pending).toMatchObject({ tries: 1, tiles: [], choice: null, draft: [], hinted: false });
    expect(p.trial!.current).toBe(0);
    expect(p.learning.skills["雨:read"]).toBeUndefined();
    expect(p.trial!.responses[ame]).toBeUndefined();

    expect(answerItem(p, ame, "ちがう", day0)).toBe("advanced");
    expect(p.trial!.responses[ame]).toMatchObject({ outcome: "incorrect" });
    expect(p.trial!.pending.tries).toBe(0);
    const skill = p.learning.skills["雨:read"]!;
    expect([skill.missed, skill.hinted, skill.unaided]).toEqual([1, 1, 0]);
    expect(skill).not.toHaveProperty("review");
    expect(p.srs.cards["雨:read"]).toMatchObject({ due: day0 + 1, reps: 0, lastDay: day0 });
  });

  it("a hint then a correct answer is hinted, not unaided; the hint survives a reload", () => {
    const p = practising([ame]);
    useHint(p);
    const reloaded = clone(p);
    expect(reloaded.trial!.pending.hinted).toBe(true);
    expect(answerItem(reloaded, ame, "あめ", day0)).toBe("finished");
    const skill = reloaded.learning.skills["雨:read"]!;
    expect([skill.hinted, skill.unaided]).toEqual([1, 0]);
  });

  it("a miss then a correct answer is hinted (retried), not unaided", () => {
    const p = practising([ame]);
    expect(answerItem(p, ame, "ちがう", day0)).toBe("missed-once");
    expect(answerItem(p, ame, "あめ", day0)).toBe("finished");
    const skill = p.learning.skills["雨:read"]!;
    expect([skill.hinted, skill.unaided, skill.missed]).toEqual([1, 0, 0]);
  });

  it("useHint does nothing on a trial run or without a run", () => {
    const p = planted();
    useHint(p);
    expect(p.trial).toBeNull();
    startRun(p, day0);
    const before = clone(p);
    useHint(p);
    expect(p).toEqual(before);
  });

  it("scores practice writing at 40: the guide ink is correct, a stroke-less or wrong ink is a miss", () => {
    const write = "p10-write-ame-01";
    const good = practising([write]);
    expect(answerItem(good, write, guideFor("雨")!.strokes, day0)).toBe("finished");
    expect(good.trial).toBeNull();
    expect(good.learning.skills["雨:write"]!.unaided).toBe(1);

    for (const ink of [[], smallInk(1)] as Ink[]) {
      const p = practising([write]);
      expect(answerItem(p, write, ink, day0)).toBe("missed-once");
      expect(p.trial!.pending.uncertain).toBe(false);
      expect(p.trial!.pending.tries).toBe(1);
    }
  });

  it("keeps practice writing strict about stroke order (only the trial scores shape alone)", () => {
    const write = "p10-write-ame-01";
    const g = guideFor("雨")!.strokes;
    const p = practising([write]);
    expect(answerItem(p, write, [g[0], g[3], g[1], g[2], g[4], g[6], g[5], g[7]], day0)).toBe("missed-once");
  });

  it("scores order and count by equality and ignores a wrong answer type", () => {
    const order = practising(["p10-order-ame-01"]);
    expect(answerItem(order, "p10-order-ame-01", "5", day0)).toBe("ignored");
    expect(answerItem(order, "p10-order-ame-01", 5, day0)).toBe("finished");
    const count = practising(["p10-count-ame-01"]);
    expect(answerItem(count, "p10-count-ame-01", 7, day0)).toBe("missed-once");
    expect(answerItem(count, "p10-count-ame-01", 8, day0)).toBe("finished");
  });

  it("ignores a stale item id, an answered item, and ink the save could not hold", () => {
    const p = practising([ame, tsuchi]);
    const before = clone(p);
    expect(answerItem(p, tsuchi, "つち", day0)).toBe("ignored");
    expect(p).toEqual(before);
    answerItem(p, ame, "あめ", day0);
    const after = clone(p);
    expect(answerItem(p, ame, "あめ", day0)).toBe("ignored");
    expect(p).toEqual(after);
  });

  it("has no deferral or retry on a practice run", () => {
    const p = practising(["p10-write-ame-01"]);
    p.trial!.pending.uncertain = true;
    const before = clone(p);
    expect(deferItem(p)).toBe(false);
    expect(retryWriting(p)).toBe(false);
    expect(p).toEqual(before);
  });

  it("finishing marks the errand done and touches no trial record, badge or chapter", () => {
    const p = practising([ame]);
    const { trials, badges, chapter } = clone(p);
    expect(answerItem(p, ame, "ちがう", day0)).toBe("missed-once");
    expect(answerItem(p, ame, "ちがう", day0)).toBe("finished");
    expect(p.errand!.done).toBe(true);
    expect(p.trial).toBeNull();
    expect([p.trials, p.badges, p.chapter]).toEqual([trials, badges, chapter]);
    expect(currentItem(p)).toBeNull();
  });
});

describe("retry unlock", () => {
  const notPassed = () => finished(0, { "t10-read-ame-01": "incorrect", "t10-read-do-01": "incorrect", "t10-order-ame-01": "incorrect" });

  it("stays locked the same day, opens when the errand is done", () => {
    const p = notPassed();
    expect(retryUnlocked(p, day0)).toBe(false);
    expect(startRun(p, day0)).toBe(false);
    expect(startErrand(p, day0)).toBe(true);
    expect(p.errand!.items).toEqual(["p10-read-ame-01"]);
    answerItem(p, "p10-read-ame-01", "あめ", day0);
    expect(p.trial).toBeNull();
    expect(retryUnlocked(p, day0)).toBe(true);
    expect(startRun(p, day0)).toBe(true);
    expect(p.errand).toBeNull();
    expect(p.trial!.run).toBe(2);
    expect(p.trial!.order).toEqual(pickVariants(p.trials[trialId], 2));
  });

  it("opens on the next local day without the errand, and the run clears it", () => {
    const p = notPassed();
    expect(retryUnlocked(p, day0 + 1)).toBe(true);
    expect(startRun(p, day0 + 1)).toBe(true);
    expect(p.errand).toBeNull();
  });
});
