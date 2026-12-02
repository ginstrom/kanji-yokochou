import { describe, expect, it } from "vitest";
import {
  backupUnreadableSave, isBehind, newProgress, places, playtestSaveKey, readProgress, readSave, saveKey, unreadableSuffix, upgradeToV3,
  saveUnlessBehind, writeProgress,
} from "./progress";
import type { Progress } from "./progress";
import { emptyLearning, migrateLearning } from "./learning";
import { playtestClockKey } from "./clock";
import type { Ink } from "./brush";
import { memoryStorage } from "./test-support/memory-storage";
import { answerItem, currentItem, startErrand, startRun } from "./trial";
import type { ItemId } from "./curriculum-items";
import { fixtureDay, keptFields, maxInk, olderV2Save, v1Saves, v2Saves, v3Save } from "./test-support/fixtures/saves";

describe("backupUnreadableSave", () => {
  it("uses the :unreadable suffix", () => {
    expect(unreadableSuffix).toBe(":unreadable");
  });

  it("copies the raw string to the backup key", () => {
    const storage = memoryStorage({ [saveKey]: "{oops" });
    backupUnreadableSave(storage, saveKey);
    expect(storage.getItem(saveKey + unreadableSuffix)).toBe("{oops");
    expect(storage.getItem(saveKey)).toBe("{oops");
  });

  it("does not overwrite an existing backup", () => {
    const storage = memoryStorage({ [saveKey]: "first" });
    backupUnreadableSave(storage, saveKey);
    storage.setItem(saveKey, "second");
    backupUnreadableSave(storage, saveKey);
    expect(storage.getItem(saveKey + unreadableSuffix)).toBe("first");
  });

  it("does nothing when the key is absent", () => {
    const storage = memoryStorage();
    backupUnreadableSave(storage, saveKey);
    expect(storage.getItem(saveKey + unreadableSuffix)).toBeNull();
  });

  it("does not throw when writes fail", () => {
    const storage = memoryStorage({ [saveKey]: "x" }, { failWrites: true });
    expect(() => backupUnreadableSave(storage, saveKey)).not.toThrow();
  });

  it("does not throw when reads fail", () => {
    const storage = memoryStorage();
    storage.getItem = () => { throw new Error("blocked"); };
    expect(() => backupUnreadableSave(storage, saveKey)).not.toThrow();
  });

  it("works for the playtest key", () => {
    const storage = memoryStorage({ [playtestSaveKey]: "bad" });
    backupUnreadableSave(storage, playtestSaveKey);
    expect(storage.getItem(playtestSaveKey + unreadableSuffix)).toBe("bad");
  });
});

