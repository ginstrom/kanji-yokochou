import { describe, expect, it } from "vitest";
import { finishScene, isBehind, newProgress, readSave, saveUnlessBehind, storedAhead } from "./progress";
import type { Progress } from "./progress";
import {
  addItem, addSeeds, backPay, baitCount, balance, buy, buyCheck, earn, grant, owns, pickGrab, place, placedAt, seedCount, spotOf, takeBackPayNote,
  takeBait, takeSeed, toyCount, unplace, unplacedDecorations, useToy,
} from "./rewards";
import { rates, shops } from "./catalog";
import type { CatalogId } from "./catalog";
import trialSource from "./trial.ts?raw";
import { memoryStorage } from "./test-support/memory-storage";
import { currentSaves, fixtureDay, passTrial } from "./test-support/fixtures/saves";

const p = () => newProgress(10);

describe("grant", () => {
  it("is idempotent for seeds", () => {
    const a = p();
    expect(grant(a, "quest:sprout", 5)?.items).toHaveLength(2);
    expect(a.grants["quest:sprout"]).toBe(5);
    expect(seedCount(a, "flower")).toBe(1);
    expect(seedCount(a, "komatsuna")).toBe(1);
    const after = structuredClone(a);
    expect(grant(a, "quest:sprout", 5)).toBeNull();
    expect(grant(a, "quest:sprout", 9)).toBeNull();
    expect(a).toEqual(after);
  });

  it("is idempotent for decorations", () => {
    const a = p();
    grant(a, "badge:collar-10", 3);
    expect(a.inventory.decorations).toEqual(["lantern-hanamaru"]);
    expect(owns(a, "lantern-hanamaru")).toBe(true);
    const after = structuredClone(a);
    expect(grant(a, "badge:collar-10", 4)).toBeNull();
    expect(a).toEqual(after);
  });

  it("adds acorns once for rank grants and never touches spent or today", () => {
    const a = p();
    const today = structuredClone(a.wallet.today);
    grant(a, "rank:shuji:土:C", 6);
    grant(a, "rank:shuji:土:C", 7);
    expect(a.wallet.earned).toBe(5);
    expect(a.wallet.spent).toBe(0);
    expect(a.wallet.today).toEqual(today);
  });

  it("does not duplicate an owned unique item but records the grant", () => {
    const a = p();
    a.inventory.decorations.push("lantern-hanamaru");
    a.inventory.tools.push("trowel");
    grant(a, "badge:collar-10", 3);
    grant(a, "quest:first-harvest", 3);
    expect(a.inventory.decorations).toEqual(["lantern-hanamaru"]);
    expect(a.inventory.tools).toEqual(["trowel"]);
    expect(a.grants["badge:collar-10"]).toBe(3);
  });

  it("records quest:park and changes nothing else", () => {
    const a = p();
    const before = structuredClone(a);
    grant(a, "quest:park", 4);
    expect(a).toEqual({ ...before, grants: { "quest:park": 4 } });
  });

  it("records nothing for an unknown spec", () => {
    const a = p();
    const before = structuredClone(a);
    expect(grant(a, "quest:unknown", 4)).toBeNull();
    expect(a).toEqual(before);
  });
});

describe("seeds", () => {
  it("adds and takes", () => {
    const a = p();
    addSeeds(a, "daikon", 2);
    expect(seedCount(a, "daikon")).toBe(2);
    expect(takeSeed(a, "daikon")).toBe(true);
    expect(takeSeed(a, "daikon")).toBe(true);
    expect(takeSeed(a, "daikon")).toBe(false);
    expect(seedCount(a, "daikon")).toBe(0);
  });

  it("rejects non-positive and non-integer counts", () => {
    const a = p();
    const before = structuredClone(a);
    for (const n of [0, -1, 1.5, NaN]) addSeeds(a, "daikon", n);
    expect(a).toEqual(before);
  });

  it("owns is false for seeds and unowned items", () => {
    const a = p();
    expect(owns(a, "sprinkler")).toBe(false);
    expect(owns(a, "flower" as never)).toBe(false);
  });
});

describe("two tabs", () => {
  it("a stale second tab cannot grant twice", () => {
    const storage = memoryStorage();
    const start = p();
    saveUnlessBehind(storage, "k", start, 10);
    const a = readSave(storage, "k", 10).progress;
    const b = readSave(storage, "k", 10).progress;
    grant(a, "quest:sprout", 10);
    expect(saveUnlessBehind(storage, "k", a, 10)).toBeNull();
    grant(b, "quest:sprout", 10);
    saveUnlessBehind(storage, "k", b, 10);
    const stored = readSave(storage, "k", 10).progress;
    expect(stored.inventory.seeds).toEqual({ flower: 1, komatsuna: 1 });
  });

  it("a stale tab lacking another tab's grant is behind and adopts the stored save", () => {
    const storage = memoryStorage();
    saveUnlessBehind(storage, "k", p(), 10);
    const a = readSave(storage, "k", 10).progress;
    const b = readSave(storage, "k", 10).progress;
    grant(a, "quest:sprout", 10);
    expect(saveUnlessBehind(storage, "k", a, 10)).toBeNull();
    const storedAfterA = readSave(storage, "k", 10).progress;
    grant(b, "rank:shuji:土:C", 10);
    expect(isBehind(b, storedAfterA)).toBe(true);
    expect(saveUnlessBehind(storage, "k", b, 10)).toEqual(storedAfterA);
    expect(readSave(storage, "k", 10).progress).toEqual(storedAfterA);
  });
});

describe("boundary", () => {
  it("trial.ts imports neither rewards nor catalog", () => {
    expect(trialSource).not.toMatch(/from "\.\/(rewards|catalog)"/);
  });
});

