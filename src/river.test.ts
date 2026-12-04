import { describe, expect, it } from "vitest";
import { kanji10 } from "./curriculum";
import { catalog, grabPrize } from "./catalog";
import { isBehind, readSave, saveKey, saveUnlessBehind, storedAhead, writeProgress } from "./progress";
import type { Progress } from "./progress";
import { memoryStorage } from "./test-support/memory-storage";
import { balance, baitCount, buy, buyCheck, earn } from "./rewards";
import { currentSaves, fixtureDay } from "./test-support/fixtures/saves";
import { ruby } from "./scenes";
import {
  clueTexts, creatureIds, creatures, emptyFishing, fish, fishHint, fishIds, rodNeeded, riverKanji, sanitizeFishing,
  sizeStamps, sizeWords, spotNames, spots, validFishing,
  boardCells, cast, chooseSpot, creaturesToday, findCreature, riverHash, riverOpen, riverQuestState, rodTier, tackleAvailable,
} from "./river";
import type { CastResult, Fishing, Spot } from "./river";

/** Appendix A notation (花(はな)) rendered the way the module must: through ruby(). */
const rb = (text: string) => text.replace(/([一-龯々]+)\(([^)]+)\)/g, (_m, base: string, reading: string) => ruby(base, reading));
const stripReadings = (html: string) => html.replace(/<rt[^>]*>.*?<\/rt>/g, "").replace(/<[^>]+>/g, "");

describe("river tables", () => {
  it("lists the ids of contract C2", () => {
    expect(spots).toEqual(["stone", "reeds", "tree"]);
    expect(fishIds).toEqual(["sawagani", "tenagaebi", "ayu", "medaka", "zarigani", "dojo", "namazu", "oikawa", "funa", "koi", "yamame"]);
    expect(creatureIds).toEqual(["kame", "kawasemi", "shirasagi", "amenbo", "tonbo"]);
  });
  it("fills the species table of design 4.7", () => {
    const rows = fishIds.map((id) => [id, fish[id].spot, fish[id].tier, fish[id].name]);
    expect(rows).toEqual([
      ["sawagani", "stone", 1, "サワガニ"], ["tenagaebi", "stone", 1, "テナガエビ"], ["ayu", "stone", 2, "アユ"],
      ["medaka", "reeds", 1, "メダカ"], ["zarigani", "reeds", 1, "ザリガニ"], ["dojo", "reeds", 1, "ドジョウ"], ["namazu", "reeds", 2, "ナマズ"],
      ["oikawa", "tree", 1, "オイカワ"], ["funa", "tree", 1, "フナ"], ["koi", "tree", 2, "コイ"], ["yamame", "tree", 2, "ヤマメ"],
    ]);
    for (const id of fishIds) expect(fish[id].id).toBe(id);
  });
  it("has 7 tier-1 and 4 tier-2 fish, at least two tier-1 per spot", () => {
    expect(fishIds.filter((id) => fish[id].tier === 1)).toHaveLength(7);
    expect(fishIds.filter((id) => fish[id].tier === 2)).toHaveLength(4);
    for (const s of spots) expect(fishIds.filter((id) => fish[id].spot === s && fish[id].tier === 1).length).toBeGreaterThanOrEqual(2);
  });
  it("orders fishIds by spot then tier", () => {
    const keys = fishIds.map((id) => spots.indexOf(fish[id].spot) * 10 + fish[id].tier);
    expect(keys).toEqual([...keys].sort((a, b) => a - b));
  });
  it("names creatures, flags only kame as daily, and gives every record art", () => {
    expect(creatureIds.map((id) => creatures[id].name)).toEqual(["カメ", "カワセミ", "シラサギ", "アメンボ", "トンボ"]);
    expect(creatureIds.filter((id) => creatures[id].daily)).toEqual(["kame"]);
    for (const id of creatureIds) { expect(creatures[id].id).toBe(id); expect(creatures[id].art.length).toBeGreaterThan(0); }
    for (const id of fishIds) expect(fish[id].art.length).toBeGreaterThan(0);
  });
});

describe("river copy (Appendix A)", () => {
  it("spot names", () => {
    expect(spotNames).toEqual({ stone: rb("石(いし)の 下(した)"), reeds: rb("草(くさ)の 中(なか)"), tree: rb("大(おお)きな 木(き)の 下(した)") });
  });
  it("size words and stamps", () => {
    expect(sizeWords).toEqual({ 0: rb("小(ちい)さい"), 1: rb("中(ちゅう)くらい"), 2: rb("大(おお)きい！") });
    expect(sizeStamps).toEqual({ 0: rb("小(しょう)"), 1: rb("中(ちゅう)"), 2: rb("大(だい)") });
  });
  it("fish hint and rod line", () => {
    expect(fishHint("stone")).toBe(`${rb("石(いし)の 下(した)")}に いるよ。`);
    expect(rodNeeded).toBe("リールの つりざおが いるよ。");
  });
  it("creature hints", () => {
    expect(creatures.kame.hint).toBe(rb("石(いし)の 上(うえ)で ひなたぼっこ して いるよ。"));
    expect(creatures.kawasemi.hint).toBe(rb("木(き)の 上(うえ)から 川(かわ)を 見(み)て いるよ。"));
    expect(creatures.shirasagi.hint).toBe(rb("川(かわ)の 中(なか)に 立(た)って いるよ。"));
    expect(creatures.amenbo.hint).toBe(rb("水(みず)の 上(うえ)を すいすい。"));
    expect(creatures.tonbo.hint).toBe(rb("草(くさ)の 上(うえ)を とんで いるよ。"));
  });
  it("every rt is aria-hidden", () => {
    for (const t of clueTexts()) expect(t).not.toMatch(/<rt>/);
    expect(clueTexts().some((t) => /<rt aria-hidden="true">/.test(t))).toBe(true);
  });
});