describe("save v3", () => {
  const load = (save: unknown, key = saveKey, day = fixtureDay) =>
    readSave(memoryStorage({ [key]: JSON.stringify(save) }), key, day);

  it("adds the trial place", () => {
    expect(places).toContain("trial");
  });

  it("starts new saves at v3 with empty trial fields", () => {
    expect(newProgress()).toMatchObject({
      version: 3, studyGrade: 10, learning: emptyLearning(), trial: null, trials: {}, badges: {}, errand: null,
    });
  });

  it("returns a new save when the key is absent", () => {
    expect(readSave(memoryStorage(), saveKey, fixtureDay)).toEqual({ progress: newProgress(), trialReset: false });
  });

  describe("v1", () => {
    for (const [stage, save] of Object.entries(v1Saves)) {
      // The v1 opening demo ended at planting; the existing v1 builder rejects later stages, and still does.
      if (stage === "sprout" || stage === "delivered") {
        it(`still rejects stage ${stage}, which the v1 demo could not reach`, () => {
          expect(() => load(save)).toThrow("Unrecognized garden save");
        });
        continue;
      }
      it(`loads stage ${stage} as v3`, () => {
        const { progress } = load(save);
        expect(progress.version).toBe(3);
        expect(progress.garden.stage).toBe(stage);
        if (progress.garden.stage === "planted") expect(progress.garden.plantedOn).toBe(fixtureDay - 1);
        expect(progress.introSeen).toBe(true);
        expect(progress.street.metMugi).toBe(stage !== "choose");
        expect(progress).toMatchObject({ studyGrade: 10, learning: emptyLearning(), trial: null, trials: {}, badges: {}, errand: null });
      });
    }
  });

  describe("v2", () => {
    for (const [name, save] of Object.entries(v2Saves)) {
      it(`upgrades ${name} keeping every v2 field`, () => {
        const { progress, trialReset } = load(save);
        expect(trialReset).toBe(false);
        expect(progress.version).toBe(3);
        for (const field of keptFields) expect(progress[field], field).toEqual(save[field]);
        expect(progress).toMatchObject({ studyGrade: 10, trial: null, trials: {}, badges: {}, errand: null });
        expect(progress.learning).toEqual(migrateLearning(save as never));
      });
    }

    it("loads an older v2 save missing optional fields with defaults", () => {
      const save = olderV2Save();
      for (const field of ["street", "chapter", "homeDoor", "introSeen", "mapOpen"]) expect(save).not.toHaveProperty(field);
      const { progress, trialReset } = load(save);
      expect(trialReset).toBe(false);
      expect(progress).toMatchObject({
        version: 3, chapter: 10, homeDoor: null, introSeen: true, mapOpen: true, painterPreview: false,
        street: { metMugi: true, greetingLine: null, discoveries: [] },
        garden: save.garden, evidence: save.evidence, reviews: save.reviews,
        studyGrade: 10, trial: null, trials: {}, badges: {}, errand: null,
      });
    });

    it("seeds learning from scene evidence and brush ranks", () => {
      const { learning } = load(v2Saves.delivered).progress;
      expect(learning.skills["雨:read"]).toMatchObject({ exposures: 3, firstSeen: 151, lastSeen: 152 });
      expect(learning.skills["雨:order"]?.hinted).toBe(3);
      expect(learning.items).toEqual({});
    });

    it("keeps chapter 9 without granting a badge (A4)", () => {
      const { progress } = load(v2Saves.chapter9);
      expect(progress.chapter).toBe(9);
      expect(progress.badges).toEqual({});
    });

    it("upgradeToV3 adds the v3 defaults without changing its input", () => {
      const input = structuredClone(v2Saves.delivered) as unknown as Parameters<typeof upgradeToV3>[0];
      const copy = structuredClone(input);
      const upgraded = upgradeToV3(input);
      expect(input).toEqual(copy);
      expect(upgraded).toEqual({
        ...copy, version: 3, studyGrade: 10, learning: migrateLearning(copy), trial: null, trials: {}, badges: {}, errand: null,
      });
    });
  });

  describe("v3", () => {
    it("loads the full fixture unchanged", () => {
      const save = v3Save();
      expect(load(save)).toEqual({ progress: save, trialReset: false });
    });

    it("round-trips through writeProgress and readSave", () => {
      const storage = memoryStorage();
      const progress = load(v3Save()).progress;
      writeProgress(storage, saveKey, progress);
      expect(readSave(storage, saveKey, fixtureDay)).toEqual({ progress, trialReset: false });
      expect(readProgress(storage, saveKey, fixtureDay)).toEqual(progress);
    });

    it("round-trips a v2 save after upgrading, under the playtest key too", () => {
      for (const key of [saveKey, playtestSaveKey]) {
        const storage = memoryStorage({ [key]: JSON.stringify(v2Saves.delivered) });
        const first = readProgress(storage, key, fixtureDay);
        writeProgress(storage, key, first);
        expect(JSON.parse(storage.getItem(key)!).version).toBe(3);
        expect(readProgress(storage, key, fixtureDay)).toEqual(first);
      }
    });

    it("accepts a save on the trial place with no run (map fallback)", () => {
      expect(load({ ...v3Save(), trial: null }).progress.place).toBe("trial");
    });

    it("does not write to storage", () => {
      const storage = memoryStorage({ [saveKey]: JSON.stringify({ ...v3Save(), learning: { skills: {}, items: { "t10-read-gone-01": { day: 1, outcome: "correct", hinted: false } } } }) });
      const before = storage.getItem(saveKey);
      readSave(storage, saveKey, fixtureDay);
      expect(storage.getItem(saveKey)).toBe(before);
      expect(storage.length).toBe(1);
    });

    describe("sanitizing unknown item IDs", () => {
      it("drops unknown learning items", () => {
        const save = v3Save();
        const items = { ...save.learning.items, "t10-read-gone-01": { day: 1, outcome: "correct", hinted: false } };
        const { progress, trialReset } = load({ ...save, learning: { ...save.learning, items } });
        expect(progress.learning.items).toEqual(save.learning.items);
        expect(progress.learning.skills).toEqual(save.learning.skills);
        expect(trialReset).toBe(false);
      });

      it("resets an active run containing an unknown ID", () => {
        const save = v3Save();
        const order = [...save.trial.order.slice(0, 7), "t10-order-gone-01"];
        const { progress, trialReset } = load({ ...save, trial: { ...save.trial, order } });
        expect(progress.trial).toBeNull();
        expect(trialReset).toBe(true);
        expect(progress.trials).toEqual(save.trials);
      });

      it("keeps a finished record whose lastRun has an unknown ID", () => {
        const save = v3Save();
        const record = save.trials["trial-k10-town"];
        const trials = { "trial-k10-town": { ...record, lastRun: { ...record.lastRun, order: [...record.lastRun.order, "t10-read-gone-01"] } } };
        const { progress, trialReset } = load({ ...save, trials });
        expect(progress.trials).toEqual(trials);
        expect(trialReset).toBe(false);
      });

      it("filters unknown errand items and keeps the known ones", () => {
        const save = v3Save();
        const { progress } = load({ ...save, errand: { ...save.errand, items: ["p10-read-gone-01", "p10-read-ame-01"] } });
        expect(progress.errand).toEqual({ ...save.errand, items: ["p10-read-ame-01"] });
      });

      it("drops an errand left with no known items", () => {
        const save = v3Save();
        const { progress, trialReset } = load({ ...save, errand: { ...save.errand, items: ["p10-read-gone-01"] } });
        expect(progress.errand).toBeNull();
        expect(trialReset).toBe(false);
      });
    });

    describe("rejects invalid v3 fields", () => {
      const save = v3Save();
      const cases: [string, unknown][] = [
        ["bad studyGrade", { ...save, studyGrade: 9 }],
        ["missing studyGrade", { ...save, studyGrade: undefined }],
        ["bad badge key", { ...save, badges: { "collar-9": { day: 1, run: 1 } } }],
        ["current out of range", { ...save, trial: { ...save.trial, current: 8 } }],
        ["invalid ink in pending.draft", { ...save, trial: { ...save.trial, pending: { ...save.trial.pending, draft: [[{ x: -1, y: 0 }]] } } }],
        ["pending.tries 3", { ...save, trial: { ...save.trial, pending: { ...save.trial.pending, tries: 3 } } }],
        ["bad learning", { ...save, learning: { skills: {}, items: [] } }],
        ["bad trials", { ...save, trials: { "trial-k10-town": { runs: -1 } } }],
        ["bad errand", { ...save, errand: { ...save.errand, task: "draw" } }],
        ["bad v2-shaped field", { ...save, place: "moon" }],
        ["missing trial", { ...save, trial: undefined }],
        ["unknown version", { ...save, version: 4 }],
      ];
      for (const [name, value] of cases) {
        it(name, () => {
          expect(() => load(value)).toThrow();
        });
      }
    });
  });

  describe("unreadable save", () => {
    it("throws on a corrupt v3 string and the backup keeps the first copy", () => {
      const storage = memoryStorage({ [saveKey]: '{"version":3,' });
      expect(() => readSave(storage, saveKey, fixtureDay)).toThrow();
      backupUnreadableSave(storage, saveKey);
      expect(storage.getItem(saveKey + unreadableSuffix)).toBe('{"version":3,');
      storage.setItem(saveKey, "later");
      backupUnreadableSave(storage, saveKey);
      expect(storage.getItem(saveKey + unreadableSuffix)).toBe('{"version":3,');
    });

    it("throws on a valid-JSON v3 save that fails validation, so main.ts backs it up", () => {
      const raw = JSON.stringify({ ...v3Save(), studyGrade: 9 });
      const storage = memoryStorage({ [playtestSaveKey]: raw });
      expect(() => readSave(storage, playtestSaveKey, fixtureDay)).toThrow();
      backupUnreadableSave(storage, playtestSaveKey);
      expect(storage.getItem(playtestSaveKey + unreadableSuffix)).toBe(raw);
    });
  });

  it("leaves the furigana, sound and clock keys byte-identical after load and write", () => {
    const others = {
      "kanji-no-sanpo:furigana": "off", "kanji-no-sanpo:sound": "off", [playtestClockKey]: "3",
    };
    const storage = memoryStorage({ ...others, [saveKey]: JSON.stringify(v2Saves.delivered) });
    writeProgress(storage, saveKey, readProgress(storage, saveKey, fixtureDay));
    for (const [key, value] of Object.entries(others)) expect(storage.getItem(key)).toBe(value);
  });

  describe("save size", () => {
    const withInks = (ink: () => Ink) => {
      const save = v3Save();
      const responses = {
        ...save.trial.responses,
        "t10-write-ame-01": { outcome: "correct", answer: "", score: 60, ink: ink(), day: 154 },
        "t10-write-tsuchi-01": { outcome: "unclear", answer: "", score: 20, ink: ink(), day: 154 },
      };
      const big = { ...save, trial: { ...save.trial, current: 5, responses, pending: { ...save.trial.pending, draft: ink() } } };
      return new TextEncoder().encode(JSON.stringify(load(big).progress)).length;
    };
    // Two written answers plus a draft, each 12 strokes × 60 points (a dense real kanji), stay under 100 KB.
    it("keeps a v3 save with three realistic inks under 100 KB", () => {
      expect(withInks(() => maxInk().slice(0, 12).map((stroke) => stroke.slice(0, 60)))).toBeLessThan(100_000);
    });
    // Deviation: three inks at the brush caps (32 × 161 points) are ~92 KB each, so 100 KB is unreachable there.
    it("bounds a v3 save with three max-size inks under 300 KB", () => {
      expect(withInks(maxInk)).toBeLessThan(300_000);
    });
  });
});

