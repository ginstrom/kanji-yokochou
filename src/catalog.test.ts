import { describe, expect, it } from "vitest";
import {
  baitIds, catalog, decorationIds, emptyInventory, knownBait, shops, toyIds, emptyWallet, grantSpec, rates, seedIds, toolIds, validGrantId,
  validGrants, validInventory, validWallet,
} from "./catalog";
import type { CatalogId, GrantId } from "./catalog";
import { newProgress } from "./progress";
import rodBambooArt from "./assets/sprites/rod_bamboo.png";
import rodReelArt from "./assets/sprites/rod_reel.png";
import wormsArt from "./assets/sprites/worms.png";
import koinoboriArt from "./assets/sprites/deco_koinobori.png";
import medakaTankArt from "./assets/sprites/deco_medaka_tank.png";

describe("catalog IDs", () => {
  it("lists the seeds, tools, decorations and bait (river-fishing C3: the river's IDs appended)", () => {
    expect(seedIds).toEqual(["flower", "komatsuna", "red-flower", "blue-flower", "daikon"]);
    expect(toolIds).toEqual(["sprinkler", "trowel", "rod-bamboo", "rod-reel"]);
    expect(decorationIds).toEqual(["scarecrow", "lantern", "tanuki", "lantern-hanamaru", "koinobori", "medaka-tank"]);
    expect(baitIds).toEqual(["worms"]);
  });

  it("knows worms as bait and nothing else", () => {
    expect(knownBait("worms")).toBe(true);
    for (const id of ["dango", "flower", "rod-bamboo", "__proto__", ""]) expect(knownBait(id), id).toBe(false);
  });
});

describe("validGrantId", () => {
  it("accepts story, quest and badge IDs and shuji rank IDs", () => {
    for (const id of ["story:opening", "quest:park", "quest:nope", "badge:collar-10", "rank:shuji:雨:B", "rank:shuji:六:S",
      "quest:river-tier1", "quest:river-all"]) {
      expect(validGrantId(id), id).toBe(true);
    }
  });

  it("rejects malformed IDs", () => {
    for (const id of ["bogus", "quest:", "quest:Park", "quest:a b", "story:x:y", "rank:shuji:猫:B", "rank:shuji:雨:E",
      "rank:other:雨:B", "rank:shuji:雨", "badge"]) {
      expect(validGrantId(id), id).toBe(false);
    }
  });
});

describe("validGrants", () => {
  it("accepts a record of safe-integer days, whatever the keys", () => {
    expect(validGrants({})).toBe(true);
    expect(validGrants({ "quest:park": 3, bogus: 4 })).toBe(true);
  });

  it("rejects a non-number grant day or a non-record", () => {
    expect(validGrants({ "quest:park": "3" })).toBe(false);
    expect(validGrants({ "quest:park": 1.5 })).toBe(false);
    expect(validGrants([])).toBe(false);
    expect(validGrants(null)).toBe(false);
  });
});

describe("validWallet", () => {
  it("accepts the empty wallet and a used one", () => {
    expect(emptyWallet(7)).toEqual({ earned: 0, spent: 0, today: { day: 7, cards: [], bonus: false } });
    expect(validWallet(emptyWallet(7))).toBe(true);
    expect(validWallet({ earned: 30, spent: 10, today: { day: 7, cards: ["雨:order"], bonus: true } })).toBe(true);
  });

  it("rejects negative counts, spent above earned and malformed today", () => {
    const ok = emptyWallet(7);
    for (const bad of [
      { ...ok, earned: -1 }, { ...ok, spent: -1 }, { ...ok, earned: 5, spent: 6 }, { ...ok, earned: 1.5 },
      { ...ok, today: { day: 1.5, cards: [], bonus: false } }, { ...ok, today: { day: 1, cards: ["猫:read"], bonus: false } },
      { ...ok, today: { day: 1, cards: [], bonus: "no" } }, { ...ok, today: null }, null,
    ]) expect(validWallet(bad), JSON.stringify(bad)).toBe(false);
  });
});

