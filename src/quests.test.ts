import { describe, expect, it } from "vitest";
import { brushCharacters } from "./brush";
import type { Errand } from "./trial";
import { collarBadge, startRun, trialId } from "./trial";
import { newProgress, readSave, saveKey } from "./progress";
import { memoryStorage } from "./test-support/memory-storage";
import { fixtureDay, v3BrushedSave } from "./test-support/fixtures/saves";
import type { Progress } from "./progress";
import { parkScene } from "./street";
import { hasNewQuest, practiceQuest, questCopy, questPriority, quests } from "./quests";
import type { QuestEntry, QuestId, QuestState } from "./quests";

const D = 100;
const plain = (html: string): string => html.replace(/<rt>.*?<\/rt>/g, "").replace(/<[^>]+>/g, "");
const summary = (list: QuestEntry[]): string[] => list.map((e) => `${e.id}:${e.state}`);
const open = (list: QuestEntry[]): QuestEntry[] => list.filter((e) => e.state !== "done");
const done = (list: QuestEntry[]): string[] => list.filter((e) => e.state === "done").map((e) => e.id);
const find = (list: QuestEntry[], id: QuestId): QuestEntry | undefined => list.find((e) => e.id === id);
/** "Open" in the AC8 table: unlabelled states are `new`. */
const label = (e: QuestEntry): string => (e.state === "new" ? e.id : `${e.id}:${e.state}`);

function planted(): Progress {
  const p = newProgress();
  p.street.metMugi = true;
  p.garden = { stage: "planted", seed: "flower", plantedOn: D };
  p.evidence.plant = { variant: "plant", day: D, hinted: false, retried: false } as Progress["evidence"]["plant"];
  return p;
}
const errand = (over: Partial<Errand> = {}): Errand => ({
  kanji: "雨", task: "write", items: ["p10-write-ame-01"], line: "雨は 読めたね。", createdOn: D, done: false,
  brushLink: false, ...over,
});
const withBadge = (p: Progress): Progress => {
  p.badges[collarBadge] = { day: D, run: 1 };
  p.chapter = 9;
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
      p.garden = { stage: "delivered", seed: "flower" };
      p.raincoat.earned = true;
      p.evidence.paint = { variant: "paint", day: D, hinted: false, retried: false } as never;
      for (const c of brushCharacters) p.ranks.shuji[c] = { cleared: 5, best: 95 };
      p.homeDoor = "red";
      return p;
    },
    day: D + 5, open: [], done: ["brush", "paint", "park", "studio", "trial", "sprout", "plant", "mugi"], dot: false,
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
    expect(plain(find(f6, "trial")!.status)).toBe("つづきから（3/8）");
    const f7 = quests(fixtures.F7.p(), D);
    expect(plain(find(f7, "trial")!.status)).toBe("しゅくだいを すると、すぐ うけられるよ");
    expect(find(f7, "homework")!.status).toBe("雨は 読めたね。");
    const f8 = quests(fixtures.F8.p(), D);
    expect(plain(find(f8, "trial")!.status)).toBe("もういちど うけられるよ");
  });

  it("trial doing status is capped at 8", () => {
    const p = fixtures.F6.p();
    for (const id of p.trial!.order) p.trial!.responses[id] = { outcome: "correct", answer: "", score: null, day: D };
    expect(plain(find(quests(p, D), "trial")!.status)).toBe("つづきから（8/8）");
  });

  it("trial new says 8 questions the first time; tomorrow says tomorrow when no errand is open", () => {
    expect(plain(find(quests(planted(), D), "trial")!.status)).toBe("せんせいが まってるよ。8もん だよ");
    const p = planted();
    ranTrial(p);
    expect(plain(find(quests(p, D), "trial")!.status)).toBe("あした また うけられるよ");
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

  it("plant is doing at seeds and covered", () => {
    const p = newProgress();
    p.street.metMugi = true;
    for (const garden of [{ stage: "seeds", seed: "flower" }, { stage: "covered", seed: "flower" }] as const) {
      p.garden = garden;
      expect(find(quests(p, D), "plant")!.state).toBe("doing");
      expect(plain(find(quests(p, D), "plant")!.status)).toBe("むぎの メモを よんでね");
    }
  });

  it("sprout is doing with an attempt, and done when delivered", () => {
    const p = planted();
    p.garden = { stage: "sprout", seed: "flower" };
    expect(find(quests(p, D + 1), "sprout")!.state).toBe("new");
    p.attempts.sprout = { hinted: false, retried: false };
    expect(find(quests(p, D + 1), "sprout")!.state).toBe("doing");
    p.garden = { stage: "delivered", seed: "flower" };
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
    expect(plain(next.status)).toBe("あたらしい お知らせが でたよ");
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
    expect(plain(entry.status)).toBe("しゅくだいの つづき");
    expect(entry.target).toEqual({ trial: "errand" });
  });

  it("studio is hidden before the collar and does not show on chapter 9 without the badge", () => {
    const p = planted();
    p.chapter = 9;
    expect(find(quests(p, D), "studio")).toBeUndefined();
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
    expect(plain(memo.status)).toBe("きょうの メモは おしまい。あしたも とどくかな");
    expect(find(quests(p, D + 1), "memo")).toBeUndefined();
  });
});

