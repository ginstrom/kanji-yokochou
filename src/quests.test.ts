import { describe, expect, it } from "vitest";
import { kanji10 } from "./curriculum";
import { remainingToday } from "./scheduler";
import { servedKanji } from "./strokes/served";
import { shujiFilter } from "./minigames/shuji-content";
import type { Errand } from "./trial";
import { collarBadge, startRun, trialId } from "./trial";
import { newProgress } from "./progress";
import { memoryStorage } from "./test-support/memory-storage";
import type { Progress } from "./progress";
import { openingGarden } from "./test-support/fixtures/gardens";
import { parkScene } from "./street";
import { gardenRain } from "./garden";
import type { Growth, Plot } from "./garden";
import { needsWater } from "./plot-board";
import { buy } from "./rewards";
import { currentSaves } from "./test-support/fixtures/saves";
import { ruby } from "./scenes";
import { attentionKeys, hasNewQuest, practiceQuest, questCopy, questPriority, quests, unseenKeys } from "./quests";
import type { QuestEntry, QuestId, QuestState } from "./quests";

const D = 100;
const plain = (html: string): string => html.replace(/<rt[^>]*>.*?<\/rt>/g, "").replace(/<[^>]+>/g, "");
const summary = (list: QuestEntry[]): string[] => list.map((e) => `${e.id}:${e.state}`);
const open = (list: QuestEntry[]): QuestEntry[] => list.filter((e) => e.state !== "done");
const done = (list: QuestEntry[]): string[] => list.filter((e) => e.state === "done").map((e) => e.id);
const find = (list: QuestEntry[], id: QuestId): QuestEntry | undefined => list.find((e) => e.id === id);
/** "Open" in the AC8 table: unlabelled states are `new`. */
const label = (e: QuestEntry): string => (e.state === "new" ? e.id : `${e.id}:${e.state}`);

function planted(): Progress {
  const p = newProgress();
  p.street.metMugi = true;
  p.garden = openingGarden("planted", "flower", D);
  p.evidence.plant = { variant: "plant", day: D, hinted: false, retried: false } as Progress["evidence"]["plant"];
  return p;
}
const errand = (over: Partial<Errand> = {}): Errand => ({
  kanji: "雨", task: "write", items: ["p10-write-ame-01"], line: "雨は 読めたね。", createdOn: D, done: false,
  brushLink: false, ...over,
});
const withBadge = (p: Progress): Progress => {
  p.badges[collarBadge] = { day: D, run: 1 };
  p.chapter = "9";
  return p;
};
const ranTrial = (p: Progress, passedOn: number | null = null, finished = D): void => {
  p.trials[trialId] = { runs: 1, lastFinishedOn: finished, passedOn, last: null, variantsSeen: {}, lastRun: null };
};

const fixtures: Record<string, { p: () => Progress; day: number; open: string[]; done: string[]; dot: boolean }> = {
  F1: { p: () => newProgress(), day: D, open: ["mugi"], done: [], dot: true },
  F2: {
    p: () => { const p = newProgress(); p.street.metMugi = true; return p; }, day: D,
    open: ["plant"], done: ["mugi"], dot: true,
  },
  F3: {
    p: () => planted(), day: D,
    open: ["trial", "park", "paint", "brush", "sprout:tomorrow"], done: ["plant", "mugi"], dot: true,
  },
  F4: {
    p: () => planted(), day: D + 1,
    open: ["sprout", "trial", "park", "paint", "brush"], done: ["plant", "mugi"], dot: true,
  },
  F5: {
    p: () => { const p = planted(); p.evidence.parkClosed = { variant: "parkClosed", day: D, hinted: false, retried: false } as never; return p; },
    day: D, open: ["trial", "paint", "brush", "sprout:tomorrow", "park:tomorrow"], done: ["plant", "mugi"], dot: true,
  },
  F6: {
    p: () => {
      const p = planted();
      expect(startRun(p, D)).toBe(true);
      const [a, b] = p.trial!.order;
      p.trial!.responses[a] = { outcome: "correct", answer: "", score: null, day: D };
      p.trial!.responses[b] = { outcome: "correct", answer: "", score: null, day: D };
      return p;
    },
    day: D, open: ["trial:doing", "park", "paint", "brush", "sprout:tomorrow"], done: ["plant", "mugi"], dot: true,
  },
  F7: {
    p: () => { const p = planted(); ranTrial(p); p.errand = errand(); return p; }, day: D,
    open: ["homework", "park", "paint", "brush", "sprout:tomorrow", "trial:tomorrow"], done: ["plant", "mugi"], dot: true,
  },
  F8: {
    p: () => { const p = planted(); ranTrial(p); p.errand = errand({ done: true }); return p; }, day: D,
    open: ["trial", "park", "paint", "brush", "sprout:tomorrow"], done: ["homework", "plant", "mugi"], dot: true,
  },
  F9: {
    p: () => { const p = withBadge(planted()); ranTrial(p, D); return p; }, day: D,
    open: ["studio", "park", "paint", "brush", "sprout:tomorrow"], done: ["trial", "plant", "mugi"], dot: true,
  },
  F10: {
    p: () => {
      const p = withBadge(planted());
      ranTrial(p, D);
      p.garden = openingGarden("delivered", "flower", D);
      p.garden.plots[0].wateredOn = D + 5; // step 18: a plant left dry for days now asks for 畑の 世話; this fixture waters it
      p.raincoat.earned = true;
      p.evidence.paint = { variant: "paint", day: D, hinted: false, retried: false } as never;
      for (const c of ["雨", "土", "水"] as const) p.ranks.shuji[c] = { cleared: 5, best: 95 };
      p.homeDoor = "red";
      return p;
    },
    day: D + 5, open: ["brush", "river"], done: ["paint", "park", "studio", "trial", "sprout", "plant", "mugi"], dot: true,
  },
};

