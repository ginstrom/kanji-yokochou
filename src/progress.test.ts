import { describe, expect, it } from "vitest";
import {
  backupUnreadableSave, isBehind, newProgress, places, playtestSaveKey, promoteGarden, readProgress, readSave, saveKey,
  unreadableSuffix, upgradeToV3, upgradeToV4, upgradeToV5, upgradeToV6, seedFrom, saveUnlessBehind, writeProgress, NewerSaveError, refuseNewerSave,
  saveVersion, unreadableSlots, growOnVisit,
} from "./progress";
import { openingGarden } from "./test-support/fixtures/gardens";
import type { LegacyGarden, Progress, ProgressV3, ProgressV4, ProgressV5 } from "./progress";
import { growPlots, harvest, plotAt, water } from "./garden";
import type { Garden } from "./garden";
import { cardFromReview, emptySrs } from "./scheduler";
import { emptyLearning, migrateLearning } from "./learning";
import { playtestClockKey } from "./clock";
import type { Ink } from "./brush";
import { memoryStorage } from "./test-support/memory-storage";
import { answerItem, currentItem, startErrand, startRun } from "./trial";
import type { ItemId } from "./curriculum-items";
import {
  fixtureDay, keptFields, maxInk, olderV2Save, v1Saves, v2Saves, v3BadgedSave, v3BrushedSave, v3Save, v4FullSave, v4Gardens,
  v4StageSave, v5Saves,
} from "./test-support/fixtures/saves";

