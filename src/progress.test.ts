import { describe, expect, it } from "vitest";
import {
  isBehind, newProgress, places, playtestSaveKey, promoteGarden, readProgress, readSave, saveKey, seedFrom, saveUnlessBehind,
  storedAhead, validCurrent, writeProgress, NewerSaveError, refuseNewerSave, saveVersion, growOnVisit,
  guideSeenCap, markNotebookSeen, sanitizeGuide, setGuideFlag,
} from "./progress";
import type { Guide, Progress } from "./progress";
import progressSource from "./progress.ts?raw";
import { openingGarden } from "./test-support/fixtures/gardens";
import { normalizePlots } from "./garden";
import { act } from "./plot-board";
import { attempt, commit, openVisit } from "./play";
import { buy, earn, grant, pickGrab, takeBait, useToy } from "./rewards";
import { emptyFishing } from "./river";
import { emptySession, emptySrs } from "./scheduler";
import { emptyLearning } from "./learning";
import { playtestClockKey } from "./clock";
import { guideFor } from "./strokes";
import type { Ink } from "./brush";
import { memoryStorage } from "./test-support/memory-storage";
import { answerItem, currentItem, startErrand, startRun } from "./trial";
import type { AnswerValue } from "./trial";
import type { Item, ItemId } from "./curriculum-items";
import { currentSaves, fixtureDay, maxInk, openings, smallInk } from "./test-support/fixtures/saves";

const load = (save: unknown, key = saveKey, day = fixtureDay) =>
  readSave(memoryStorage({ [key]: JSON.stringify(save) }), key, day);
const copy = (p: Progress): Progress => structuredClone(p);
/** A current save with one top-level field removed. */
const without = (field: keyof Progress, p: Progress = currentSaves.rich()): Record<string, unknown> => {
  const { [field]: _gone, ...rest } = p;
  return rest;
};
const builders: [string, () => Progress][] = [
  ["fresh", currentSaves.fresh], ["collared", currentSaves.collared], ["activeTrial", currentSaves.activeTrial],
  ["openErrand", currentSaves.openErrand], ["rich", currentSaves.rich],
  ...openings.map((opening): [string, () => Progress] => [`garden ${opening}`, () => currentSaves.garden(opening)]),
];
const good = (item: Item): AnswerValue => {
  switch (item.task) {
    case "read": return item.accepted[0];
    case "write": return guideFor(item.answer)!.strokes;
    default: return item.answer;
  }
};
const bad = (item: Item): AnswerValue => (item.task === "read" ? "ちがう" : item.answer as number + 1);
/** Plays the active trial run to its end; write items are always right, `ok` decides the rest. */
const playRun = (p: Progress, day: number, ok = true): void => {
  for (let i = 0; p.trial && i < 40; i++) {
    const item = currentItem(p)!;
    answerItem(p, item.id, ok || item.task === "write" ? good(item) : bad(item), day);
  }
};

describe("newProgress", () => {
  it("has the trial place", () => {
    expect(places).toContain("trial");
  });

  it("starts at the current version with empty trial fields", () => {
    expect(newProgress()).toMatchObject({
      version: saveVersion, studyGrade: "10", learning: emptyLearning(), trial: null, trials: {}, badges: {}, errand: null,
    });
  });

  it("is a v8 save with no pup, no start and 10級 (contract C6; river-fishing C5)", () => {
    expect(saveVersion).toBe(8);
    expect(newProgress()).toMatchObject({ version: 8, pup: null, start: null, chapter: "10", studyGrade: "10" });
  });

  it("has the river place, empty fishing and no bait (river-fishing C5)", () => {
    expect(places).toEqual(["garden", "park", "paint", "brush", "pond", "studio", "review", "trial", "river"]);
    expect(newProgress().fishing).toEqual(emptyFishing());
    expect(newProgress().inventory.bait).toEqual({});
  });

  it("starts with the srs, wallet and inventory defaults on the given day", () => {
    expect(newProgress(12)).toMatchObject({
      srs: emptySrs(12), ranks: { shuji: {} }, grants: {},
      wallet: { earned: 0, spent: 0, today: { day: 12, cards: [], bonus: false } },
      inventory: { seeds: {}, tools: [], decorations: [], toys: {}, bait: {} },
    });
    expect(newProgress(12).brush.study).toBeNull();
    expect(newProgress().srs.intro.day).toBe(0);
    expect(newProgress().grabSeed).toBe(seedFrom("new:0"));
  });

  // Pinned from the v2 → v6 upgrade chain's output before the chain was removed (player-onboarding step 01).
  it("is the value the old upgrade chain built, for a fixed day and seed", () => {
    const blank = { door: null, flower: null, count: null };
    expect(newProgress(fixtureDay, 7)).toEqual({
      version: 8,
      garden: { opening: "choose", openingSeed: null, openingCell: null, plantedOn: null, plots: [], sown: 0, harvested: 0 },
      place: "garden", mapOpen: true, introSeen: false, chapter: "10", attempts: {}, evidence: {}, reviews: {},
      raincoat: { earned: false, wearing: false }, paint: blank, reviewPaint: blank, mailbox: { body: "white", flower: null },
      homeDoor: null, painterPreview: false, activeReview: null, lastReviewDay: null,
      brush: { mode: "model", character: "雨", draft: [], checked: false, passedRank: null, drafts: {}, sheets: [], hanging: null, study: null },
      street: { metMugi: false, greetingLine: null, discoveries: [] },
      studyGrade: "10", learning: { skills: {}, items: {} }, trial: null, trials: {}, badges: {}, errand: null,
      srs: { cards: {}, intro: { day: 200, kanji: [] }, done: 0 }, ranks: { shuji: {} }, grants: {},
      wallet: { earned: 0, spent: 0, today: { day: 200, cards: [], bonus: false } },
      inventory: { seeds: {}, tools: [], decorations: [], toys: {}, bait: {} }, placements: { garden: {}, front: {} },
      notes: { backPay: null }, memories: [], grabSeed: 7, pup: null, start: null,
      fishing: { casts: 0, catches: {}, seen: {}, dry: {}, spot: null, last: null },
    });
  });

  it("returns objects that share nothing", () => {
    const a = newProgress(3);
    const b = newProgress(3);
    a.brush.drafts.雨 = { draft: [], checked: false, passedRank: null };
    a.inventory.seeds.flower = 1;
    a.street.discoveries.push("frog");
    a.inventory.bait.worms = 3;
    a.fishing.casts = 1;
    a.fishing.seen.kame = 3;
    expect(b).toEqual(newProgress(3));
  });
});

describe("save fixtures (contract C2)", () => {
  it("are valid current saves", () => {
    for (const [name, make] of builders) expect(validCurrent(make()), name).toBe(true);
  });

  it("reach what each one promises", () => {
    expect(currentSaves.fresh()).toEqual(newProgress(fixtureDay));
    for (const opening of openings) expect(currentSaves.garden(opening).garden.opening).toBe(opening);
    const collared = currentSaves.collared();
    expect(collared.badges["collar-10"]).toBeDefined();
    expect(collared.chapter).toBe("9");
    expect(collared.inventory.decorations).toContain("lantern-hanamaru");
    const active = currentSaves.activeTrial();
    expect(active.trial?.kind).toBe("trial");
    expect(Object.keys(active.trial!.responses).length).toBeGreaterThanOrEqual(1);
    const errand = currentSaves.openErrand();
    expect(errand.errand).not.toBeNull();
    expect(errand.trial?.kind).toBe("practice");
    const rich = currentSaves.rich();
    expect(Object.keys(rich.grants).length).toBeGreaterThan(3);
    expect(rich.wallet.earned).toBeGreaterThan(0);
    expect(rich.wallet.spent).toBeGreaterThan(0);
    expect(rich.memories.length).toBe(1);
    expect(rich.srs.done).toBeGreaterThan(0);
    expect(Object.keys(rich.srs.cards).length).toBeGreaterThan(0);
    expect(rich.garden.sown).toBeGreaterThan(1);
    expect(rich.garden.harvested).toBe(1);
    expect(rich.inventory.tools.length).toBeGreaterThan(0);
    expect(rich.inventory.decorations.length).toBeGreaterThan(0);
    expect(Object.keys(rich.placements.front).length).toBe(1);
  });
});

/** A v6 save of the same state: numeric chapter and studyGrade, no pup or start (built from a current fixture). */
const v6Save = (p: Progress): Record<string, unknown> => {
  const { pup: _pup, start: _start, ...rest } = p;
  return { ...rest, version: 6, chapter: Number(p.chapter), studyGrade: 10 };
};

