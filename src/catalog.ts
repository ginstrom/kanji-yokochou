import { kanji10, tasks } from "./curriculum";
import type { Kanji10, KanjiSkill } from "./curriculum";
import { practiceRanks } from "./ranks";
import type { PracticeRank } from "./ranks";

// Catalog IDs, grants, wallet and inventory shapes (contract C3). Step 02 defines IDs only; step 15 adds entries.
// Pure: no DOM, no saves.

export const seedIds = ["flower", "komatsuna", "red-flower", "blue-flower", "daikon"] as const; export type SeedId = (typeof seedIds)[number];
export const toolIds = ["sprinkler", "trowel"] as const; export type ToolId = (typeof toolIds)[number];
export const decorationIds = ["scarecrow", "lantern", "tanuki", "lantern-hanamaru"] as const; export type DecorationId = (typeof decorationIds)[number];
export type GrantId = `story:${string}` | `quest:${string}` | `badge:${string}` | `rank:shuji:${Kanji10}:${PracticeRank}`;
export interface Wallet { earned: number; spent: number; today: { day: number; cards: KanjiSkill[]; bonus: boolean } }
export interface Inventory { seeds: Partial<Record<SeedId, number>>; tools: ToolId[]; decorations: DecorationId[] }

const plainGrant = /^(story|quest|badge):[a-z0-9-]+$/;

export function validGrantId(id: string): id is GrantId {
  if (plainGrant.test(id)) return true;
  const [kind, game, kanji, rank, ...rest] = id.split(":");
  return kind === "rank" && game === "shuji" && rest.length === 0 &&
    (kanji10 as readonly string[]).includes(kanji) && (practiceRanks as readonly string[]).includes(rank);
}

export const knownSeed = (id: string): id is SeedId => (seedIds as readonly string[]).includes(id);
export const knownTool = (id: string): id is ToolId => (toolIds as readonly string[]).includes(id);
export const knownDecoration = (id: string): id is DecorationId => (decorationIds as readonly string[]).includes(id);

export function emptyWallet(day: number): Wallet {
  return { earned: 0, spent: 0, today: { day, cards: [], bonus: false } };
}

export function emptyInventory(): Inventory {
  return { seeds: {}, tools: [], decorations: [] };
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

/** Counts must be ≥ 0 and IDs strings. Unknown seed, tool and decoration IDs pass here: `sanitize` drops them. */
export function validInventory(value: unknown): boolean {
  return isRecord(value) && isRecord(value.seeds) && Object.values(value.seeds).every(count) &&
    strings(value.tools) && strings(value.decorations);
}