describe("earn and balance (step 19)", () => {
  it("pays a visit once per card per day and again the next day", () => {
    const a = p();
    expect(earn(a, { visit: "雨:order" }, 10)).toBe(1);
    expect(earn(a, { visit: "雨:order" }, 10)).toBe(0);
    expect(earn(a, { visit: "雨:write" }, 10)).toBe(1);
    expect(earn(a, { visit: "雨:order" }, 11)).toBe(1);
    expect(a.wallet.today).toEqual({ day: 11, cards: ["雨:order"], bonus: false });
    expect(a.wallet.earned).toBe(3);
  });

  it("pays the daily bonus once per day, the harvest every time", () => {
    const a = p();
    expect(earn(a, { bonus: true }, 10)).toBe(5);
    expect(earn(a, { bonus: true }, 10)).toBe(0);
    expect(earn(a, { bonus: true }, 11)).toBe(5);
    expect(earn(a, { harvest: true }, 11)).toBe(3);
    expect(earn(a, { harvest: true }, 11)).toBe(3);
    expect(a.wallet.earned).toBe(16);
  });

  it("AC9: 20 graded visits with repeats pay one point per distinct card", () => {
    const a = p();
    const cards = ["雨:order", "雨:write", "花:order", "花:write", "一:order", "一:write", "右:order", "右:write", "貝:order", "貝:write"] as const;
    for (let i = 0; i < 20; i++) earn(a, { visit: cards[i % 10] }, 10);
    expect(a.wallet.earned).toBe(10);
  });

  it("balance is earned minus spent and earn never writes spent", () => {
    const a = p();
    earn(a, { harvest: true }, 10);
    a.wallet.spent = 1;
    expect(balance(a)).toBe(2);
    earn(a, { visit: "雨:order" }, 10);
    expect(a.wallet.spent).toBe(1);
    expect(balance(a)).toBe(3);
  });

  it("a stale tab with less earned adopts the stored save and writes nothing", () => {
    const storage = memoryStorage();
    const a = p();
    const stale = structuredClone(a);
    earn(a, { visit: "雨:order" }, 10);
    expect(saveUnlessBehind(storage, "k", a, 10)).toBeNull();
    const written = storage.getItem("k");
    earn(stale, { harvest: true }, 10);
    stale.wallet.earned = 0;
    const adopted = saveUnlessBehind(storage, "k", stale, 10);
    expect(adopted?.wallet.earned).toBe(1);
    expect(storage.getItem("k")).toBe(written);
  });

  it("a stale tab without the rank grant adopts it and cannot pay it twice", () => {
    const storage = memoryStorage();
    const a = p();
    const stale = structuredClone(a);
    grant(a, "rank:shuji:雨:D", 10);
    saveUnlessBehind(storage, "k", a, 10);
    grant(stale, "rank:shuji:雨:D", 10);
    stale.wallet.earned = 0;
    delete stale.grants["rank:shuji:雨:D"];
    const adopted = saveUnlessBehind(storage, "k", stale, 10);
    expect(adopted?.grants["rank:shuji:雨:D"]).toBe(10);
    expect(grant(adopted!, "rank:shuji:雨:D", 10)).toBeNull();
    expect(adopted?.wallet.earned).toBe(3);
  });
});

const load = (save: unknown, day = 300) => {
  const storage = memoryStorage();
  storage.setItem("k", JSON.stringify(save));
  return readSave(storage, "k", day).progress;
};
const badge = { "collar-10": { day: 150, run: 1 } } as const;

/**
 * Play that back pay owes (step 20): 雨 at B and 土 at D, the seedling delivered and the painter's order painted, with
 * only the raincoat's park grant recorded.
 */
const owedSave = (): Progress => {
  const a = newProgress(290);
  a.ranks.shuji = { 雨: { cleared: 3, best: 40 }, 土: { cleared: 1, best: 0 } };
  finishScene(a, "sprout", 291);
  finishScene(a, "paint", 292);
  a.raincoat = { earned: true, wearing: false };
  grant(a, "quest:park", 292);
  return a;
};
/** A trial just passed in this tab: the collar badge is held, and back pay has not yet granted `badge:collar-10`. */
const passedTrial = (): Progress => passTrial(currentSaves.garden("planted"), fixtureDay);

describe("backPay (step 20)", () => {
  it("AC9: 雨 at B pays D, C and B once, with the note flagged for that day", () => {
    const a = p();
    a.ranks.shuji = { 雨: { cleared: 3, best: 40 } };
    expect(backPay(a, 20)).toEqual(["rank:shuji:雨:D", "rank:shuji:雨:C", "rank:shuji:雨:B"]);
    expect(a.wallet.earned).toBe(16);
    expect(a.notes.backPay).toBe(20);
    expect(a.grants["rank:shuji:雨:B"]).toBe(20);
  });

  it("is idempotent: a second call returns nothing and leaves the save byte-identical", () => {
    const a = owedSave();
    expect(backPay(a, 300).length).toBeGreaterThan(0);
    const before = JSON.stringify(a);
    expect(backPay(a, 300)).toEqual([]);
    expect(backPay(a, 301)).toEqual([]);
    expect(JSON.stringify(a)).toBe(before);
  });

  it("owes nothing to a fresh save and writes nothing", () => {
    const a = p();
    const before = JSON.stringify(a);
    expect(backPay(a, 20)).toEqual([]);
    expect(JSON.stringify(a)).toBe(before);
  });

  it("a save with 雨 B, 土 D, a delivered seedling and a painted order pays each once", () => {
    const a = owedSave();
    const paid = backPay(a, 300);
    expect(paid).toEqual([
      "rank:shuji:雨:D", "rank:shuji:雨:C", "rank:shuji:雨:B", "rank:shuji:土:D", "quest:sprout", "quest:paint",
    ]);
    expect(a.wallet.earned).toBe(3 + 5 + 8 + 3);
    expect(seedCount(a, "flower")).toBe(1);
    expect(seedCount(a, "komatsuna")).toBe(1);
    expect(seedCount(a, "red-flower")).toBe(1);
    expect(a.notes.backPay).toBe(300);
  });

  it("pays every saved tier whatever mode earned it (PD2), including A and S", () => {
    const a = p();
    a.ranks.shuji = { 水: { cleared: 5, best: 0 } };
    backPay(a, 20);
    expect(a.wallet.earned).toBe(3 + 5 + 8 + 12 + 20);
  });

  it("pays nothing for what the player did not earn", () => {
    const a = p();
    a.ranks.shuji = { 雨: { cleared: 0, best: 30 } };
    a.attempts.sprout = { hinted: true, retried: true };
    a.paint = { door: "red", flower: "red", count: 1 };
    a.garden = { ...a.garden, opening: "sprout", openingSeed: "flower" };
    expect(backPay(a, 20)).toEqual([]);
    expect(a.notes.backPay).toBeNull();
    expect(a.inventory).toEqual({ seeds: {}, tools: [], decorations: [], toys: {}, bait: {} });
  });

  it("gives the first-harvest 大根 packet to a save that harvested before grants existed", () => {
    const a = p();
    a.garden = { ...a.garden, harvested: 2 };
    expect(backPay(a, 20)).toEqual(["quest:first-harvest"]);
    expect(a.inventory.seeds).toEqual({ daikon: 1 });
    expect(a.inventory.tools).toEqual([]);
    expect(backPay(a, 21)).toEqual([]);
  });

  it("gives the badge lantern once, and records the raincoat without a note", () => {
    const a = p();
    a.badges = { ...badge };
    a.raincoat = { earned: true, wearing: false };
    expect(backPay(a, 20)).toEqual(["quest:park", "badge:collar-10"]);
    expect(a.inventory.decorations).toEqual(["lantern-hanamaru"]);
    const park = p();
    park.raincoat = { earned: true, wearing: false };
    expect(backPay(park, 20)).toEqual(["quest:park"]);
    expect(park.notes.backPay).toBeNull();
  });

  it("pays badge:collar-10 and the lantern once after a trial pass in the same tab (design §5.0)", () => {
    const a = passedTrial();
    expect(a.grants["badge:collar-10"]).toBeUndefined();
    expect(owns(a, "lantern-hanamaru")).toBe(false);
    expect(backPay(a, fixtureDay)).toContain("badge:collar-10");
    expect(a.inventory.decorations.filter((d) => d === "lantern-hanamaru")).toHaveLength(1);
    expect(a.grants["badge:collar-10"]).toBe(fixtureDay);
    expect(takeBackPayNote(a)).toContain("badge:collar-10");
    const before = JSON.stringify(a);
    expect(backPay(a, fixtureDay + 1)).toEqual([]);
    expect(JSON.stringify(a)).toBe(before);
  });

  it("never duplicates a unique item already held", () => {
    const a = p();
    a.badges = { ...badge };
    a.inventory.decorations.push("lantern-hanamaru");
    backPay(a, 20);
    expect(a.inventory.decorations).toEqual(["lantern-hanamaru"]);
  });

  it("does not touch evidence, the trial, badges or chapter", () => {
    const a = passedTrial();
    const keep = (q: typeof a) => JSON.stringify([q.evidence, q.trial, q.trials, q.badges, q.chapter, q.errand, q.srs, q.learning]);
    const before = keep(a);
    backPay(a, 300);
    expect(keep(a)).toBe(before);
  });

  it("keeps the earliest unseen note day when more arrives before the note is shown", () => {
    const a = p();
    a.ranks.shuji = { 雨: { cleared: 1, best: 0 } };
    backPay(a, 20);
    a.badges = { ...badge };
    backPay(a, 22);
    expect(a.notes.backPay).toBe(20);
    expect(takeBackPayNote(a)).toEqual(["rank:shuji:雨:D", "badge:collar-10"]);
    expect(takeBackPayNote(a)).toEqual([]);
  });
});