describe("AC8: river clue kanji are 10級", () => {
  // The rod names are clue copy too (design 4.6); they live in the catalog.
  const extraClueSources: string[] = [catalog["rod-bamboo"].name, catalog["rod-reel"].name];
  const known = new Set<string>(kanji10);
  it("every Han character in clue copy is in kanji10", () => {
    const text = [...clueTexts(), ...extraClueSources].map(stripReadings).join("");
    const han = text.match(/\p{Script=Han}/gu) ?? [];
    expect(han.length).toBeGreaterThan(0);
    expect(han.filter((c) => !known.has(c))).toEqual([]);
  });
  it("riverKanji is 10 distinct 10級 kanji", () => {
    expect(riverKanji).toHaveLength(10);
    expect(new Set(riverKanji).size).toBe(10);
    for (const k of riverKanji) expect(known.has(k)).toBe(true);
  });
  it("covers the clue sources: 3 names, 3 hints, 3 words, 3 stamps, 5 creature hints, rod line", () => {
    expect(clueTexts()).toHaveLength(18);
  });
});

describe("Fishing shape", () => {
  const full = (): Fishing => ({
    casts: 4, catches: { koi: { first: 3, count: 2, best: 2 } }, seen: { kame: 5 }, dry: { stone: 1 }, spot: "tree",
    last: { fish: "koi", size: 1, fresh: false, shadow: true, wait: 2 },
  });
  it("emptyFishing", () => {
    expect(emptyFishing()).toEqual({ casts: 0, catches: {}, seen: {}, dry: {}, spot: null, last: null });
    expect(validFishing(emptyFishing())).toBe(true);
    expect(emptyFishing()).not.toBe(emptyFishing());
  });
  it("validFishing accepts good shapes", () => {
    expect(validFishing(full())).toBe(true);
  });
  it("validFishing rejects bad shapes without throwing", () => {
    const bad = (patch: Record<string, unknown>) => ({ ...full(), ...patch });
    const cases: unknown[] = [
      undefined, null, 5, "x", [], {}, bad({ casts: undefined }), bad({ casts: -1 }), bad({ casts: 1.5 }),
      bad({ catches: { koi: { first: 3, count: 2, best: 3 } } }), bad({ catches: { koi: { first: 3, count: -1, best: 1 } } }),
      bad({ catches: { koi: { first: "1", count: 1, best: 1 } } }), bad({ catches: null }), bad({ seen: { kame: 1.5 } }),
      bad({ dry: { stone: -1 } }), bad({ spot: "river" }),
      bad({ last: { fish: "koi", size: 3, fresh: false, shadow: false, wait: 0 } }),
      bad({ last: { fish: "koi", size: 1, fresh: 1, shadow: false, wait: 0 } }),
      bad({ last: { fish: "koi", size: 1, fresh: false, shadow: false, wait: -1 } }),
    ];
    for (const c of cases) expect(validFishing(c), JSON.stringify(c)).toBe(false);
  });
  it("sanitizeFishing drops unknown keys and keeps the rest", () => {
    const dirty = {
      ...full(), catches: { koi: { first: 3, count: 2, best: 2 }, trout: { first: 1, count: 1, best: 0 } },
      seen: { kame: 5, dragon: 1 }, dry: { stone: 1, moon: 2 },
    } as unknown as Fishing;
    expect(sanitizeFishing(dirty)).toEqual(full());
    const lost = { ...full(), last: { fish: "trout", size: 1, fresh: false, shadow: false, wait: 0 } } as unknown as Fishing;
    expect(sanitizeFishing(lost)).toEqual({ ...full(), last: null });
  });
});

describe("AC10: river.ts is isolated", () => {
  const sources = import.meta.glob<string>(["./river.ts"], { query: "?raw", import: "default", eager: true });
  const text = sources["./river.ts"] ?? "";
  it("imports nothing forbidden and touches no DOM", () => {
    expect(text.length).toBeGreaterThan(0);
    const specs = [...text.matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g)].map((m) => m[1]);
    expect(specs.length).toBeGreaterThan(0);
    for (const bad of ["./trial", "./scheduler", "./ranks", "./learning", "./main"]) expect(specs).not.toContain(bad);
    expect(text).not.toMatch(/\b(document|window|HTMLElement)\b/);
  });
});

