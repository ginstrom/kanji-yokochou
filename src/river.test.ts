import { describe, expect, it } from "vitest";
import { kanji10 } from "./curriculum";
import { catalog } from "./catalog";
import { ruby } from "./scenes";
import {
  clueTexts, creatureIds, creatures, emptyFishing, fish, fishHint, fishIds, rodNeeded, riverKanji, sanitizeFishing,
  sizeStamps, sizeWords, spotNames, spots, validFishing,
} from "./river";
import type { Fishing } from "./river";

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