/**
 * A v7 save of the same state (river-fishing 03): what a v7 build wrote, i.e. the current save without `fishing` and
 * `inventory.bait`, marked version 7 (built from a current fixture).
 */
const v7Save = (p: Progress): Record<string, unknown> => {
  const { fishing: _fishing, inventory: { bait: _bait, ...inventory }, ...rest } = p;
  return { ...rest, inventory, version: 7 };
};

/** Stored values that are not a usable current save: each resets to a fresh game. */
const resetRows = (): [string, string][] => {
  const json = (value: unknown) => JSON.stringify(value);
  const rich = currentSaves.rich();
  return [
    ["not JSON", '{"version":6,'],
    ["empty text", ""],
    ["an array", "[]"],
    ["a string", '"x"'],
    ["null", "null"],
    ["a number", "6"],
    ["an object with no version", "{}"],
    ["a garden with no version", '{"garden":{}}'],
    ["a string version", '{"version":"6"}'],
    ["version 1", '{"version":1,"stage":"choose"}'],
    ["version 5", json({ ...rich, version: 5 })],
    ["version 6, rich", json(v6Save(rich))],
    ["version 6, collared", json(v6Save(currentSaves.collared()))],
    ["version 6, fresh", json(v6Save(currentSaves.fresh()))],
    ["version 7, rich", json(v7Save(rich))],
    ["version 7, collared", json(v7Save(currentSaves.collared()))],
    ["version 7, shed open", json(v7Save(currentSaves.garden("sprout")))],
    ["version 7, fresh", json(v7Save(currentSaves.fresh()))],
    ["version 7 with fishing and bait (a v8 shape marked 7)", json({ ...rich, version: 7 })],
    ["a full save with no version", json(without("version"))],
    ["current version without introSeen", json(without("introSeen"))],
    ["current version without street", json(without("street"))],
    ["current version without grabSeed", json(without("grabSeed"))],
    ["current version with a bad place", json({ ...rich, place: "moon" })],
  ];
};