const loadV3 = (save: unknown): Progress =>
  readSave(memoryStorage({ [saveKey]: JSON.stringify(save) }), saveKey, fixtureDay).progress;

// Step 06 review N3: a stale second tab must not overwrite a badge or trial progress earned in another tab.
describe("saveUnlessBehind", () => {
  const fresh = (): Progress => loadV3(v3Save());
  const stale = (): Progress => {
    const p = fresh();
    p.badges = {};
    p.chapter = 10;
    return p;
  };

  it("writes when storage is empty", () => {
    const storage = memoryStorage();
    const progress = fresh();
    expect(saveUnlessBehind(storage, saveKey, progress, fixtureDay)).toBeNull();
    expect(readProgress(storage, saveKey, fixtureDay)).toEqual(progress);
  });

  it("writes over an older save and over the same save", () => {
    const storage = memoryStorage({ [saveKey]: JSON.stringify(stale()) });
    const progress = fresh();
    expect(saveUnlessBehind(storage, saveKey, progress, fixtureDay)).toBeNull();
    expect(readProgress(storage, saveKey, fixtureDay)).toEqual(progress);
    progress.trial!.pending.tiles = ["あ"];
    expect(saveUnlessBehind(storage, saveKey, progress, fixtureDay)).toBeNull();
    expect(readProgress(storage, saveKey, fixtureDay).trial!.pending.tiles).toEqual(["あ"]);
  });

  it("keeps a badge earned in another tab and returns the stored save to adopt", () => {
    const stored = fresh();
    const storage = memoryStorage({ [saveKey]: JSON.stringify(stored) });
    const before = storage.getItem(saveKey);
    const adopted = saveUnlessBehind(storage, saveKey, stale(), fixtureDay);
    expect(storage.getItem(saveKey)).toBe(before);
    expect(adopted).toEqual(stored);
    expect(adopted!.badges["collar-10"]).toEqual({ day: 153, run: 1 });
  });

  it("writes over an unreadable save (it was backed up at load)", () => {
    const storage = memoryStorage({ [saveKey]: "{broken" });
    expect(saveUnlessBehind(storage, saveKey, fresh(), fixtureDay)).toBeNull();
    expect(readProgress(storage, saveKey, fixtureDay).version).toBe(3);
  });

  it("throws when the write fails, so the caller can show the save error", () => {
    const storage = memoryStorage({}, { failWrites: true });
    expect(() => saveUnlessBehind(storage, saveKey, fresh(), fixtureDay)).toThrow();
  });
});