describe("brush", () => {
  it("shows chips and targets the lowest-ranked character", () => {
    const p = planted();
    p.ranks.shuji = { 雨: { cleared: 1, best: 60 }, 土: { cleared: 0, best: 0 }, 水: { cleared: 5, best: 95 } };
    const brush = find(quests(p, D), "brush")!;
    expect(brush.state).toBe("doing");
    expect(brush.chips).toEqual([
      { character: "雨", next: "C" }, { character: "土", next: "D" }, { character: "水", next: "S" },
    ]);
    expect(brush.target).toEqual({ brush: "土" });
  });

  it("reads ranks migrated from a v3 save's brush.practice", () => {
    const p = readSave(memoryStorage({ [saveKey]: JSON.stringify(v3BrushedSave()) }), saveKey, fixtureDay).progress;
    const brush = find(quests(p, fixtureDay), "brush")!;
    expect(brush.state).toBe("doing");
    expect(brush.chips).toEqual([
      { character: "雨", next: "A" }, { character: "土", next: "C" }, { character: "水", next: "D" },
    ]);
    expect(brush.target).toEqual({ brush: "水" });
  });

  it("is doing once any rank record exists", () => {
    const p = planted();
    p.ranks.shuji = { 土: { cleared: 0, best: 20 } };
    expect(find(quests(p, D), "brush")!.state).toBe("doing");
  });

  it("is new with D chips and ties go to the first character; sheets make it doing", () => {
    const p = planted();
    const fresh = find(quests(p, D), "brush")!;
    expect(fresh.state).toBe("new");
    expect(fresh.chips!.map((c) => c.next)).toEqual(["D", "D", "D"]);
    expect(fresh.target).toEqual({ brush: "雨" });
    p.brush.sheets = [{ id: 1, ink: [], character: "雨" }];
    expect(find(quests(p, D), "brush")!.state).toBe("doing");
  });

  it("has no chips once done", () => {
    const entry = find(quests(fixtures.F10.p(), D), "brush")!;
    expect(entry.state).toBe("done");
    expect(entry.chips).toBeUndefined();
  });
});