// ---- Step 04: the river model (contract C6) ----

const day = 20_426;
const grabBefore = ["pinwheel", "balloon", "bubbles", "sparkler", "bubbles", "sparkler"];

/** Earns at least `n` どんぐり above the balance through the game's own uncapped earning (harvest pay). */
const fund = (p: Progress, n: number): void => {
  const target = balance(p) + n;
  while (balance(p) < target) earn(p, { harvest: true }, day);
};

/** A save past Mugi's sprout (the shed and the river are open), on `seed`, with `rod` bought and `spot` chosen. */
function angler(seed: number, rod: 0 | 1 | 2 = 1, spot: Spot | null = "reeds"): Progress {
  const p = currentSaves.garden("sprout");
  p.grabSeed = seed >>> 0;
  if (rod >= 1) { fund(p, 40); expect(buy(p, "rod-bamboo", "tackle")).toBe(true); }
  if (rod >= 2) { fund(p, 150); expect(buy(p, "rod-reel", "tackle")).toBe(true); }
  if (spot) chooseSpot(p, spot);
  return p;
}

/** Buys worm packs up to the cap. */
const stock = (p: Progress): void => {
  while (buyCheck(p, "worms", "tackle") !== "full") {
    fund(p, 5);
    expect(buy(p, "worms", "tackle")).toBe(true);
  }
};

/** Casts once, restocking worms first when none are left. */
const castNow = (p: Progress, d = day): CastResult => {
  if (baitCount(p) === 0) stock(p);
  const result = cast(p, d);
  if (!result) throw new Error("cast refused");
  return result;
};

const copy = <T>(v: T): T => structuredClone(v);
const atSpot = (s: Spot, maxTier: 1 | 2) => fishIds.filter((id) => fish[id].spot === s && fish[id].tier <= maxTier);
const seeds = (n: number) => Array.from({ length: n }, (_, i) => (i * 2_654_435_761 + 17) >>> 0);

describe("riverHash", () => {
  it("is an unsigned 32-bit integer, stable for fixed inputs", () => {
    for (const [s, n, k] of [[0, 0, 1], [7, 3, 6], [0xffffffff, 123_456, 14], [-5, -1, 10]]) {
      const h = riverHash(s, n, k);
      expect(Number.isInteger(h) && h >= 0 && h <= 0xffffffff).toBe(true);
      expect(riverHash(s, n, k)).toBe(h);
    }
  });
  it("depends on the seed, the count and the salt", () => {
    const base = riverHash(7, 3, 1);
    expect(riverHash(8, 3, 1)).not.toBe(base);
    expect(riverHash(7, 4, 1)).not.toBe(base);
    const salts = [1, 2, 3, 4, 5, 6, 10, 11, 12, 13, 14].map((k) => riverHash(7, 3, k));
    expect(new Set(salts).size).toBe(salts.length);
  });
  it("leaves grabPrize unchanged", () => {
    // Recorded before step 04: the おたのしみ ぶくろ pick for these days and seeds.
    expect([0, 1, 2, 3, 4, 5].map((i) => grabPrize(day + i, 7))).toEqual(grabBefore);
  });
});

describe("rodTier, chooseSpot, riverOpen, tackleAvailable", () => {
  it("rodTier is 0 with no rod, 1 with the bamboo rod, 2 with the reel rod", () => {
    expect(rodTier(angler(1, 0))).toBe(0);
    expect(rodTier(angler(1, 1))).toBe(1);
    expect(rodTier(angler(1, 2))).toBe(2);
  });
  it("chooseSpot changes only fishing.spot", () => {
    const p = angler(1, 1, null);
    const before = copy(p);
    chooseSpot(p, "tree");
    expect(p.fishing.spot).toBe("tree");
    expect({ ...p, fishing: { ...p.fishing, spot: null } }).toEqual(before);
  });
  it("the river opens with Mugi's shed", () => {
    expect(riverOpen(currentSaves.garden("planted"))).toBe(false);
    expect(riverOpen(currentSaves.garden("sprout"))).toBe(true);
    expect(riverOpen(currentSaves.garden("delivered"))).toBe(true);
  });
  it("the tackle shop is available only at the river with the map closed and the river open", () => {
    const p = currentSaves.garden("sprout");
    p.place = "river";
    p.mapOpen = false;
    expect(tackleAvailable(p)).toBe(true);
    expect(tackleAvailable({ ...p, mapOpen: true })).toBe(false);
    expect(tackleAvailable({ ...p, place: "garden" })).toBe(false);
    const closed = currentSaves.garden("planted");
    closed.place = "river";
    closed.mapOpen = false;
    expect(tackleAvailable(closed)).toBe(false);
  });
});

