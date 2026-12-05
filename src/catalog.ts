import { kanji10, tasks } from "./curriculum";
import type { Kanji10, KanjiSkill } from "./curriculum";
import { practiceRanks } from "./ranks";
import type { PracticeRank } from "./ranks";
import type { Progress } from "./progress";
import flowerArt from "./assets/sprites/seed_flower.png";
import komatsunaArt from "./assets/sprites/seed_komatsuna.png";
import daikonArt from "./assets/sprites/seed_daikon.png";
import redFlowerArt from "./assets/sprites/seed_red_flower.png";
import blueFlowerArt from "./assets/sprites/seed_blue_flower.png";
import placeholderArt from "./assets/sprites/item_placeholder.png";
import sprinklerArt from "./assets/sprites/sprinkler.png";
import trowelArt from "./assets/sprites/trowel.png";
import hanamaruArt from "./assets/sprites/deco_lantern_hanamaru.png";
import scarecrowArt from "./assets/sprites/deco_scarecrow.png";
import lanternArt from "./assets/sprites/deco_lantern.png";
import tanukiArt from "./assets/sprites/deco_tanuki.png";
import sparklerArt from "./assets/sprites/toy_sparkler.png";
import bubblesArt from "./assets/sprites/toy_bubbles.png";
import pinwheelArt from "./assets/sprites/toy_pinwheel.png";
import balloonArt from "./assets/sprites/toy_balloon.png";
import rodBambooArt from "./assets/sprites/rod_bamboo.png";
import rodReelArt from "./assets/sprites/rod_reel.png";
import wormsArt from "./assets/sprites/worms.png";
import koinoboriArt from "./assets/sprites/deco_koinobori.png";
import medakaTankArt from "./assets/sprites/deco_medaka_tank.png";

// Catalog IDs, grants, wallet and inventory shapes (contract C3). Step 02 defines IDs; step 15 adds entries, rates and grant specs.
// Pure: no DOM, no saves.

export const seedIds = ["flower", "komatsuna", "red-flower", "blue-flower", "daikon"] as const; export type SeedId = (typeof seedIds)[number];
// River fishing (save v8) appended the rods, the two completion gifts and bait. A new ID here needs a save bump.
export const toolIds = ["sprinkler", "trowel", "rod-bamboo", "rod-reel"] as const; export type ToolId = (typeof toolIds)[number];
export const decorationIds = ["scarecrow", "lantern", "tanuki", "lantern-hanamaru", "koinobori", "medaka-tank"] as const;
export type DecorationId = (typeof decorationIds)[number];
/** Bait (river fishing): stacks as counts up to `rates.baitCap`; one leaves per cast through `rewards.takeBait`. */
export const baitIds = ["worms"] as const; export type BaitId = (typeof baitIds)[number];
/** Toys from the daily おたのしみ ぶくろ (step 23b): played once, then kept as a memory. */
export const toyIds = ["sparkler", "bubbles", "pinwheel", "balloon"] as const; export type ToyId = (typeof toyIds)[number];
/** Decoration spots in front of the house (placed in step 23). */
export const frontSpots = ["door", "post", "fence"] as const; export type FrontSpot = (typeof frontSpots)[number];
export type GrantId = `story:${string}` | `quest:${string}` | `badge:${string}` | `rank:shuji:${Kanji10}:${PracticeRank}` | `grab:${number}`;
export interface Wallet { earned: number; spent: number; today: { day: number; cards: KanjiSkill[]; bonus: boolean } }
export interface Inventory {
  seeds: Partial<Record<SeedId, number>>; tools: ToolId[]; decorations: DecorationId[];
  /** Step 23b (save v6): toys stack as counts and leave when played. */
  toys: Partial<Record<ToyId, number>>;
  /** River fishing (save v8): bait counts, never above `rates.baitCap`. Not progress: `fishing.casts` records worms used. */
  bait: Partial<Record<BaitId, number>>;
}
/** A toy played on `day` (step 23b). `Progress.memories` only ever grows: it is the record of toys leaving `inventory`. */
export interface Memory { toy: ToyId; day: number }

