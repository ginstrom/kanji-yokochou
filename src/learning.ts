import { kanji10, sceneKanji, tasks } from "./curriculum";
import type { Kanji10, KanjiSkill } from "./curriculum";
import type { SceneId } from "./scenes";
import type { Item, ItemId } from "./curriculum-items";
import { gradeCard, practiceGrade } from "./scheduler";
import type { SrsState } from "./scheduler";

export type Outcome = "correct" | "incorrect" | "unclear";
export interface SkillRecord {
  exposures: number;
  firstSeen: number | null;
  lastSeen: number | null;
  hinted: number;
  unaided: number;
  missed: number;
}
export interface LearningState {
  skills: Partial<Record<KanjiSkill, SkillRecord>>;
  items: Partial<Record<ItemId, { day: number; outcome: Outcome; hinted: boolean }>>;
}

export const emptyLearning = (): LearningState => ({ skills: {}, items: {} });

function skillOf(learning: LearningState, skill: KanjiSkill): SkillRecord {
  return (learning.skills[skill] ??= { exposures: 0, firstSeen: null, lastSeen: null, hinted: 0, unaided: 0, missed: 0 });
}

function expose(record: SkillRecord, day: number): void {
  record.exposures++;
  record.firstSeen = record.firstSeen === null ? day : Math.min(record.firstSeen, day);
  record.lastSeen = record.lastSeen === null ? day : Math.max(record.lastSeen, day);
}

export function recordExposure(learning: LearningState, skill: KanjiSkill, day: number): void {
  expose(skillOf(learning, skill), day);
}

/** A finished scene exposes the `read` skill of each 10級 kanji it shows. */
export function recordSceneExposure(learning: LearningState, id: SceneId, day: number): void {
  for (const k of sceneKanji[id]) recordExposure(learning, `${k}:read`, day);
}

export function recordBrushScored(learning: LearningState, character: Kanji10): void {
  skillOf(learning, `${character}:order`).hinted++;
}

/**
 * Mock items (roadmap step 6) follow the trial rules. An `unclear` outcome never
 * replaces a real answer in `items`, so it cannot reopen the first-unaided rule.
 * A non-unclear answer also grades the skill's scheduler card when `srs` is given (outside the session,
 * never due today); `null` records evidence only (play.ts grades the card itself).
 */
export function recordAnswer(
  learning: LearningState,
  item: Pick<Item, "id" | "kanji" | "task" | "pool">,
  result: { outcome: Outcome; hinted: boolean; retried: boolean },
  day: number,
  srs: SrsState | null,
): void {
  // An unclear outcome is scorer doubt, not evidence: it never counts as a prior answer.
  const prior = learning.items[item.id];
  const seen = prior !== undefined && prior.outcome !== "unclear";
  const record = skillOf(learning, `${item.kanji}:${item.task}`);
  const { outcome } = result;
  if (outcome === "unclear") {
    expose(record, day);
  } else {
    const practice = item.pool === "practice";
    const hinted = practice && (result.hinted || result.retried);
    if (outcome === "incorrect") record.missed++;
    if (hinted) record.hinted++;
    else if (outcome === "correct" && !seen) record.unaided++;
    if (srs) {
      // The shared scheduler card is the only review schedule.
      const grade = practiceGrade(practice ? result : { outcome, hinted: false, retried: outcome === "incorrect" });
      const key: KanjiSkill = `${item.kanji}:${item.task}`;
      if (grade) srs.cards[key] = gradeCard(srs.cards[key], grade, day, { inSession: false });
    }
  }
  if (outcome !== "unclear" || !seen) learning.items[item.id] = { day, outcome, hinted: result.hinted };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const int = (v: unknown): v is number => Number.isSafeInteger(v);
const count = (v: unknown): boolean => int(v) && v >= 0;
const dayOrNull = (v: unknown): boolean => v === null || int(v);
const skillKey = (key: string): boolean => {
  const [kanji, task, ...rest] = key.split(":");
  return rest.length === 0 && knownKanji(kanji) && (tasks as readonly string[]).includes(task);
};
const knownKanji = (k: string): boolean => (kanji10 as readonly string[]).includes(k);
const itemKey = /^[ptm]10-(read|write|order|count)-.+$/;

/** Keys a skill record does not declare (an old `review`, say) are ignored and kept, as for the save (PD6). */
export function validLearning(value: unknown): boolean {
  if (!isRecord(value) || !isRecord(value.skills) || !isRecord(value.items)) return false;
  const skillsOk = Object.entries(value.skills).every(([key, r]) =>
    skillKey(key) && isRecord(r) && count(r.exposures) && count(r.hinted) && count(r.unaided) && count(r.missed) &&
    dayOrNull(r.firstSeen) && dayOrNull(r.lastSeen));
  const itemsOk = Object.entries(value.items).every(([key, r]) =>
    itemKey.test(key) && isRecord(r) && int(r.day) && (r.outcome === "correct" || r.outcome === "incorrect" || r.outcome === "unclear") &&
    typeof r.hinted === "boolean");
  return skillsOk && itemsOk;
}