describe("AC8 fixtures", () => {
  for (const [name, fx] of Object.entries(fixtures)) {
    it(`${name}: open entries, done entries and order`, () => {
      const list = quests(fx.p(), fx.day);
      expect(open(list).map(label)).toEqual(fx.open);
      expect(done(list)).toEqual(fx.done);
      // one array: open entries first, then done entries
      expect(list.map((e) => e.state === "done")).toEqual([...list].map((e) => e.state === "done").sort((a, b) => +a - +b));
      expect(hasNewQuest(fx.p(), fx.day)).toBe(fx.dot);
    });
  }

  it("F6 shows the trial status n+1 of 8, and F7/F8 show the return-case lines", () => {
    const f6 = quests(fixtures.F6.p(), D);
    expect(plain(find(f6, "trial")!.status)).toBe("続きから（3/8）");
    const f7 = quests(fixtures.F7.p(), D);
    expect(plain(find(f7, "trial")!.status)).toBe("宿題を すると、すぐ 受けられるよ");
    expect(find(f7, "homework")!.status).toBe("雨は 読めたね。");
    const f8 = quests(fixtures.F8.p(), D);
    expect(plain(find(f8, "trial")!.status)).toBe("もう 一度 受けられるよ");
  });

  it("trial doing status is capped at 8", () => {
    const p = fixtures.F6.p();
    for (const id of p.trial!.order) p.trial!.responses[id] = { outcome: "correct", answer: "", score: null, day: D };
    expect(plain(find(quests(p, D), "trial")!.status)).toBe("続きから（8/8）");
  });

  it("trial new says 8 questions the first time; tomorrow says tomorrow when no errand is open", () => {
    expect(plain(find(quests(planted(), D), "trial")!.status)).toBe("先生が 待ってるよ。8問 だよ");
    const p = planted();
    ranTrial(p);
    expect(plain(find(quests(p, D), "trial")!.status)).toBe("明日 また 受けられるよ");
    expect(find(quests(p, D), "trial")!.state).toBe("tomorrow");
    expect(find(quests(p, D + 1), "trial")!.state).toBe("new");
  });
});

describe("states of single entries", () => {
  it("mugi is doing once a greeting line has started", () => {
    const p = newProgress();
    p.street.greetingLine = 0;
    expect(find(quests(p, D), "mugi")!.state).toBe("doing");
  });

  it("plant is doing once the opening plot is covered", () => {
    const p = newProgress();
    p.street.metMugi = true;
    for (const garden of [openingGarden("covered")]) {
      p.garden = garden;
      expect(find(quests(p, D), "plant")!.state).toBe("doing");
      expect(plain(find(quests(p, D), "plant")!.status)).toBe("むぎの メモを 読んでね");
    }
  });

  it("plant asks for planting until the opening plot is sown (design §5.12)", () => {
    const p = newProgress();
    p.street.metMugi = true;
    const hole = { cell: 2, stage: "hole" as const, seed: null, plantedOn: null, wateredOn: null, grewOn: null, growth: 0 as const };
    for (const garden of [
      { ...openingGarden("covered"), openingCell: null, plots: [], sown: 0 },
      { ...openingGarden("covered"), openingCell: 2, plots: [hole], sown: 0 },
    ]) {
      p.garden = garden;
      expect(find(quests(p, D), "plant")!.state).toBe("doing");
      expect(plain(find(quests(p, D), "plant")!.status)).toBe("畑で 種を 植えよう");
    }
  });

  it("sprout is doing with an attempt, and done when delivered", () => {
    const p = planted();
    p.garden = openingGarden("sprout", "flower", D);
    expect(find(quests(p, D + 1), "sprout")!.state).toBe("new");
    p.attempts.sprout = { hinted: false, retried: false };
    expect(find(quests(p, D + 1), "sprout")!.state).toBe("doing");
    p.garden = openingGarden("delivered", "flower", D);
    expect(find(quests(p, D + 1), "sprout")!.state).toBe("done");
  });

  it("park: second notice, doing with an attempt, tomorrow after the notice and done with the raincoat", () => {
    const p = planted();
    expect(plain(find(quests(p, D), "park")!.status)).toBe("お知らせが はってあるよ");
    p.attempts.parkClosed = { hinted: false, retried: false };
    expect(find(quests(p, D), "park")!.state).toBe("doing");
    delete p.attempts.parkClosed;
    p.evidence.parkClosed = { variant: "parkClosed", day: D, hinted: false, retried: false } as never;
    expect(find(quests(p, D), "park")!.state).toBe("tomorrow");
    const next = find(quests(p, D + 1), "park")!;
    expect(next.state).toBe("new");
    expect(plain(next.status)).toBe("新しい お知らせが 出たよ");
    p.attempts.parkInside = { hinted: false, retried: false };
    expect(find(quests(p, D + 1), "park")!.state).toBe("doing");
    p.raincoat.earned = true;
    expect(find(quests(p, D + 1), "park")!.state).toBe("done");
  });

  it("paint is doing once any painting field is set or an attempt exists", () => {
    const p = planted();
    expect(find(quests(p, D), "paint")!.state).toBe("new");
    p.paint.door = "red";
    expect(find(quests(p, D), "paint")!.state).toBe("doing");
    p.paint.door = null;
    p.attempts.paint = { hinted: false, retried: false };
    expect(find(quests(p, D), "paint")!.state).toBe("doing");
  });

  it("homework is doing during a practice run", () => {
    const p = planted();
    p.errand = errand();
    p.trial = {
      kind: "practice", trial: trialId, run: 0, order: ["p10-write-ame-01"], current: 0, responses: {},
      pending: { tries: 0, deferred: false, uncertain: false, draft: [], tiles: [], choice: null, hinted: false },
      restSeen: true, startedOn: D,
    };
    const entry = find(quests(p, D), "homework")!;
    expect(entry.state).toBe("doing");
    expect(plain(entry.status)).toBe("宿題の 続き");
    expect(entry.target).toEqual({ trial: "errand" });
  });

  it("studio is hidden before the collar and does not show on chapter 9 without the badge", () => {
    const p = planted();
    p.chapter = "9";
    expect(find(quests(p, D), "studio")).toBeUndefined();
  });

  it("studio shows with the badge at 9級 and any later chapter, never at 10級", () => {
    for (const chapter of ["9", "8", "準2", "1"] as const) {
      const p = withBadge(planted());
      p.chapter = chapter;
      expect(find(quests(p, D), "studio"), chapter).toBeDefined();
    }
    const ten = withBadge(planted());
    ten.chapter = "10";
    expect(find(quests(ten, D), "studio")).toBeUndefined();
  });

  it("the trial entry is hidden until the street opens", () => {
    expect(find(quests(newProgress(), D), "trial")).toBeUndefined();
  });
});