describe("isBehind", () => {
  const base = (): Progress => loadV3({ ...v3Save(), badges: {}, chapter: 10 });

  it("is false for identical saves and for a save that is further along", () => {
    const stored = base();
    expect(isBehind(base(), stored)).toBe(false);
    const ahead = base();
    ahead.badges = { "collar-10": { day: 160, run: 2 } };
    ahead.chapter = 9;
    expect(isBehind(ahead, stored)).toBe(false);
  });

  it("is true when the stored save holds a badge the next save lacks", () => {
    const stored = base();
    stored.badges = { "collar-10": { day: 160, run: 2 } };
    expect(isBehind(base(), stored)).toBe(true);
  });

  it("is true when the stored save opened a later chapter", () => {
    const stored = base();
    stored.chapter = 9;
    expect(isBehind(base(), stored)).toBe(true);
  });

  it("is true when the stored save finished more trial runs", () => {
    const stored = base();
    stored.trials["trial-k10-town"]!.runs = 2;
    stored.trial = null;
    expect(isBehind(base(), stored)).toBe(true);
  });

  it("is true when the same active run has more answered items in storage", () => {
    const stored = base();
    stored.trial!.responses["t10-write-ame-01"] = { outcome: "correct", answer: "", score: 70, day: 154 };
    stored.trial!.current = 5;
    expect(isBehind(base(), stored)).toBe(true);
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
    const stored = base();
    // Storage still holds run 1 unfinished; this tab finished run 1 and started run 2.
    stored.trial!.run = 1;
    stored.trials["trial-k10-town"]!.runs = 0;
    stored.trial!.responses["t10-write-ame-01"] = { outcome: "correct", answer: "", score: 70, day: 154 };
    expect(isBehind(base(), stored)).toBe(false);
  });
});

describe("isBehind with an errand practice run (step 10 review N1)", () => {
  const errandDay = 155;
  /** A finished, not-passed run with an open reading errand on 雨 and 土 (two practice items). */
  const open = (): Progress => {
    const p = loadV3({ ...v3Save(), badges: {}, chapter: 10, trial: null });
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
    // A stale tab, unaware of the errand work, starts the next run on a later day.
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