describe("takeBackPayNote (step 20)", () => {
  it("lists what arrived on the note day, once, and clears the flag", () => {
    const a = owedSave();
    backPay(a, 300);
    expect(takeBackPayNote(a)).toEqual([
      "rank:shuji:雨:D", "rank:shuji:雨:C", "rank:shuji:雨:B", "rank:shuji:土:D", "quest:sprout", "quest:paint",
    ]);
    expect(a.notes.backPay).toBeNull();
    expect(takeBackPayNote(a)).toEqual([]);
  });

  it("lists only what back pay granted: not earlier grants, play rewards earned since, story packets or recorded-only grants", () => {
    const a = p();
    a.grants = { "story:first-packets": 300, "quest:park": 300, "quest:sprout": 100 };
    a.ranks.shuji = { 雨: { cleared: 1, best: 0 } };
    backPay(a, 300);
    grant(a, "rank:shuji:土:D", 300); // cleared in play after the back pay, same day
    grant(a, "quest:first-harvest", 301); // earned in play, its card already shown
    expect(takeBackPayNote(a)).toEqual(["rank:shuji:雨:D"]);
    expect(a.notes).toEqual({ backPay: null });
  });

  it("never lists an item twice: the 大根 packet from the harvest card is not back-paid again", () => {
    const a = p();
    a.garden = { ...a.garden, harvested: 1 };
    grant(a, "quest:first-harvest", 300);
    expect(backPay(a, 301)).toEqual([]);
    expect(a.notes.backPay).toBeNull();
    expect(takeBackPayNote(a)).toEqual([]);
  });

  it("is empty with nothing pending", () => {
    const a = p();
    expect(takeBackPayNote(a)).toEqual([]);
  });
});