describe("memo", () => {
  const reviewReady = (): Progress => {
    const p = planted();
    p.evidence.sprout = { variant: "sprout", day: D, hinted: false, retried: false } as never;
    return p;
  };

  it("is hidden until a review group is unlocked", () => {
    expect(find(quests(planted(), D), "memo")).toBeUndefined();
  });

  it("is new with a review target when a review is due", () => {
    const p = reviewReady();
    p.activeReview = "reviewDry";
    const memo = find(quests(p, D + 1), "memo")!;
    expect(memo.state).toBe("new");
    expect(memo.target).toEqual({ place: "review" });
    expect(memo.icon).toBe("letter");
  });

  it("is tomorrow for the rest of the day after a review, and hidden when nothing is due", () => {
    const p = reviewReady();
    p.lastReviewDay = D;
    const memo = find(quests(p, D), "memo")!;
    expect(memo.state).toBe("tomorrow");
    expect(memo.target).toBeNull();
    expect(plain(memo.status)).toBe("今日の メモは おしまい。明日も 届くかな");
    expect(find(quests(p, D + 1), "memo")).toBeUndefined();
  });
});

const queued = (p: Progress, day: number, due: number): Progress => {
  // 5 kanji introduced today (no new allowance) and `due` order cards due today.
  p.srs.intro = { day, kanji: ["雨", "土", "水", "一", "右"] };
  const card = { due: day, interval: 0, ease: 2.5, reps: 0, lapses: 1, lastDay: day };   // lapsed today: due, no `write` card unlocked
  for (const k of servedKanji.slice(0, due)) p.srs.cards[`${k}:order`] = { ...card };
  return p;
};
const waiting = (p: Progress, day: number) => remainingToday(p, day, shujiFilter);
const streetOpen = (): Progress => planted();