describe("targets and invariants", () => {
  const expected: Record<QuestId, unknown> = {
    mugi: { place: "garden" }, plant: { place: "garden" }, sprout: { place: "garden" }, park: { place: "park" },
    paint: { place: "paint" }, brush: { brush: "雨" }, memo: { place: "review" }, trial: { trial: "run" },
    homework: { trial: "errand" }, studio: { place: "studio" },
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
    p.chapter = 9;
    expect(find(quests(p, D), "studio")).toBeUndefined();
    p.painterPreview = true;
    expect(find(quests(p, D), "studio")).toBeUndefined();
  });

  it("hasNewQuest ignores tomorrow entries", () => {
    const p = planted();
    p.evidence.parkClosed = { variant: "parkClosed", day: D, hinted: false, retried: false } as never;
    p.evidence.paint = { variant: "paint", day: D, hinted: false, retried: false } as never;
    p.raincoat.earned = false;
    for (const c of brushCharacters) p.ranks.shuji[c] = { cleared: 5, best: 95 };
    ranTrial(p);
    p.errand = errand();
    p.errand.done = false;
    // trial is tomorrow, park tomorrow, sprout tomorrow, homework still new
    expect(hasNewQuest(p, D)).toBe(true);
    p.errand = null;
    p.trials = {};
    p.badges[collarBadge] = { day: D, run: 1 };
    p.chapter = 9;
    p.homeDoor = "red";
    expect(summary(open(quests(p, D)))).toEqual(["sprout:tomorrow", "park:tomorrow"]);
    expect(hasNewQuest(p, D)).toBe(false);
  });

  it("questPriority is the specified order", () => {
    expect(questPriority).toEqual(
      ["mugi", "plant", "sprout", "homework", "trial", "studio", "park", "paint", "memo", "brush"],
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
    mugi: "むぎに あいさつ", plant: "たねを うえよう", sprout: "畑の ようす", park: "公園の お知らせ",
    paint: "ペンキやさんの おねがい", brush: "習字の れんしゅう", memo: "言葉の メモ",
    trial: "まちの おためし（10級）", homework: "せんせいの しゅくだい", studio: "ペンキ工房で 戸を ぬろう",
  };
  const states: [QuestId, QuestState, () => Progress, number, string][] = [
    ["mugi", "new", () => newProgress(), D, "畑で むぎが まってるよ"],
    ["mugi", "doing", () => { const p = newProgress(); p.street.greetingLine = 1; return p; }, D, "むぎと おはなしちゅう"],
    ["mugi", "done", () => fixtures.F2.p(), D, "むぎと なかよく なった"],
    ["plant", "new", () => fixtures.F2.p(), D, "むぎの たねを えらぼう"],
    ["plant", "done", () => fixtures.F3.p(), D, "たねを うえた"],
    ["sprout", "tomorrow", () => fixtures.F3.p(), D, "あした、畑を のぞいてみよう"],
    ["sprout", "new", () => fixtures.F3.p(), D + 1, "じょうろに メモが ついてるよ"],
    ["sprout", "done", () => fixtures.F10.p(), D, "なえを むぎに とどけた"],
    ["park", "tomorrow", () => fixtures.F5.p(), D, "あした また お知らせを 見に いこう"],
    ["park", "done", () => fixtures.F10.p(), D, "きいろい レインコートを もらった"],
    ["paint", "new", () => fixtures.F3.p(), D, "おねがいの メモが とどいたよ"],
    ["paint", "done", () => fixtures.F10.p(), D, "ポストを ぬれるように なった"],
    ["brush", "new", () => fixtures.F3.p(), D, "せんせいが 字を おしえてくれるよ"],
    ["brush", "done", () => fixtures.F10.p(), D, "雨・土・水、ぜんぶ S！"],
    ["trial", "done", () => fixtures.F9.p(), D, "10級の しるしを もらった！"],
    ["homework", "done", () => fixtures.F8.p(), D, "しゅくだい できた"],
    ["studio", "new", () => fixtures.F9.p(), D, "となりに ペンキやさんが きたよ"],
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
    expect(plain(questCopy.headings.now)).toBe("いま やること");
    expect(plain(questCopy.headings.more(3))).toBe("ほかにも 3こ");
    expect(plain(questCopy.headings.done(2))).toBe("できたこと（2）");
    expect(plain(questCopy.headings.memories)).toBe("おもいで");
    expect(questCopy.chips).toEqual({ new: "あたらしい", doing: "とちゅう", tomorrow: "あしたね", done: "できた" });
    expect(plain(questCopy.dotLabel)).toBe("手帳（あたらしい ことが あるよ）");
    expect(plain(questCopy.empty)).toBe("きょうは ここまで。また あそびに きてね。");
  });
});