describe("riverQuestState (R13, PD12)", () => {
  it("hidden before the shed opens, buy-rod with no rod, try with a rod", () => {
    expect(riverQuestState(currentSaves.garden("planted"))).toBe("hidden");
    expect(riverQuestState(angler(1, 0))).toBe("buy-rod");
    expect(riverQuestState(angler(1, 1))).toBe("try");
    expect(riverQuestState(angler(1, 2))).toBe("try");
  });
});

describe("cast: refusals and bookkeeping (R3, AC3)", () => {
  it("refuses with null and changes nothing with no rod, no spot or no worms", () => {
    const noRod = angler(3, 0);
    fund(noRod, 5);
    expect(buy(noRod, "worms", "tackle")).toBe(true);
    const noSpot = angler(3, 1, null);
    const noWorms = angler(3, 1);
    while (baitCount(noWorms) > 0) castNow(noWorms);
    for (const p of [noRod, noSpot, noWorms]) {
      const before = copy(p);
      expect(cast(p, day)).toBeNull();
      expect(p).toEqual(before);
    }
  });

  it("uses one worm and records the catch on every cast", () => {
    const p = angler(5, 2, "tree");
    for (let i = 0; i < 30; i++) {
      const d = day + i;
      const before = copy(p);
      if (baitCount(p) === 0) stock(p);
      const worms = baitCount(p);
      const r = cast(p, d)!;
      expect(baitCount(p)).toBe(worms - 1);
      expect(p.fishing.casts).toBe(before.fishing.casts + 1);
      expect(p.fishing.last).toEqual({ fish: r.fish, size: r.size, fresh: r.fresh, shadow: r.shadow, wait: r.wait });
      const was = before.fishing.catches[r.fish];
      expect(r.fresh).toBe(was === undefined);
      expect(p.fishing.catches[r.fish]).toEqual({
        first: was?.first ?? d, count: (was?.count ?? 0) + 1, best: Math.max(was?.best ?? 0, r.size),
      });
      expect(fish[r.fish].spot).toBe("tree");
    }
  });

  it("the quest is done after the first cast (PD12)", () => {
    const p = angler(1, 1);
    castNow(p);
    expect(riverQuestState(p)).toBe("done");
  });

  it("wait is always an integer in 1500-2999", () => {
    for (const seed of seeds(20)) {
      const p = angler(seed, 2, spots[seed % 3]);
      for (let i = 0; i < 20; i++) {
        const { wait } = castNow(p);
        expect(Number.isInteger(wait) && wait >= 1500 && wait <= 2999).toBe(true);
      }
    }
  });
});

describe("cast: determinism (R5, AC3)", () => {
  const run = (p: Progress, n: number, spot?: Spot) => Array.from({ length: n }, (_, i) => {
    if (spot) chooseSpot(p, spots[(spots.indexOf(spot) + i) % 3]);
    return castNow(p, day + i);
  });

  it("two copies of a save cast the same 50 results", () => {
    const p = angler(42, 1);
    expect(run(copy(p), 50, "stone")).toEqual(run(copy(p), 50, "stone"));
    const q = angler(42, 2);
    expect(run(copy(q), 50, "tree")).toEqual(run(copy(q), 50, "tree"));
  });

  it("a save written and read back casts the same next result", () => {
    const p = angler(42, 1);
    run(p, 4);
    stock(p);
    const storage = memoryStorage();
    writeProgress(storage, saveKey, p);
    const loaded = readSave(storage, saveKey, day);
    expect(loaded.reset).toBe(false);
    expect(run(loaded.progress, 10)).toEqual(run(copy(p), 10));
  });

  it("another seed gives another sequence", () => {
    expect(run(angler(42, 2), 50, "stone")).not.toEqual(run(angler(43, 2), 50, "stone"));
  });

  it("the catch depends only on the seed and the cast count, not the day", () => {
    const p = angler(42, 1);
    const a = copy(p);
    const b = copy(p);
    const strip = ({ fish: f, size, shadow, wait }: CastResult) => ({ f, size, shadow, wait });
    expect(strip(castNow(a, day))).toEqual(strip(castNow(b, day + 100)));
  });
});