describe("brush", () => {
  it("AC5: is new with 「今日は あと 3枚」 while 3 cards are due, and targets おけいこ", () => {
    const p = queued(streetOpen(), D, 3);
    expect(waiting(p, D)).toEqual({ due: 3, fresh: 0 });
    const brush = find(quests(p, D), "brush")!;
    expect(brush.state).toBe("new");
    expect(plain(brush.status)).toBe("今日は あと 3枚");
    expect(brush.target).toEqual({ brush: "study" });
  });

  it("is tomorrow once every due card is pushed to the next day, with no link", () => {
    const p = queued(streetOpen(), D, 3);
    for (const card of Object.values(p.srs.cards)) card!.due = D + 1;
    const brush = find(quests(p, D), "brush")!;
    expect(brush.state).toBe("tomorrow");
    expect(plain(brush.status)).toBe("今日の おけいこは おしまい。明日も あるよ");
    expect(brush.target).toBeNull();
  });

  it("counts due plus fresh for a save that has planted and has no cards", () => {
    const p = streetOpen();
    const { due, fresh } = waiting(p, D);
    expect(fresh).toBeGreaterThan(0);
    const brush = find(quests(p, D), "brush")!;
    expect(brush.state).toBe("new");
    expect(plain(brush.status)).toBe(`今日は あと ${due + fresh}枚`);
  });

  it("does not count a due card of an unserved kanji", () => {
    const p = queued(streetOpen(), D, 0);
    const unserved = kanji10.find((k) => !servedKanji.includes(k))!;
    p.srs.cards[`${unserved}:order`] = { due: D, interval: 1, ease: 2.5, reps: 1, lapses: 0, lastDay: D - 1 };
    expect(waiting(p, D)).toEqual({ due: 0, fresh: 0 });
    expect(find(quests(p, D), "brush")!.state).toBe("tomorrow");
  });

  it("has no entry until the street is open", () => {
    const p = newProgress();
    p.street.metMugi = true;
    expect(find(quests(p, D), "brush")).toBeUndefined();
  });

  it("never has chips and is never done or doing, even with every kanji at S", () => {
    const p = streetOpen();
    p.brush.sheets = [{ id: 1, ink: [], character: "雨" }];
    p.ranks.shuji = { 雨: { cleared: 5, best: 95 } };
    for (const fx of Object.values(fixtures)) {
      for (const entry of quests(fx.p(), fx.day)) expect("chips" in entry).toBe(false);
    }
    const brush = find(quests(p, D), "brush")!;
    expect(["new", "tomorrow"]).toContain(brush.state);
  });

  it("title is 「習字の おけいこ」 and its text never names a served kanji (the write answer stays hidden)", () => {
    for (const p of [streetOpen(), (() => { const q = queued(streetOpen(), D, 3); for (const c of Object.values(q.srs.cards)) c!.due = D + 1; return q; })()]) {
      const brush = find(quests(p, D), "brush")!;
      expect(plain(brush.title)).toBe("習字の おけいこ");
      for (const k of servedKanji) {
        expect(plain(brush.title + brush.status)).not.toContain(k);
        expect(JSON.stringify(brush.target)).not.toContain(`"${k}"`);
      }
    }
  });

  it("hasNewQuest follows the brush entry", () => {
    const p = queued(streetOpen(), D, 3);
    p.evidence.paint = { variant: "paint", day: D, hinted: false, retried: false } as never;
    p.evidence.parkClosed = { variant: "parkClosed", day: D, hinted: false, retried: false } as never;
    ranTrial(p);
    expect(hasNewQuest(p, D)).toBe(true);
    for (const card of Object.values(p.srs.cards)) card!.due = D + 1;
    expect(find(quests(p, D), "brush")!.state).toBe("tomorrow");
    expect(hasNewQuest(p, D)).toBe(false);
  });
});

describe("targets and invariants", () => {
  const expected: Record<QuestId, unknown> = {
    mugi: { place: "garden" }, plant: { place: "garden" }, sprout: { place: "garden" }, park: { place: "park" },
    paint: { place: "paint" }, brush: { brush: "study" }, memo: { place: "review" }, trial: { trial: "run" },
    homework: { trial: "errand" }, studio: { place: "studio" }, garden: { place: "garden" }, shop: { place: "garden" }, river: { place: "river" },
  };

  it("every new or doing entry has the table's target; others have none", () => {
    for (const fx of Object.values(fixtures)) {
      for (const entry of quests(fx.p(), fx.day)) {
        if (entry.state === "new" || entry.state === "doing") expect(entry.target).toEqual(expected[entry.id]);
        else expect(entry.target).toBeNull();
      }
    }
  });

  it("does not mutate progress or change what would be saved", () => {
    for (const fx of Object.values(fixtures)) {
      const p = fx.p();
      const before = structuredClone(p);
      const json = JSON.stringify(p);
      quests(p, fx.day);
      hasNewQuest(p, fx.day);
      expect(p).toEqual(before);
      expect(JSON.stringify(p)).toBe(json);
    }
  });

  it("takes only progress and day, and ignores any preview of a later chapter", () => {
    expect(quests.length).toBe(2);
    const p = planted();
    p.chapter = "9";
    expect(find(quests(p, D), "studio")).toBeUndefined();
    p.painterPreview = true;
    expect(find(quests(p, D), "studio")).toBeUndefined();
  });

  it("hasNewQuest ignores tomorrow entries", () => {
    const p = planted();
    p.evidence.parkClosed = { variant: "parkClosed", day: D, hinted: false, retried: false } as never;
    p.evidence.paint = { variant: "paint", day: D, hinted: false, retried: false } as never;
    p.raincoat.earned = false;
    queued(p, D, 2);
    for (const card of Object.values(p.srs.cards)) card!.due = D + 1;
    ranTrial(p);
    p.errand = errand();
    p.errand.done = false;
    // trial is tomorrow, park tomorrow, sprout tomorrow, homework still new
    expect(hasNewQuest(p, D)).toBe(true);
    p.errand = null;
    p.trials = {};
    p.badges[collarBadge] = { day: D, run: 1 };
    p.chapter = "9";
    p.homeDoor = "red";
    expect(summary(open(quests(p, D)))).toEqual(["sprout:tomorrow", "park:tomorrow", "brush:tomorrow"]);
    expect(hasNewQuest(p, D)).toBe(false);
  });

  it("questPriority is the specified order", () => {
    expect(questPriority).toEqual(
      ["mugi", "plant", "sprout", "homework", "trial", "studio", "park", "paint", "memo", "brush", "garden", "shop", "river"],
    );
  });
});

describe("practiceQuest", () => {
  it("is null without an errand and the homework entry with one", () => {
    expect(practiceQuest(planted(), D)).toBeNull();
    const p = planted();
    p.errand = errand();
    expect(practiceQuest(p, D)?.id).toBe("homework");
    expect(practiceQuest(p, D)).toEqual(find(quests(p, D), "homework"));
  });
});