describe("validInventory", () => {
  it("accepts the empty inventory and known or unknown well-formed IDs (sanitize drops unknown ones)", () => {
    expect(emptyInventory()).toEqual({ seeds: {}, tools: [], decorations: [], toys: {}, bait: {} });
    expect(validInventory(emptyInventory())).toBe(true);
    expect(validInventory({ seeds: { flower: 2, mystery: 1 }, tools: ["trowel", "hoe"], decorations: ["tanuki"], toys: { bubbles: 1 }, bait: { worms: 4, dango: 2 } })).toBe(true);
  });

  it("requires bait as a record of counts ≥ 0 (river-fishing save v8)", () => {
    const ok = emptyInventory();
    expect(validInventory({ ...ok, bait: { worms: 0 } })).toBe(true);
    expect(validInventory({ ...ok, bait: { worms: 20 } })).toBe(true);
    const { bait: _bait, ...missing } = ok;
    for (const bad of [missing, { ...ok, bait: { worms: -2 } }, { ...ok, bait: { worms: 1.5 } }, { ...ok, bait: { worms: "3" } },
      { ...ok, bait: [] }, { ...ok, bait: null }]) {
      expect(validInventory(bad), JSON.stringify(bad)).toBe(false);
    }
  });

  it("requires toys: every save the game writes has them (player-onboarding step 02)", () => {
    expect(validInventory({ seeds: {}, tools: [], decorations: [], bait: {} })).toBe(false);
    expect(validInventory({ seeds: {}, tools: [], decorations: [], toys: { bubbles: -1 }, bait: {} })).toBe(false);
  });

  it("rejects negative or fractional seed counts and non-string IDs", () => {
    for (const bad of [
      { seeds: { flower: -1 }, tools: [], decorations: [], toys: {}, bait: {} }, { seeds: { flower: 0.5 }, tools: [], decorations: [], toys: {}, bait: {} },
      { seeds: {}, tools: [1], decorations: [], toys: {}, bait: {} }, { seeds: {}, tools: [], decorations: {}, toys: {}, bait: {} },
      { seeds: [], tools: [], decorations: [], toys: {}, bait: {} },
    ]) expect(validInventory(bad), JSON.stringify(bad)).toBe(false);
  });
});

const plain = (html: string) => html.replace(/<ruby>(.*?)<rt[^>]*>(.*?)<\/rt><\/ruby>/g, "$1($2)");
const p = () => newProgress(10);

describe("catalog", () => {
  it("has an entry of the right kind for every ID", () => {
    for (const id of seedIds) expect(catalog[id]).toMatchObject({ id, kind: "seed", stackable: true, unique: false });
    for (const id of toolIds) expect(catalog[id]).toMatchObject({ id, kind: "tool", stackable: false, unique: true });
    for (const id of decorationIds) expect(catalog[id]).toMatchObject({ id, kind: "decoration", stackable: false, unique: true });
    for (const id of toyIds) expect(catalog[id]).toMatchObject({ id, kind: "toy", stackable: true, unique: false });
    for (const id of baitIds) expect(catalog[id]).toMatchObject({ id, kind: "bait", stackable: true, unique: false });
    expect(Object.keys(catalog)).toHaveLength(seedIds.length + toolIds.length + decorationIds.length + toyIds.length + baitIds.length);
  });

  it("prices follow design 5.8", () => {
    const prices = Object.fromEntries(Object.values(catalog).map((e) => [e.id, e.price]));
    expect(prices).toEqual({
      flower: 10, komatsuna: 10, "red-flower": 15, "blue-flower": 15, daikon: 20,
      sprinkler: 120, trowel: null, scarecrow: 60, lantern: 40, tanuki: 100, "lantern-hanamaru": null,
      sparkler: null, bubbles: null, pinwheel: null, balloon: null,
      "rod-bamboo": 40, "rod-reel": 150, worms: 5, koinobori: null, "medaka-tank": null,
    });
  });

  it("names match A.4 once ruby is stripped, and every entry has art", () => {
    const names: Record<CatalogId, string> = {
      flower: "花(はな)", komatsuna: "小松菜(こまつな)", "red-flower": "赤(あか)い 花(はな)", "blue-flower": "青(あお)い 花(はな)",
      daikon: "大根(だいこん)", sprinkler: "スプリンクラー", trowel: "こて", scarecrow: "かかし", lantern: "ちょうちん",
      tanuki: "たぬきの 置物(おきもの)", "lantern-hanamaru": "花丸(はなまる)の ちょうちん",
      sparkler: "線香花火(せんこうはなび)", bubbles: "シャボン玉(だま)", pinwheel: "かざぐるま", balloon: "紙(かみ)ふうせん",
      "rod-bamboo": "竹(たけ)の つりざお", "rod-reel": "リールの つりざお", worms: "みみず（5ひき）",
      koinobori: "こいのぼり", "medaka-tank": "メダカの 水(すい)そう",
    };
    for (const e of Object.values(catalog)) {
      expect(plain(e.name)).toBe(names[e.id]);
      expect(e.art).toBeTruthy();
    }
  });

  it("the trowel and the はなまる lantern have their own art, not the placeholder (step 20)", () => {
    expect(catalog.trowel.art).not.toBe(catalog["red-flower"].art);
    expect(catalog["lantern-hanamaru"].art).not.toBe(catalog["red-flower"].art);
    expect(catalog.trowel.art).not.toBe(catalog["lantern-hanamaru"].art);
  });

  it("rates follow design 5.9", () => {
    expect(rates).toEqual({ visit: 1, dailyBonus: 5, rank: { D: 3, C: 5, B: 8, A: 12, S: 20 }, harvest: 3, baitCap: 20 });
  });
});