describe("back pay and two tabs (step 20)", () => {
  const stalePair = () => {
    const storage = memoryStorage();
    storage.setItem("k", JSON.stringify(owedSave()));
    const a = readSave(storage, "k", 300).progress;
    const b = readSave(storage, "k", 300).progress;
    return { storage, a, b };
  };

  it("both tabs back-pay the same save: the stored save holds each grant once", () => {
    const { storage, a, b } = stalePair();
    backPay(a, 300);
    expect(saveUnlessBehind(storage, "k", a, 300)).toBeNull();
    backPay(b, 300);
    expect(saveUnlessBehind(storage, "k", b, 300)).toBeNull();
    const stored = readSave(storage, "k", 300).progress;
    expect(stored.wallet.earned).toBe(19);
    expect(seedCount(stored, "flower")).toBe(1);
    expect(backPay(stored, 300)).toEqual([]);
  });

  it("a tab that has not back-paid is behind a tab that has, and adopts without paying twice", () => {
    const { storage, a, b } = stalePair();
    backPay(a, 300);
    saveUnlessBehind(storage, "k", a, 300);
    const stored = readSave(storage, "k", 300).progress;
    b.ranks.shuji = { ...b.ranks.shuji, 水: { cleared: 1, best: 0 } };
    expect(isBehind(b, stored)).toBe(true);
    const adopted = saveUnlessBehind(storage, "k", b, 300)!;
    expect(adopted.wallet.earned).toBe(19);
    expect(backPay(adopted, 300)).toEqual([]);
    expect(adopted.wallet.earned).toBe(19);
  });

  it("B1: a stale tab holding a note another tab showed keeps its own progress, and the letter does not come back", () => {
    const { storage, a, b } = stalePair();
    backPay(a, 300);
    backPay(b, 300);
    saveUnlessBehind(storage, "k", a, 300);
    takeBackPayNote(a);
    expect(saveUnlessBehind(storage, "k", a, 300)).toBeNull();
    // B grades a card and sows a seed while stale.
    b.srs.done += 1;
    b.garden = { ...b.garden, sown: b.garden.sown + 1 };
    expect(b.notes.backPay).toBe(300);
    expect(saveUnlessBehind(storage, "k", b, 300)).toBeNull();
    const stored = readSave(storage, "k", 300).progress;
    expect(stored.srs.done).toBe(b.srs.done);
    expect(stored.garden.sown).toBe(b.garden.sown);
    expect(stored.notes.backPay).toBeNull();
    expect(b.notes.backPay).toBeNull();
    expect(stored.wallet.earned).toBe(19);
  });

  it("N2: a tab that back-pays on a later day than the tab that showed the letter does not bring it back", () => {
    const { storage, a, b } = stalePair();
    backPay(a, 300);
    saveUnlessBehind(storage, "k", a, 300);
    takeBackPayNote(a);
    saveUnlessBehind(storage, "k", a, 300);
    backPay(b, 301); // B never saw A's save: it pays the same grants a day later
    expect(b.notes.backPay).toBe(301);
    expect(saveUnlessBehind(storage, "k", b, 301)).toBeNull();
    expect(readSave(storage, "k", 301).progress.notes.backPay).toBeNull();
  });

  it("a note with new grants the stored save lacks is not stale", () => {
    const storage = memoryStorage();
    const a = p();
    saveUnlessBehind(storage, "k", a, 300);
    a.ranks.shuji = { 雨: { cleared: 1, best: 0 } };
    backPay(a, 300);
    expect(isBehind(a, readSave(storage, "k", 300).progress)).toBe(false);
    expect(saveUnlessBehind(storage, "k", a, 300)).toBeNull();
    expect(readSave(storage, "k", 300).progress.notes.backPay).toBe(300);
  });

  it("N3: a tool or decoration in the stored save that this tab lacks makes it behind (inventory only ever grows; steps 22 and 23 must revisit this rule if a tool is ever consumed or an item sold)", () => {
    const stored = p();
    stored.inventory.tools.push("trowel");
    const next = p();
    expect(isBehind(next, stored)).toBe(true);
    next.inventory.tools.push("trowel", "sprinkler");
    expect(isBehind(next, stored)).toBe(false);
  });

  it("the lantern back pay paid after a trial pass is not stale, and a stale tab without it is behind", () => {
    const storage = memoryStorage();
    storage.setItem("k", JSON.stringify(passedTrial()));
    const a = readSave(storage, "k", 300).progress;
    const b = readSave(storage, "k", 300).progress;
    backPay(a, 301);
    saveUnlessBehind(storage, "k", a, 301);
    const stored = readSave(storage, "k", 301).progress;
    expect(stored.inventory.decorations).toContain("lantern-hanamaru");
    expect(isBehind(b, stored)).toBe(true);
    expect(isBehind(a, stored)).toBe(false);
  });
});

describe("a played save with no grants recorded (step 20)", () => {
  it("rank tiers and quests earned back-pay once", () => {
    const a = load({ ...currentSaves.rich(), grants: {}, notes: { backPay: null }, inventory: { seeds: {}, tools: [], decorations: [], toys: {}, bait: {} } });
    const paid = backPay(a, 300);
    expect(paid).toContain("quest:sprout");
    expect(paid).toContain("quest:first-harvest");
    expect(paid).toContain("rank:shuji:雨:S");
    expect(a.inventory.seeds.daikon).toBe(1);
    expect(a.inventory.tools).toEqual([]);
    expect(backPay(a, 301)).toEqual([]);
  });
});

describe("buy and shops.mugi (step 21)", () => {
  const rich = (earned: number, spent = 0): Progress => {
    const a = p();
    a.wallet.earned = earned;
    a.wallet.spent = spent;
    return a;
  };

  it("buys a かかし with exactly 60: balance 0, one かかし, spent 60", () => {
    const a = rich(60);
    expect(buy(a, "scarecrow")).toBe(true);
    expect(balance(a)).toBe(0);
    expect(a.wallet.spent).toBe(60);
    expect(a.inventory.decorations).toEqual(["scarecrow"]);
  });

  it("never buys a unique item twice", () => {
    const a = rich(200);
    buy(a, "scarecrow");
    const before = structuredClone(a);
    expect(buy(a, "scarecrow")).toBe(false);
    expect(a).toEqual(before);
  });

  it("refuses without enough どんぐり and changes nothing", () => {
    const a = rich(59);
    const before = structuredClone(a);
    expect(buy(a, "scarecrow")).toBe(false);
    expect(a).toEqual(before);
    const b = rich(100, 41);
    expect(buy(b, "scarecrow")).toBe(false);
    expect(b.wallet.spent).toBe(41);
  });

  it("buys seeds any number of times", () => {
    const a = rich(20);
    addSeeds(a, "flower", 1);
    expect(buy(a, "flower")).toBe(true);
    expect(buy(a, "flower")).toBe(true);
    expect(seedCount(a, "flower")).toBe(3);
    expect(a.wallet.spent).toBe(20);
    expect(buy(a, "flower")).toBe(false);
  });

  it("puts a tool in tools once", () => {
    const a = rich(240);
    expect(buy(a, "sprinkler")).toBe(true);
    expect(a.inventory.tools).toEqual(["sprinkler"]);
    expect(buy(a, "sprinkler")).toBe(false);
    expect(a.wallet.spent).toBe(120);
  });

  it("refuses the trowel, the hanamaru lantern and unknown ids", () => {
    for (const id of ["trowel", "lantern-hanamaru", "nope", "__proto__", "toString"]) {
      const a = rich(1000);
      const before = structuredClone(a);
      expect(buy(a, id as CatalogId), id).toBe(false);
      expect(a).toEqual(before);
    }
  });

  it("refuses an item owned through a grant", () => {
    const a = rich(1000);
    a.inventory.decorations.push("lantern");
    expect(buy(a, "lantern")).toBe(false);
    expect(a.wallet.spent).toBe(0);
  });

  it("writes no grants and never touches earned or today's caps", () => {
    const a = rich(300);
    const { grants, wallet: { earned, today } } = structuredClone(a);
    for (const id of shops.mugi) buy(a, id);
    expect(a.grants).toEqual(grants);
    expect(a.wallet.earned).toBe(earned);
    expect(a.wallet.today).toEqual(today);
    expect(a.wallet.spent).toBe(10 + 10 + 15 + 15 + 20 + 120 + 60 + 40); // the たぬき (100) no longer fits
    expect(a.inventory.decorations).toEqual(["scarecrow", "lantern"]);
  });

  it("offers seeds, then the sprinkler, then decorations, without the trowel or the hanamaru lantern", () => {
    expect(shops.mugi).toEqual(
      ["flower", "komatsuna", "red-flower", "blue-flower", "daikon", "sprinkler", "scarecrow", "lantern", "tanuki"],
    );
  });
});