describe("parkScene", () => {
  it("follows the park notices", () => {
    const p = newProgress();
    expect(parkScene(p, D)).toBe("parkClosed");
    p.evidence.parkClosed = { variant: "parkClosed", day: D, hinted: false, retried: false } as never;
    expect(parkScene(p, D)).toBeNull();
    expect(parkScene(p, D + 1)).toBe("parkInside");
    p.evidence.parkInside = { variant: "parkInside", day: D + 1, hinted: false, retried: false } as never;
    expect(parkScene(p, D + 1)).toBeNull();
  });
});

describe("copy", () => {
  const titles: Record<QuestId, string> = {
    mugi: "むぎに あいさつ", plant: "種を 植えよう", sprout: "畑の 様子", park: "公園の お知らせ",
    paint: "ペンキやさんの お願い", brush: "習字の おけいこ", memo: "言葉の メモ",
    trial: "町の おためし（10級）", homework: "先生の 宿題", studio: "ペンキ工房で 戸を ぬろう",
    garden: "畑の 世話", shop: "むぎの 納屋", river: "川で つり",
  };
  const states: [QuestId, QuestState, () => Progress, number, string][] = [
    ["mugi", "new", () => newProgress(), D, "畑で むぎが 待ってるよ"],
    ["mugi", "doing", () => { const p = newProgress(); p.street.greetingLine = 1; return p; }, D, "むぎと お話し中"],
    ["mugi", "done", () => fixtures.F2.p(), D, "むぎと 仲よく なった"],
    ["plant", "new", () => fixtures.F2.p(), D, "むぎの 種を 選ぼう"],
    ["plant", "done", () => fixtures.F3.p(), D, "種を 植えた"],
    ["sprout", "tomorrow", () => fixtures.F3.p(), D, "明日、畑を のぞいてみよう"],
    ["sprout", "new", () => fixtures.F3.p(), D + 1, "じょうろに メモが ついてるよ"],
    ["sprout", "done", () => fixtures.F10.p(), D, "苗を むぎに 届けた"],
    ["park", "tomorrow", () => fixtures.F5.p(), D, "明日 また お知らせを 見に 行こう"],
    ["park", "done", () => fixtures.F10.p(), D, "黄色い レインコートを もらった"],
    ["paint", "new", () => fixtures.F3.p(), D, "お願いの メモが 届いたよ"],
    ["paint", "done", () => fixtures.F10.p(), D, "ポストを ぬれるように なった"],
    ["brush", "new", () => queued(planted(), D, 3), D, "今日は あと 3枚"],
    ["brush", "tomorrow", () => queued(planted(), D, 0), D, "今日の おけいこは おしまい。明日も あるよ"],
    ["trial", "done", () => fixtures.F9.p(), D, "10級の しるしを もらった！"],
    ["homework", "done", () => fixtures.F8.p(), D, "宿題 できた"],
    ["studio", "new", () => fixtures.F9.p(), D, "隣に ペンキやさんが 来たよ"],
    ["studio", "done", () => fixtures.F10.p(), D, "おうちの 戸を ぬった"],
  ];

  it("has the appendix title for every quest", () => {
    const seen = new Set<QuestId>();
    for (const fx of Object.values(fixtures)) {
      for (const e of quests(fx.p(), fx.day)) { expect(plain(e.title)).toBe(titles[e.id]); seen.add(e.id); }
    }
    const mem = fixtures.F3.p();
    mem.lastReviewDay = D;
    mem.evidence.sprout = { variant: "sprout", day: D, hinted: false, retried: false } as never;
    expect(plain(find(quests(mem, D), "memo")!.title)).toBe(titles.memo);
    seen.add("memo");
    const care = fixtures.F10.p();
    care.garden = { ...care.garden, plots: [{ cell: 2, stage: "growing", seed: "komatsuna", plantedOn: D - 5, wateredOn: D - 1, grewOn: D - 1, growth: 1 }] };
    expect(plain(find(quests(care, D + 4), "garden")!.title)).toBe(titles.garden);
    seen.add("garden");
    const shop = fixtures.F10.p();
    shop.wallet.earned = 10;
    expect(plain(find(quests(shop, D), "shop")!.title)).toBe(titles.shop);
    seen.add("shop");
    expect([...seen].sort()).toEqual([...questPriority].sort());
  });

  it("has the appendix status text for each state, with ruby on every kanji", () => {
    for (const [id, state, make, day, text] of states) {
      const entry = find(quests(make(), day), id);
      expect(entry, `${id}:${state}`).toBeDefined();
      expect(entry!.state).toBe(state);
      expect(plain(entry!.status)).toBe(text);
      expect(entry!.status.replace(/<ruby>.*?<\/ruby>/g, "")).not.toMatch(/[一-鿿]/);
      expect(entry!.title.replace(/<ruby>.*?<\/ruby>/g, "")).not.toMatch(/[一-鿿]/);
    }
  });

  it("holds the headings, chips, dot label and empty text", () => {
    expect(plain(questCopy.headings.now)).toBe("今 やる こと");
    expect(plain(questCopy.headings.more(3))).toBe("ほかにも 3個");
    expect(plain(questCopy.headings.done(2))).toBe("できた こと（2）");
    expect(plain(questCopy.headings.memories)).toBe("思い出");
    expect(Object.fromEntries(Object.entries(questCopy.chips).map(([k, v]) => [k, plain(v)])))
      .toEqual({ new: "新しい", doing: "途中", tomorrow: "明日ね", done: "できた" });
    expect(plain(questCopy.dotLabel)).toBe("手帳（新しい ことが あるよ）");
    expect(plain(questCopy.empty)).toBe("今日は ここまで。また 遊びに 来てね。");
    const { headings, chips, empty } = questCopy;
    for (const html of [headings.now, headings.more(3), headings.done(2), headings.memories, ...Object.values(chips), empty]) {
      expect(html.replace(/<ruby>.*?<\/ruby>/g, ""), html).not.toMatch(/[一-鿿]/);
    }
  });
});

