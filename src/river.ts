import { ruby } from "./scenes";
import type { GrantId } from "./catalog";
import { shopOpen } from "./garden";
import type { Progress } from "./progress";
import { baitCount, grant, owns, takeBait } from "./rewards";
import sawaganiArt from "./assets/sprites/fish_sawagani.png";
import tenagaebiArt from "./assets/sprites/fish_tenagaebi.png";
import ayuArt from "./assets/sprites/fish_ayu.png";
import medakaArt from "./assets/sprites/fish_medaka.png";
import zariganiArt from "./assets/sprites/fish_zarigani.png";
import dojoArt from "./assets/sprites/fish_dojo.png";
import namazuArt from "./assets/sprites/fish_namazu.png";
import oikawaArt from "./assets/sprites/fish_oikawa.png";
import funaArt from "./assets/sprites/fish_funa.png";
import koiArt from "./assets/sprites/fish_koi.png";
import yamameArt from "./assets/sprites/fish_yamame.png";
import kameArt from "./assets/sprites/creature_kame.png";
import kawasemiArt from "./assets/sprites/creature_kawasemi.png";
import shirasagiArt from "./assets/sprites/creature_shirasagi.png";
import amenboArt from "./assets/sprites/creature_amenbo.png";
import tonboArt from "./assets/sprites/creature_tonbo.png";

/**
 * The river: tables, clue copy and the `Fishing` save shape (river-fishing design 4.5-4.7, 5.4; plan contract C2).
 * Pure: no DOM, no main.ts, nothing from trial, scheduler, ranks or learning (R11, AC10). The behaviour (cast, creatures
 * of the day, the board; plan contract C6) follows the tables. Adding a fish or creature id needs a save bump.
 * The only writer of `progress.fishing`; the inventory and grants change only through `rewards.takeBait` and `rewards.grant`.
 */

export const spots = ["stone", "reeds", "tree"] as const;
export type Spot = (typeof spots)[number];
export const fishIds = ["sawagani", "tenagaebi", "ayu", "medaka", "zarigani", "dojo", "namazu", "oikawa", "funa", "koi", "yamame"] as const;
export type FishId = (typeof fishIds)[number];
export const creatureIds = ["kame", "kawasemi", "shirasagi", "amenbo", "tonbo"] as const;
export type CreatureId = (typeof creatureIds)[number];
export type Size = 0 | 1 | 2; // 小 中 大

export interface FishSpec { id: FishId; spot: Spot; tier: 1 | 2; name: string; art: string }
export interface CreatureSpec { id: CreatureId; name: string; hint: string; daily: boolean; art: string }

// Appendix A notation (花(はな)) turned into ruby HTML through ruby().
const rb = (text: string) => text.replace(/([一-龯々]+)\(([^)]+)\)/g, (_m, base: string, reading: string) => ruby(base, reading));

const f = (id: FishId, spot: Spot, tier: 1 | 2, name: string, art: string): FishSpec => ({ id, spot, tier, name, art });

// Board order: by spot, then tier.
export const fish: Record<FishId, FishSpec> = {
  sawagani: f("sawagani", "stone", 1, "サワガニ", sawaganiArt),
  tenagaebi: f("tenagaebi", "stone", 1, "テナガエビ", tenagaebiArt),
  ayu: f("ayu", "stone", 2, "アユ", ayuArt),
  medaka: f("medaka", "reeds", 1, "メダカ", medakaArt),
  zarigani: f("zarigani", "reeds", 1, "ザリガニ", zariganiArt),
  dojo: f("dojo", "reeds", 1, "ドジョウ", dojoArt),
  namazu: f("namazu", "reeds", 2, "ナマズ", namazuArt),
  oikawa: f("oikawa", "tree", 1, "オイカワ", oikawaArt),
  funa: f("funa", "tree", 1, "フナ", funaArt),
  koi: f("koi", "tree", 2, "コイ", koiArt),
  yamame: f("yamame", "tree", 2, "ヤマメ", yamameArt),
};

const c = (id: CreatureId, name: string, hint: string, daily: boolean, art: string): CreatureSpec => ({ id, name, hint: rb(hint), daily, art });