describe("readSave (design §5.0)", () => {
  it("returns a fresh game, not a reset, when the key is absent", () => {
    const storage = memoryStorage();
    expect(readSave(storage, saveKey, fixtureDay)).toEqual({ progress: newProgress(fixtureDay), trialReset: false, reset: false });
    expect(storage.length).toBe(0);
  });

  describe("resets an unusable save without writing", () => {
    for (const [name, raw] of resetRows()) {
      it(name, () => {
        for (const key of [saveKey, playtestSaveKey]) {
          const storage = memoryStorage({ [key]: raw });
          expect(readSave(storage, key, fixtureDay)).toEqual({ progress: newProgress(fixtureDay), trialReset: false, reset: true });
          expect(storage.getItem(key)).toBe(raw);
          expect(storage.length).toBe(1);
        }
      });
    }
  });

  describe("refuses a save from newer code", () => {
    for (const [name, raw] of [
      ["version 9", '{"version":9}'],
      ["version 9 with one key", '{"version":9,"x":1}'],
      ["version 99", '{"version":99,"x":1}'],
      ["a full save marked version 9", JSON.stringify({ ...currentSaves.rich(), version: 9 })],
    ]) {
      it(name, () => {
        const storage = memoryStorage({ [saveKey]: raw });
        expect(() => readSave(storage, saveKey, fixtureDay)).toThrow(NewerSaveError);
        expect(storage.getItem(saveKey)).toBe(raw);
        expect(storage.length).toBe(1);
      });
    }
  });

  it("reads every current fixture back unchanged (AC7), under both keys", () => {
    for (const [name, make] of builders) {
      for (const key of [saveKey, playtestSaveKey]) {
        const storage = memoryStorage();
        const written = make();
        writeProgress(storage, key, written);
        // Until natural-play step 02 the old sow still leaves a `seeded` plot (the "planting" opening); reading repairs it
        // to `covered` (D5). Every other field, and every other fixture, reads back exactly as written.
        const progress = { ...written, garden: normalizePlots(written.garden) };
        if (name !== "garden planting") expect(progress.garden, name).toBe(written.garden);
        expect(readSave(storage, key, fixtureDay + 3), name).toEqual({ progress, trialReset: false, reset: false });
        expect(readProgress(storage, key, fixtureDay), name).toEqual(progress);
      }
    }
  });

  it("survives a second write and read unchanged", () => {
    for (const [name, make] of builders) {
      const storage = memoryStorage();
      writeProgress(storage, saveKey, make());
      const first = readProgress(storage, saveKey, fixtureDay);
      writeProgress(storage, saveKey, first);
      expect(readProgress(storage, saveKey, fixtureDay + 1), name).toEqual(first);
    }
  });

  it("does not write to storage when it reads", () => {
    const raw = JSON.stringify(currentSaves.rich());
    const storage = memoryStorage({ [saveKey]: raw });
    readSave(storage, saveKey, fixtureDay);
    expect(storage.getItem(saveKey)).toBe(raw);
    expect(storage.length).toBe(1);
  });

  it("accepts a save on the trial place with no run (map fallback)", () => {
    expect(load({ ...currentSaves.collared(), place: "trial", trial: null }).progress.place).toBe("trial");
  });

  it("round-trips a named pup and a chosen start (contract C6)", () => {
    for (const pup of [{ name: "ハナ", reading: null }, { name: "花子", reading: "はなこ" }, { name: "Pochi", reading: null }]) {
      const save = { ...currentSaves.rich(), pup, start: "10" as const };
      const storage = memoryStorage();
      writeProgress(storage, saveKey, save);
      expect(readSave(storage, saveKey, fixtureDay), pup.name).toEqual({ progress: save, trialReset: false, reset: false });
    }
  });

  it("accepts every GradeId in chapter, studyGrade and start (R11)", () => {
    for (const g of ["10", "9", "8", "準2", "準1", "1"] as const) {
      expect(load({ ...currentSaves.rich(), chapter: g, studyGrade: g, start: g }).reset, g).toBe(false);
    }
  });

  it("replaces a v6 save on the first write after the reset", () => {
    const raw = JSON.stringify(v6Save(currentSaves.collared()));
    const storage = memoryStorage({ [saveKey]: raw });
    const { progress, reset } = readSave(storage, saveKey, fixtureDay);
    expect(reset).toBe(true);
    expect(progress).toEqual(newProgress(fixtureDay));
    expect(saveUnlessBehind(storage, saveKey, progress, fixtureDay)).toBeNull();
    expect(JSON.parse(storage.getItem(saveKey)!)).toMatchObject({ version: 8, chapter: "10", studyGrade: "10", pup: null, start: null });
  });

  it("AC11: a v7 save starts a fresh game (reset) and the first write replaces it with a v8 save", () => {
    for (const key of [saveKey, playtestSaveKey]) {
      const raw = JSON.stringify(v7Save(currentSaves.garden("sprout")));
      const storage = memoryStorage({ [key]: raw });
      const { progress, reset } = readSave(storage, key, fixtureDay);
      expect(reset).toBe(true);
      expect(progress).toEqual(newProgress(fixtureDay));
      expect(storage.getItem(key)).toBe(raw);
      expect(storedAhead(storage, key, progress, fixtureDay)).toBeNull();
      expect(saveUnlessBehind(storage, key, progress, fixtureDay)).toBeNull();
      const written = JSON.parse(storage.getItem(key)!);
      expect(written).toMatchObject({ version: 8, fishing: emptyFishing(), inventory: { bait: {} } });
      expect(readSave(storage, key, fixtureDay)).toEqual({ progress, trialReset: false, reset: false });
    }
  });

  it("round-trips a save standing at the river", () => {
    const save = { ...currentSaves.garden("delivered"), place: "river" as const };
    expect(load(save)).toEqual({ progress: save, trialReset: false, reset: false });
  });

  it("keeps unknown top-level keys (PD6)", () => {
    expect(load({ ...currentSaves.rich(), later: 1 }).progress).toMatchObject({ later: 1 });
  });

  it("keeps a stray brush.practice or skill review key, unread (PD6, step 02)", () => {
    const rich = currentSaves.rich();
    const [skill, record] = Object.entries(rich.learning.skills)[0];
    const practice = { 雨: { cleared: 2, best: 30 } };
    const review = { due: 2, lastDay: 1, streak: 9 };
    const save = {
      ...rich, brush: { ...rich.brush, practice },
      learning: { ...rich.learning, skills: { ...rich.learning.skills, [skill]: { ...record, review } } },
    };
    const { progress, reset } = load(save);
    expect(reset).toBe(false);
    expect(progress.brush).toMatchObject({ practice });
    expect(progress.learning.skills[skill as keyof typeof rich.learning.skills]).toMatchObject({ review });
  });

  describe("resets a current-version save with an invalid field", () => {
    const rich = currentSaves.rich();
    const active = currentSaves.activeTrial();
    const run = active.trial!;
    const errand = currentSaves.openErrand();
    const plot = rich.garden.plots[0];
    const growing = { ...plot, cell: 3, stage: "growing", plantedOn: 190, wateredOn: 190, grewOn: 190, growth: 1 };
    const garden = (patch: object) => ({ ...rich, garden: { ...rich.garden, ...patch } });
    const withPlot = (patch: object) => garden({ plots: [plot, { ...growing, ...patch }] });
    const [cardKey, card] = Object.entries(rich.srs.cards)[0];
    const withCard = (patch: object) => ({ ...rich, srs: { ...rich.srs, cards: { [cardKey]: { ...card, ...patch } } } });
    const cases: [string, unknown][] = [
      // Fields that only the old readers let be absent are now required (PD6).
      ...(["mapOpen", "introSeen", "chapter", "homeDoor", "painterPreview", "street", "studyGrade", "trial", "srs",
        "inventory", "placements", "notes", "memories", "grabSeed"] as const)
        .map((field): [string, unknown] => [`missing ${field}`, without(field)]),
      ["street without greetingLine", { ...rich, street: { metMugi: true, discoveries: [] } }],
      ["missing brush.study", { ...rich, brush: (({ study: _s, ...brush }) => brush)(rich.brush) }],
      ["missing inventory.toys", { ...rich, inventory: (({ toys: _t, ...inventory }) => inventory)(rich.inventory) }],
      ["bad place", { ...rich, place: "moon" }],
      ["missing pup", without("pup")],
      ["missing start", without("start")],
      ["numeric chapter 9", { ...rich, chapter: 9 }],
      ["numeric chapter 10", { ...rich, chapter: 10 }],
      ["chapter 準3", { ...rich, chapter: "準3" }],
      ["numeric studyGrade", { ...rich, studyGrade: 10 }],
      ["studyGrade 準3", { ...rich, studyGrade: "準3" }],
      ["pup with a kanji name and no reading", { ...rich, pup: { name: "花子", reading: null } }],
      ["pup with a digit", { ...rich, pup: { name: "ポチ2", reading: null } }],
      ["pup with a reading on a kana name", { ...rich, pup: { name: "ハナ", reading: "はな" } }],
      ["pup with katakana reading (not the validated value)", { ...rich, pup: { name: "花子", reading: "ハナコ" } }],
      ["pup with surrounding spaces (not the validated value)", { ...rich, pup: { name: " ハナ", reading: null } }],
      ["pup as a string", { ...rich, pup: "ハナ" }],
      ["pup with no reading key", { ...rich, pup: { name: "ハナ" } }],
      ["numeric start", { ...rich, start: 10 }],
      ["start 準3", { ...rich, start: "準3" }],
      ["bad badge key", { ...rich, badges: { "collar-9": { day: 1, run: 1 } } }],
      ["current out of range", { ...active, trial: { ...run, current: run.order.length } }],
      ["invalid ink in pending.draft", { ...active, trial: { ...run, pending: { ...run.pending, draft: [[{ x: -1, y: 0 }]] } } }],
      ["pending.tries 3", { ...active, trial: { ...run, pending: { ...run.pending, tries: 3 } } }],
      ["bad learning", { ...rich, learning: { skills: {}, items: [] } }],
      ["bad trials", { ...rich, trials: { "trial-k10-town": { runs: -1 } } }],
      ["bad errand", { ...errand, errand: { ...errand.errand, task: "draw" } }],
      ["ease 1.0", withCard({ ease: 1.0 })],
      ["negative interval", withCard({ interval: -1 })],
      ["fractional due", withCard({ due: 200.5 })],
      ["ranks keyed by a non-10級 character", { ...rich, ranks: { shuji: { 猫: { cleared: 1, best: 0 } } } }],
      ["cleared 6", { ...rich, ranks: { shuji: { 雨: { cleared: 6, best: 0 } } } }],
      ["non-number grant day", { ...rich, grants: { ...rich.grants, "quest:park": "199" } }],
      ["spent above earned", { ...rich, wallet: { ...rich.wallet, spent: rich.wallet.earned + 1 } }],
      ["negative seed count", { ...rich, inventory: { ...rich.inventory, seeds: { flower: -1 } } }],
      ["invalid brush.study", { ...rich, brush: { ...rich.brush, study: { card: "雨:order", source: "queue", checks: -1, best: null } } }],
      // Step 02: values no current writer makes, once filled in or converted for old saves.
      ["brush mode recall (じぶんで is never saved)", { ...rich, brush: { ...rich.brush, mode: "recall" } }],
      ["missing brush.character", { ...rich, brush: (({ character: _c, ...brush }) => brush)(rich.brush) }],
      ["missing brush.drafts", { ...rich, brush: (({ drafts: _d, ...brush }) => brush)(rich.brush) }],
      ["a brush sheet without character", { ...rich, brush: { ...rich.brush, sheets: [{ id: 1, ink: smallInk() }], hanging: null } }],
      ...(["planted", "sprout", "delivered"] as const).map((opening): [string, unknown] => {
        const save = currentSaves.garden(opening);
        return [`${opening} opening with null plantedOn`, { ...save, garden: { ...save.garden, plantedOn: null } }];
      }),
      ...(["choose", "planting"] as const).map((opening): [string, unknown] => {
        const save = currentSaves.garden(opening);
        return [`${opening} opening with a plantedOn day`, { ...save, garden: { ...save.garden, plantedOn: 190 } }];
      }),
      ["duplicate plot cell", withPlot({ cell: plot.cell })],
      ["cell 12", withPlot({ cell: 12 })],
      ["growth 5", withPlot({ growth: 5 })],
      ["growing with null plantedOn", withPlot({ plantedOn: null })],
      ["negative sown", garden({ sown: -1 })],
      ["a one-plot garden from before v5", { ...rich, garden: { stage: "delivered", seed: "flower" } }],
      ["placement key not a cell", { ...rich, placements: { ...rich.placements, garden: { x: "scarecrow" } } }],
      ["unknown front spot", { ...rich, placements: { ...rich.placements, front: { roof: "lantern" } } }],
      ["bad notes.backPay", { ...rich, notes: { backPay: "199" } }],
      ["negative toy count", { ...rich, inventory: { ...rich.inventory, toys: { sparkler: -1 } } }],
      ["memory with a fractional day", { ...rich, memories: [{ toy: "sparkler", day: 1.5 }] }],
      ["grabSeed above 32 bits", { ...rich, grabSeed: 2 ** 32 }],
      ["negative grabSeed", { ...rich, grabSeed: -1 }],
      // River-fishing 03 (save v8): the fishing record and the bait counts.
      ["missing fishing", without("fishing")],
      ["fishing.casts -1", { ...rich, fishing: { ...emptyFishing(), casts: -1 } }],
      ["fishing.casts 1.5", { ...rich, fishing: { ...emptyFishing(), casts: 1.5 } }],
      ["a catch with best 3", { ...rich, fishing: { ...emptyFishing(), casts: 1, catches: { funa: { first: 200, count: 1, best: 3 } } } }],
      ["fishing.spot bridge", { ...rich, fishing: { ...emptyFishing(), spot: "bridge" } }],
      ["fishing.last with size 5", { ...rich, fishing: { ...emptyFishing(), casts: 1, last: { fish: "funa", size: 5, fresh: true, shadow: false, wait: 2000 } } }],
      ["fishing as an array", { ...rich, fishing: [] }],
      ["missing inventory.bait", { ...rich, inventory: (({ bait: _b, ...inventory }) => inventory)(rich.inventory) }],
      ["inventory.bait.worms -2", { ...rich, inventory: { ...rich.inventory, bait: { worms: -2 } } }],
      ["inventory.bait.worms 1.5", { ...rich, inventory: { ...rich.inventory, bait: { worms: 1.5 } } }],
    ];
    for (const [name, value] of cases) {
      it(name, () => {
        expect(validCurrent(value), name).toBe(false);
        expect(load(value)).toEqual({ progress: newProgress(fixtureDay), trialReset: false, reset: true });
      });
    }
  });

  describe("sanitizing unknown IDs", () => {
    it("drops unknown learning items", () => {
      const save = currentSaves.activeTrial();
      const items = { ...save.learning.items, "t10-read-gone-01": { day: 1, outcome: "correct", hinted: false } };
      const { progress, trialReset, reset } = load({ ...save, learning: { ...save.learning, items } });
      expect(progress.learning).toEqual(save.learning);
      expect([trialReset, reset]).toEqual([false, false]);
    });

    it("clears an active run containing an unknown ID and reports trialReset", () => {
      const save = currentSaves.activeTrial();
      const order = [...save.trial!.order.slice(0, -1), "t10-order-gone-01"];
      const { progress, trialReset, reset } = load({ ...save, trial: { ...save.trial, order } });
      expect(progress.trial).toBeNull();
      expect([trialReset, reset]).toEqual([true, false]);
      expect(progress.trials).toEqual(save.trials);
    });

    it("keeps a finished record whose lastRun has an unknown ID", () => {
      const save = currentSaves.collared();
      const record = save.trials["trial-k10-town"]!;
      const trials = { "trial-k10-town": { ...record, lastRun: { ...record.lastRun!, order: [...record.lastRun!.order, "t10-read-gone-01"] } } };
      const { progress, trialReset } = load({ ...save, trials });
      expect(progress.trials).toEqual(trials);
      expect(trialReset).toBe(false);
    });

    it("filters unknown errand items and keeps the known ones; drops an errand with none left", () => {
      const save = currentSaves.openErrand();
      const known = save.errand!.items;
      expect(load({ ...save, errand: { ...save.errand, items: ["p10-read-gone-01", ...known] } }).progress.errand).toEqual(save.errand);
      const { progress, trialReset } = load({ ...save, errand: { ...save.errand, items: ["p10-read-gone-01"] } });
      expect(progress.errand).toBeNull();
      expect(trialReset).toBe(false);
    });

    it("drops unknown grant, seed, tool and decoration IDs and unknown or unowned placed decorations", () => {
      const save = currentSaves.rich();
      const { progress, trialReset, reset } = load({
        ...save,
        grants: { ...save.grants, "quest:nope": 3, bogus: 4, "rank:shuji:猫:B": 5 },
        inventory: { ...save.inventory, seeds: { ...save.inventory.seeds, mystery: 2 }, tools: [...save.inventory.tools, "hoe"], decorations: [...save.inventory.decorations, "gnome"] },
        placements: { garden: { 5: "scarecrow", 6: "gnome" }, front: { ...save.placements.front, post: "gnome-2" } },
      });
      expect([trialReset, reset]).toEqual([false, false]);
      expect(progress.grants).toEqual({ ...save.grants, "quest:nope": 3 });
      expect(progress.inventory).toEqual(save.inventory);
      expect(progress.placements).toEqual(save.placements);
    });

    it("drops a placement over a plot and a decoration placed twice, and loads", () => {
      const save = currentSaves.rich();
      const plotCell = save.garden.plots[0].cell;
      const { progress } = load({
        ...save, placements: { garden: { [plotCell]: "lantern", 5: "lantern" }, front: { door: "lantern" } },
      });
      expect(progress.placements).toEqual({ garden: { 5: "lantern" }, front: {} });
      expect(load(JSON.parse(JSON.stringify(progress))).progress.placements).toEqual(progress.placements);
    });

    it("drops unknown toys and memories of unknown toys", () => {
      const save = currentSaves.rich();
      const { progress } = load({
        ...save, inventory: { ...save.inventory, toys: { ...save.inventory.toys, yoyo: 2 } },
        memories: [...save.memories, { toy: "yoyo", day: 5 }],
      });
      expect(progress.inventory.toys).toEqual(save.inventory.toys);
      expect(progress.memories).toEqual(save.memories);
    });
  });

  it("drops unknown bait, fish, creature and dry-spot keys and a last catch of an unknown fish (river-fishing 03)", () => {
    const save = currentSaves.rich();
    const fishing = {
      ...emptyFishing(), casts: 4, spot: "reeds",
      catches: { funa: { first: 199, count: 2, best: 1 }, iwana: { first: 199, count: 1, best: 2 } },
      seen: { kame: 199, hotaru: 199 }, dry: { reeds: 1, bridge: 2 },
      last: { fish: "iwana", size: 2, fresh: true, shadow: false, wait: 1800 },
    };
    const { progress, trialReset, reset } = load({ ...save, inventory: { ...save.inventory, bait: { worms: 4, dango: 9 } }, fishing });
    expect([trialReset, reset]).toEqual([false, false]);
    expect(progress.inventory).toEqual({ ...save.inventory, bait: { worms: 4 } });
    expect(progress.fishing).toEqual({
      casts: 4, spot: "reeds", catches: { funa: { first: 199, count: 2, best: 1 } }, seen: { kame: 199 }, dry: { reeds: 1 }, last: null,
    });
  });

  describe("per-minigame daily counts (C16)", () => {
    it("round-trips a save without daily, adding nothing", () => {
      const save = currentSaves.rich();
      expect("daily" in save).toBe(false);
      const storage = memoryStorage();
      writeProgress(storage, saveKey, readProgress(memoryStorage({ [saveKey]: JSON.stringify(save) }), saveKey, fixtureDay));
      expect("daily" in JSON.parse(storage.getItem(saveKey)!)).toBe(false);
    });

    it("round-trips a saved count", () => {
      const save = { ...currentSaves.rich(), daily: { shuji: { day: 3, graded: 2 } } };
      expect(load(save).progress.daily).toEqual({ shuji: { day: 3, graded: 2 } });
    });

    it("drops unknown games and invalid entries without resetting the save", () => {
      const bad = [
        { chess: { day: 3, graded: 1 }, shuji: { day: "x", graded: 1 } },
        { shuji: { day: 3, graded: -1 } },
        { shuji: { day: 3.5, graded: 1 } },
        { shuji: { day: 3, graded: 1.5 } },
        { shuji: null },
      ];
      for (const daily of bad) {
        const { progress, trialReset, reset } = load({ ...currentSaves.rich(), daily });
        expect([trialReset, reset]).toEqual([false, false]);
        expect(progress.daily).toEqual({});
      }
      for (const daily of ["x", 3, null, []]) {
        const { progress, reset } = load({ ...currentSaves.rich(), daily });
        expect(reset).toBe(false);
        expect("daily" in progress).toBe(false);
      }
      expect(load({ ...currentSaves.rich(), daily: { chess: {}, shuji: { day: 4, graded: 0 } } }).progress.daily)
        .toEqual({ shuji: { day: 4, graded: 0 } });
    });

    it("a stale tab with fewer graded commits adopts the stored save and its count", () => {
      const stale = currentSaves.rich();
      const stored = copy(stale);
      openVisit(stored, "土:order", "new", fixtureDay);
      attempt(stored, { score: 100, mode: "model", peeked: false }, fixtureDay);
      commit(stored, fixtureDay, emptySession());
      stored.daily = { shuji: { day: fixtureDay, graded: 2 } };
      const storage = memoryStorage({ [saveKey]: JSON.stringify(stored) });
      expect(saveUnlessBehind(storage, saveKey, stale, fixtureDay)?.daily).toEqual({ shuji: { day: fixtureDay, graded: 2 } });
      expect(JSON.parse(storage.getItem(saveKey)!).daily).toEqual({ shuji: { day: fixtureDay, graded: 2 } });
    });
  });

  it("leaves the furigana, sound and clock keys byte-identical after load and write", () => {
    const others = { "kanji-no-sanpo:furigana": "off", "kanji-no-sanpo:sound": "on", [playtestClockKey]: "3" };
    for (const raw of [JSON.stringify(currentSaves.rich()), '{"version":5}', "{broken"]) {
      const storage = memoryStorage({ ...others, [saveKey]: raw });
      expect(saveUnlessBehind(storage, saveKey, readProgress(storage, saveKey, fixtureDay), fixtureDay)).toBeNull();
      for (const [key, value] of Object.entries(others)) expect(storage.getItem(key)).toBe(value);
    }
  });

  describe("save size", () => {
    const withInks = (ink: () => Ink) => {
      const save = currentSaves.activeTrial();
      const run = save.trial!;
      const writes = run.order.filter((id) => id.startsWith("t10-write-"));
      const responses = { ...run.responses, ...Object.fromEntries(writes.map((id) => [id, { outcome: "correct", answer: "", score: 60, ink: ink(), day: 154 }])) };
      const big = { ...save, trial: { ...run, responses, pending: { ...run.pending, draft: ink() } } };
      const { progress, reset } = load(big);
      expect(reset).toBe(false);
      return new TextEncoder().encode(JSON.stringify(progress)).length;
    };
    // Two written answers plus a draft, each 12 strokes × 60 points (a dense real kanji), stay under 100 KB.
    it("keeps a save with three realistic inks under 100 KB", () => {
      expect(withInks(() => maxInk().slice(0, 12).map((stroke) => stroke.slice(0, 60)))).toBeLessThan(100_000);
    });
    // Three inks at the brush caps (32 × 161 points) are ~92 KB each, so 100 KB is unreachable there.
    it("bounds a save with three max-size inks under 300 KB", () => {
      expect(withInks(maxInk)).toBeLessThan(300_000);
    });
  });
});