const plainGrant = /^(story|quest|badge):[a-z0-9-]+$/;
const grabGrant = /^grab:(0|[1-9][0-9]*)$/;

export function validGrantId(id: string): id is GrantId {
  if (plainGrant.test(id)) return true;
  const grab = grabGrant.exec(id);
  if (grab) return Number.isSafeInteger(Number(grab[1]));
  const [kind, game, kanji, rank, ...rest] = id.split(":");
  return kind === "rank" && game === "shuji" && rest.length === 0 &&
    (kanji10 as readonly string[]).includes(kanji) && (practiceRanks as readonly string[]).includes(rank);
}

export const knownSeed = (id: string): id is SeedId => (seedIds as readonly string[]).includes(id);
export const knownTool = (id: string): id is ToolId => (toolIds as readonly string[]).includes(id);
export const knownDecoration = (id: string): id is DecorationId => (decorationIds as readonly string[]).includes(id);
export const knownToy = (id: string): id is ToyId => (toyIds as readonly string[]).includes(id);
export const knownBait = (id: string): id is BaitId => (baitIds as readonly string[]).includes(id);

export function emptyWallet(day: number): Wallet {
  return { earned: 0, spent: 0, today: { day, cards: [], bonus: false } };
}

export function emptyInventory(): Inventory {
  return { seeds: {}, tools: [], decorations: [], toys: {}, bait: {} };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const safeInt = (v: unknown): v is number => Number.isSafeInteger(v);
const count = (v: unknown): v is number => safeInt(v) && v >= 0;
const knownSkill = (key: unknown): boolean => {
  if (typeof key !== "string") return false;
  const [kanji, task, ...rest] = key.split(":");
  return rest.length === 0 && (kanji10 as readonly string[]).includes(kanji) && (tasks as readonly string[]).includes(task);
};
const strings = (v: unknown): v is string[] => Array.isArray(v) && v.every((id) => typeof id === "string");

/** Grant days must be safe integers. Keys are not checked here: `sanitize` drops malformed IDs. */
export function validGrants(value: unknown): boolean {
  return isRecord(value) && Object.values(value).every(safeInt);
}

export function validWallet(value: unknown): boolean {
  if (!isRecord(value) || !isRecord(value.today)) return false;
  const { earned, spent, today } = value;
  return count(earned) && count(spent) && spent <= earned && safeInt(today.day) &&
    Array.isArray(today.cards) && today.cards.every(knownSkill) && typeof today.bonus === "boolean";
}

/**
 * Counts must be ≥ 0 and IDs strings. Unknown seed, tool, decoration, toy and bait IDs pass here: `sanitize` drops them.
 */
export function validInventory(value: unknown): boolean {
  return isRecord(value) && isRecord(value.seeds) && Object.values(value.seeds).every(count) &&
    strings(value.tools) && strings(value.decorations) && validToys(value.toys) &&
    isRecord(value.bait) && Object.values(value.bait).every(count);
}

/** Toy counts: a record of counts ≥ 0. */
export const validToys = (value: unknown): boolean => isRecord(value) && Object.values(value).every(count);

/** Memories (v6): a list of `{ toy, day }` with a string toy and a safe-integer day. Unknown toys are dropped by `sanitize`. */
export const validMemories = (value: unknown): boolean => Array.isArray(value) &&
  value.every((m) => isRecord(m) && typeof m.toy === "string" && safeInt(m.day));

export type CatalogId = SeedId | ToolId | DecorationId | ToyId | BaitId;
export type ItemKind = "seed" | "tool" | "decoration" | "toy" | "bait";
export type ShopId = "mugi" | "tackle";
export interface CatalogEntry {
  id: CatalogId; kind: ItemKind; name: string; art: string;
  stackable: boolean; unique: boolean; price: number | null; // name is ruby HTML (design A.4); price is どんぐり
  /** Units added per purchase (worms: 5). Absent means 1. */
  pack?: number;
  /** Must be owned before this can be bought (rod-reel → rod-bamboo). */
  requires?: CatalogId;
  /** Given with the purchase (rod-bamboo: 3 worms). */
  bonus?: { id: CatalogId; count: number }[];
}

// Turns the design's "花(はな)" notation into ruby HTML.
const rb = (text: string) => text.replace(/([一-龯々]+)\(([^)]+)\)/g, "<ruby>$1<rt aria-hidden=\"true\">$2</rt></ruby>");