export const creatures: Record<CreatureId, CreatureSpec> = {
  kame: c("kame", "カメ", "石(いし)の 上(うえ)で ひなたぼっこ して いるよ。", true, kameArt),
  kawasemi: c("kawasemi", "カワセミ", "木(き)の 上(うえ)から 川(かわ)を 見(み)て いるよ。", false, kawasemiArt),
  shirasagi: c("shirasagi", "シラサギ", "川(かわ)の 中(なか)に 立(た)って いるよ。", false, shirasagiArt),
  amenbo: c("amenbo", "アメンボ", "水(みず)の 上(うえ)を すいすい。", false, amenboArt),
  tonbo: c("tonbo", "トンボ", "草(くさ)の 上(うえ)を とんで いるよ。", false, tonboArt),
};

export const spotNames: Record<Spot, string> = {
  stone: rb("石(いし)の 下(した)"),
  reeds: rb("草(くさ)の 中(なか)"),
  tree: rb("大(おお)きな 木(き)の 下(した)"),
};
export const sizeWords: Record<Size, string> = { 0: rb("小(ちい)さい"), 1: rb("中(ちゅう)くらい"), 2: rb("大(おお)きい！") };
export const sizeStamps: Record<Size, string> = { 0: rb("小(しょう)"), 1: rb("中(ちゅう)"), 2: rb("大(だい)") };
export const fishHint = (spot: Spot): string => `${spotNames[spot]}に いるよ。`;
export const rodNeeded = "リールの つりざおが いるよ。";

/** The 「川で 見た 字」 row, in board order. */
export const riverKanji = ["川", "石", "草", "木", "上", "中", "下", "大", "小", "水"] as const;

/** Every clue string above (rod names come from the catalog); the AC8 test strips readings and checks the kanji. */
export function clueTexts(): string[] {
  return [
    ...spots.map((s) => spotNames[s]),
    ...spots.map(fishHint),
    ...([0, 1, 2] as const).map((s) => sizeWords[s]),
    ...([0, 1, 2] as const).map((s) => sizeStamps[s]),
    ...creatureIds.map((id) => creatures[id].hint),
    rodNeeded,
  ];
}

export interface Catch { first: number; count: number; best: Size } // first = day first caught
export interface Fishing {
  casts: number; // monotonic: one per worm used (the two-tab record)
  catches: Partial<Record<FishId, Catch>>;
  seen: Partial<Record<CreatureId, number>>; // creature -> day first found; only grows
  dry: Partial<Record<Spot, number>>; // casts at a spot since its last new species (R5 guarantee)
  spot: Spot | null; // last chosen spot (UI; not progress)
  last: { fish: FishId; size: Size; fresh: boolean; shadow: boolean; wait: number } | null; // last cast's result (not progress)
}