describe("validCurrent", () => {
  it("accepts only the current version", () => {
    const save = currentSaves.rich();
    expect(validCurrent(save)).toBe(true);
    for (const version of [6, 7, 9, "8", undefined]) expect(validCurrent({ ...save, version }), String(version)).toBe(false);
    for (const value of [null, [], "x", 6]) expect(validCurrent(value)).toBe(false);
  });
});

describe("saveUnlessBehind", () => {
  it("writes when storage is empty", () => {
    const storage = memoryStorage();
    const progress = currentSaves.activeTrial();
    expect(saveUnlessBehind(storage, saveKey, progress, fixtureDay)).toBeNull();
    expect(readProgress(storage, saveKey, fixtureDay)).toEqual(progress);
  });

  it("writes over an older save and over the same save", () => {
    const stale = currentSaves.garden("planted");
    const progress = copy(stale);
    expect(startRun(progress, fixtureDay)).toBe(true);
    const storage = memoryStorage({ [saveKey]: JSON.stringify(stale) });
    expect(saveUnlessBehind(storage, saveKey, progress, fixtureDay)).toBeNull();
    expect(readProgress(storage, saveKey, fixtureDay)).toEqual(progress);
    progress.trial!.pending.tiles = ["あ"];
    expect(saveUnlessBehind(storage, saveKey, progress, fixtureDay)).toBeNull();
    expect(readProgress(storage, saveKey, fixtureDay).trial!.pending.tiles).toEqual(["あ"]);
  });

  it("keeps a badge earned in another tab and returns the stored save to adopt", () => {
    const stale = currentSaves.activeTrial();
    const stored = copy(stale);
    playRun(stored, fixtureDay);
    expect(stored.badges["collar-10"]).toBeDefined();
    const storage = memoryStorage({ [saveKey]: JSON.stringify(stored) });
    const before = storage.getItem(saveKey);
    const adopted = saveUnlessBehind(storage, saveKey, stale, fixtureDay);
    expect(storage.getItem(saveKey)).toBe(before);
    expect(adopted).toEqual(stored);
  });

  describe("treats an unusable stored save as no save: writes, never adopts, keeps no backup", () => {
    for (const [name, raw] of resetRows()) {
      it(name, () => {
        for (const key of [saveKey, playtestSaveKey]) {
          const storage = memoryStorage({ [key]: raw });
          const progress = currentSaves.rich();
          expect(saveUnlessBehind(storage, key, progress, fixtureDay)).toBeNull();
          expect(JSON.parse(storage.getItem(key)!)).toEqual(progress);
          expect(JSON.parse(storage.getItem(key)!).version).toBe(saveVersion);
          expect(storage.length).toBe(1);
        }
      });
    }
  });

  // Step 16 review N1: a save written by newer code is never overwritten by this tab.
  describe("a stored save from a newer version", () => {
    for (const [name, raw] of [
      ["version 9", JSON.stringify({ ...currentSaves.rich(), version: 9, garden: { future: true } })],
      ["version 9 with nothing else", '{"version":9}'],
      ["version 9 with one key", '{"version":9,"x":1}'],
      ["version 99", '{"version":99,"x":1}'],
    ] as const) {
      it(`refuses to write over ${name} and leaves it in place`, () => {
        const storage = memoryStorage({ [saveKey]: raw });
        expect(() => saveUnlessBehind(storage, saveKey, currentSaves.rich(), fixtureDay)).toThrow(NewerSaveError);
        expect(storage.getItem(saveKey)).toBe(raw);
        expect(storage.length).toBe(1);
      });
    }

    it("refuses under the playtest key too", () => {
      const storage = memoryStorage({ [playtestSaveKey]: '{"version":9}' });
      expect(() => saveUnlessBehind(storage, playtestSaveKey, currentSaves.rich(), fixtureDay)).toThrow(NewerSaveError);
      expect(storage.getItem(playtestSaveKey)).toBe('{"version":9}');
    });

    it("refuseNewerSave lets this version, older versions, unreadable strings and an empty key through", () => {
      for (const raw of [null, '{"version":8}', '{"version":7}', '{"version":6}', '{"version":5}', "{broken", '"just a string"', '{"version":"9"}']) {
        const storage = memoryStorage(raw === null ? {} : { [saveKey]: raw });
        expect(() => refuseNewerSave(storage, saveKey), String(raw)).not.toThrow();
      }
      expect(saveVersion).toBe(8);
    });
  });

  it("throws when the write fails, so the caller can show the save error", () => {
    const storage = memoryStorage({}, { failWrites: true });
    expect(() => saveUnlessBehind(storage, saveKey, currentSaves.rich(), fixtureDay)).toThrow();
  });
});