describe("garden quest (step 18)", () => {
  const T = 200;
  const plot = (cell: number, growth: Growth, wateredOn: number | null, over: Partial<Plot> = {}): Plot =>
    ({ cell, stage: "growing", seed: "komatsuna", plantedOn: T - 9, wateredOn, grewOn: T - 9, growth, ...over });
  const withPlots = (...plots: Plot[]): Progress => {
    const p = planted();
    p.garden = { ...openingGarden("delivered", "flower", T - 20), plots };
    p.evidence.sprout = { variant: "sprout", day: T - 19, hinted: false, retried: false } as Progress["evidence"]["sprout"];
    return p;
  };
  const garden = (p: Progress, day = T): QuestEntry | undefined => find(quests(p, day), "garden");

  it("is hidden with no plots, before the street opens and when nothing needs water or is ripe", () => {
    expect(garden(withPlots())).toBeUndefined();
    expect(garden(withPlots(plot(2, 2, T), plot(3, 1, T)))).toBeUndefined();
    const early = newProgress();
    early.street.metMugi = true;
    expect(garden(early)).toBeUndefined();
  });

  it("is new with 水が ほしい 畑が {n}つ for the plots that ask for water", () => {
    const entry = garden(withPlots(plot(2, 1, T - 1), plot(3, 2, T - 3), plot(4, 3, T)))!;
    expect(entry).toMatchObject({ id: "garden", state: "new", icon: "garden", target: { place: "garden" } });
    expect(plain(entry.status)).toBe("水が ほしい 畑が 2つ");
    expect(plain(entry.title)).toBe("畑の 世話");
    expect(entry.status).toContain("<rt aria-hidden=\"true\">みず</rt>");
    expect(entry.status).toContain("<rt aria-hidden=\"true\">はたけ</rt>");
  });

  it("says とれごろの 畑が あるよ when only a plot is ripe, and prefers the water status when both", () => {
    expect(plain(garden(withPlots(plot(2, 4, T - 1), plot(3, 1, T)))!.status)).toBe("とれごろの 畑が あるよ");
    expect(plain(garden(withPlots(plot(2, 4, T - 1), plot(3, 1, T - 1)))!.status)).toBe("水が ほしい 畑が 1つ");
  });

  it("counts a covered plot every day, but not a seeded plot, a hole or the rain-watered plants", () => {
    const covered = plot(5, 0, null, { stage: "covered", plantedOn: null, grewOn: null });
    const seeded = { ...covered, cell: 6, stage: "seeded" as string } as unknown as Plot; // stored shape only
    const hole = { ...covered, cell: 7, stage: "hole", seed: null } as Plot;
    expect(plain(garden(withPlots(covered, seeded, hole))!.status)).toBe("水が ほしい 畑が 1つ");
    const rainy = withPlots(plot(2, 1, T - 1), covered);
    rainy.evidence.parkClosed = { variant: "park-closed", day: T, hinted: false, retried: false } as Progress["evidence"]["parkClosed"];
    expect(plain(garden(rainy)!.status)).toBe("水が ほしい 畑が 1つ"); // rain does not plant the covered plot
    expect(garden(withPlots(plot(2, 1, T - 1)), T)).toBeDefined();
    const wet = withPlots(plot(2, 1, T - 1));
    wet.evidence.reviewWet = { variant: "mugi-wet-review-01", day: T, hinted: false, retried: false };
    expect(garden(wet)).toBeUndefined(); // 「じょうろを おいておく」 counts as rain
  });

  it("agrees with the board's needsWater for every plot", () => {
    const p = withPlots(plot(1, 0, T - 1), plot(2, 3, T), plot(3, 4, T - 1), plot(4, 2, null));
    const board = p.garden.plots.filter((x) => needsWater(p.garden, x, T, gardenRain(p, T))).length;
    expect(plain(garden(p)!.status)).toBe(`水が ほしい 畑が ${board}つ`);
  });

  it("does not count the opening plot while the sprout scene is active", () => {
    const p = planted();
    p.garden = { ...openingGarden("sprout", "flower", T - 1), plots: [plot(8, 1, T - 1), plot(2, 1, T - 1)] };
    expect(garden(p)).toBeUndefined();
  });

  it("is ordered after brush and lights the 手帳 dot", () => {
    expect(questPriority.slice(-4)).toEqual(["brush", "garden", "shop", "river"]); // step 21 appends shop, river fishing 06 river
    const p = withPlots(plot(2, 1, T - 1));
    expect(hasNewQuest(p, T)).toBe(true);
    const list = summary(open(quests(p, T)));
    expect(list.indexOf("garden:new")).toBeGreaterThan(list.indexOf("brush:new"));
  });
});