export function emptyFishing(): Fishing {
  return { casts: 0, catches: {}, seen: {}, dry: {}, spot: null, last: null };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const count = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0;
const isSize = (v: unknown): v is Size => v === 0 || v === 1 || v === 2;
const isSpot = (v: unknown): v is Spot => typeof v === "string" && (spots as readonly string[]).includes(v);
const isFish = (v: unknown): v is FishId => typeof v === "string" && (fishIds as readonly string[]).includes(v);
const isCreature = (v: unknown): v is CreatureId => typeof v === "string" && (creatureIds as readonly string[]).includes(v);

/** Shape only; keys are not checked (sanitizeFishing drops unknown ones). Never throws. */
export function validFishing(value: unknown): boolean {
  if (!isRecord(value) || !count(value.casts)) return false;
  if (!isRecord(value.catches) || !isRecord(value.seen) || !isRecord(value.dry)) return false;
  for (const e of Object.values(value.catches)) {
    if (!isRecord(e) || !Number.isSafeInteger(e.first) || !count(e.count) || !isSize(e.best)) return false;
  }
  if (!Object.values(value.seen).every((d) => Number.isSafeInteger(d))) return false;
  if (!Object.values(value.dry).every(count)) return false;
  if (value.spot !== null && !isSpot(value.spot)) return false;
  const l = value.last;
  if (l === null) return true;
  return isRecord(l) && typeof l.fish === "string" && isSize(l.size) && typeof l.fresh === "boolean" && typeof l.shadow === "boolean" && count(l.wait);
}

const keep = <K extends string, V>(entries: Partial<Record<string, V>>, known: (k: string) => k is K): Partial<Record<K, V>> =>
  Object.fromEntries(Object.entries(entries).filter(([k]) => known(k))) as Partial<Record<K, V>>;

/** A new object: unknown fish, creature and dry-spot keys dropped; a `last` naming an unknown fish becomes null. */
export function sanitizeFishing(fishing: Fishing): Fishing {
  return {
    ...fishing,
    catches: keep(fishing.catches, isFish),
    seen: keep(fishing.seen, isCreature),
    dry: keep(fishing.dry, isSpot),
    last: fishing.last && isFish(fishing.last.fish) ? fishing.last : null,
  };
}

// ---- Behaviour (river-fishing design 5.2-5.5; plan contract C6) ----

/**
 * The river's dice: `grabPrize`'s mixer (catalog.ts) over `n` (a cast count or a day) and the save's seed, with `salt`
 * mixed in before the finaliser. Unsigned 32-bit and pure, so a reload, a double tap or a second tab never rerolls.
 * Salts 1-6 are a cast's draws, 10 + creature index a creature's day.
 */
export function riverHash(seed: number, n: number, salt: number): number {
  let h = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ (seed >>> 0);
  h ^= Math.imul((salt | 0) + 1, 0xc2b2ae35);
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return h >>> 0;
}

/** The river opens with Mugi's shed. */
export const riverOpen = (p: Progress): boolean => shopOpen(p.garden);

/** つり具屋 can be opened: standing at the open river with the map closed (PD10). */
export const tackleAvailable = (p: Progress): boolean => p.place === "river" && !p.mapOpen && riverOpen(p);

/** 2 with the reel rod, 1 with the bamboo rod, else 0. */
export function rodTier(p: Progress): 0 | 1 | 2 {
  if (owns(p, "rod-reel")) return 2;
  return owns(p, "rod-bamboo") ? 1 : 0;
}

/** Sets the spot the next cast goes to. A spot is not progress; the caller persists. */
export function chooseSpot(p: Progress, spot: Spot): void {
  p.fishing.spot = spot;
}

export type RiverQuestState = "hidden" | "buy-rod" | "try" | "done";

/** 「川で つり」: hidden until the river opens, done once anything was cast (PD12), else buy a rod or try it. */
export function riverQuestState(p: Progress): RiverQuestState {
  if (!riverOpen(p)) return "hidden";
  if (p.fishing.casts > 0) return "done";
  return rodTier(p) === 0 ? "buy-rod" : "try";
}

export interface CastResult { fish: FishId; size: Size; fresh: boolean; shadow: boolean; wait: number; grants: GrantId[] }

const fishAt = (spot: Spot, maxTier: number): FishId[] => fishIds.filter((id) => fish[id].spot === spot && fish[id].tier <= maxTier);
const allCaught = (p: Progress, ids: readonly FishId[]): boolean => ids.every((id) => p.fishing.catches[id] !== undefined);
const tier1Fish = fishIds.filter((id) => fish[id].tier === 1);

/**
 * One cast with one worm (design 5.3): the catch is decided here, from the save's seed and its cast count only, and
 * recorded at once; everything after 投げる is presentation. Null, with nothing changed, with no rod, no spot or no worm.
 * At a spot with an uncaught fish the rod can land, a new species comes within 3 casts (`dry` forces it on the third);
 * the bamboo rod lands tier 1 at 小 or 中, the reel rod adds tier 2 and 大. A spot holding a fish the rod cannot land
 * yet sometimes shows its shadow. The completion gifts are granted here (PD3) and listed in `grants` when new.
 */
export function cast(p: Progress, day: number): CastResult | null {
  const tier = rodTier(p);
  const spot = p.fishing.spot;
  if (tier === 0 || spot === null || baitCount(p) === 0) return null;
  takeBait(p);
  const f = p.fishing;
  const h = (k: number) => riverHash(p.grabSeed, f.casts, k);
  const eligible = fishAt(spot, tier);
  const uncaught = eligible.filter((id) => f.catches[id] === undefined);
  const dry = f.dry[spot] ?? 0;
  const newSpecies = uncaught.length > 0 && (dry >= 2 || h(1) % 10 < 4);
  const caught = newSpecies ? uncaught[h(2) % uncaught.length] : eligible[h(3) % eligible.length];
  const roll = h(4) % 10;
  const size: Size = tier === 1 ? (roll < 6 ? 0 : 1) : roll < 5 ? 0 : roll < 8 ? 1 : 2;
  const shadow = fishAt(spot, 2).some((id) => fish[id].tier > tier && f.catches[id] === undefined) && h(5) % 3 === 0;
  const wait = 1500 + (h(6) % 1500);

  const was = f.catches[caught];
  if (newSpecies) f.dry[spot] = 0;
  else if (uncaught.length > 0) f.dry[spot] = dry + 1;
  f.catches[caught] = was
    ? { first: was.first, count: was.count + 1, best: Math.max(was.best, size) as Size }
    : { first: day, count: 1, best: size };
  f.casts += 1;
  const fresh = was === undefined;
  f.last = { fish: caught, size, fresh, shadow, wait };

  const grants: GrantId[] = [];
  if (allCaught(p, tier1Fish) && grant(p, "quest:river-tier1", day)) grants.push("quest:river-tier1");
  if (allCaught(p, fishIds) && grant(p, "quest:river-all", day)) grants.push("quest:river-all");
  return { fish: caught, size, fresh, shadow, wait, grants };
}

/** Creature `i` drew `day` before the 3-day rule: half the days, from the seed alone. */
const drew = (p: Progress, day: number, i: number): boolean => riverHash(p.grabSeed, day, 10 + i) % 2 === 0;

/**
 * Who is at the river on `day`, in `creatureIds` order (design 5.4): カメ every day; any other creature on the days it
 * draws, and on any day after two days without it, so each appears at least once in any 3 consecutive days. A pure
 * function of the seed and the day: no save state, so every tab and reload sees the same river.
 */
export function creaturesToday(p: Progress, day: number): CreatureId[] {
  return creatureIds.filter((id, i) =>
    creatures[id].daily || drew(p, day, i) || (!drew(p, day - 1, i) && !drew(p, day - 2, i)));
}

/** Records a creature found on `day`: true only when it is there today and not yet seen; else false, nothing changed. */
export function findCreature(p: Progress, id: CreatureId, day: number): boolean {
  if (p.fishing.seen[id] !== undefined || !creaturesToday(p, day).includes(id)) return false;
  p.fishing.seen[id] = day;
  return true;
}

export type FishCellState = "caught" | "empty" | "needs-rod";
export interface FishCell { id: FishId; spot: Spot; tier: 1 | 2; state: FishCellState; best: Size | null; count: number }
export interface CreatureCell { id: CreatureId; found: boolean }
export interface Board { fish: FishCell[]; creatures: CreatureCell[]; caught: number; fishTotal: number; found: number; creatureTotal: number }

/** 川の ずかん's spaces: fish in `fishIds` order (spot, then tier), creatures in `creatureIds` order, with the counts. */
export function boardCells(p: Progress): Board {
  const reach = Math.max(rodTier(p), 1);
  const fishCells = fishIds.map((id): FishCell => {
    const { spot, tier } = fish[id];
    const got = p.fishing.catches[id];
    const state: FishCellState = got ? "caught" : tier > reach ? "needs-rod" : "empty";
    return { id, spot, tier, state, best: got?.best ?? null, count: got?.count ?? 0 };
  });
  const creatureCells = creatureIds.map((id): CreatureCell => ({ id, found: p.fishing.seen[id] !== undefined }));
  return {
    fish: fishCells, creatures: creatureCells,
    caught: fishCells.filter((c) => c.state === "caught").length, fishTotal: fishIds.length,
    found: creatureCells.filter((c) => c.found).length, creatureTotal: creatureIds.length,
  };
}