describe("storedAhead", () => {
  it("is null when the key is absent", () => {
    expect(storedAhead(memoryStorage(), saveKey, currentSaves.rich(), fixtureDay)).toBeNull();
  });

  it("is null for every unusable stored save", () => {
    for (const [name, raw] of resetRows()) {
      expect(storedAhead(memoryStorage({ [saveKey]: raw }), saveKey, currentSaves.fresh(), fixtureDay), name).toBeNull();
    }
  });

  it("is null for a save from newer code, and never throws", () => {
    for (const raw of ['{"version":9}', '{"version":9,"x":1}', JSON.stringify({ ...currentSaves.rich(), version: 99 })]) {
      expect(storedAhead(memoryStorage({ [saveKey]: raw }), saveKey, currentSaves.fresh(), fixtureDay)).toBeNull();
    }
  });

  it("returns the stored save when it is ahead, and null when it is not", () => {
    const stale = currentSaves.rich();
    const stored = copy(stale);
    expect(buy(stored, "flower")).toBe(true);
    const storage = memoryStorage({ [saveKey]: JSON.stringify(stored) });
    expect(storedAhead(storage, saveKey, stale, fixtureDay)).toEqual({ progress: stored, trialReset: false, reset: false });
    expect(storedAhead(storage, saveKey, stored, fixtureDay)).toBeNull();
  });
});

// AC7: every isBehind rule, with the second tab's state made by a real action on a copy of the first.
describe("isBehind between two tabs of one current save", () => {
  const cases: [string, () => Progress, (p: Progress) => void][] = [
    ["a grant", currentSaves.rich, (p) => { expect(grant(p, "quest:paint", fixtureDay)).not.toBeNull(); }],
    ["a tool, with its grant", () => currentSaves.garden("delivered"), (p) => { grant(p, "quest:first-harvest", fixtureDay); }],
    ["a memory, with the day's pick", currentSaves.rich, (p) => {
      const toy = pickGrab(p, fixtureDay);
      expect(toy !== null && useToy(p, toy, fixtureDay)).toBe(true);
    }],
    ["more どんぐり earned", currentSaves.rich, (p) => { expect(earn(p, { bonus: true }, fixtureDay)).toBeGreaterThan(0); }],
    ["more どんぐり spent", currentSaves.rich, (p) => { expect(buy(p, "flower")).toBe(true); }],
    ["worms bought at the tackle shop", currentSaves.rich, (p) => { expect(buy(p, "worms", "tackle")).toBe(true); }],
    ["a river gift, with its grant", currentSaves.rich, (p) => { expect(grant(p, "quest:river-tier1", fixtureDay)).not.toBeNull(); }],
    ["a graded card", currentSaves.rich, (p) => {
      openVisit(p, "土:order", "new", fixtureDay);
      attempt(p, { score: 10, mode: "model", peeked: false }, fixtureDay);
      expect(commit(p, fixtureDay, emptySession())).not.toBeNull();
    }],
    ["a seed sown", currentSaves.rich, (p) => {
      expect(act(p, 1, "dig", fixtureDay)).toBe("dug");
      expect(act(p, 1, "sow", fixtureDay, "flower")).toBe("sown");
    }],
    ["a badge and chapter 9", currentSaves.activeTrial, (p) => playRun(p, fixtureDay)],
    ["a finished, failed run", () => currentSaves.garden("planted"), (p) => {
      expect(startRun(p, fixtureDay)).toBe(true);
      playRun(p, fixtureDay, false);
    }],
    ["an active trial run", () => currentSaves.garden("planted"), (p) => { expect(startRun(p, fixtureDay)).toBe(true); }],
    ["more answers in the same run", currentSaves.activeTrial, (p) => {
      const item = currentItem(p)!;
      expect(answerItem(p, item.id, good(item), fixtureDay)).toBe("advanced");
    }],
  ];
  for (const [name, base, action] of cases) {
    it(`a stale tab is behind the other tab's ${name}; that tab is not behind it`, () => {
      const stale = base();
      const ahead = copy(stale);
      action(ahead);
      expect(isBehind(stale, ahead)).toBe(true);
      expect(isBehind(ahead, stale)).toBe(false);
      expect(isBehind(copy(ahead), ahead)).toBe(false);
    });
  }

  it("a stale tab that harvests nothing is behind one that harvested", () => {
    const stale = currentSaves.garden("delivered");
    const ahead = copy(stale);
    let day = 192;
    while (ahead.garden.plots[0].growth < 4) {
      growOnVisit(ahead, day);
      act(ahead, 8, "water", day);
      day++;
    }
    expect(act(ahead, 8, "harvest", day)).toBe("harvested");
    expect(isBehind(stale, ahead)).toBe(true);
    expect(isBehind(ahead, stale)).toBe(false);
  });
});

