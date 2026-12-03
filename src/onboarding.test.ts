import { describe, expect, it } from "vitest";
import { chapters, noneOwned } from "./chapters";
import type { ChapterEntry } from "./chapters";
import { commitName, commitStart, onboardingStep, pickerOptions, startPicker } from "./onboarding";
import { currentSaves } from "./test-support/fixtures/saves";

// A registry where 9級 is startable and free: the picker path (R9), which the shipped registry never reaches.
const twoStartable: readonly ChapterEntry[] = chapters.map((entry) =>
  entry.grade === "9" ? { ...entry, status: "startable" } : entry);
// 9級 startable but sold separately: not owned, so it does not count.
const productNine: readonly ChapterEntry[] = chapters.map((entry) =>
  entry.grade === "9" ? { ...entry, status: "startable", access: { kind: "product", productId: "grade-9" } } : entry);

const hana = { name: "ハナ", reading: null };
const hanako = { name: "花子", reading: "はなこ" };

describe("onboardingStep (design §5.5)", () => {
  for (const [label, registry] of [["shipped registry", chapters], ["two startable", twoStartable]] as const) {
    describe(label, () => {
      it("a fresh save asks for the name", () => {
        expect(onboardingStep(currentSaves.fresh(), registry, noneOwned)).toBe("name");
      });
      it("introSeen ends onboarding, even without a name", () => {
        const p = currentSaves.fresh();
        p.introSeen = true;
        expect(onboardingStep(p, registry, noneOwned)).toBeNull();
      });
      it("a name without a start asks for the 級", () => {
        const p = currentSaves.fresh();
        p.pup = hana;
        expect(onboardingStep(p, registry, noneOwned)).toBe("grade");
      });
      it("a name and a start go to the move-in", () => {
        const p = currentSaves.fresh();
        p.pup = hana;
        p.start = "10";
        expect(onboardingStep(p, registry, noneOwned)).toBe("move-in");
      });
    });
  }
});

describe("commitName", () => {
  it("with one startable 級, names the pup and starts at 10級, changing nothing else", () => {
    const p = currentSaves.fresh();
    const before = structuredClone(p);
    commitName(p, hanako, chapters, noneOwned);
    expect(p.pup).toEqual(hanako);
    expect([p.start, p.studyGrade, p.chapter]).toEqual(["10", "10", "10"]);
    expect({ ...p, pup: before.pup, start: before.start }).toEqual(before);
    expect(onboardingStep(p, chapters, noneOwned)).toBe("move-in");
  });

  it("with two startable 級, sets only the name and leaves the 級 to the picker", () => {
    const p = currentSaves.fresh();
    const before = structuredClone(p);
    commitName(p, hana, twoStartable, noneOwned);
    expect({ ...p, pup: null }).toEqual(before);
    expect(p.pup).toEqual(hana);
    expect(onboardingStep(p, twoStartable, noneOwned)).toBe("grade");
  });

  it("a startable 級 that is sold and not owned does not count", () => {
    const p = currentSaves.fresh();
    commitName(p, hana, productNine, noneOwned);
    expect(p.start).toBe("10");
    const owned = currentSaves.fresh();
    commitName(owned, hana, productNine, new Set(["grade-9"]));
    expect(owned.start).toBeNull();
  });

  it("on a started save (rename) changes only the name", () => {
    const p = currentSaves.collared();
    p.pup = hana;
    p.start = "10";
    const before = structuredClone(p);
    commitName(p, hanako, chapters, noneOwned);
    expect(p.pup).toEqual(hanako);
    expect({ ...p, pup: hana }).toEqual(before);
    expect(p.chapter).toBe("9");
  });
});

describe("commitStart", () => {
  it("stores the 級 in start, studyGrade and chapter and grants nothing (R10)", () => {
    const p = currentSaves.fresh();
    commitName(p, hana, twoStartable, noneOwned);
    const before = structuredClone(p);
    commitStart(p, "9");
    expect([p.start, p.studyGrade, p.chapter]).toEqual(["9", "9", "9"]);
    expect({ ...p, start: null, studyGrade: "10", chapter: "10" }).toEqual(before);
    expect(p.badges).toEqual({});
    expect(p.grants).toEqual({});
    expect(onboardingStep(p, twoStartable, noneOwned)).toBe("move-in");
  });
});

describe("the name never leaves the device (R7)", () => {
  const sources = import.meta.glob<string>(["./onboarding.ts", "./onboarding-view.ts"], { query: "?raw", import: "default", eager: true });
  it("scans both modules", () => {
    expect(Object.keys(sources).sort()).toEqual(["./onboarding-view.ts", "./onboarding.ts"]);
  });
  for (const [file, source] of Object.entries(sources)) {
    it(`${file} has no console or network calls`, () => {
      for (const banned of ["console.", "fetch(", "XMLHttpRequest", "sendBeacon", "WebSocket"]) expect(source).not.toContain(banned);
    });
  }
});

describe("pickerOptions", () => {
  it("lists the startable, accessible entries in registry order", () => {
    expect(pickerOptions(twoStartable, noneOwned).map((e) => e.grade)).toEqual(["10", "9"]);
    expect(pickerOptions(chapters, noneOwned).map((e) => e.grade)).toEqual(["10"]);
  });
  it("leaves out a chapter sold separately until it is owned", () => {
    expect(pickerOptions(productNine, noneOwned).map((e) => e.grade)).toEqual(["10"]);
    expect(pickerOptions(productNine, new Set(["grade-9"])).map((e) => e.grade)).toEqual(["10", "9"]);
  });
});

describe("startPicker (the tap path)", () => {
  function setup() {
    const p = currentSaves.fresh();
    commitName(p, hana, twoStartable, noneOwned);
    const calls: string[] = [];
    const tap = startPicker({
      current: () => p,
      persist: () => { calls.push(`persist:${p.start}`); return true; },
      done: () => calls.push("done"),
    });
    return { p, calls, tap };
  }
  it("commits the start, persists once, then calls done", () => {
    const { p, calls, tap } = setup();
    expect(tap.choose("9")).toBe(true);
    expect([p.start, p.studyGrade, p.chapter]).toEqual(["9", "9", "9"]);
    expect(calls).toEqual(["persist:9", "done"]);
  });
  it("ignores taps after the first until reset", () => {
    const { p, calls, tap } = setup();
    tap.choose("9");
    expect(tap.choose("10")).toBe(false);
    expect([p.start, p.studyGrade, p.chapter]).toEqual(["9", "9", "9"]);
    expect(calls).toEqual(["persist:9", "done"]);
    tap.reset();
    expect(tap.choose("10")).toBe(true);
    expect(calls).toEqual(["persist:9", "done", "persist:10", "done"]);
  });
  it("ignores a value that is not a 級", () => {
    const { p, calls, tap } = setup();
    for (const bad of [undefined, "", "11", "準3"]) expect(tap.choose(bad)).toBe(false);
    expect(p.start).toBeNull();
    expect(calls).toEqual([]);
    expect(tap.choose("9")).toBe(true);
  });
});