describe("cast: the new-species guarantee (R5, AC4)", () => {
  /** Casts at `spot` until every eligible species is caught; returns the gaps (casts per new species). */
  const sweep = (p: Progress, spot: Spot) => {
    chooseSpot(p, spot);
    const eligible = atSpot(spot, rodTier(p) as 1 | 2);
    const gaps: number[] = [];
    let gap = 0;
    let total = 0;
    while (eligible.some((id) => !p.fishing.catches[id]) && total < 100) {
      const r = castNow(p);
      total++;
      gap++;
      if (r.fresh) { gaps.push(gap); gap = 0; }
    }
    const missing = eligible.filter((id) => !p.fishing.catches[id]).length;
    return { gaps, total, missing, eligible: eligible.length };
  };

  it("bamboo rod: every tier-1 species at a spot within 3 × count casts, never more than 3 casts per new one (200 seeds)", () => {
    for (const seed of seeds(200)) {
      for (const spot of spots) {
        const r = sweep(angler(seed, 1, spot), spot);
        expect(r.missing, `${seed} ${spot}`).toBe(0);
        expect(r.total).toBeLessThanOrEqual(3 * r.eligible);
        expect(Math.max(...r.gaps)).toBeLessThanOrEqual(3);
      }
    }
  });

  it("reel rod, fresh and after the tier-1 fish: every eligible species within 3 × eligible count (200 seeds)", () => {
    for (const seed of seeds(200)) {
      for (const spot of spots) {
        const fresh = sweep(angler(seed, 2, spot), spot);
        expect(fresh.missing, `${seed} ${spot}`).toBe(0);
        expect(fresh.total).toBeLessThanOrEqual(3 * fresh.eligible);
        expect(Math.max(...fresh.gaps)).toBeLessThanOrEqual(3);

        const upgraded = angler(seed, 1, spot);
        sweep(upgraded, spot);
        fund(upgraded, 150);
        expect(buy(upgraded, "rod-reel", "tackle")).toBe(true);
        const after = sweep(upgraded, spot);
        expect(after.missing, `${seed} ${spot} upgraded`).toBe(0);
        expect(after.total).toBeLessThanOrEqual(3 * after.eligible);
        expect(Math.max(...after.gaps)).toBeLessThanOrEqual(3);
      }
    }
  });

  it("dry is per spot: fishing elsewhere does not spend a spot's count", () => {
    const p = angler(9, 1, "stone");
    sweep(p, "stone");
    const dryStone = p.fishing.dry.stone;
    chooseSpot(p, "reeds");
    for (let i = 0; i < 5; i++) castNow(p);
    expect(p.fishing.dry.stone).toBe(dryStone);
  });

  it("once a spot is complete, casting there still catches something and leaves dry alone", () => {
    const p = angler(9, 1, "stone");
    sweep(p, "stone");
    const dry = p.fishing.dry.stone;
    for (let i = 0; i < 10; i++) {
      const r = castNow(p);
      expect(r.fresh).toBe(false);
      expect(atSpot("stone", 1)).toContain(r.fish);
    }
    expect(p.fishing.dry.stone).toBe(dry);
  });
});

describe("cast: rods gate tier and size (R4, AC5)", () => {
  it("the bamboo rod never lands tier 2 or size 大; the reel rod lands both", () => {
    let tier2 = 0;
    let big = 0;
    for (const seed of seeds(30)) {
      for (const spot of spots) {
        const bamboo = angler(seed, 1, spot);
        const reel = angler(seed, 2, spot);
        for (let i = 0; i < 20; i++) {
          const r = castNow(bamboo);
          expect(fish[r.fish].tier).toBe(1);
          expect(r.size).not.toBe(2);
          const s = castNow(reel);
          if (fish[s.fish].tier === 2) tier2++;
          if (s.size === 2) big++;
        }
      }
    }
    expect(tier2).toBeGreaterThan(0);
    expect(big).toBeGreaterThan(0);
  });
});

describe("cast: the shadow (R4)", () => {
  it("never with the reel rod", () => {
    for (const seed of seeds(30)) {
      const p = angler(seed, 2, spots[seed % 3]);
      for (let i = 0; i < 20; i++) expect(castNow(p).shadow).toBe(false);
    }
  });
  it("with the bamboo rod at a spot with an uncaught tier-2 fish: sometimes, not always", () => {
    const shadows = new Set<boolean>();
    for (const seed of seeds(10)) {
      const p = angler(seed, 1, "tree");
      for (let i = 0; i < 20; i++) shadows.add(castNow(p).shadow);
    }
    expect([...shadows].sort()).toEqual([false, true]);
  });
  it("never at a spot whose tier-2 fish are all caught", () => {
    for (const seed of seeds(20)) {
      const p = angler(seed, 2, "tree");
      while (!p.fishing.catches.koi || !p.fishing.catches.yamame) castNow(p);
      // Same save, bamboo rod only: the reel rod cannot leave, so build the comparison from a bamboo save that caught them.
      const bamboo = angler(seed, 1, "tree");
      bamboo.fishing.catches.koi = copy(p.fishing.catches.koi);
      bamboo.fishing.catches.yamame = copy(p.fishing.catches.yamame);
      for (let i = 0; i < 20; i++) expect(castNow(bamboo).shadow).toBe(false);
    }
  });
});