describe("isBehind field rules", () => {
  const base = (): Progress => currentSaves.activeTrial();
  const rich = (): Progress => currentSaves.rich();

  it("is true when the stored save opened a later chapter", () => {
    const stored = base();
    stored.chapter = "9";
    expect(isBehind(base(), stored)).toBe(true);
  });

  it("compares chapters by gradeIndex: equal is not behind, nor is a tab further along", () => {
    const stored = base();
    expect(isBehind(base(), copy(stored))).toBe(false);
    const nine = base();
    nine.chapter = "9";
    stored.chapter = "9";
    expect(isBehind(nine, stored)).toBe(false);
    expect(isBehind(nine, base())).toBe(false);
  });

  it("ignores pup and start: they are not progress", () => {
    const stored = base();
    stored.pup = { name: "ハナ", reading: null };
    stored.start = "10";
    expect(isBehind(base(), stored)).toBe(false);
    expect(isBehind(stored, base())).toBe(false);
    expect(storedAhead(memoryStorage({ [saveKey]: JSON.stringify(stored) }), saveKey, base(), fixtureDay)).toBeNull();
  });

  it("is true when the stored save holds a tool, a decoration or more memories this tab lacks", () => {
    const stored = rich();
    const tool = rich();
    tool.inventory.tools = [];
    expect(isBehind(tool, stored)).toBe(true);
    const decoration = rich();
    decoration.inventory.decorations = [];
    expect(isBehind(decoration, stored)).toBe(true);
    const memories = rich();
    memories.memories = [];
    expect(isBehind(memories, stored)).toBe(true);
  });

  it("is true when the stored save sowed or harvested more", () => {
    const stored = rich();
    stored.garden.sown += 1;
    expect(isBehind(rich(), stored)).toBe(true);
    const harvested = rich();
    harvested.garden.harvested += 1;
    expect(isBehind(rich(), harvested)).toBe(true);
  });

  it("checks srs.done, sown and harvested before the trial rules", () => {
    const next = rich();
    next.trials["trial-k10-town"] = { runs: 9, lastFinishedOn: 1, passedOn: null, last: null, variantsSeen: {}, lastRun: null };
    const stored = rich();
    stored.srs.done += 1;
    expect(isBehind(next, stored)).toBe(true);
    const sown = rich();
    sown.garden.sown += 1;
    expect(isBehind(next, sown)).toBe(true);
  });

  it("is true when storage has an active trial run and this tab has none (review B1)", () => {
    const next = base();
    next.trial = null;
    expect(isBehind(next, base())).toBe(true);
  });

  it("is true when storage has an active trial run and this tab is in a practice run", () => {
    const next = base();
    next.trial = { ...next.trial!, kind: "practice", run: 0, responses: {} };
    expect(isBehind(next, base())).toBe(true);
  });

  it("is false when this tab has an active trial run and storage has none at the same finished count", () => {
    const stored = base();
    stored.trial = null;
    expect(isBehind(base(), stored)).toBe(false);
  });

  it("is false when the active runs differ (a new run in this tab)", () => {
    const next = base();
    next.trial!.run = 2;
    next.trials["trial-k10-town"] = { runs: 1, lastFinishedOn: 1, passedOn: null, last: null, variantsSeen: {}, lastRun: null };
    const stored = base();
    const item = currentItem(stored)!;
    answerItem(stored, item.id, good(item), fixtureDay);
    expect(isBehind(next, stored)).toBe(false);
  });

  it("is true when the stored save finished more trial runs", () => {
    const stored = base();
    playRun(stored, fixtureDay, false);
    expect(isBehind(base(), stored)).toBe(true);
  });

  it("saveUnlessBehind returns the stored save for a stale tab missing a grant", () => {
    const stored = rich();
    const storage = memoryStorage({ [saveKey]: JSON.stringify(stored) });
    const before = storage.getItem(saveKey);
    const stale = rich();
    stale.grants = {};
    expect(saveUnlessBehind(storage, saveKey, stale, fixtureDay)).toEqual(stored);
    expect(storage.getItem(saveKey)).toBe(before);
  });
});

// River-fishing 03 (C5): fishing.casts is the record of worms used and fishing.seen only grows; rods and the gift
// decorations are rule 5a. Cast does not exist until step 04, so the casts and seen fields are set as the other field rules do.
describe("isBehind fishing rules (river-fishing 03)", () => {
  /** A delivered garden with a bamboo rod and 8 worms, bought at the tackle shop (the どんぐり come from rank grants). */
  const angler = (): Progress => {
    const p = currentSaves.garden("delivered");
    for (const kanji of ["雨", "土"] as const) {
      for (const tier of ["D", "C", "B", "A", "S"] as const) expect(grant(p, `rank:shuji:${kanji}:${tier}`, fixtureDay)).not.toBeNull();
    }
    expect(buy(p, "rod-bamboo", "tackle")).toBe(true);
    expect(buy(p, "worms", "tackle")).toBe(true);
    return p;
  };
  const withCasts = (n: number): Progress => {
    const p = angler();
    p.fishing.casts = n;
    return p;
  };

  it("a stored save with more casts is ahead; equal casts or fewer are not", () => {
    expect(isBehind(withCasts(2), withCasts(3))).toBe(true);
    expect(isBehind(withCasts(3), withCasts(3))).toBe(false);
    expect(isBehind(withCasts(3), withCasts(2))).toBe(false);
  });

  it("a stored creature this tab has not seen is ahead; an extra one in this tab is not", () => {
    const stored = angler();
    stored.fishing.seen.kame = fixtureDay;
    expect(isBehind(angler(), stored)).toBe(true);
    const next = copy(stored);
    next.fishing.seen.tonbo = fixtureDay;
    expect(isBehind(next, stored)).toBe(false);
    const sameDayLater = copy(stored);
    sameDayLater.fishing.seen.kame = fixtureDay + 1;
    expect(isBehind(sameDayLater, stored)).toBe(false);
  });

  it("worm counts, spot, last and dry are not progress, in either direction", () => {
    const next = angler();
    const stored = copy(next);
    expect(takeBait(stored)).toBe(true);
    stored.fishing.spot = "tree";
    stored.fishing.last = { fish: "funa", size: 1, fresh: false, shadow: true, wait: 2100 };
    stored.fishing.dry = { tree: 2, stone: 1 };
    expect(isBehind(next, stored)).toBe(false);
    expect(isBehind(stored, next)).toBe(false);
    expect(storedAhead(memoryStorage({ [saveKey]: JSON.stringify(stored) }), saveKey, next, fixtureDay)).toBeNull();
  });

  it("rule 5a covers the rods and the gift decorations", () => {
    const stored = angler();
    const noRod = copy(stored);
    noRod.inventory.tools = noRod.inventory.tools.filter((id) => id !== "rod-bamboo");
    expect(isBehind(noRod, stored)).toBe(true);
    const gifted = copy(stored);
    expect(grant(gifted, "quest:river-tier1", fixtureDay)).not.toBeNull();
    const noGift = copy(gifted);
    noGift.inventory.decorations = noGift.inventory.decorations.filter((id) => id !== "koinobori");
    expect(isBehind(noGift, gifted)).toBe(true);
  });

  it("buying worms in the stored tab raises spent, so the other tab is behind", () => {
    const stale = angler();
    const stored = copy(stale);
    expect(buy(stored, "worms", "tackle")).toBe(true);
    expect(isBehind(stale, stored)).toBe(true);
  });

  it("a stale tab that missed another tab's cast adopts the stored save instead of writing (AC11)", () => {
    const stored = withCasts(3);
    const storage = memoryStorage({ [saveKey]: JSON.stringify(stored) });
    const before = storage.getItem(saveKey);
    expect(saveUnlessBehind(storage, saveKey, withCasts(2), fixtureDay)).toEqual(stored);
    expect(storage.getItem(saveKey)).toBe(before);
    expect(storedAhead(storage, saveKey, withCasts(2), fixtureDay)?.progress).toEqual(stored);
  });

  it("no adoption drops this tab's own casts: with more casts, saveUnlessBehind writes", () => {
    const storage = memoryStorage({ [saveKey]: JSON.stringify(withCasts(2)) });
    const next = withCasts(3);
    expect(saveUnlessBehind(storage, saveKey, next, fixtureDay)).toBeNull();
    expect(JSON.parse(storage.getItem(saveKey)!).fishing.casts).toBe(3);
  });
});