/** Design §5.11's v4 → v5 garden table, written out independently of the code. */
function expectedGarden(old: { stage: string; seed?: string; plantedOn?: number }, day: number): Garden {
  if (old.stage === "choose") {
    return { opening: "choose", openingSeed: null, openingCell: null, plantedOn: null, plots: [], sown: 0, harvested: 0 };
  }
  const seed = old.seed as Garden["openingSeed"] & string;
  const base = { openingSeed: seed, openingCell: 8, sown: 1, harvested: 0 };
  const plot = { cell: 8, seed, plantedOn: null, wateredOn: null, grewOn: null, growth: 0 as const };
  switch (old.stage) {
    case "seeds": return { ...base, opening: "planting", plantedOn: null, plots: [{ ...plot, stage: "seeded" }] };
    case "covered": return { ...base, opening: "planting", plantedOn: null, plots: [{ ...plot, stage: "covered" }] };
    case "planted": {
      const on = old.plantedOn!;
      return { ...base, opening: "planted", plantedOn: on, plots: [{ ...plot, stage: "growing", plantedOn: on, wateredOn: on, grewOn: on }] };
    }
    default:
      return {
        ...base, opening: old.stage as "sprout" | "delivered", plantedOn: null,
        plots: [{ ...plot, stage: "growing", plantedOn: day - 1, wateredOn: null, grewOn: day, growth: 1 }],
      };
  }
}
const otherSeed = (seed: string) => (seed === "flower" ? "komatsuna" : "flower");
/** `learning` without the legacy `SkillRecord.review`. */
const stripReviews = (learning: { skills: Record<string, object>; items: object }) => ({
  ...learning,
  skills: Object.fromEntries(Object.entries(learning.skills).map(([key, r]) =>
    [key, Object.fromEntries(Object.entries(r).filter(([field]) => field !== "review"))])),
});
/** Step 23b: what `readSave` makes of a v5 shape read from `save`'s JSON text (empty toys and memories, seed from the text). */
const v6Of = (save: unknown, v5: ProgressV5): Progress => upgradeToV6(v5, seedFrom(JSON.stringify(save)));
/** `brush` without the legacy `practice`. */
const v5Brush = (brush: object) => Object.fromEntries(Object.entries(brush).filter(([key]) => key !== "practice"));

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

  it("does not overwrite an existing backup; a different second save goes to the next slot", () => {
    const storage = memoryStorage({ [saveKey]: "first" });
    expect(backupUnreadableSave(storage, saveKey)).toBe(true);
    storage.setItem(saveKey, "second");
    expect(backupUnreadableSave(storage, saveKey)).toBe(true);
    expect(backupUnreadableSave(storage, saveKey)).toBe(true);
    expect(storage.getItem(saveKey + unreadableSuffix)).toBe("first");
    expect(storage.getItem(saveKey + unreadableSuffix + ":2")).toBe("second");
    expect(storage.getItem(saveKey + unreadableSuffix + ":3")).toBeNull();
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

  it("starts new saves at v6 with empty trial fields", () => {
    expect(newProgress()).toMatchObject({
      version: 6, studyGrade: 10, learning: emptyLearning(), trial: null, trials: {}, badges: {}, errand: null,
    });
  });

  it("returns a new save when the key is absent", () => {
    expect(readSave(memoryStorage(), saveKey, fixtureDay)).toEqual({ progress: newProgress(fixtureDay), trialReset: false });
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
      it(`loads stage ${stage} as v5`, () => {
        const { progress } = load(save);
        expect(progress.version).toBe(6);
        // The v1 demo kept no planting date: a planted garden is dated the day before load.
        const legacy = stage === "planted" ? { ...save, plantedOn: fixtureDay - 1 } : save;
        expect(progress.garden).toEqual(expectedGarden(legacy, fixtureDay));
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
        expect(progress.version).toBe(6);
        for (const field of keptFields) {
          const expected = field === "brush" ? { ...v5Brush(save.brush), study: null }
            : field === "garden" ? expectedGarden(save.garden, fixtureDay) : save[field];
          expect(progress[field], field).toEqual(expected);
        }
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
        version: 6, chapter: 10, homeDoor: null, introSeen: true, mapOpen: true, painterPreview: false,
        street: { metMugi: true, greetingLine: null, discoveries: [] },
        garden: expectedGarden(save.garden, fixtureDay), evidence: save.evidence, reviews: save.reviews,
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
    it("loads the full fixture as its v4 then v5 upgrade", () => {
      const save = v3Save();
      const progress = v6Of(save, upgradeToV5(upgradeToV4(save as unknown as ProgressV3, fixtureDay), fixtureDay));
      expect(load(save)).toEqual({ progress, trialReset: false });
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
        expect(JSON.parse(storage.getItem(key)!).version).toBe(6);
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
        expect(progress.learning.skills).toEqual(stripReviews(save.learning).skills);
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
        ["v3 fields under version 5", { ...save, version: 5 }],
        ["v3 fields under version 6", { ...save, version: 6 }],
        ["unknown version", { ...save, version: 7 }],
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

  it("writes over an unreadable save only after backing it up", () => {
    const storage = memoryStorage({ [saveKey]: "{broken" });
    expect(saveUnlessBehind(storage, saveKey, fresh(), fixtureDay)).toBeNull();
    expect(readProgress(storage, saveKey, fixtureDay).version).toBe(6);
    expect(storage.getItem(saveKey + unreadableSuffix)).toBe("{broken");
  });

  // Step 16 review N1: a save written by newer code is never overwritten by this tab.
  describe("a stored save from a newer version", () => {
    for (const [name, raw] of [
      ["version 7", JSON.stringify({ ...v5Saves.delivered(), version: 7, garden: { future: true } })],
      ["version 7 with nothing else", '{"version":7}'],
      ["version 99", '{"version":99,"x":1}'],
    ] as const) {
      it(`refuses to write over ${name} and leaves it in place`, () => {
        const storage = memoryStorage({ [saveKey]: raw });
        expect(() => saveUnlessBehind(storage, saveKey, fresh(), fixtureDay)).toThrow(NewerSaveError);
        expect(storage.getItem(saveKey)).toBe(raw);
      });
    }

    it("refuses under the playtest key too", () => {
      const storage = memoryStorage({ [playtestSaveKey]: '{"version":7}' });
      expect(() => saveUnlessBehind(storage, playtestSaveKey, fresh(), fixtureDay)).toThrow(NewerSaveError);
      expect(storage.getItem(playtestSaveKey)).toBe('{"version":7}');
    });

    it("refuseNewerSave lets this version, older versions, unreadable strings and an empty key through", () => {
      for (const raw of [null, '{"version":6}', '{"version":5}', '{"version":4}', "{broken", '"just a string"', '{"version":"7"}']) {
        const storage = memoryStorage(raw === null ? {} : { [saveKey]: raw });
        expect(() => refuseNewerSave(storage, saveKey), String(raw)).not.toThrow();
      }
      expect(saveVersion).toBe(6);
    });
  });

  describe("a second unreadable save", () => {
    it("is backed up beside the first, which is never overwritten", () => {
      const storage = memoryStorage({ [saveKey]: "second", [saveKey + unreadableSuffix]: "first" });
      expect(saveUnlessBehind(storage, saveKey, fresh(), fixtureDay)).toBeNull();
      expect(storage.getItem(saveKey + unreadableSuffix)).toBe("first");
      expect(storage.getItem(saveKey + unreadableSuffix + ":2")).toBe("second");
    });

    it("is not copied again when a backup already holds it", () => {
      const storage = memoryStorage({ [saveKey]: "same", [saveKey + unreadableSuffix]: "same" });
      expect(saveUnlessBehind(storage, saveKey, fresh(), fixtureDay)).toBeNull();
      expect(storage.getItem(saveKey + unreadableSuffix + ":2")).toBeNull();
    });

    it("is left in place, and the write refused, when every backup slot is taken", () => {
      const slots = Object.fromEntries(Array.from({ length: unreadableSlots }, (_, i) =>
        [saveKey + unreadableSuffix + (i === 0 ? "" : `:${i + 1}`), `old ${i}`]));
      const storage = memoryStorage({ ...slots, [saveKey]: "newest" });
      expect(() => saveUnlessBehind(storage, saveKey, fresh(), fixtureDay)).toThrow();
      expect(storage.getItem(saveKey)).toBe("newest");
      for (const [key, value] of Object.entries(slots)) expect(storage.getItem(key)).toBe(value);
    });

    it("is left in place, and the write refused, when the backup cannot be written", () => {
      const storage = memoryStorage({ [saveKey]: "{broken" });
      const setItem = storage.setItem.bind(storage);
      storage.setItem = (key, value) => {
        if (key.includes(unreadableSuffix)) throw new Error("full");
        setItem(key, value);
      };
      expect(() => saveUnlessBehind(storage, saveKey, fresh(), fixtureDay)).toThrow();
      expect(storage.getItem(saveKey)).toBe("{broken");
    });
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

describe("save v4 (step 02)", () => {
  const day = fixtureDay;
  const load = (save: unknown, key = saveKey) => readSave(memoryStorage({ [key]: JSON.stringify(save) }), key, day);
  const v4Fields = ["srs", "ranks", "grants", "wallet", "inventory"] as const;
  const v3Fixtures = { full: v3Save, brushed: v3BrushedSave, badged: v3BadgedSave };

  it("starts a new save (now v5) with the v4 defaults on the given day", () => {
    expect(newProgress(12)).toMatchObject({
      version: 6, srs: emptySrs(12), ranks: { shuji: {} }, grants: {},
      wallet: { earned: 0, spent: 0, today: { day: 12, cards: [], bonus: false } },
      inventory: { seeds: {}, tools: [], decorations: [], toys: {} },
    });
    expect(newProgress(12).brush.study).toBeNull();
    expect(newProgress().srs.intro.day).toBe(0);
  });

  // The v3 → v4 step is checked on upgradeToV4 itself; readSave now continues to v5 (AC11 tests below).
  const toV4 = (save: unknown): ProgressV4 => upgradeToV4(save as ProgressV3, day);

  describe("v3 → v4", () => {
    for (const [name, fixture] of Object.entries(v3Fixtures)) {
      it(`upgrades ${name} keeping every v3 field, with the documented brush addition`, () => {
        const save = fixture() as Record<string, unknown>;
        const progress = toV4(save);
        expect(progress.version).toBe(4);
        const rest = Object.fromEntries(Object.entries(progress).filter(([key]) =>
          !(v4Fields as readonly string[]).includes(key) && key !== "version" && key !== "brush"));
        const expected = Object.fromEntries(Object.entries(save).filter(([key]) => key !== "version" && key !== "brush"));
        expect(rest).toEqual(expected);
        expect(progress.brush).toEqual({ ...(save.brush as object), study: null });
        expect(progress.srs.done).toBe(0);
        expect(progress.srs.intro).toEqual({ day, kanji: [] });
        expect(progress.wallet).toEqual({ earned: 0, spent: 0, today: { day, cards: [], bonus: false } });
        expect(progress.inventory).toEqual({ seeds: {}, tools: [], decorations: [] });
      });
    }

    it("carries 雨 at B and 土 at D with the same sheets and hanging sheet (AC4)", () => {
      const save = v3BrushedSave();
      const progress = toV4(save);
      expect(progress.ranks.shuji).toEqual({ 雨: { cleared: 3, best: 40 }, 土: { cleared: 1, best: 0 } });
      expect(progress.brush.sheets).toEqual(save.brush.sheets);
      expect(progress.brush.hanging).toBe(2);
      expect(progress.brush.drafts).toEqual(save.brush.drafts);
    });

    it("makes cards from reviews and a load-day review card for brush-practised kanji", () => {
      const { cards } = toV4(v3BrushedSave()).srs;
      expect(cards["雨:read"]).toEqual(cardFromReview({ due: 12, lastDay: 9, streak: 2 }));
      expect(cards["雨:read"]).toMatchObject({ interval: 3, reps: 2 });
      const reviewCard = { reps: 1, interval: 1, ease: 2.5, lapses: 0, due: day, lastDay: day - 1 };
      expect(cards["雨:order"]).toEqual(reviewCard);
      expect(cards["土:order"]).toEqual(reviewCard);
      expect(cards["水:order"]).toBeUndefined();
      expect(Object.keys(cards).sort()).toEqual(["雨:order", "雨:read", "土:order"].sort());
    });

    it("keeps an existing order card instead of the load-day card", () => {
      const save = v3BrushedSave();
      const review = { due: 30, lastDay: 27, streak: 3 };
      save.learning.skills["雨:order"] = { ...save.learning.skills["雨:order"], review } as never;
      expect(toV4(save).srs.cards["雨:order"]).toEqual(cardFromReview(review));
    });

    it("seeds story grants but no rank grants", () => {
      expect(toV4(v3BrushedSave()).grants).toEqual({ "quest:park": day });
      const badged = toV4(v3BadgedSave()).grants;
      expect(badged).toEqual({ "quest:park": day, "badge:collar-10": day });
      expect(Object.keys(badged).some((id) => id.startsWith("rank:"))).toBe(false);
      expect(load(v2Saves.fresh).progress.grants).toEqual({});
      expect(load(v3BrushedSave()).progress.grants).toEqual({ "quest:park": day, "story:first-packets": day });
    });

    it("keeps saved ranks above C (PD2)", () => {
      const save = v3BrushedSave();
      save.brush.practice = { 雨: { cleared: 4, best: 10 }, 土: { cleared: 1, best: 0 } };
      expect(load(save).progress.ranks.shuji.雨).toEqual({ cleared: 4, best: 10 });
      expect(toV4(save).ranks.shuji.雨).toEqual({ cleared: 4, best: 10 });
    });

    it("upgradeToV4 does not mutate its input and copies ranks deeply", () => {
      const v3 = v3BrushedSave() as unknown as ProgressV3;
      const copy = structuredClone(v3);
      const upgraded = upgradeToV4(v3, day);
      expect(v3).toEqual(copy);
      upgraded.ranks.shuji.雨!.cleared = 5;
      expect(v3.brush.practice!.雨!.cleared).toBe(3);
      expect(upgraded.version).toBe(4);
    });

    it("loads every v1 and v2 fixture to v5", () => {
      for (const [stage, save] of Object.entries(v1Saves)) {
        if (stage === "sprout" || stage === "delivered") continue;
        expect(load(save).progress.version).toBe(6);
      }
      for (const save of Object.values(v2Saves)) expect(load(save).progress.version).toBe(6);
      expect(load(v2Saves.delivered).progress.ranks.shuji).toEqual(v2Saves.delivered.brush.practice);
    });
  });

  describe("v4", () => {
    it("loads the full fixture as its v5 upgrade", () => {
      const save = v4FullSave();
      expect(load(save)).toEqual({ progress: v6Of(save, upgradeToV5(save as unknown as ProgressV4, day)), trialReset: false });
    });

    it("round-trips through writeProgress and readSave under both keys", () => {
      for (const key of [saveKey, playtestSaveKey]) {
        const storage = memoryStorage();
        const progress = load(v4FullSave(), key).progress;
        writeProgress(storage, key, progress);
        expect(readSave(storage, key, day)).toEqual({ progress, trialReset: false });
      }
    });

    it("round-trips a migrated v3 save", () => {
      const storage = memoryStorage({ [saveKey]: JSON.stringify(v3BrushedSave()) });
      const first = readProgress(storage, saveKey, day);
      writeProgress(storage, saveKey, first);
      const stored = JSON.parse(storage.getItem(saveKey)!);
      expect(stored.version).toBe(6);
      expect(stored.ranks.shuji.雨.cleared).toBe(3);
      expect(readProgress(storage, saveKey, day + 5)).toEqual(first);
    });

    it("drops unknown grant IDs and catalog IDs without rejecting the save", () => {
      const save = v4FullSave();
      const { progress, trialReset } = load({
        ...save,
        grants: { ...save.grants, "quest:nope": 3, bogus: 4, "rank:shuji:猫:B": 5 },
        inventory: { seeds: { ...save.inventory.seeds, mystery: 3 }, tools: ["sprinkler", "hoe"], decorations: ["gnome", "tanuki"] },
      });
      expect(trialReset).toBe(false);
      expect(progress.grants).toEqual({ ...save.grants, "quest:nope": 3, "story:first-packets": day });
      expect(progress.inventory).toEqual({ ...save.inventory, seeds: { ...save.inventory.seeds, komatsuna: 1 }, toys: {} });
    });

    describe("per-minigame daily counts (C16)", () => {
      it("loads and round-trips a v4 save without daily, adding nothing", () => {
        const save = v4FullSave();
        const storage = memoryStorage({ [saveKey]: JSON.stringify(save) });
        const progress = readProgress(storage, saveKey, day);
        expect("daily" in progress).toBe(false);
        writeProgress(storage, saveKey, progress);
        const written = JSON.parse(storage.getItem(saveKey)!);
        expect("daily" in written).toBe(false);
        expect(written).toEqual(v6Of(save, upgradeToV5(save as unknown as ProgressV4, day)));
      });

      it("round-trips a saved count", () => {
        const save = { ...v4FullSave(), daily: { shuji: { day: 3, graded: 2 } } };
        expect(load(save).progress.daily).toEqual({ shuji: { day: 3, graded: 2 } });
        const storage = memoryStorage();
        writeProgress(storage, saveKey, load(save).progress);
        expect(readProgress(storage, saveKey, day).daily).toEqual({ shuji: { day: 3, graded: 2 } });
      });

      it("drops unknown games and invalid entries without making the save unreadable", () => {
        const bad = [
          { chess: { day: 3, graded: 1 }, shuji: { day: "x", graded: 1 } },
          { shuji: { day: 3, graded: -1 } },
          { shuji: { day: 3.5, graded: 1 } },
          { shuji: { day: 3, graded: 1.5 } },
          { shuji: null },
        ];
        for (const daily of bad) {
          const storage = memoryStorage({ [saveKey]: JSON.stringify({ ...v4FullSave(), daily }) });
          const { progress, trialReset } = readSave(storage, saveKey, day);
          expect(trialReset).toBe(false);
          expect(progress.daily).toEqual({});
          expect(storage.getItem(saveKey + unreadableSuffix)).toBeNull();
        }
        for (const daily of ["x", 3, null, []]) {
          expect("daily" in load({ ...v4FullSave(), daily }).progress).toBe(false);
        }
        expect(load({ ...v4FullSave(), daily: { chess: {}, shuji: { day: 4, graded: 0 } } }).progress.daily)
          .toEqual({ shuji: { day: 4, graded: 0 } });
      });

      it("upgrades a v3 save with no daily", () => {
        for (const fixture of Object.values(v3Fixtures)) expect("daily" in load(fixture()).progress).toBe(false);
      });

      it("a stale tab with fewer graded commits adopts the stored save and its count", () => {
        const stored = { ...load(v4FullSave()).progress, daily: { shuji: { day, graded: 2 } } };
        stored.srs.done = 9;
        const storage = memoryStorage({ [saveKey]: JSON.stringify(stored) });
        const stale = load(v4FullSave()).progress;
        const adopted = saveUnlessBehind(storage, saveKey, stale, day);
        expect(adopted?.daily).toEqual({ shuji: { day, graded: 2 } });
        expect(JSON.parse(storage.getItem(saveKey)!).daily).toEqual({ shuji: { day, graded: 2 } });
      });
    });

    describe("rejects invalid v4 fields", () => {
      const save = v4FullSave();
      const card = save.srs.cards["雨:read"];
      const withCard = (patch: object) => ({ ...save, srs: { ...save.srs, cards: { ...save.srs.cards, "雨:read": { ...card, ...patch } } } });
      const cases: [string, unknown][] = [
        ["ease 1.0", withCard({ ease: 1.0 })],
        ["ease 3.0", withCard({ ease: 3.0 })],
        ["negative interval", withCard({ interval: -1 })],
        ["fractional due", withCard({ due: 200.5 })],
        ["missing srs", { ...save, srs: undefined }],
        ["ranks keyed by a non-10級 character", { ...save, ranks: { shuji: { 猫: { cleared: 1, best: 0 } } } }],
        ["cleared 6", { ...save, ranks: { shuji: { 雨: { cleared: 6, best: 0 } } } }],
        ["best 101", { ...save, ranks: { shuji: { 雨: { cleared: 1, best: 101 } } } }],
        ["non-number grant day", { ...save, grants: { "quest:park": "199" } }],
        ["spent above earned", { ...save, wallet: { ...save.wallet, spent: 31 } }],
        ["negative earned", { ...save, wallet: { ...save.wallet, earned: -1, spent: 0 } }],
        ["negative seed count", { ...save, inventory: { ...save.inventory, seeds: { flower: -1 } } }],
        ["invalid brush.study", { ...save, brush: { ...save.brush, study: { ...save.brush.study, checks: -1 } } }],
        ["missing inventory", { ...save, inventory: undefined }],
        ["bad v3 field", { ...save, studyGrade: 9 }],
      ];
      for (const [name, value] of cases) {
        it(name, () => {
          expect(() => load(value)).toThrow();
        });
      }
    });

    it("backs up a corrupt v4 string under :unreadable once", () => {
      const raw = '{"version":4,"srs":';
      const storage = memoryStorage({ [saveKey]: raw });
      expect(() => readSave(storage, saveKey, day)).toThrow();
      backupUnreadableSave(storage, saveKey);
      storage.setItem(saveKey, "later");
      backupUnreadableSave(storage, saveKey);
      expect(storage.getItem(saveKey + unreadableSuffix)).toBe(raw);
    });

    it("leaves the furigana, sound and clock keys byte-identical after load and write", () => {
      const others = { "kanji-no-sanpo:furigana": "off", "kanji-no-sanpo:sound": "on", [playtestClockKey]: "2" };
      const storage = memoryStorage({ ...others, [saveKey]: JSON.stringify(v4FullSave()) });
      writeProgress(storage, saveKey, readProgress(storage, saveKey, day));
      for (const [key, value] of Object.entries(others)) expect(storage.getItem(key)).toBe(value);
    });
  });

  describe("isBehind rules for grants, wallet and card count", () => {
    const base = (): Progress => load(v4FullSave()).progress;
    // A stored save that is behind by the existing rules is never reached: each new rule alone decides.
    const stale = (change: (p: Progress) => void): Progress => {
      const p = base();
      change(p);
      return p;
    };

    it("is true when the stored save has a grant this tab lacks", () => {
      expect(isBehind(stale((p) => { delete p.grants["rank:shuji:水:S"]; }), base())).toBe(true);
    });

    it("is true when the stored save earned more", () => {
      expect(isBehind(stale((p) => { p.wallet.earned = 29; }), base())).toBe(true);
    });

    it("is true when the stored save spent more", () => {
      expect(isBehind(stale((p) => { p.wallet.spent = 9; }), base())).toBe(true);
    });

    it("is true when the stored save committed more grades", () => {
      expect(isBehind(stale((p) => { p.srs.done = 6; }), base())).toBe(true);
    });

    it("runs before the existing rules", () => {
      // This tab is ahead on badges and trial runs, but behind on srs.done.
      const next = stale((p) => { p.srs.done = 6; p.trials["trial-k10-town"]!.runs = 9; });
      expect(isBehind(next, base())).toBe(true);
    });

    it("falls through to the existing rules on equal values", () => {
      expect(isBehind(base(), base())).toBe(false);
      const ahead = stale((p) => { p.grants["quest:paint"] = 200; p.wallet.earned = 40; p.wallet.spent = 11; p.srs.done = 8; });
      expect(isBehind(ahead, base())).toBe(false);
      const stored = base();
      stored.badges = { ...stored.badges, "collar-10": { day: 1, run: 1 } };
      const lacking = stale((p) => { p.badges = {}; });
      expect(isBehind(lacking, stored)).toBe(true);
    });

    it("saveUnlessBehind returns the stored save for a stale tab missing a grant", () => {
      const stored = base();
      const storage = memoryStorage({ [saveKey]: JSON.stringify(stored) });
      const before = storage.getItem(saveKey);
      const adopted = saveUnlessBehind(storage, saveKey, stale((p) => { p.grants = {}; }), day);
      expect(adopted).toEqual(stored);
      expect(storage.getItem(saveKey)).toBe(before);
    });
  });
});

describe("save v5 (step 16)", () => {
  const day = fixtureDay;
  const load = (save: unknown, key = saveKey) => readSave(memoryStorage({ [key]: JSON.stringify(save) }), key, day);
  // Fields that must come through the v4 → v5 upgrade deep-equal (AC11). `daily` is checked separately.
  const kept = [
    "place", "mapOpen", "introSeen", "chapter", "attempts", "street", "evidence", "reviews", "raincoat", "paint",
    "reviewPaint", "mailbox", "homeDoor", "painterPreview", "activeReview", "lastReviewDay", "studyGrade", "ranks", "srs",
    "trial", "trials", "badges", "errand", "wallet",
  ] as const;

  describe("v4 → v5 (AC11)", () => {
    for (const stage of Object.keys(v4Gardens) as (keyof typeof v4Gardens)[]) {
      it(`loads the ${stage} fixture with the §5.11 garden and every listed field`, () => {
        const save = v4StageSave(stage);
        const { progress, trialReset } = load(save);
        expect(trialReset).toBe(false);
        expect(progress.version).toBe(6);
        expect(progress.garden).toEqual(expectedGarden(save.garden, day));
        for (const field of kept) expect(progress[field], field).toEqual(save[field as keyof typeof save]);
        expect(progress.trial?.kind).toBe("trial");
        expect(progress.badges["collar-10"]).toEqual({ day: 153, run: 1 });
        expect(progress.brush).toEqual(v5Brush(save.brush));
        expect(progress.brush).not.toHaveProperty("practice");
        expect(progress.brush.sheets).toHaveLength(2);
        expect(progress.learning).toEqual(stripReviews(save.learning));
        expect(Object.values(progress.learning.skills).some((r) => "review" in r!)).toBe(false);
        expect(progress.placements).toEqual({ garden: {}, front: {} });
        expect(progress.notes).toEqual({ backPay: null });
        expect("daily" in progress).toBe(false);
        expect(progress.grants).not.toHaveProperty("quest:sprout");
        expect(progress.grants).not.toHaveProperty("quest:paint");
        const { tools, decorations } = save.inventory;
        if (stage === "choose") {
          expect(progress.grants).toEqual(save.grants);
          expect(progress.inventory).toEqual({ ...save.inventory, toys: {} });
          expect(progress.garden.sown).toBe(0);
        } else {
          const seed = (save.garden as { seed: string }).seed;
          expect(progress.grants).toEqual({ ...save.grants, "story:first-packets": day });
          const seeds = { ...save.inventory.seeds } as Record<string, number>;
          seeds[otherSeed(seed)] = (seeds[otherSeed(seed)] ?? 0) + 1;
          expect(progress.inventory).toEqual({ seeds, tools, decorations, toys: {} });
          expect(progress.garden.sown).toBe(1);
        }
      });
    }

    it("keeps a v4 daily count unchanged (C16)", () => {
      const save = { ...v4StageSave("planted"), daily: { shuji: { day: 199, graded: 3 } } };
      expect(load(save).progress.daily).toEqual({ shuji: { day: 199, graded: 3 } });
    });

    it("upgradeToV5 does not mutate its input", () => {
      const v4 = v4StageSave("seeds") as unknown as ProgressV4;
      const copy = structuredClone(v4);
      const upgraded = upgradeToV5(v4, day);
      expect(v4).toEqual(copy);
      upgraded.inventory.seeds.flower = 99;
      upgraded.srs.cards["雨:read"]!.due = 1;
      expect(v4).toEqual(copy);
    });

    it("migrates every v1, v2 and v3 fixture through to v5 without legacy fields", () => {
      const fixtures: [string, unknown][] = [
        ...Object.entries(v1Saves).filter(([stage]) => stage !== "sprout" && stage !== "delivered"),
        ...Object.entries(v2Saves), ["v3", v3Save()], ["v3 brushed", v3BrushedSave()], ["v3 badged", v3BadgedSave()],
      ];
      for (const [name, save] of fixtures) {
        const { progress } = load(save);
        const old = ((save as { garden?: LegacyGarden }).garden ?? save) as { stage: string; seed?: string; plantedOn?: number };
        // A v1 save kept no planting date: a planted garden is dated the day before load.
        const legacy = old.stage === "planted" && old.plantedOn === undefined ? { ...old, plantedOn: day - 1 } : old;
        expect(progress.version, name).toBe(6);
        expect(progress.garden, name).toEqual(expectedGarden(legacy, day));
        expect(progress.brush, name).not.toHaveProperty("practice");
        expect(Object.values(progress.learning.skills).some((r) => "review" in r!), name).toBe(false);
        expect(progress.grants["story:first-packets"], name).toBe(old.stage === "choose" ? undefined : day);
        expect(progress.placements, name).toEqual({ garden: {}, front: {} });
        expect(progress.notes, name).toEqual({ backPay: null });
      }
      expect(load(v3BrushedSave()).progress.ranks.shuji).toEqual(v3BrushedSave().brush.practice);
    });
  });

  describe("v5", () => {
    it("loads each v5 fixture unchanged but for the v6 fields (step 23b) and round-trips it under both keys", () => {
      for (const [name, fixture] of Object.entries(v5Saves)) {
        const save = fixture();
        expect(load(save).progress, name).toEqual(v6Of(save, save as unknown as ProgressV5));
        for (const key of [saveKey, playtestSaveKey]) {
          const storage = memoryStorage();
          const { progress } = load(save, key);
          writeProgress(storage, key, progress);
          expect(readSave(storage, key, day + 3), name).toEqual({ progress, trialReset: false });
        }
      }
    });

    it("a migrated v4 save survives write and reload as the same v5 save", () => {
      for (const stage of Object.keys(v4Gardens) as (keyof typeof v4Gardens)[]) {
        const storage = memoryStorage({ [saveKey]: JSON.stringify(v4StageSave(stage)) });
        const first = readProgress(storage, saveKey, day);
        writeProgress(storage, saveKey, first);
        expect(JSON.parse(storage.getItem(saveKey)!).version).toBe(6);
        expect(readProgress(storage, saveKey, day + 1), stage).toEqual(first);
      }
    });

    it("does not write to storage when it reads", () => {
      const raw = JSON.stringify(v4StageSave("covered"));
      const storage = memoryStorage({ [saveKey]: raw });
      readSave(storage, saveKey, day);
      expect(storage.getItem(saveKey)).toBe(raw);
    });

    describe("rejects invalid v5 fields", () => {
      const save = v5Saves.delivered();
      const plots = save.garden.plots;
      const garden = (patch: object) => ({ ...save, garden: { ...save.garden, ...patch } });
      const plot = (patch: object) => garden({ plots: [plots[0], { ...plots[1], ...patch }] });
      const cases: [string, unknown][] = [
        ["duplicate plot cell", plot({ cell: 2 })],
        ["cell 12", plot({ cell: 12 })],
        ["growth 5", plot({ growth: 5 })],
        ["growing with null plantedOn", plot({ plantedOn: null })],
        ["seed null on a seeded plot", plot({ stage: "seeded", seed: null, plantedOn: null, wateredOn: null, grewOn: null, growth: 0 })],
        ["negative sown", garden({ sown: -1 })],
        ["negative harvested", garden({ harvested: -1 })],
        ["placement key not a cell", { ...save, placements: { ...save.placements, garden: { x: "scarecrow" } } }],
        ["unknown front spot", { ...save, placements: { ...save.placements, front: { roof: "tanuki" } } }],
        ["missing placements", { ...save, placements: undefined }],
        ["bad notes.backPay", { ...save, notes: { backPay: "199" } }],
        ["missing notes", { ...save, notes: undefined }],
        ["a v4 garden under version 5", { ...save, garden: { stage: "delivered", seed: "flower" } }],
        ["bad v4 field", { ...save, wallet: { ...save.wallet, spent: 99 } }],
      ];
      for (const [name, value] of cases) {
        it(name, () => {
          expect(() => load(value)).toThrow();
        });
      }
    });

    // Step 16 review N3: a stray legacy key must not make a v5 save unreadable.
    it("strips a stray brush.practice or SkillRecord.review and still loads", () => {
      const save = v5Saves.delivered();
      const learning = v3Save().learning;
      expect(Object.values(learning.skills).some((r) => r && "review" in r)).toBe(true);
      for (const practice of [{}, { 雨: { cleared: 3, best: 40 } }, "junk"]) {
        const { progress } = load({ ...save, brush: { ...save.brush, practice }, learning });
        expect(progress.brush).toEqual(save.brush);
        expect(progress.learning).toEqual(stripReviews(learning));
        const storage = memoryStorage();
        writeProgress(storage, saveKey, progress);
        expect(storage.getItem(saveKey)).not.toMatch(/"practice"|"review"/);
      }
    });

    it("drops unknown seed IDs, grant IDs and unknown or unowned placed decorations, and still loads", () => {
      const save = v5Saves.delivered();
      const { progress, trialReset } = load({
        ...save,
        grants: { ...save.grants, bogus: 4 },
        inventory: { ...save.inventory, seeds: { ...save.inventory.seeds, mystery: 2 } },
        placements: { garden: { 5: "scarecrow", 6: "gnome", 7: "lantern" }, front: { door: "tanuki", post: "gnome-2" } },
      });
      expect(trialReset).toBe(false);
      expect(progress.grants).toEqual(save.grants);
      expect(progress.inventory).toEqual({ ...save.inventory, toys: {} });
      expect(progress.placements).toEqual(save.placements);
    });

    // Step 23: these were rejected by step 16; a save that breaks the placement invariant now loads with the extras dropped.
    it("drops a placement over a plot and a decoration placed twice, keeps the rest, and loads", () => {
      const save = v5Saves.delivered();
      const plotCell = save.garden.plots[1].cell;
      const inventory = { ...save.inventory, decorations: ["scarecrow", "tanuki", "lantern"] };
      const { progress } = load({
        ...save, inventory,
        placements: { garden: { [plotCell]: "scarecrow", 5: "tanuki", 6: "lantern" }, front: { door: "tanuki", post: "scarecrow" } },
      });
      expect(progress.inventory.decorations).toEqual(["scarecrow", "tanuki", "lantern"]);
      expect(progress.placements).toEqual({ garden: { 5: "tanuki", 6: "lantern" }, front: { post: "scarecrow" } });
      for (const id of ["scarecrow", "tanuki", "lantern"] as const) {
        const spots = [...Object.values(progress.placements.garden), ...Object.values(progress.placements.front)];
        expect(spots.filter((held) => held === id).length).toBeLessThanOrEqual(1);
      }
      const again = load(JSON.parse(JSON.stringify(progress)));
      expect(again.progress.placements).toEqual(progress.placements);
    });

    it("backs up a corrupt v5 string under :unreadable once", () => {
      const raw = '{"version":5,"garden":';
      const storage = memoryStorage({ [saveKey]: raw });
      expect(() => readSave(storage, saveKey, day)).toThrow();
      backupUnreadableSave(storage, saveKey);
      storage.setItem(saveKey, "later");
      backupUnreadableSave(storage, saveKey);
      expect(storage.getItem(saveKey + unreadableSuffix)).toBe(raw);
    });

    it("leaves the furigana, sound and clock keys byte-identical after load and write", () => {
      const others = { "kanji-no-sanpo:furigana": "on", "kanji-no-sanpo:sound": "off", [playtestClockKey]: "4" };
      const storage = memoryStorage({ ...others, [saveKey]: JSON.stringify(v4StageSave("sprout")) });
      writeProgress(storage, saveKey, readProgress(storage, saveKey, day));
      writeProgress(storage, saveKey, readProgress(storage, saveKey, day));
      for (const [key, value] of Object.entries(others)) expect(storage.getItem(key)).toBe(value);
    });
  });

  describe("isBehind: sown and harvested", () => {
    const base = (): Progress => load(v5Saves.delivered()).progress;

    it("is true when the stored save sowed or harvested more", () => {
      const stored = base();
      stored.garden.sown = 4;
      expect(isBehind(base(), stored)).toBe(true);
      const harvested = base();
      harvested.garden.harvested = 2;
      expect(isBehind(base(), harvested)).toBe(true);
    });

    it("is false at equal counts and when this tab is ahead", () => {
      expect(isBehind(base(), base())).toBe(false);
      const ahead = base();
      ahead.garden = { ...ahead.garden, sown: 9, harvested: 9 };
      expect(isBehind(ahead, base())).toBe(false);
    });

    it("runs before the existing rules", () => {
      const next = base();
      next.trials["trial-k10-town"]!.runs = 9;
      const stored = base();
      stored.garden.sown = 4;
      expect(isBehind(next, stored)).toBe(true);
    });

    it("a stale tab that sows adopts the stored save", () => {
      const stored = base();
      stored.garden.sown = 2;
      const storage = memoryStorage({ [saveKey]: JSON.stringify(stored) });
      const before = storage.getItem(saveKey);
      const stale = base();
      stale.garden.sown = 1;
      const adopted = saveUnlessBehind(storage, saveKey, stale, day);
      expect(adopted).toEqual(stored);
      expect(storage.getItem(saveKey)).toBe(before);
    });
  });

  // Step 16 review N2: pins the plantedOn choice for migrated plants (deviation 1) for step 18.
  describe("migrated plants grow, but never at once", () => {
    const migrated = (stage: keyof typeof v4Gardens) => load(v4StageSave(stage)).progress;

    for (const stage of ["sprout", "delivered"] as const) {
      it(`${stage}: at め, no growth without water, one stage after watering, never harvestable at once`, () => {
        const p = migrated(stage);
        expect(p.garden.plots[0]).toMatchObject({ stage: "growing", growth: 1, wateredOn: null });
        expect(harvest(structuredClone(p), 8, day)).toBeNull();
        expect(growPlots(p.garden, day + 1).grew).toBe(0);
        expect(growPlots(p.garden, day + 30).grew).toBe(0);
        const watered = water(p.garden, 8, day);
        expect(watered.result).toBe("watered");
        expect(growPlots(watered.garden, day).grew).toBe(0);
        const next = growPlots(watered.garden, day + 1);
        expect(next.grew).toBe(1);
        expect(plotAt(next.garden, 8)!.growth).toBe(2);
        expect(harvest({ ...structuredClone(p), garden: next.garden }, 8, day + 1)).toBeNull();
      });
    }

    it("planted (plantedOn 198, loaded 200): promotes to め once, then waits for water", () => {
      const p = migrated("planted");
      expect(p.garden.plots[0]).toMatchObject({ growth: 0, plantedOn: 198, wateredOn: 198, grewOn: 198 });
      expect(harvest(structuredClone(p), 8, day)).toBeNull();
      expect(promoteGarden(p, day)).toBe(true);
      expect(plotAt(p.garden, 8)!.growth).toBe(1);
      expect(promoteGarden(p, day)).toBe(false);
      expect(growPlots(p.garden, day + 1).grew).toBe(0);
      const next = growPlots(water(p.garden, 8, day + 1).garden, day + 2);
      expect(plotAt(next.garden, 8)!.growth).toBe(2);
    });

    it("a stored, unmigrated v4 save does not hold back a v5 tab that migrated it a day earlier", () => {
      for (const stage of Object.keys(v4Gardens) as (keyof typeof v4Gardens)[]) {
        const raw = JSON.stringify(v4StageSave(stage));
        const tab = readSave(memoryStorage({ [saveKey]: raw }), saveKey, day - 1).progress;
        const storage = memoryStorage({ [saveKey]: raw });
        expect(saveUnlessBehind(storage, saveKey, tab, day), stage).toBeNull();
        expect(JSON.parse(storage.getItem(saveKey)!).version, stage).toBe(6);
        expect(readProgress(storage, saveKey, day), stage).toEqual(tab);
      }
    });
  });

  describe("promoteGarden", () => {
    const planted = (on: number): Progress => {
      const p = load(v4StageSave("planted")).progress;
      p.garden = { ...p.garden, plantedOn: on, plots: [{ ...p.garden.plots[0], plantedOn: on, wateredOn: on, grewOn: on }] };
      p.place = "trial";
      return p;
    };

    it("waits on the planting day", () => {
      const p = planted(day);
      const before = structuredClone(p);
      expect(promoteGarden(p, day)).toBe(false);
      expect(p).toEqual(before);
    });

    it("shows the sprout on a later day: opening sprout, place garden, the plant at め", () => {
      const p = planted(day);
      expect(promoteGarden(p, day + 1)).toBe(true);
      expect(p.garden.opening).toBe("sprout");
      expect(p.place).toBe("garden");
      expect(p.garden.plots[0]).toMatchObject({ stage: "growing", growth: 1, grewOn: day + 1 });
      expect(promoteGarden(p, day + 2)).toBe(false);
    });

    it("leaves every other opening alone", () => {
      for (const stage of ["choose", "seeds", "covered", "sprout", "delivered"] as const) {
        const p = load(v4StageSave(stage)).progress;
        expect(promoteGarden(p, day + 5), stage).toBe(false);
      }
    });
  });
});

describe("reloading on a rain day (step 17 rain rule)", () => {
  it("leaves the stored save byte-identical", async () => {
    const { openingGarden } = await import("./test-support/fixtures/gardens");
    const { readSave: read, promoteGarden: promote, saveKey: key, newProgress: fresh } = await import("./progress");
    const { memoryStorage: memory } = await import("./test-support/memory-storage");
    const p = fresh(70);
    p.street.metMugi = true;
    p.garden = { ...openingGarden("sprout", "flower", 70), plots: [
      ...openingGarden("sprout", "flower", 70).plots,
      { cell: 3, stage: "growing", seed: "komatsuna", plantedOn: 70, wateredOn: 70, grewOn: 71, growth: 1 },
    ] };
    p.evidence.plant = { variant: "mugi-plant-01", day: 70, hinted: false, retried: false };
    const stored = JSON.stringify(p);
    const loaded = read(memory({ [key]: stored }), key, 72).progress;
    expect(promote(loaded, 72)).toBe(false);
    expect(JSON.stringify(loaded)).toBe(stored);
  });
});

describe("growOnVisit (step 18)", () => {
  const D = 300;
  const plot = (cell: number, growth: 0 | 1 | 2 | 3 | 4, wateredOn: number | null, grewOn: number) =>
    ({ cell, stage: "growing", seed: "komatsuna", plantedOn: D - 9, wateredOn, grewOn, growth }) as const;
  const delivered = (...plots: ReturnType<typeof plot>[]): Progress => {
    const p = newProgress(D);
    p.garden = { opening: "delivered", openingSeed: "flower", openingCell: 8, plantedOn: null, plots, sown: 1, harvested: 0 };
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
    const stale = delivered();
    expect(isBehind(stale, stored)).toBe(true);
  });
});