describe("purchases and two tabs (step 21)", () => {
  /** Both tabs load the same stored save (earned 60, or `earned`). */
  const tabs = (earned = 60) => {
    const storage = memoryStorage();
    const start = p();
    start.wallet.earned = earned;
    saveUnlessBehind(storage, "k", start, 10);
    return { storage, a: readSave(storage, "k", 10).progress, b: readSave(storage, "k", 10).progress };
  };
  const stored = (storage: Storage) => readSave(storage, "k", 10).progress;

  it("the same かかし in two tabs: storage holds one かかし and spent 60, whichever tab wins", () => {
    const { storage, a, b } = tabs();
    expect(buy(a, "scarecrow")).toBe(true);
    expect(saveUnlessBehind(storage, "k", a, 10)).toBeNull();
    expect(buy(b, "scarecrow")).toBe(true);
    saveUnlessBehind(storage, "k", b, 10); // equal spent: isBehind alone lets this write through
    expect(stored(storage).inventory.decorations).toEqual(["scarecrow"]);
    expect(stored(storage).wallet.spent).toBe(60);
  });

  it("the shop checks storage before buying: a stale tab adopts the other tab's purchase and does not buy", () => {
    const { storage, a, b } = tabs();
    buy(a, "scarecrow");
    saveUnlessBehind(storage, "k", a, 10);
    const adopted = storedAhead(storage, "k", b, 10)?.progress;
    expect(adopted).toBeDefined();
    expect(adopted!.inventory.decorations).toEqual(["scarecrow"]);
    expect(buy(adopted!, "scarecrow")).toBe(false);
    expect(balance(adopted!)).toBe(0);
  });

  it("a stale tab is not ahead of a save it already holds", () => {
    const { storage, a } = tabs();
    expect(storedAhead(storage, "k", a, 10)).toBeNull();
    buy(a, "lantern");
    expect(storedAhead(storage, "k", a, 10)).toBeNull();
    saveUnlessBehind(storage, "k", a, 10);
    expect(storedAhead(storage, "k", a, 10)).toBeNull();
  });

  it("storedAhead never throws: no save, or an unreadable one, is not ahead", () => {
    const storage = memoryStorage();
    expect(storedAhead(storage, "k", p(), 10)).toBeNull();
    storage.setItem("k", "{oops");
    expect(storedAhead(storage, "k", p(), 10)).toBeNull();
  });

  it("storedAhead passes on readSave's trialReset, so the caller saves the sanitized run and shows the message (review N2)", () => {
    const storage = memoryStorage();
    const save = currentSaves.activeTrial();
    storage.setItem("k", JSON.stringify({ ...save, trial: { ...save.trial, order: [...save.trial!.order.slice(0, 7), "t10-order-gone-01"] } }));
    const ahead = storedAhead(storage, "k", newProgress(fixtureDay), fixtureDay);
    expect(ahead).not.toBeNull();
    expect(ahead!.trialReset).toBe(true);
    expect(ahead!.progress.trial).toBeNull();
    const { storage: s2, a } = tabs();
    buy(a, "flower");
    saveUnlessBehind(s2, "k", a, 10);
    expect(storedAhead(s2, "k", p(), 10)?.trialReset).toBe(false);
  });

  it("different items at equal spent (ちょうちん 40 vs seeds): isBehind alone loses one; the pre-buy check keeps both", () => {
    // Without the check: A buys the lantern, B (stale) buys four seeds one by one. B's first seed is behind A's spent
    // 40, so B adopts instead of writing: nothing is lost.
    {
      const { storage, a, b } = tabs(100);
      buy(a, "lantern");
      saveUnlessBehind(storage, "k", a, 10);
      buy(b, "flower");
      expect(saveUnlessBehind(storage, "k", b, 10)).not.toBeNull();
      expect(stored(storage).inventory.decorations).toEqual(["lantern"]);
      expect(stored(storage).wallet.spent).toBe(40);
    }
    // Equal prices, different seeds (赤い花 15 vs 青い花 15): isBehind alone lets B's write replace A's purchase.
    {
      const { storage, a, b } = tabs(100);
      buy(a, "red-flower");
      saveUnlessBehind(storage, "k", a, 10);
      buy(b, "blue-flower");
      expect(saveUnlessBehind(storage, "k", b, 10)).toBeNull();
      expect(stored(storage).inventory.seeds).toEqual({ "blue-flower": 1 }); // A's 赤い花 is lost: the known limit
    }
    // With the shop's pre-buy check, B adopts A's save first and then buys on top of it: both purchases are kept.
    {
      const { storage, a, b } = tabs(100);
      buy(a, "red-flower");
      saveUnlessBehind(storage, "k", a, 10);
      const fresh = storedAhead(storage, "k", b, 10)?.progress ?? b;
      expect(buy(fresh, "blue-flower")).toBe(true);
      expect(saveUnlessBehind(storage, "k", fresh, 10)).toBeNull();
      expect(stored(storage).inventory.seeds).toEqual({ "red-flower": 1, "blue-flower": 1 });
      expect(stored(storage).wallet.spent).toBe(30);
    }
  });

  it("a stale tab that did something else adopts a stored purchase rather than writing over it", () => {
    const { storage, a, b } = tabs();
    buy(a, "komatsuna");
    saveUnlessBehind(storage, "k", a, 10);
    addSeeds(b, "flower", 1); // any change in a tab that never saw A's purchase
    expect(saveUnlessBehind(storage, "k", b, 10)?.wallet.spent).toBe(10);
    expect(stored(storage).inventory.seeds).toEqual({ komatsuna: 1 });
  });

  it("can never overspend across tabs: the adopted save has 0 left and cannot buy", () => {
    const { storage, a, b } = tabs();
    buy(a, "scarecrow");
    saveUnlessBehind(storage, "k", a, 10);
    const fresh = storedAhead(storage, "k", b, 10)!.progress;
    expect(buy(fresh, "lantern")).toBe(false);
    expect(fresh.wallet.spent).toBe(60);
  });
});