describe("cast: completion gifts (R10, AC9)", () => {
  /** Fishes every spot with the current rod until its eligible fish are all caught; returns every non-empty grants list. */
  const fishOut = (p: Progress) => {
    const granted: { cast: number; grants: string[] }[] = [];
    for (const spot of spots) {
      chooseSpot(p, spot);
      const eligible = atSpot(spot, rodTier(p) as 1 | 2);
      while (eligible.some((id) => !p.fishing.catches[id])) {
        const r = castNow(p);
        if (r.grants.length > 0) granted.push({ cast: p.fishing.casts, grants: r.grants });
      }
    }
    return granted;
  };

  it("the last tier-1 species grants こいのぼり once; later casts, a reload and a second tab never grant it again", () => {
    for (const seed of seeds(10)) {
      const p = angler(seed, 1);
      const granted = fishOut(p);
      expect(granted).toEqual([{ cast: p.fishing.casts, grants: ["quest:river-tier1"] }]);
      expect(p.inventory.decorations).toContain("koinobori");
      expect(p.grants["quest:river-tier1"]).toBe(day);
      for (let i = 0; i < 10; i++) expect(castNow(p).grants).toEqual([]);

      const storage = memoryStorage();
      writeProgress(storage, saveKey, p);
      const reloaded = readSave(storage, saveKey, day).progress;
      const tabB = readSave(storage, saveKey, day).progress;
      for (const q of [reloaded, tabB]) {
        for (let i = 0; i < 10; i++) expect(castNow(q).grants).toEqual([]);
        expect(q.inventory.decorations.filter((id) => id === "koinobori")).toHaveLength(1);
      }
    }
  });

  it("every fish with the reel rod grants メダカの 水そう once, after こいのぼり", () => {
    for (const seed of seeds(10)) {
      const p = angler(seed, 1);
      fishOut(p);
      fund(p, 150);
      expect(buy(p, "rod-reel", "tackle")).toBe(true);
      const granted = fishOut(p);
      expect(granted).toEqual([{ cast: p.fishing.casts, grants: ["quest:river-all"] }]);
      expect(p.inventory.decorations).toContain("medaka-tank");
      for (let i = 0; i < 10; i++) expect(castNow(p).grants).toEqual([]);
      const storage = memoryStorage();
      writeProgress(storage, saveKey, p);
      const reloaded = readSave(storage, saveKey, day).progress;
      for (let i = 0; i < 5; i++) expect(castNow(reloaded).grants).toEqual([]);
    }
  });

  it("both gifts on one cast when the last fish is also the last tier-1 fish", () => {
    for (const seed of seeds(10)) {
      // The reel rod clears stone and tree first; on seeds where reeds ends on a tier-1 fish, that cast completes both.
      const q = angler(seed, 2);
      for (const spot of ["stone", "tree"] as const) {
        chooseSpot(q, spot);
        while (atSpot(spot, 2).some((id) => !q.fishing.catches[id])) castNow(q);
      }
      chooseSpot(q, "reeds");
      let last: CastResult | null = null;
      while (atSpot("reeds", 2).some((id) => !q.fishing.catches[id])) last = castNow(q);
      if (fish[last!.fish].tier === 1) {
        expect(last!.grants).toEqual(["quest:river-tier1", "quest:river-all"]);
        return;
      }
    }
    throw new Error("no seed of ten ended reeds on a tier-1 fish");
  });

  it("wallet.earned never rises from a cast or a gift (AC10)", () => {
    const p = angler(77, 2);
    let earned = p.wallet.earned;
    for (const spot of spots) {
      chooseSpot(p, spot);
      for (let i = 0; i < 15; i++) {
        if (baitCount(p) === 0) { stock(p); earned = p.wallet.earned; }
        cast(p, day);
        expect(p.wallet.earned).toBe(earned);
      }
    }
    expect(p.grants["quest:river-all"]).toBe(day);
  });
});

describe("cast: isolation (R11, AC10)", () => {
  it("leaves learning, the trial and the wallet's earned record alone", () => {
    const p = currentSaves.rich();
    fund(p, 45);
    expect(buy(p, "rod-bamboo", "tackle")).toBe(true);
    chooseSpot(p, "stone");
    const pick = (q: Progress) => copy({
      evidence: q.evidence, srs: q.srs, ranks: q.ranks, learning: q.learning, trial: q.trial, trials: q.trials,
      badges: q.badges, errand: q.errand, earned: q.wallet.earned, spent: q.wallet.spent,
    });
    const before = pick(p);
    for (let i = 0; i < 3; i++) cast(p, day);
    expect(pick(p)).toEqual(before);
  });
});