const seed = (id: SeedId, name: string, art: string, price: number): CatalogEntry =>
  ({ id, kind: "seed", name: rb(name), art, stackable: true, unique: false, price });
const unique = (id: ToolId | DecorationId, kind: "tool" | "decoration", name: string, price: number | null, art = placeholderArt,
  extra: Pick<CatalogEntry, "requires" | "bonus"> = {}): CatalogEntry =>
  ({ id, kind, name: rb(name), art, stackable: false, unique: true, price, ...extra });
const bait = (id: BaitId, name: string, art: string, price: number, pack: number): CatalogEntry =>
  ({ id, kind: "bait", name: rb(name), art, stackable: true, unique: false, price, pack });

// A toy is never sold (step 23b): it only comes from the daily pick.
const toy = (id: ToyId, name: string, art: string): CatalogEntry =>
  ({ id, kind: "toy", name: rb(name), art, stackable: true, unique: false, price: null });

// Prices: design 5.8. Seeds show their packet (step 21). Entries without art use the labelled placeholder (PD15) until steps 22–23.
export const catalog: Record<CatalogId, CatalogEntry> = {
  flower: seed("flower", "花(はな)", flowerArt, 10),
  komatsuna: seed("komatsuna", "小松菜(こまつな)", komatsunaArt, 10),
  "red-flower": seed("red-flower", "赤(あか)い 花(はな)", redFlowerArt, 15),
  "blue-flower": seed("blue-flower", "青(あお)い 花(はな)", blueFlowerArt, 15),
  daikon: seed("daikon", "大根(だいこん)", daikonArt, 20),
  sprinkler: unique("sprinkler", "tool", "スプリンクラー", 120, sprinklerArt),
  trowel: unique("trowel", "tool", "こて", null, trowelArt),
  scarecrow: unique("scarecrow", "decoration", "かかし", 60, scarecrowArt),
  lantern: unique("lantern", "decoration", "ちょうちん", 40, lanternArt),
  tanuki: unique("tanuki", "decoration", "たぬきの 置物(おきもの)", 100, tanukiArt),
  "lantern-hanamaru": unique("lantern-hanamaru", "decoration", "花丸(はなまる)の ちょうちん", null, hanamaruArt),
  sparkler: toy("sparkler", "線香花火(せんこうはなび)", sparklerArt),
  bubbles: toy("bubbles", "シャボン玉(だま)", bubblesArt),
  pinwheel: toy("pinwheel", "かざぐるま", pinwheelArt),
  balloon: toy("balloon", "紙(かみ)ふうせん", balloonArt),
  // River fishing (design 4.3, D7; Appendix A). The gifts are never sold: they come from completing the board.
  "rod-bamboo": unique("rod-bamboo", "tool", "竹(たけ)の つりざお", 40, rodBambooArt, { bonus: [{ id: "worms", count: 3 }] }),
  "rod-reel": unique("rod-reel", "tool", "リールの つりざお", 150, rodReelArt, { requires: "rod-bamboo" }),
  worms: bait("worms", "みみず（5ひき）", wormsArt, 5, 5),
  koinobori: unique("koinobori", "decoration", "こいのぼり", null, koinoboriArt),
  "medaka-tank": unique("medaka-tank", "decoration", "メダカの 水(すい)そう", null, medakaTankArt),
};

/**
 * What each shop sells, in display order. Mugi's shed (design 4.5): seeds, then the sprinkler, then decorations; the
 * trowel and the hanamaru lantern are never sold. つり具屋 (river-fishing 4.3): the rods, then worms.
 */