describe("shop quest (step 21)", () => {
  const T = 200;
  const delivered = (earned: number, spent = 0): Progress => {
    const p = planted();
    p.garden = openingGarden("delivered", "flower", T - 20);
    p.wallet.earned = earned;
    p.wallet.spent = spent;
    return p;
  };
  const shop = (p: Progress): QuestEntry | undefined => find(quests(p, T), "shop");

  it("is hidden below the cheapest offer", () => {
    expect(shop(delivered(9))).toBeUndefined();
    expect(shop(delivered(0))).toBeUndefined();
  });

  it("is new at 10 どんぐり with nothing bought, pointing at the garden", () => {
    const entry = shop(delivered(10));
    expect(entry?.state).toBe("new");
    expect(plain(entry!.title)).toBe("むぎの 納屋");
    expect(plain(entry!.status)).toBe("むぎの 納屋で 買い物 できるよ");
    expect(entry!.target).toEqual({ place: "garden" });
    expect(hasNewQuest(delivered(10), T)).toBe(true);
  });

  it("is done after the first purchase, whatever the balance", () => {
    for (const p of [delivered(60, 60), delivered(100, 10)]) {
      const entry = shop(p);
      expect(entry?.state).toBe("done");
      expect(plain(entry!.status)).toBe("初めての 買い物");
      expect(entry!.target).toBeNull();
    }
  });

  it("stays hidden until the shop button exists (the garden shows it once the opening plant has sprouted)", () => {
    const p = planted();
    p.wallet.earned = 50;
    expect(shop(p)).toBeUndefined();
    p.garden = openingGarden("sprout", "flower", T - 2);
    expect(shop(p)?.state).toBe("new");
  });

  it("sorts after garden among new entries and puts ruby on every kanji", () => {
    const p = delivered(10);
    p.garden.plots = [{ cell: 2, stage: "growing", seed: "komatsuna", plantedOn: T - 9, wateredOn: T - 9, grewOn: T - 9, growth: 4 }];
    const ids = open(quests(p, T)).map((e) => e.id);
    expect(ids.indexOf("shop")).toBeGreaterThan(ids.indexOf("garden"));
    const entry = shop(p)!;
    expect(entry.status.replace(/<ruby>.*?<\/ruby>/g, "")).not.toMatch(/[一-鿿]/);
    expect(entry.title.replace(/<ruby>.*?<\/ruby>/g, "")).not.toMatch(/[一-鿿]/);
    expect(plain(shop(delivered(20, 10))!.status.replace(/<ruby>.*?<\/ruby>/g, ""))).not.toMatch(/[一-鿿]/);
  });
});

describe("river quest (river fishing step 06)", () => {
  const river = (p: Progress): QuestEntry | undefined => find(quests(p, 50), "river");
  const sprout = (): Progress => { const p = currentSaves.garden("sprout"); p.wallet.earned = 40; return p; };

  it("is hidden on a fresh save and before the shed opens", () => {
    expect(river(newProgress())).toBeUndefined();
    expect(river(currentSaves.garden("planted"))).toBeUndefined();
  });

  it("is new with the buy-a-rod status while no rod is owned", () => {
    const entry = river(sprout())!;
    expect(entry.state).toBe("new");
    expect(entry.title).toBe(`${ruby("川", "かわ")}で つり`);
    expect(entry.status).toBe(`つり${ruby("具屋", "ぐや")}で つりざおを ${ruby("買", "か")}おう`);
    expect(entry.icon).toBe("river");
    expect(entry.target).toEqual({ place: "river" });
    expect(hasNewQuest(sprout(), 50)).toBe(true);
  });

  it("is new with the try status once a rod is owned", () => {
    const p = sprout();
    expect(buy(p, "rod-bamboo", "tackle")).toBe(true);
    const entry = river(p)!;
    expect(entry.state).toBe("new");
    expect(entry.status).toBe(`${ruby("川", "かわ")}で つってみよう`);
    expect(entry.target).toEqual({ place: "river" });
  });

  it("is done after the first cast, with no target", () => {
    const entry = river(currentSaves.angler())!;
    expect(entry.state).toBe("done");
    expect(entry.status).toBe(`はじめての ${ruby("一", "いっ")}ぴき`);
    expect(entry.target).toBeNull();
  });

  it("sorts right after the shop entry in the priority list", () => {
    expect(questPriority.indexOf("river")).toBe(questPriority.indexOf("shop") + 1);
  });
});

