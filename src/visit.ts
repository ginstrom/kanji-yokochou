import { kanji10, tasks } from "./curriculum";
import type { KanjiSkill } from "./curriculum";
import type { CardSource } from "./scheduler";

// The saved state of one open card in a minigame (contract C3), kept in `brush.study`. Pure: no DOM, no saves.

export interface Visit {
  card: KanjiSkill; source: CardSource;
  checks: number; best: number | null; correct: boolean; firstCorrect: boolean;
  peeked: boolean; traced: boolean; revealed: boolean;
}

const sources: readonly CardSource[] = ["queue", "new", "focus"];
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const flags = ["correct", "firstCorrect", "peeked", "traced", "revealed"] as const;

function knownSkill(key: unknown): boolean {
  if (typeof key !== "string") return false;
  const [kanji, task, ...rest] = key.split(":");
  return rest.length === 0 && (kanji10 as readonly string[]).includes(kanji) && (tasks as readonly string[]).includes(task);
}

/** True for null or a well-formed `Visit`. A visit with no checks has no best score and is not correct. */
export function validVisit(value: unknown): boolean {
  if (value === null) return true;
  if (!isRecord(value)) return false;
  const { card, source, checks, best } = value;
  return knownSkill(card) && sources.includes(source as CardSource) &&
    Number.isSafeInteger(checks) && (checks as number) >= 0 &&
    (best === null || (Number.isSafeInteger(best) && (best as number) >= 0 && (best as number) <= 100)) &&
    flags.every((flag) => typeof value[flag] === "boolean") &&
    (checks !== 0 || (best === null && value.correct === false));
}