describe("place and unplace (step 23)", () => {
  const home = (...ids: ("scarecrow" | "lantern" | "tanuki" | "lantern-hanamaru")[]): Progress => {
    const a = p();
    a.inventory.decorations = [...ids];
    return a;
  };
  const plot = (cell: number, stage: "hole" | "covered" | "growing" = "hole") => ({
    cell, stage, seed: stage === "hole" ? null : "flower" as const, plantedOn: null, wateredOn: null, grewOn: null, growth: 0 as const,
  });

  it("places an owned decoration on an empty cell or a front spot", () => {
    const a = home("scarecrow", "lantern");
    expect(place(a, "scarecrow", { cell: 3 })).toBe(true);
    expect(place(a, "lantern", { front: "door" })).toBe(true);
    expect(a.placements).toEqual({ garden: { 3: "scarecrow" }, front: { door: "lantern" } });
    expect(spotOf(a, "scarecrow")).toEqual({ cell: 3 });
    expect(spotOf(a, "lantern")).toEqual({ front: "door" });
    expect(placedAt(a, { cell: 3 })).toBe("scarecrow");
    expect(placedAt(a, { front: "post" })).toBeUndefined();
    expect(unplacedDecorations(a)).toEqual([]);
  });

  it("refuses an unowned decoration, a bad cell, a plot cell of any stage and a spot held by another", () => {
    const a = home("scarecrow", "lantern", "tanuki");
    a.garden = { ...a.garden, plots: [plot(1, "hole"), plot(4, "covered"), plot(5, "growing")] };
    place(a, "lantern", { cell: 6 });
    place(a, "tanuki", { front: "fence" });
    const before = structuredClone(a);
    for (const spot of [{ cell: 1 }, { cell: 4 }, { cell: 5 }, { cell: 12 }, { cell: -1 }, { cell: 1.5 }, { cell: 6 }]) {
      expect(place(a, "scarecrow", spot), JSON.stringify(spot)).toBe(false);
    }
    expect(place(a, "scarecrow", { front: "fence" })).toBe(false);
    expect(place(a, "lantern-hanamaru", { cell: 7 })).toBe(false);
    expect(place(a, "scarecrow", { front: "roof" as "door" })).toBe(false);
    expect(a).toEqual(before);
  });

  it("moves a placed decoration so it stands in exactly one spot, and refuses its current spot", () => {
    const a = home("scarecrow");
    place(a, "scarecrow", { cell: 3 });
    expect(place(a, "scarecrow", { cell: 3 })).toBe(false);
    expect(place(a, "scarecrow", { front: "door" })).toBe(true);
    expect(a.placements).toEqual({ garden: {}, front: { door: "scarecrow" } });
    expect(place(a, "scarecrow", { front: "door" })).toBe(false);
    expect(place(a, "scarecrow", { cell: 9 })).toBe(true);
    expect(a.placements).toEqual({ garden: { 9: "scarecrow" }, front: {} });
  });

  it("unplace empties the spot, keeps the decoration in the inventory and refuses when not placed", () => {
    const a = home("scarecrow", "tanuki");
    expect(unplace(a, "scarecrow")).toBe(false);
    place(a, "scarecrow", { cell: 3 });
    place(a, "tanuki", { front: "post" });
    const inventory = structuredClone(a.inventory);
    expect(unplace(a, "scarecrow")).toBe(true);
    expect(a.placements).toEqual({ garden: {}, front: { post: "tanuki" } });
    expect(a.inventory).toEqual(inventory);
    expect(unplace(a, "scarecrow")).toBe(false);
    expect(unplacedDecorations(a)).toEqual(["scarecrow"]);
  });

  it("placing never changes the inventory, the wallet or the grants", () => {
    const a = home("scarecrow");
    const { inventory, wallet, grants } = structuredClone(a);
    place(a, "scarecrow", { cell: 0 });
    place(a, "scarecrow", { front: "fence" });
    unplace(a, "scarecrow");
    expect({ inventory: a.inventory, wallet: a.wallet, grants: a.grants }).toEqual({ inventory, wallet, grants });
  });

  it("two tabs: a placement never makes a stale tab adopt a save, and no progress is dropped (rule 5a)", () => {
    const storage = memoryStorage();
    const start = home("scarecrow");
    saveUnlessBehind(storage, "k", start, 10);
    const a = readSave(storage, "k", 10).progress;
    const b = readSave(storage, "k", 10).progress;
    place(a, "scarecrow", { cell: 3 });
    expect(saveUnlessBehind(storage, "k", a, 10)).toBeNull();
    // The stale tab earns something unrelated: it is not behind (placements are not progress), so it writes.
    grant(b, "rank:shuji:土:C", 10);
    const stored = readSave(storage, "k", 10).progress;
    expect(isBehind(b, stored)).toBe(false);
    expect(saveUnlessBehind(storage, "k", b, 10)).toBeNull();
    const last = readSave(storage, "k", 10).progress;
    expect(last.wallet.earned).toBe(5);
    expect(last.inventory.decorations).toEqual(["scarecrow"]);
    // Putting away in a tab that holds every item is never behind either.
    const afterA = structuredClone(a);
    unplace(afterA, "scarecrow");
    expect(isBehind(afterA, a)).toBe(false);
  });

  it("keeps rule 5a: a decoration stays in the inventory whatever its placement", () => {
    const a = home("scarecrow");
    const stored = structuredClone(a);
    place(a, "scarecrow", { cell: 2 });
    expect(isBehind(a, stored)).toBe(false);
    unplace(a, "scarecrow");
    expect(isBehind(a, stored)).toBe(false);
    expect(isBehind(stored, a)).toBe(false);
  });
});