export const shops: Record<ShopId, readonly CatalogId[]> = {
  mugi: ["flower", "komatsuna", "red-flower", "blue-flower", "daikon", "sprinkler", "scarecrow", "lantern", "tanuki"],
  tackle: ["rod-bamboo", "rod-reel", "worms"],
};

// One table, tuned in playtest (design 5.9). Caps are enforced in step 19. `baitCap`: the most worms held (river PD4).
export const rates: { visit: 1; dailyBonus: 5; rank: Record<PracticeRank, number>; harvest: 3; baitCap: 20 } = {
  visit: 1, dailyBonus: 5, rank: { D: 3, C: 5, B: 8, A: 12, S: 20 }, harvest: 3, baitCap: 20,
};

export interface GrantSpec { items: { id: CatalogId; count: number }[]; acorns: number; line: string | null }

const one = (...ids: CatalogId[]) => ids.map((id) => ({ id, count: 1 }));
const direct: Record<string, GrantSpec> = {
  "story:first-packets": { items: one("flower", "komatsuna"), acorns: 0, line: rb("「もう 一(ひと)つの 袋(ふくろ)は ポケットに 入(い)れたよ。」") },
  "quest:sprout": { items: one("flower", "komatsuna"), acorns: 0, line: rb("むぎ「お礼(れい)に、種(たね)を どうぞ。」") },
  "quest:paint": { items: one("red-flower"), acorns: 0, line: rb("ペンキ屋(や)さん「お礼(れい)に、赤(あか)い 花(はな)の 種(たね)を どうぞ。」") },
  "quest:first-harvest": { items: one("daikon"), acorns: 0, line: rb("むぎ「初(はじ)めての 収穫(しゅうかく)、おめでとう！ 大根(だいこん)の 種(たね)を どうぞ。」") },
  "badge:collar-10": { items: one("lantern-hanamaru"), acorns: 0, line: rb("先生(せんせい)「お祝(いわ)いの ちょうちんだよ。」") },
  "quest:park": { items: [], acorns: 0, line: null },
  // River completion gifts (R10): decorations only; fishing never earns どんぐり (D6).
  "quest:river-tier1": { items: one("koinobori"), acorns: 0, line: rb("つり具屋(ぐや)さん「すごいね！ お祝(いわ)いに こいのぼりを どうぞ。」") },
  "quest:river-all": { items: one("medaka-tank"), acorns: 0, line: rb("つり具屋(ぐや)さん「ずかんの 魚(さかな)、ぜんぶ そろったね！ メダカの 水(すい)そうを どうぞ。」") },
};

/**
 * Today's toy from the おたのしみ ぶくろ (step 23b): a pure function of the day and the save's `grabSeed`, so a reload, a
 * double tap or a second tab always finds the same toy. Every toy is equally likely; nothing is rarer than another.
 */
export function grabPrize(day: number, seed: number): ToyId {
  let h = Math.imul((day | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ (seed >>> 0);
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return toyIds[(h >>> 0) % toyIds.length];
}

/**
 * The spec for a grant ID, or null for a well-formed ID that has none. The story packets are the same set whichever was
 * chosen. `grab:{day}` is the daily pick: one toy, no どんぐり, no letter line.
 */
export function grantSpec(id: GrantId, p: Progress): GrantSpec | null {
  const grab = /^grab:(\d+)$/.exec(id);
  if (grab) return { items: [{ id: grabPrize(Number(grab[1]), p.grabSeed), count: 1 }], acorns: 0, line: null };
  const rank = /^rank:shuji:(.):([DCBAS])$/.exec(id);
  if (rank) {
    const n = rates.rank[rank[2] as PracticeRank];
    return { items: [], acorns: n, line: `${rank[1]} ${rank[2]} クリア！ +${n}` };
  }
  const spec = Object.hasOwn(direct, id) ? direct[id] : undefined;
  return spec ? { ...spec, items: spec.items.map((i) => ({ ...i })) } : null;
}