describe("creaturesToday and findCreature (R7, AC7)", () => {
  it("カメ is there every day, in creatureIds order", () => {
    for (const seed of seeds(20)) {
      const p = angler(seed, 0);
      for (let d = day; d < day + 60; d++) {
        const today = creaturesToday(p, d);
        expect(today[0]).toBe("kame");
        expect(today).toEqual(creatureIds.filter((id) => today.includes(id)));
      }
    }
  });

  it("every other creature appears at least once in any 3 consecutive days (100 seeds × 60 days)", () => {
    for (const seed of seeds(100)) {
      const p = angler(seed, 0);
      const days = Array.from({ length: 62 }, (_, i) => creaturesToday(p, day + i));
      for (const id of creatureIds) {
        for (let i = 0; i + 2 < days.length; i++) {
          expect(days[i].includes(id) || days[i + 1].includes(id) || days[i + 2].includes(id), `${seed} ${id} ${day + i}`).toBe(true);
        }
      }
    }
  });

  it("is the same list on every call and copy, varies by day, and differs by seed", () => {
    const p = angler(11, 0);
    const lists = (q: Progress) => Array.from({ length: 30 }, (_, i) => creaturesToday(q, day + i));
    expect(lists(p)).toEqual(lists(copy(p)));
    expect(lists(p)).toEqual(lists(p));
    expect(new Set(lists(p).map((l) => l.join())).size).toBeGreaterThan(1);
    expect(lists(angler(12, 0))).not.toEqual(lists(p));
  });

  it("needs no save state: a cast or a find does not change who is there", () => {
    const p = angler(11, 1);
    const before = creaturesToday(p, day);
    castNow(p);
    findCreature(p, "kame", day);
    expect(creaturesToday(p, day)).toEqual(before);
  });

  it("findCreature records a creature once, on a day it is there", () => {
    const p = angler(11, 0);
    expect(findCreature(p, "kame", day)).toBe(true);
    expect(p.fishing.seen).toEqual({ kame: day });
    const after = copy(p);
    expect(findCreature(p, "kame", day + 1)).toBe(false);
    expect(p).toEqual(after);

    const absent = Array.from({ length: 30 }, (_, i) => day + i)
      .flatMap((d) => creatureIds.filter((id) => !creaturesToday(p, d).includes(id)).map((id) => ({ id, d })))[0];
    expect(absent).toBeDefined();
    expect(findCreature(p, absent.id, absent.d)).toBe(false);
    expect(p).toEqual(after);
    const present = Array.from({ length: 3 }, (_, i) => absent.d + 1 + i).find((d) => creaturesToday(p, d).includes(absent.id))!;
    expect(findCreature(p, absent.id, present)).toBe(true);
    expect(p.fishing.seen[absent.id]).toBe(present);
  });
});

describe("boardCells (R8)", () => {
  it("a fresh save: 11 empty or needs-rod fish cells and 5 unfound creatures", () => {
    const b = boardCells(angler(1, 0));
    expect(b.fish.map((c) => c.id)).toEqual([...fishIds]);
    for (const c of b.fish) {
      expect(c).toEqual({ id: c.id, spot: fish[c.id].spot, tier: fish[c.id].tier, state: fish[c.id].tier === 1 ? "empty" : "needs-rod", best: null, count: 0 });
    }
    expect(b.creatures).toEqual(creatureIds.map((id) => ({ id, found: false })));
    expect([b.caught, b.fishTotal, b.found, b.creatureTotal]).toEqual([0, 11, 0, 5]);
    expect(boardCells(angler(1, 1)).fish.filter((c) => c.state === "needs-rod").map((c) => c.id)).toEqual(["ayu", "namazu", "koi", "yamame"]);
  });

  it("with the reel rod, uncaught tier-2 cells are empty", () => {
    expect(boardCells(angler(1, 2)).fish.every((c) => c.state === "empty")).toBe(true);
  });

  it("caught cells carry the best size and count; the totals follow the save", () => {
    const p = angler(4, 2, "tree");
    for (let i = 0; i < 12; i++) castNow(p);
    findCreature(p, "kame", day);
    const b = boardCells(p);
    for (const c of b.fish) {
      const got = p.fishing.catches[c.id];
      expect(c.state).toBe(got ? "caught" : "empty");
      expect(c.best).toBe(got ? got.best : null);
      expect(c.count).toBe(got?.count ?? 0);
    }
    expect(b.caught).toBe(Object.keys(p.fishing.catches).length);
    expect(b.caught).toBeGreaterThan(0);
    expect(b.found).toBe(1);
    expect(b.creatures[0]).toEqual({ id: "kame", found: true });
  });
});

describe("currentSaves.angler()", () => {
  it("is built from game actions: a rod, worms, a catch, casts and カメ; it round-trips unchanged", () => {
    const p = currentSaves.angler();
    expect(rodTier(p)).toBe(1);
    expect(baitCount(p)).toBeGreaterThan(0);
    expect(Object.keys(p.fishing.catches).length).toBeGreaterThan(0);
    expect(p.fishing.casts).toBeGreaterThan(0);
    expect(p.fishing.seen.kame).toBeDefined();
    expect(p.fishing.spot).toBe("reeds");
    const storage = memoryStorage();
    writeProgress(storage, saveKey, p);
    const loaded = readSave(storage, saveKey, fixtureDay);
    expect(loaded.reset).toBe(false);
    expect(loaded.progress).toEqual(p);
  });
});