describe("one item of each kind, through grant and buy (characterization)", () => {
  const rich = () => {
    const a = p();
    a.wallet.earned = 500;
    return a;
  };

  it("grant: seeds stack", () => {
    const a = p();
    grant(a, "quest:paint", 1);
    grant(a, "quest:sprout", 2);
    grant(a, "story:first-packets", 3);
    expect(a.inventory.seeds).toEqual({ "red-flower": 1, flower: 2, komatsuna: 2 });
    expect(a.inventory.tools).toEqual([]);
    expect(a.inventory.decorations).toEqual([]);
  });

  it("grant: the first harvest gives one 大根 packet and no trowel; a decoration is added once", () => {
    const a = p();
    const card = grant(a, "quest:first-harvest", 1);
    grant(a, "badge:collar-10", 1);
    expect(card?.line).toContain("<ruby>大根<rt aria-hidden=\"true\">だいこん</rt></ruby>の");
    expect(card?.acorns).toBe(0);
    expect(a.inventory.tools).toEqual([]);
    expect(a.inventory.decorations).toEqual(["lantern-hanamaru"]);
    expect(a.inventory.seeds).toEqual({ daikon: 1 });
  });

  it("grant: a held tool or decoration is skipped while the grant is still recorded", () => {
    const a = p();
    a.inventory.tools.push("trowel");
    a.inventory.decorations.push("lantern-hanamaru");
    grant(a, "quest:first-harvest", 1);
    grant(a, "badge:collar-10", 2);
    expect(a.inventory.tools).toEqual(["trowel"]);
    expect(a.inventory.decorations).toEqual(["lantern-hanamaru"]);
    expect(a.grants).toEqual({ "quest:first-harvest": 1, "badge:collar-10": 2 });
  });

  it("grant: toys stack across days and touch neither tools nor decorations", () => {
    const a = p();
    const counts: Record<string, number> = {};
    for (const day of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const toy = pickGrab(a, day)!;
      counts[toy] = (counts[toy] ?? 0) + 1;
      expect(toyCount(a, toy)).toBe(counts[toy]);
    }
    expect(a.inventory.toys).toEqual(counts);
    expect(a.inventory.tools).toEqual([]);
    expect(a.inventory.decorations).toEqual([]);
    expect(a.wallet).toEqual(p().wallet);
  });

  it("buy: a seed stacks and charges its price each time", () => {
    const a = rich();
    expect(buy(a, "daikon")).toBe(true);
    expect(buy(a, "daikon")).toBe(true);
    expect(seedCount(a, "daikon")).toBe(2);
    expect(a.wallet.spent).toBe(40);
    expect(a.wallet.earned).toBe(500);
    expect(a.grants).toEqual({});
  });

  it("buy: a tool goes to tools, once; a second purchase is refused and charges nothing", () => {
    const a = rich();
    expect(buy(a, "sprinkler")).toBe(true);
    expect(a.inventory.tools).toEqual(["sprinkler"]);
    expect(a.inventory.decorations).toEqual([]);
    expect(a.wallet.spent).toBe(120);
    const after = structuredClone(a);
    expect(buy(a, "sprinkler")).toBe(false);
    expect(a).toEqual(after);
  });

  it("buy: a decoration goes to decorations, once; a second purchase is refused and charges nothing", () => {
    const a = rich();
    expect(buy(a, "scarecrow")).toBe(true);
    expect(a.inventory.decorations).toEqual(["scarecrow"]);
    expect(a.inventory.tools).toEqual([]);
    expect(a.wallet.spent).toBe(60);
    const after = structuredClone(a);
    expect(buy(a, "scarecrow")).toBe(false);
    expect(a).toEqual(after);
  });

  it("buy: a decoration held through a grant is refused", () => {
    const a = rich();
    a.inventory.decorations.push("lantern");
    const after = structuredClone(a);
    expect(buy(a, "lantern")).toBe(false);
    expect(a).toEqual(after);
  });

  it("buy: a toy, a trowel and the hanamaru lantern are never on offer, so nothing changes", () => {
    const a = rich();
    const before = structuredClone(a);
    for (const id of ["sparkler", "bubbles", "pinwheel", "balloon", "trowel", "lantern-hanamaru"] as const) expect(buy(a, id)).toBe(false);
    expect(a).toEqual(before);
  });
});

