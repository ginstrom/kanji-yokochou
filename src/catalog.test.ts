import { describe, expect, it } from "vitest";
import {
  catalog, decorationIds, emptyInventory, toyIds, emptyWallet, grantSpec, rates, seedIds, toolIds, validGrantId, validGrants, validInventory, validWallet,
} from "./catalog";
import type { CatalogId, GrantId } from "./catalog";
import { newProgress } from "./progress";

describe("catalog IDs", () => {
  it("lists the slice 3–4 seeds, tools and decorations", () => {
    expect(seedIds).toEqual(["flower", "komatsuna", "red-flower", "blue-flower", "daikon"]);
    expect(toolIds).toEqual(["sprinkler", "trowel"]);
    expect(decorationIds).toEqual(["scarecrow", "lantern", "tanuki", "lantern-hanamaru"]);
  });
});

describe("validGrantId", () => {
  it("accepts story, quest and badge IDs and shuji rank IDs", () => {
    for (const id of ["story:opening", "quest:park", "quest:nope", "badge:collar-10", "rank:shuji:雨:B", "rank:shuji:六:S"]) {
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
    expect(emptyInventory()).toEqual({ seeds: {}, tools: [], decorations: [], toys: {} });
    expect(validInventory(emptyInventory())).toBe(true);
    expect(validInventory({ seeds: { flower: 2, mystery: 1 }, tools: ["trowel", "hoe"], decorations: ["tanuki"], toys: { bubbles: 1 } })).toBe(true);
  });

  it("requires toys: every save the game writes has them (player-onboarding step 02)", () => {
    expect(validInventory({ seeds: {}, tools: [], decorations: [] })).toBe(false);
    expect(validInventory({ seeds: {}, tools: [], decorations: [], toys: { bubbles: -1 } })).toBe(false);
  });

  it("rejects negative or fractional seed counts and non-string IDs", () => {
    for (const bad of [
      { seeds: { flower: -1 }, tools: [], decorations: [], toys: {} }, { seeds: { flower: 0.5 }, tools: [], decorations: [], toys: {} },
      { seeds: {}, tools: [1], decorations: [], toys: {} }, { seeds: {}, tools: [], decorations: {}, toys: {} },
      { seeds: [], tools: [], decorations: [], toys: {} },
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
    expect(Object.keys(catalog)).toHaveLength(seedIds.length + toolIds.length + decorationIds.length + toyIds.length);
  });

  it("prices follow design 5.8", () => {
    const prices = Object.fromEntries(Object.values(catalog).map((e) => [e.id, e.price]));
    expect(prices).toEqual({
      flower: 10, komatsuna: 10, "red-flower": 15, "blue-flower": 15, daikon: 20,
      sprinkler: 120, trowel: null, scarecrow: 60, lantern: 40, tanuki: 100, "lantern-hanamaru": null,
      sparkler: null, bubbles: null, pinwheel: null, balloon: null,
    });
  });

  it("names match A.4 once ruby is stripped, and every entry has art", () => {
    const names: Record<CatalogId, string> = {
      flower: "花(はな)", komatsuna: "小松菜(こまつな)", "red-flower": "赤(あか)い 花(はな)", "blue-flower": "青(あお)い 花(はな)",
      daikon: "大根(だいこん)", sprinkler: "スプリンクラー", trowel: "こて", scarecrow: "かかし", lantern: "ちょうちん",
      tanuki: "たぬきの 置物(おきもの)", "lantern-hanamaru": "花丸(はなまる)の ちょうちん",
      sparkler: "線香花火(せんこうはなび)", bubbles: "シャボン玉(だま)", pinwheel: "かざぐるま", balloon: "紙(かみ)ふうせん",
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
    expect(rates).toEqual({ visit: 1, dailyBonus: 5, rank: { D: 3, C: 5, B: 8, A: 12, S: 20 }, harvest: 3 });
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
      items: [{ id: "trowel", count: 1 }], acorns: 0, line: "むぎ「植(う)え替(か)える ときは、これを 使(つか)ってね。」",
    });
    expect(spec("badge:collar-10")).toEqual({
      items: [{ id: "lantern-hanamaru", count: 1 }], acorns: 0, line: "先生(せんせい)「お祝(いわ)いの ちょうちんだよ。」",
    });
    expect(spec("quest:park")).toEqual({ items: [], acorns: 0, line: null });
  });

  it("fills rank grants and returns null for unknown IDs", () => {
    expect(spec("rank:shuji:雨:B")).toEqual({ items: [], acorns: 8, line: "雨 B クリア！ +8" });
    expect(spec("quest:unknown")).toBeNull();
  });
});