describe("attention keys (natural play step 09)", () => {
  const keys = (p: Progress, day = D): string[] => attentionKeys(p, day);
  const closed = { variant: "parkClosed", day: D, hinted: false, retried: false } as never;
  const reviewReady = (): Progress => {
    const p = planted();
    p.evidence.sprout = { variant: "sprout", day: D, hinted: false, retried: false } as never;
    p.activeReview = "reviewDry";
    return p;
  };
  const T = 200;
  const growing = (cell: number, growth: Growth, wateredOn: number | null): Plot =>
    ({ cell, stage: "growing", seed: "komatsuna", plantedOn: T - 9, wateredOn, grewOn: T - 9, growth });
  const gardenWith = (...plots: Plot[]): Progress => {
    const p = planted();
    p.garden = { ...openingGarden("delivered", "flower", T - 20), plots };
    return p;
  };

  it("gives one key per new entry in list order, and none for tomorrow, doing or done", () => {
    const p = fixtures.F3.p();
    const newIds = quests(p, D).filter((e) => e.state === "new").map((e) => e.id);
    expect(newIds).toEqual(["trial", "park", "paint", "brush"]);
    expect(keys(p)).toEqual(["trial:0", "park:1", "paint", `brush@${D}`]);
    expect(keys(fixtures.F6.p())).not.toContain("trial:0");
    expect(keys(newProgress(), D)).toEqual(["mugi"]);
    expect(attentionKeys(fixtures.F10.p(), D + 5)).toEqual([`brush@${D + 5}`, "river:buy-rod"]);
  });

  it("uses the id for one-time story beats", () => {
    expect(keys(newProgress())).toEqual(["mugi"]);
    expect(keys(fixtures.F2.p())).toEqual(["plant"]);
    expect(keys(fixtures.F4.p(), D + 1)).toContain("sprout");
    expect(keys(fixtures.F3.p())).toContain("paint");
    expect(keys(fixtures.F9.p())).toContain("studio");
    const shop = fixtures.F10.p();
    shop.wallet.earned = 10;
    expect(keys(shop, D + 5)).toContain("shop");
  });

  it("gives a brush key per day", () => {
    expect(keys(planted(), D)).toContain(`brush@${D}`);
    expect(keys(planted(), D + 1)).toContain(`brush@${D + 1}`);
    expect(keys(planted(), D + 1)).not.toContain(`brush@${D}`);
  });

  it("gives a memo key for the day", () => {
    expect(keys(reviewReady(), D + 1)).toContain(`memo@${D + 1}`);
  });

  it("gives park:1 until the park closed, then park:2", () => {
    expect(keys(planted(), D)).toContain("park:1");
    const p = planted();
    p.evidence.parkClosed = closed;
    expect(keys(p, D + 1)).toContain("park:2");
    expect(keys(p, D + 1)).not.toContain("park:1");
  });

  it("keys the trial by its run count", () => {
    expect(keys(planted(), D)).toContain("trial:0");
    const p = planted();
    ranTrial(p, null, D);
    expect(find(quests(p, D + 1), "trial")!.state).toBe("new");
    expect(keys(p, D + 1)).toContain("trial:1");
  });

  it("keys homework by the errand's creation day", () => {
    const a = planted();
    ranTrial(a);
    a.errand = errand({ createdOn: D });
    expect(keys(a)).toContain(`homework@${D}`);
    const b = planted();
    ranTrial(b);
    b.errand = errand({ createdOn: D + 3 });
    expect(keys(b, D + 3)).toContain(`homework@${D + 3}`);
    expect(keys(b, D + 3)).not.toContain(`homework@${D}`);
  });

  it("keys the garden by day and kind, water first", () => {
    expect(keys(gardenWith(growing(2, 1, T - 1)), T)).toContain(`garden@${T}:water`);
    const ripe = gardenWith(growing(2, 4, T - 1), growing(3, 1, T));
    expect(keys(ripe, T)).toContain(`garden@${T}:ripe`);
    expect(keys(ripe, T)).not.toContain(`garden@${T}:water`);
    const both = gardenWith(growing(2, 4, T - 1), growing(3, 1, T - 1));
    expect(keys(both, T)).toContain(`garden@${T}:water`);
    expect(keys(both, T)).not.toContain(`garden@${T}:ripe`);
  });

  it("keys the river step, and none once done or hidden", () => {
    const sprout = (): Progress => { const p = currentSaves.garden("sprout"); p.wallet.earned = 40; return p; };
    expect(keys(sprout(), 50)).toContain("river:buy-rod");
    const p = sprout();
    expect(buy(p, "rod-bamboo", "tackle")).toBe(true);
    expect(keys(p, 50)).toContain("river:try");
    expect(keys(p, 50)).not.toContain("river:buy-rod");
    expect(keys(currentSaves.angler(), 50).filter((k) => k.startsWith("river"))).toEqual([]);
    expect(keys(newProgress(), 50).filter((k) => k.startsWith("river"))).toEqual([]);
  });

  it("unseenKeys subtracts guide.notebookSeen and ignores stale keys", () => {
    const p = fixtures.F3.p();
    expect(unseenKeys(p, D)).toEqual(attentionKeys(p, D));
    p.guide = { notebookSeen: ["park:1", "gone@1"] };
    expect(unseenKeys(p, D)).toEqual(["trial:0", "paint", `brush@${D}`]);
    p.guide = { notebookSeen: attentionKeys(p, D) };
    expect(unseenKeys(p, D)).toEqual([]);
  });

  it("holds the first-open intro copy N1 to N4", () => {
    expect(questCopy.intro.lines.map(plain)).toEqual([
      "この 手帳には、今 やる ことが 書いて あるよ。",
      "タップすると、その 場所へ 行けるよ。",
      "新しい お知らせが 来ると、手帳が 動くよ。",
    ]);
    expect(plain(questCopy.intro.ok)).toBe("わかった");
    for (const html of [...questCopy.intro.lines, questCopy.intro.ok]) {
      expect(html.replace(/<ruby>.*?<\/ruby>/g, "")).not.toMatch(/[一-鿿]/);
    }
  });
});