describe("isBehind with an errand practice run (step 10 review N1)", () => {
  const errandDay = 155;
  /** A finished, not-passed run with an open reading errand on 雨 and 土 (two practice items). */
  const open = (): Progress => {
    const p = currentSaves.garden("planted");
    expect(startRun(p, errandDay - 1)).toBe(true);
    playRun(p, errandDay - 1, false);
    p.errand = {
      kanji: "雨", task: "read", items: ["p10-read-ame-01", "p10-read-tsuchi-01"] as ItemId[], line: "x",
      createdOn: 154, done: false, brushLink: false,
    };
    return p;
  };
  const practicing = (answers = 0): Progress => {
    const p = open();
    expect(startErrand(p, errandDay)).toBe(true);
    for (let i = 0; i < answers; i++) {
      const item = currentItem(p)!;
      if (item.task !== "read") throw new Error("reading items only");
      answerItem(p, item.id, item.accepted[0], errandDay);
    }
    return p;
  };

  it("is true when storage has a practice run and this tab has the errand unstarted", () => {
    expect(isBehind(open(), practicing())).toBe(true);
  });

  it("is true when the same practice run has more answers in storage", () => {
    expect(isBehind(practicing(0), practicing(1))).toBe(true);
  });

  it("is true when storage finished the errand and this tab has it open or in practice", () => {
    const done = practicing(2);
    expect(done.errand!.done).toBe(true);
    expect(done.trial).toBeNull();
    expect(isBehind(open(), done)).toBe(true);
    expect(isBehind(practicing(1), done)).toBe(true);
  });

  it("is true when this tab left the errand without the practice answers storage holds", () => {
    const stale = open();
    expect(startRun(stale, errandDay + 1)).toBe(true);
    expect(isBehind(stale, practicing(1))).toBe(true);
    expect(isBehind(stale, practicing(2))).toBe(true);
  });

  it("is false when this tab is further along in the same errand", () => {
    expect(isBehind(practicing(), open())).toBe(false);
    expect(isBehind(practicing(1), practicing(0))).toBe(false);
    expect(isBehind(practicing(1), practicing(1))).toBe(false);
    expect(isBehind(practicing(2), practicing(1))).toBe(false);
    expect(isBehind(practicing(2), open())).toBe(false);
  });

  it("is false when this tab started the next run after its own practice", () => {
    const mine = practicing(1);
    expect(startRun(mine, errandDay + 1)).toBe(true);
    expect(isBehind(mine, practicing(1))).toBe(false);
    const finished = practicing(2);
    expect(startRun(finished, errandDay + 1)).toBe(true);
    expect(isBehind(finished, practicing(2))).toBe(false);
  });

  it("is false when this tab started the next run over an unanswered practice run", () => {
    const mine = practicing(0);
    expect(startRun(mine, errandDay + 1)).toBe(true);
    expect(isBehind(mine, practicing(0))).toBe(false);
  });
});

describe("promoteGarden", () => {
  const planted = (on: number): Progress => {
    const p = newProgress(on);
    p.garden = openingGarden("planted", "flower", on);
    p.place = "trial";
    return p;
  };

  it("waits on the planting day", () => {
    const p = planted(fixtureDay);
    const before = structuredClone(p);
    expect(promoteGarden(p, fixtureDay)).toBe(false);
    expect(p).toEqual(before);
  });

  it("shows the sprout on a later day: opening sprout, place garden, the plant at め", () => {
    const p = planted(fixtureDay);
    expect(promoteGarden(p, fixtureDay + 1)).toBe(true);
    expect(p.garden.opening).toBe("sprout");
    expect(p.place).toBe("garden");
    expect(p.garden.plots[0]).toMatchObject({ stage: "growing", growth: 1, grewOn: fixtureDay + 1 });
    expect(promoteGarden(p, fixtureDay + 2)).toBe(false);
  });

  it("leaves every other opening alone", () => {
    for (const opening of openings.filter((o) => o !== "planted")) {
      const p = currentSaves.garden(opening);
      expect(promoteGarden(p, fixtureDay + 5), opening).toBe(false);
    }
  });
});

describe("reloading on a rain day (step 17 rain rule)", () => {
  it("leaves the stored save byte-identical", () => {
    const p = newProgress(70);
    p.street.metMugi = true;
    p.garden = { ...openingGarden("sprout", "flower", 70), plots: [
      ...openingGarden("sprout", "flower", 70).plots,
      { cell: 3, stage: "growing", seed: "komatsuna", plantedOn: 70, wateredOn: 70, grewOn: 71, growth: 1 },
    ] };
    p.evidence.plant = { variant: "mugi-plant-01", day: 70, hinted: false, retried: false };
    const stored = JSON.stringify(p);
    const loaded = readSave(memoryStorage({ [saveKey]: stored }), saveKey, 72).progress;
    expect(promoteGarden(loaded, 72)).toBe(false);
    expect(JSON.stringify(loaded)).toBe(stored);
  });
});

describe("growOnVisit (step 18)", () => {
  const D = 300;
  const plot = (cell: number, growth: 0 | 1 | 2 | 3 | 4, wateredOn: number | null, grewOn: number) =>
    ({ cell, stage: "growing", seed: "komatsuna", plantedOn: D - 9, wateredOn, grewOn, growth }) as const;
  const delivered = (...plots: ReturnType<typeof plot>[]): Progress => {
    const p = newProgress(D);
    p.garden = { opening: "delivered", openingSeed: "flower", openingCell: 8, plantedOn: D - 5, plots, sown: 1, harvested: 0 };
    return p;
  };

  it("grows a plot watered yesterday and reports which cells grew", () => {
    const p = delivered(plot(2, 1, D - 1, D - 1), plot(5, 2, D - 3, D - 2), plot(6, 4, D - 1, D - 3));
    expect(growOnVisit(p, D)).toEqual({ changed: true, promoted: false, cells: [2] });
    expect(p.garden.plots.map((x) => x.growth)).toEqual([2, 2, 4]);
  });

  it("changes nothing the second time on the same day", () => {
    const p = delivered(plot(2, 1, D - 1, D - 1));
    growOnVisit(p, D);
    const after = structuredClone(p);
    expect(growOnVisit(p, D)).toEqual({ changed: false, promoted: false, cells: [] });
    expect(p).toEqual(after);
  });

  it("lets a plot left for 30 days grow one stage only", () => {
    const p = delivered(plot(2, 1, D - 30, D - 31));
    expect(growOnVisit(p, D).cells).toEqual([2]);
    expect(p.garden.plots[0].growth).toBe(2);
    expect(growOnVisit(p, D + 1).cells).toEqual([]);
  });

  it("promotes the opening to sprout and counts its め as growth", () => {
    const p = newProgress(D);
    p.garden = openingGarden("planted", "flower", D - 1);
    expect(growOnVisit(p, D)).toEqual({ changed: true, promoted: true, cells: [8] });
    expect(p.garden.opening).toBe("sprout");
    expect(p.garden.plots[0].growth).toBe(1);
  });

  it("saves once and a reload keeps the stage and grows nothing more", () => {
    const p = delivered(plot(2, 1, D - 1, D - 1));
    const storage = memoryStorage();
    expect(growOnVisit(p, D).changed).toBe(true);
    expect(saveUnlessBehind(storage, saveKey, p, D)).toBeNull();
    const reloaded = readSave(storage, saveKey, D).progress;
    expect(reloaded.garden.plots[0].growth).toBe(2);
    expect(growOnVisit(reloaded, D)).toEqual({ changed: false, promoted: false, cells: [] });
  });

  it("a stale tab that has not harvested adopts a stored save with more harvests", () => {
    const stored = delivered();
    stored.garden = { ...stored.garden, harvested: 1 };
    expect(isBehind(delivered(), stored)).toBe(true);
  });
});