describe("two tabs (R12, AC11)", () => {
  /** Two tabs loaded from the same stored angler save. */
  const tabs = () => {
    const storage = memoryStorage();
    expect(saveUnlessBehind(storage, saveKey, currentSaves.angler(), fixtureDay)).toBeNull();
    const load = () => readSave(storage, saveKey, fixtureDay).progress;
    return { storage, a: load(), b: load(), stored: load };
  };

  it("a stale tab that missed another tab's cast is behind and adopts the stored save", () => {
    const { storage, a, b, stored } = tabs();
    expect(cast(a, fixtureDay)).not.toBeNull();
    expect(saveUnlessBehind(storage, saveKey, a, fixtureDay)).toBeNull();
    expect(storedAhead(storage, saveKey, b, fixtureDay)?.progress).toEqual(a);
    const adopted = saveUnlessBehind(storage, saveKey, b, fixtureDay);
    expect(adopted).toEqual(a);
    expect(stored()).toEqual(a);
  });

  it("equal casts: isBehind alone cannot order two racing casts; storedAhead before cast keeps both", () => {
    // Without the check: a and b each cast once from the same save. Equal casts, so b's write is not refused and a's
    // cast (its catch and its worm) is lost. This pins why the view must call storedAhead before cast.
    {
      const { storage, a, b, stored } = tabs();
      const start = stored();
      cast(a, fixtureDay);
      saveUnlessBehind(storage, saveKey, a, fixtureDay);
      cast(b, fixtureDay);
      expect(isBehind(b, stored())).toBe(false);
      expect(saveUnlessBehind(storage, saveKey, b, fixtureDay)).toBeNull();
      expect(stored().fishing.casts).toBe(start.fishing.casts + 1);
      expect(baitCount(stored())).toBe(baitCount(start) - 1);
    }
    {
      const { storage, a, b, stored } = tabs();
      const start = stored();
      const first = cast(a, fixtureDay)!;
      saveUnlessBehind(storage, saveKey, a, fixtureDay);
      const caught = storedAhead(storage, saveKey, b, fixtureDay)!.progress;
      const second = cast(caught, fixtureDay)!;
      expect(saveUnlessBehind(storage, saveKey, caught, fixtureDay)).toBeNull();
      const end = stored();
      expect(end.fishing.casts).toBe(start.fishing.casts + 2);
      expect(baitCount(end)).toBe(baitCount(start) - 2);
      // The second cast is the one a single tab would have made next: nothing rerolled.
      const solo = copy(start);
      expect([cast(solo, fixtureDay), cast(solo, fixtureDay)]).toEqual([first, second]);
      expect(end).toEqual(solo);
    }
  });

  it("no adoption drops this tab's own casts; spot, last, dry and worms are not progress", () => {
    const { storage, a, stored } = tabs();
    cast(a, fixtureDay);
    expect(isBehind(a, stored())).toBe(false);
    expect(storedAhead(storage, saveKey, a, fixtureDay)).toBeNull();
    expect(saveUnlessBehind(storage, saveKey, a, fixtureDay)).toBeNull();
    expect(stored()).toEqual(a);

    const other = copy(a);
    chooseSpot(other, "tree");
    other.fishing.last = null;
    other.fishing.dry = { tree: 2 };
    other.inventory.bait.worms = 0;
    writeProgress(storage, saveKey, other);
    expect(storedAhead(storage, saveKey, a, fixtureDay)).toBeNull();
    expect(saveUnlessBehind(storage, saveKey, a, fixtureDay)).toBeNull();
    expect(stored()).toEqual(a);
  });

  it("a reload after a cast shows the catch, the spent worm and the cast, the same on every read", () => {
    const { storage, a, stored } = tabs();
    const start = copy(a);
    const r = cast(a, fixtureDay)!;
    saveUnlessBehind(storage, saveKey, a, fixtureDay);
    const once = stored();
    expect(once.fishing.catches[r.fish]!.count).toBe((start.fishing.catches[r.fish]?.count ?? 0) + 1);
    expect(baitCount(once)).toBe(baitCount(start) - 1);
    expect(once.fishing.casts).toBe(start.fishing.casts + 1);
    expect(stored()).toEqual(once);
  });

  it("a creature found in another tab is ahead; the stale tab adopts it", () => {
    const { storage, a, b } = tabs();
    const id = creatureIds.slice(1).find((c) => creaturesToday(a, fixtureDay).includes(c))!;
    expect(findCreature(a, id, fixtureDay)).toBe(true);
    saveUnlessBehind(storage, saveKey, a, fixtureDay);
    expect(isBehind(b, a)).toBe(true);
    expect(storedAhead(storage, saveKey, b, fixtureDay)?.progress.fishing.seen[id]).toBe(fixtureDay);
  });

  it("a gift won in one tab is not granted again in the other", () => {
    const { storage, a, b } = tabs();
    for (const spot of spots) {
      chooseSpot(a, spot);
      while (atSpot(spot, 1).some((id) => !a.fishing.catches[id])) castNow(a, fixtureDay);
    }
    expect(a.grants["quest:river-tier1"]).toBe(fixtureDay);
    saveUnlessBehind(storage, saveKey, a, fixtureDay);
    const caught = storedAhead(storage, saveKey, b, fixtureDay)!.progress;
    for (let i = 0; i < 5; i++) expect(castNow(caught, fixtureDay).grants).toEqual([]);
    expect(caught.inventory.decorations.filter((d) => d === "koinobori")).toHaveLength(1);
  });
});