describe("the river's catalog entries (river-fishing C3)", () => {
  it("match contract C3 exactly", () => {
    expect(catalog["rod-bamboo"]).toEqual({
      id: "rod-bamboo", kind: "tool", name: '<ruby>竹<rt aria-hidden="true">たけ</rt></ruby>の つりざお', art: rodBambooArt,
      stackable: false, unique: true, price: 40, bonus: [{ id: "worms", count: 3 }],
    });
    expect(catalog["rod-reel"]).toEqual({
      id: "rod-reel", kind: "tool", name: "リールの つりざお", art: rodReelArt, stackable: false, unique: true, price: 150, requires: "rod-bamboo",
    });
    expect(catalog.worms).toEqual({
      id: "worms", kind: "bait", name: "みみず（5ひき）", art: wormsArt, stackable: true, unique: false, price: 5, pack: 5,
    });
    expect(catalog.koinobori).toEqual({
      id: "koinobori", kind: "decoration", name: "こいのぼり", art: koinoboriArt, stackable: false, unique: true, price: null,
    });
    expect(catalog["medaka-tank"]).toEqual({
      id: "medaka-tank", kind: "decoration", name: 'メダカの <ruby>水<rt aria-hidden="true">すい</rt></ruby>そう', art: medakaTankArt,
      stackable: false, unique: true, price: null,
    });
  });

  it("no older entry gained pack, requires or bonus", () => {
    for (const e of Object.values(catalog)) {
      if (["rod-bamboo", "rod-reel", "worms"].includes(e.id)) continue;
      expect(e, e.id).not.toHaveProperty("pack");
      expect(e, e.id).not.toHaveProperty("requires");
      expect(e, e.id).not.toHaveProperty("bonus");
    }
  });
});

describe("shops (river-fishing C3)", () => {
  it("Mugi's shed keeps the former shopOffers list, in order", () => {
    expect(shops.mugi).toEqual(["flower", "komatsuna", "red-flower", "blue-flower", "daikon", "sprinkler", "scarecrow", "lantern", "tanuki"]);
  });

  it("the tackle shop sells the two rods and worms", () => {
    expect(shops.tackle).toEqual(["rod-bamboo", "rod-reel", "worms"]);
  });

  it("every offer has a price and no item is sold in both shops", () => {
    for (const id of [...shops.mugi, ...shops.tackle]) expect(catalog[id].price, id).not.toBeNull();
    expect(shops.mugi.filter((id) => shops.tackle.includes(id))).toEqual([]);
  });
});

describe("grantSpec", () => {
  const spec = (id: GrantId) => {
    const s = grantSpec(id, p());
    return s && { ...s, line: s.line && plain(s.line) };
  };

  it("lists items, acorns and exact lines for the direct grants", () => {
    expect(spec("story:first-packets")).toEqual({
      items: [{ id: "flower", count: 1 }, { id: "komatsuna", count: 1 }], acorns: 0, line: "「もう 一(ひと)つの 袋(ふくろ)は ポケットに 入(い)れたよ。」",
    });
    expect(spec("quest:sprout")).toEqual({
      items: [{ id: "flower", count: 1 }, { id: "komatsuna", count: 1 }], acorns: 0, line: "むぎ「お礼(れい)に、種(たね)を どうぞ。」",
    });
    expect(spec("quest:paint")).toEqual({
      items: [{ id: "red-flower", count: 1 }], acorns: 0, line: "ペンキ屋(や)さん「お礼(れい)に、赤(あか)い 花(はな)の 種(たね)を どうぞ。」",
    });
    expect(spec("quest:first-harvest")).toEqual({
      items: [{ id: "daikon", count: 1 }], acorns: 0, line: "むぎ「初(はじ)めての 収穫(しゅうかく)、おめでとう！ 大根(だいこん)の 種(たね)を どうぞ。」",
    });
    expect(spec("badge:collar-10")).toEqual({
      items: [{ id: "lantern-hanamaru", count: 1 }], acorns: 0, line: "先生(せんせい)「お祝(いわ)いの ちょうちんだよ。」",
    });
    expect(spec("quest:park")).toEqual({ items: [], acorns: 0, line: null });
  });

  it("gives the river's completion gifts: one decoration each, no どんぐり, the Appendix A line", () => {
    expect(spec("quest:river-tier1")).toEqual({
      items: [{ id: "koinobori", count: 1 }], acorns: 0, line: "つり具屋(ぐや)さん「すごいね！ お祝(いわ)いに こいのぼりを どうぞ。」",
    });
    expect(spec("quest:river-all")).toEqual({
      items: [{ id: "medaka-tank", count: 1 }], acorns: 0,
      line: "つり具屋(ぐや)さん「ずかんの 魚(さかな)、ぜんぶ そろったね！ メダカの 水(すい)そうを どうぞ。」",
    });
    expect(grantSpec("quest:river-tier1", p())!.line).toContain('<rt aria-hidden="true">ぐや</rt>');
  });

  it("fills rank grants and returns null for unknown IDs", () => {
    expect(spec("rank:shuji:雨:B")).toEqual({ items: [], acorns: 8, line: "雨 B クリア！ +8" });
    expect(spec("quest:unknown")).toBeNull();
  });
});
