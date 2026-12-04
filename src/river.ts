import { ruby } from "./scenes";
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
 * Pure: no DOM, no main.ts, nothing from trial, scheduler, ranks or learning (R11, AC10). Behaviour (cast, creatures
 * of the day, the board) is added below the tables in later steps. Adding a fish or creature id needs a save bump.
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