// AC4 (part): progress.ts reads one save version; the scan across the other modules is step 02's.
describe("progress.ts source", () => {
  it("contains no reader for an older save version and no backup slots", () => {
    for (const word of ["upgradeTo", "Legacy", "readGarden", "normalize(", "stripLegacyKeys", "backupUnreadableSave", "unreadable"]) {
      expect(progressSource, word).not.toContain(word);
    }
  });
});

describe("stored seeded plots (natural-play AC7, R8)", () => {
  it("load without a reset, the seeded plot covered and nothing else changed", () => {
    const stored = currentSaves.storedSeeded();
    const plot = (p: Progress, cell: number) => p.garden.plots.find((entry) => entry.cell === cell)!;
    expect(plot(stored, 2).stage as string).toBe("seeded");
    expect(plot(stored, 0).stage).toBe("hole");
    expect(plot(stored, 1).stage).toBe("covered");
    const loaded = load(stored);
    expect(loaded.reset).toBe(false);
    expect(loaded.progress.version).toBe(8);
    expect(plot(loaded.progress, 2)).toEqual({ ...plot(stored, 2), stage: "covered" });
    expect(loaded.progress.garden).toEqual({
      ...stored.garden,
      plots: stored.garden.plots.map((entry) => (entry.cell === 2 ? { ...entry, stage: "covered" } : entry)),
    });
    expect(loaded.progress.garden.sown).toBe(stored.garden.sown);
  });
});

describe("guide (natural-play C1, D5)", () => {
  const withGuide = (guide: unknown): Record<string, unknown> => ({ ...currentSaves.rich(), guide });

  it("is absent from a new save, and a save without it loads without it", () => {
    expect("guide" in newProgress(fixtureDay)).toBe(false);
    const loaded = load(currentSaves.rich());
    expect(loaded.reset).toBe(false);
    expect("guide" in loaded.progress).toBe(false);
    expect(saveVersion).toBe(8);
  });

  it("round-trips a valid guide unchanged", () => {
    const guide: Guide = { shujiIntro: true, notebookIntro: true, notebookSeen: ["mugi", "brush@60"] };
    const loaded = load(withGuide(guide));
    expect(loaded.reset).toBe(false);
    expect(loaded.progress.guide).toEqual(guide);
  });

  const seen = (n: number): string[] => Array.from({ length: n }, (_, i) => `k${i}`);
  const invalid: [string, unknown, Guide | undefined][] = [
    ["a string", "x", undefined],
    ["null", null, undefined],
    ["an array", [], undefined],
    ["flags that are not true", { shujiIntro: false, notebookIntro: 1 }, undefined],
    ["a seen list with a number", { shujiIntro: true, notebookSeen: [1, "a"] }, { shujiIntro: true }],
    ["a seen list over the cap", { notebookIntro: true, notebookSeen: seen(guideSeenCap + 1) }, { notebookIntro: true }],
    ["a seen list that is not an array", { notebookSeen: "a" }, undefined],
    ["an unknown key", { shujiIntro: true, extra: 3 }, { shujiIntro: true }],
    ["a seen list at the cap", { notebookSeen: seen(guideSeenCap) }, { notebookSeen: seen(guideSeenCap) }],
  ];
  for (const [name, guide, kept] of invalid) {
    it(`loads a save whose guide is ${name} without a reset, keeping only the valid parts`, () => {
      expect(sanitizeGuide(guide)).toEqual(kept);
      const loaded = load(withGuide(guide));
      expect(loaded.reset).toBe(false);
      if (kept === undefined) expect("guide" in loaded.progress).toBe(false);
      else expect(loaded.progress.guide).toEqual(kept);
    });
  }

  it("is capped at 64 seen keys", () => {
    expect(guideSeenCap).toBe(64);
  });

  it("sanitizeGuide never throws", () => {
    for (const value of [undefined, 0, true, () => 1, Object.create(null), { notebookSeen: [null] }, { notebookSeen: { length: 1 } }]) {
      expect(() => sanitizeGuide(value)).not.toThrow();
    }
  });

  describe("is not progress (R19): isBehind ignores it", () => {
    const pairs: [string, Guide | undefined, Guide | undefined][] = [
      ["set on one side only", { shujiIntro: true, notebookIntro: true, notebookSeen: ["a"] }, undefined],
      ["different seen lists", { notebookSeen: ["a", "b"] }, { notebookSeen: ["c"] }],
      ["different flags", { shujiIntro: true }, { notebookIntro: true }],
    ];
    for (const [name, a, b] of pairs) {
      it(`with guides ${name}`, () => {
        const one = currentSaves.rich();
        const two = copy(one);
        if (a) one.guide = a;
        if (b) two.guide = b;
        expect(isBehind(one, two)).toBe(false);
        expect(isBehind(two, one)).toBe(false);
      });
    }

    it("saveUnlessBehind writes over a stored save that differs only in its guide", () => {
      const stored = currentSaves.rich();
      stored.guide = { shujiIntro: true, notebookIntro: true, notebookSeen: ["a"] };
      const storage = memoryStorage({ [saveKey]: JSON.stringify(stored) });
      const next = currentSaves.rich();
      next.guide = { notebookSeen: ["b"] };
      expect(saveUnlessBehind(storage, saveKey, next, fixtureDay)).toBeNull();
      expect(JSON.parse(storage.getItem(saveKey)!).guide).toEqual({ notebookSeen: ["b"] });
      expect(storedAhead(storage, saveKey, currentSaves.rich(), fixtureDay)).toBeNull();
    });
  });

  describe("setGuideFlag", () => {
    it("creates the guide, sets the flag once and reports the change", () => {
      const p = newProgress(fixtureDay);
      expect(setGuideFlag(p, "shujiIntro")).toBe(true);
      expect(p.guide).toEqual({ shujiIntro: true });
      expect(setGuideFlag(p, "shujiIntro")).toBe(false);
      expect(p.guide).toEqual({ shujiIntro: true });
    });

    it("keeps the other fields", () => {
      const p = newProgress(fixtureDay);
      p.guide = { shujiIntro: true, notebookSeen: ["a"] };
      expect(setGuideFlag(p, "notebookIntro")).toBe(true);
      expect(p.guide).toEqual({ shujiIntro: true, notebookIntro: true, notebookSeen: ["a"] });
    });
  });

  describe("markNotebookSeen", () => {
    it("stores the keys once each, in order, and reports the change", () => {
      const p = newProgress(fixtureDay);
      expect(markNotebookSeen(p, ["a", "b", "a"])).toBe(true);
      expect(p.guide).toEqual({ notebookSeen: ["a", "b"] });
      expect(markNotebookSeen(p, ["a", "b"])).toBe(false);
      expect(markNotebookSeen(p, ["a", "a", "b"])).toBe(false);
      expect(p.guide).toEqual({ notebookSeen: ["a", "b"] });
    });

    it("writes nothing for no keys on an absent guide", () => {
      const p = newProgress(fixtureDay);
      expect(markNotebookSeen(p, [])).toBe(false);
      expect("guide" in p).toBe(false);
      p.guide = { shujiIntro: true };
      expect(markNotebookSeen(p, [])).toBe(false);
      expect(p.guide).toEqual({ shujiIntro: true });
    });

    it("keeps the last 64 of more keys", () => {
      const p = newProgress(fixtureDay);
      const keys = Array.from({ length: 70 }, (_, i) => `k${i}`);
      expect(markNotebookSeen(p, keys)).toBe(true);
      expect(p.guide?.notebookSeen).toEqual(keys.slice(6));
    });

    it("replaces the list, dropping keys no longer given, and keeps the flags", () => {
      const p = newProgress(fixtureDay);
      p.guide = { notebookIntro: true, notebookSeen: ["a", "b"] };
      expect(markNotebookSeen(p, ["b", "c"])).toBe(true);
      expect(p.guide).toEqual({ notebookIntro: true, notebookSeen: ["b", "c"] });
      expect(markNotebookSeen(p, [])).toBe(true);
      expect(p.guide).toEqual({ notebookIntro: true, notebookSeen: [] });
    });
  });
});
