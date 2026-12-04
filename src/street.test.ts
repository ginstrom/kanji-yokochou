import { describe, expect, it } from "vitest";
import { newProgress, places } from "./progress";
import { canVisit, isStreetOpen, studioIsNew } from "./street";
import { currentSaves, openings } from "./test-support/fixtures/saves";
import { openingGarden } from "./test-support/fixtures/gardens";

describe("isStreetOpen (v5 opening)", () => {
  it("opens once the opening plant is planted", () => {
    for (const stage of ["planted", "sprout", "delivered"] as const) expect(isStreetOpen(openingGarden(stage)), stage).toBe(true);
    expect(isStreetOpen(newProgress().garden)).toBe(false);
    expect(isStreetOpen(openingGarden("seeds"))).toBe(false);
    expect(isStreetOpen(openingGarden("covered"))).toBe(false);
  });
});

describe("studioIsNew", () => {
  it("is false without the collar badge", () => {
    expect(studioIsNew(newProgress())).toBe(false);
  });

  it("is true while the badge is held and the door is unpainted", () => {
    const p = newProgress();
    p.badges["collar-10"] = { day: 200, run: 1 };
    p.chapter = "9";
    expect(studioIsNew(p)).toBe(true);
  });

  it("clears once the front door is painted", () => {
    const p = newProgress();
    p.badges["collar-10"] = { day: 200, run: 1 };
    p.homeDoor = "red";
    expect(studioIsNew(p)).toBe(false);
  });

  it("is false for a chapter 9 save with no badge", () => {
    const p = newProgress();
    p.chapter = "9";
    expect(studioIsNew(p)).toBe(false);
  });
});

describe("canVisit studio", () => {
  it("opens at 9級 and later, never at 10級", () => {
    const p = newProgress();
    expect(canVisit("studio", p, "10")).toBe(false);
    expect(canVisit("studio", p, "9")).toBe(true);
    expect(canVisit("studio", p, "8")).toBe(true);
    expect(canVisit("studio", p, "1")).toBe(true);
  });
});

describe("canVisit river (river-fishing 03)", () => {
  it("follows Mugi's shed: closed before the sprout, open at sprout and delivered", () => {
    for (const opening of openings) {
      const open = opening === "sprout" || opening === "delivered";
      expect(canVisit("river", currentSaves.garden(opening), "10"), opening).toBe(open);
      expect(canVisit("river", currentSaves.garden(opening), "9"), opening).toBe(open);
    }
    expect(canVisit("river", currentSaves.fresh(), "10")).toBe(false);
  });
});

describe("canVisit for every place (characterization)", () => {
  const fresh = { garden: true, park: false, paint: false, brush: false, pond: false, studio: false, review: true, trial: false, river: false };
  const streetOpen = { garden: true, park: true, paint: true, brush: true, pond: false, studio: false, review: true, trial: true, river: false };

  it("the tables cover every place", () => {
    expect(Object.keys(fresh).sort()).toEqual([...places].sort());
    expect(Object.keys(streetOpen).sort()).toEqual([...places].sort());
  });

  it.each(places)("%s on a fresh save and with the street open", (place) => {
    expect(canVisit(place, currentSaves.fresh(), "10")).toBe(fresh[place]);
    const open = currentSaves.garden("planted");
    expect(isStreetOpen(open.garden)).toBe(true);
    expect(canVisit(place, open, "10")).toBe(streetOpen[place]);
  });
});