describe("the tackle shop (river-fishing 03, C4)", () => {
  /** A fresh save with `n` どんぐり to spend (the purchase tests above build their wallets the same way). */
  const funded = (n: number): Progress => {
    const a = p();
    a.wallet.earned = n;
    return a;
  };
  /** A fresh save holding `worms` worms and no rod, bought in packs and then used (PD4 fixtures). */
  const holding = (worms: number, extra = 0): Progress => {
    const packs = Math.ceil(worms / 5);
    const a = funded(packs * 5 + extra);
    for (let i = 0; i < packs; i++) expect(buy(a, "worms", "tackle")).toBe(true);
    while (baitCount(a) > worms) expect(takeBait(a)).toBe(true);
    expect(baitCount(a)).toBe(worms);
    return a;
  };

  it("AC2: with exactly 40, 竹の つりざお leaves 0 and gives the rod and 3 worms", () => {
    const a = funded(40);
    expect(buyCheck(a, "rod-bamboo", "tackle")).toBe("ok");
    expect(buy(a, "rod-bamboo", "tackle")).toBe(true);
    expect(balance(a)).toBe(0);
    expect(a.wallet.spent).toBe(40);
    expect(owns(a, "rod-bamboo")).toBe(true);
    expect(a.inventory.tools).toEqual(["rod-bamboo"]);
    expect(baitCount(a)).toBe(3);
    expect(a.inventory.bait).toEqual({ worms: 3 });
  });

  it("each shop sells only its own offers: no rod from Mugi, no lantern from the tackle shop", () => {
    const a = funded(1000);
    const before = structuredClone(a);
    expect(buyCheck(a, "rod-bamboo")).toBe("unavailable");
    expect(buy(a, "rod-bamboo")).toBe(false);
    expect(buyCheck(a, "worms", "mugi")).toBe("unavailable");
    expect(buy(a, "worms", "mugi")).toBe(false);
    expect(buyCheck(a, "lantern", "tackle")).toBe("unavailable");
    expect(buy(a, "lantern", "tackle")).toBe(false);
    for (const id of ["koinobori", "medaka-tank", "trowel", "nope", "__proto__", "toString"]) {
      expect(buyCheck(a, id as CatalogId, "tackle"), id).toBe("unavailable");
      expect(buy(a, id as CatalogId, "tackle"), id).toBe(false);
    }
    expect(a).toEqual(before);
  });

  it("buyCheck reports held, requires, short and ok in that order; the reel rod sits beside the bamboo rod", () => {
    const a = funded(40 + 149);
    expect(buyCheck(a, "rod-reel", "tackle")).toBe("requires");
    expect(buy(a, "rod-reel", "tackle")).toBe(false);
    expect(buy(a, "rod-bamboo", "tackle")).toBe(true);
    expect(buyCheck(a, "rod-bamboo", "tackle")).toBe("held");
    expect(buyCheck(a, "rod-reel", "tackle")).toBe("short");
    const short = structuredClone(a);
    expect(buy(a, "rod-reel", "tackle")).toBe(false);
    expect(a).toEqual(short);
    a.wallet.earned += 1;
    expect(buyCheck(a, "rod-reel", "tackle")).toBe("ok");
    expect(buy(a, "rod-reel", "tackle")).toBe(true);
    expect(a.inventory.tools).toEqual(["rod-bamboo", "rod-reel"]);
    expect(balance(a)).toBe(0);
    expect(buyCheck(a, "rod-reel", "tackle")).toBe("held");
    expect(buyCheck(a, "rod-bamboo", "tackle")).toBe("held");
  });

  it("requires is reported even with 150 to spend, and held before short", () => {
    const rich = funded(150);
    expect(buyCheck(rich, "rod-reel", "tackle")).toBe("requires");
    const broke = funded(40);
    expect(buy(broke, "rod-bamboo", "tackle")).toBe(true);
    expect(buyCheck(broke, "rod-bamboo", "tackle")).toBe("held");
    expect(buyCheck(broke, "worms", "tackle")).toBe("short");
  });

  it("worms: +5 and spent +5 per pack", () => {
    const a = funded(10);
    expect(buy(a, "worms", "tackle")).toBe(true);
    expect(baitCount(a)).toBe(5);
    expect(a.wallet.spent).toBe(5);
    expect(buy(a, "worms", "tackle")).toBe(true);
    expect(baitCount(a)).toBe(10);
    expect(a.wallet.spent).toBe(10);
    expect(buyCheck(a, "worms", "tackle")).toBe("short");
  });

  it("PD4: at 15 worms a pack fills to 20; from 16 to 20 it is full and nothing changes", () => {
    const at15 = holding(15, 5);
    expect(buyCheck(at15, "worms", "tackle")).toBe("ok");
    expect(buy(at15, "worms", "tackle")).toBe(true);
    expect(baitCount(at15)).toBe(rates.baitCap);
    for (const n of [16, 17, 18, 19, 20]) {
      const a = holding(n, 100);
      expect(buyCheck(a, "worms", "tackle"), String(n)).toBe("full");
      const before = structuredClone(a);
      expect(buy(a, "worms", "tackle"), String(n)).toBe(false);
      expect(a).toEqual(before);
    }
  });

  it("full is reported before short", () => {
    const a = holding(16);
    expect(balance(a)).toBe(0);
    expect(buyCheck(a, "worms", "tackle")).toBe("full");
  });

  it("the rod's bonus worms are clamped to the cap: 19 worms and a rod make 20, not 22", () => {
    const a = holding(19, 40);
    expect(buy(a, "rod-bamboo", "tackle")).toBe(true);
    expect(baitCount(a)).toBe(20);
    expect(owns(a, "rod-bamboo")).toBe(true);
  });

  it("addItem with bait adds counts clamped to the cap (the path give and the rod's bonus share)", () => {
    const a = p();
    addItem(a, "worms", 3);
    expect(baitCount(a)).toBe(3);
    addItem(a, "worms", 30);
    expect(baitCount(a)).toBe(rates.baitCap);
    expect(a.wallet).toEqual(p().wallet);
    expect(a.grants).toEqual({});
  });

  it("takeBait: one worm per call; false with nothing changed at 0; never touches the wallet", () => {
    const a = funded(5);
    expect(baitCount(a)).toBe(0);
    const empty = structuredClone(a);
    expect(takeBait(a)).toBe(false);
    expect(a).toEqual(empty);
    expect(buy(a, "worms", "tackle")).toBe(true);
    const wallet = structuredClone(a.wallet);
    for (let left = 4; left >= 0; left--) {
      expect(takeBait(a)).toBe(true);
      expect(baitCount(a)).toBe(left);
    }
    expect(a.wallet).toEqual(wallet);
    const spent = structuredClone(a);
    expect(takeBait(a, "worms")).toBe(false);
    expect(a).toEqual(spent);
  });

  it("no purchase or worm used writes grants or wallet.earned", () => {
    const a = funded(500);
    const { grants, wallet: { earned, today } } = structuredClone(a);
    expect(buy(a, "rod-bamboo", "tackle")).toBe(true);
    expect(buy(a, "worms", "tackle")).toBe(true);
    expect(buy(a, "rod-reel", "tackle")).toBe(true);
    expect(takeBait(a)).toBe(true);
    expect(a.grants).toEqual(grants);
    expect(a.wallet.earned).toBe(earned);
    expect(a.wallet.today).toEqual(today);
    expect(a.wallet.spent).toBe(40 + 5 + 150);
  });

  it("the river gifts are decorations with no どんぐり, granted once", () => {
    const a = p();
    expect(grant(a, "quest:river-tier1", 3)?.acorns).toBe(0);
    expect(grant(a, "quest:river-all", 4)?.acorns).toBe(0);
    expect(grant(a, "quest:river-tier1", 5)).toBeNull();
    expect(a.inventory.decorations).toEqual(["koinobori", "medaka-tank"]);
    expect(a.wallet).toEqual(p().wallet);
    expect(a.grants).toEqual({ "quest:river-tier1": 3, "quest:river-all": 4 });
  });

  it("Mugi's items still buy exactly as before with the default shop", () => {
    for (const id of shops.mugi) {
      const viaDefault = funded(200);
      const viaMugi = funded(200);
      expect(buy(viaDefault, id)).toBe(true);
      expect(buy(viaMugi, id, "mugi")).toBe(true);
      expect(viaDefault).toEqual(viaMugi);
      expect(viaDefault.inventory.bait).toEqual({});
    }
  });

  it("useToy and takeBait are separate: playing a toy leaves the worms alone", () => {
    const a = holding(5);
    const toy = pickGrab(a, 3)!;
    expect(useToy(a, toy, 3)).toBe(true);
    expect(baitCount(a)).toBe(5);
  });
});

describe("single writer of inventory.bait (R11)", () => {
  const sources = import.meta.glob<string>(["./**/*.ts", "!./**/*.test.ts"], { query: "?raw", import: "default", eager: true });
  // An assignment to inventory.bait or one of its keys, a delete, or an increment or decrement.
  const write = /inventory\.bait(\[[^\]]*\]|\.\w+)?\s*(=(?!=)|\+=|-=|\+\+|--)|delete\s+[\w.]*inventory\.bait|(\+\+|--)\s*[\w.]*inventory\.bait/;

  it("the pattern catches the writes it is meant to", () => {
    for (const line of ["p.inventory.bait[bait] = n - 1;", "p.inventory.bait = {};", "p.inventory.bait.worms += 5;", "delete p.inventory.bait.worms;",
      "p.inventory.bait[id]++;"]) expect(write.test(line), line).toBe(true);
    for (const line of ["const n = p.inventory.bait[bait] ?? 0;", "if (p.inventory.bait.worms === 3) {}"]) expect(write.test(line), line).toBe(false);
  });

  it("only rewards.ts writes it", () => {
    const writers = Object.entries(sources).filter(([, text]) => write.test(text)).map(([path]) => path);
    expect(writers).toEqual(["./rewards.ts"]);
  });
});
