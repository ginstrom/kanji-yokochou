import { brushCharacters, practiceRanks } from "./brush";
import type { BrushCharacter, PracticeRank } from "./brush";
import { nextReview } from "./progress";
import type { Place, Progress } from "./progress";
import { reviewGroups, ruby } from "./scenes";
import { isStreetOpen, parkScene } from "./street";
import { answeredCount, collarBadge, retryUnlocked, trialId, trialReady } from "./trial";

export type QuestId = "mugi" | "plant" | "sprout" | "park" | "paint" | "brush" | "memo" | "trial" | "homework" | "studio";
export type QuestState = "new" | "doing" | "tomorrow" | "done";
export type QuestTarget = { place: Place } | { brush: BrushCharacter } | { trial: "run" } | { trial: "errand" };
export type QuestIcon = "garden" | "park" | "paint" | "brush" | "studio" | "teacher" | "letter";
export interface QuestEntry {
  id: QuestId; state: QuestState; title: string; status: string; icon: QuestIcon; target: QuestTarget | null;
  chips?: { character: BrushCharacter; next: PracticeRank | "S" }[];
}

/** Story order, earliest beat first. Open entries sort by it within a state; done entries use it reversed. */
export const questPriority: readonly QuestId[] =
  ["mugi", "plant", "sprout", "homework", "trial", "studio", "park", "paint", "memo", "brush"];

// Copy from the content appendix (手帳 quest log copy, provisional). Titles and statuses are HTML with ruby.
const r = {
  hatake: ruby("畑", "はたけ"), shirase: `お${ruby("知", "し")}らせ`, mi: ruby("見", "み"), ji: ruby("字", "じ"),
  ame: ruby("雨", "あめ"), tsuchi: ruby("土", "つち"), mizu: ruby("水", "みず"), to: ruby("戸", "と"),
  kyuu: `10${ruby("級", "きゅう")}`,
};

export const questCopy = {
  headings: {
    now: "いま やること",
    more: (n: number): string => `ほかにも ${n}こ`,
    done: (n: number): string => `できたこと（${n}）`,
    memories: "おもいで",
  },
  chips: { new: "あたらしい", doing: "とちゅう", tomorrow: "あしたね", done: "できた" } satisfies Record<QuestState, string>,
  dotLabel: `${ruby("手帳", "てちょう")}（あたらしい ことが あるよ）`,
  empty: "きょうは ここまで。また あそびに きてね。",
};

const titles: Record<QuestId, string> = {
  mugi: "むぎに あいさつ",
  plant: "たねを うえよう",
  sprout: `${r.hatake}の ようす`,
  park: `${ruby("公園", "こうえん")}の ${r.shirase}`,
  paint: "ペンキやさんの おねがい",
  brush: `${ruby("習字", "しゅうじ")}の れんしゅう`,
  memo: `${ruby("言葉", "ことば")}の メモ`,
  trial: `まちの おためし（${r.kyuu}）`,
  homework: "せんせいの しゅくだい",
  studio: `ペンキ${ruby("工房", "こうぼう")}で ${r.to}を ぬろう`,
};

const icons: Record<QuestId, QuestIcon> = {
  mugi: "garden", plant: "garden", sprout: "garden", park: "park", paint: "paint", brush: "brush", memo: "letter",
  trial: "teacher", homework: "teacher", studio: "studio",
};

const dash = "";
const statuses: Record<Exclude<QuestId, "homework">, Record<QuestState, string>> = {
  mugi: { new: `${r.hatake}で むぎが まってるよ`, doing: "むぎと おはなしちゅう", tomorrow: dash, done: "むぎと なかよく なった" },
  plant: { new: "むぎの たねを えらぼう", doing: "むぎの メモを よんでね", tomorrow: dash, done: "たねを うえた" },
  sprout: {
    new: "じょうろに メモが ついてるよ", doing: "メモを もういちど よんでみよう",
    tomorrow: `あした、${r.hatake}を のぞいてみよう`, done: "なえを むぎに とどけた",
  },
  park: {
    new: `${r.shirase}が はってあるよ`, doing: `${r.shirase}を よんでみよう`,
    tomorrow: `あした また ${r.shirase}を ${r.mi}に いこう`, done: "きいろい レインコートを もらった",
  },
  paint: { new: "おねがいの メモが とどいたよ", doing: "いろと かずを たしかめよう", tomorrow: dash, done: "ポストを ぬれるように なった" },
  brush: {
    new: `せんせいが ${r.ji}を おしえてくれるよ`, doing: dash, tomorrow: dash,
    done: `${r.ame}・${r.tsuchi}・${r.mizu}、ぜんぶ S！`,
  },
  memo: { new: "メモが とどいたよ", doing: dash, tomorrow: "きょうの メモは おしまい。あしたも とどくかな", done: dash },
  trial: {
    new: "せんせいが まってるよ。8もん だよ", doing: dash, tomorrow: "あした また うけられるよ",
    done: `${r.kyuu}の しるしを もらった！`,
  },
  studio: { new: "となりに ペンキやさんが きたよ", doing: dash, tomorrow: dash, done: `おうちの ${r.to}を ぬった` },
};
const parkSecondNotice = `あたらしい ${r.shirase}が でたよ`;
const trialRetryNew = "もういちど うけられるよ";
const trialHomeworkFirst = "しゅくだいを すると、すぐ うけられるよ";
const homeworkStatuses = { doing: "しゅくだいの つづき", done: "しゅくだい できた" };

const targets: Record<QuestId, QuestTarget | null> = {
  mugi: { place: "garden" }, plant: { place: "garden" }, sprout: { place: "garden" }, park: { place: "park" },
  paint: { place: "paint" }, brush: null, memo: { place: "review" }, trial: { trial: "run" },
  homework: { trial: "errand" }, studio: { place: "studio" },
};

const cleared = (p: Progress, c: BrushCharacter): number => p.brush.practice[c]?.cleared ?? 0;

function brushChips(p: Progress): NonNullable<QuestEntry["chips"]> {
  return brushCharacters.map((character) => ({ character, next: practiceRanks[cleared(p, character)] ?? "S" }));
}

/** The character with the fewest cleared ranks; ties go to `brushCharacters` order. */
function lowestBrush(p: Progress): BrushCharacter {
  return brushCharacters.reduce((low, c) => (cleared(p, c) < cleared(p, low) ? c : low));
}

function entry(p: Progress, id: QuestId, state: QuestState, status: string): QuestEntry {
  const open = state === "new" || state === "doing";
  const base: QuestEntry = {
    id, state, title: titles[id], status, icon: icons[id],
    target: !open ? null : id === "brush" ? { brush: lowestBrush(p) } : targets[id],
  };
  if (id === "brush" && state !== "done") base.chips = brushChips(p);
  return base;
}

type Rule = { state: QuestState; status?: string } | null;

function mugi(p: Progress): Rule {
  if (p.street.metMugi) return { state: "done" };
  return { state: p.street.greetingLine !== null ? "doing" : "new" };
}

function plant(p: Progress): Rule {
  if (!p.street.metMugi) return null;
  const { stage } = p.garden;
  if (stage === "choose") return { state: "new" };
  return { state: stage === "seeds" || stage === "covered" ? "doing" : "done" };
}

function sprout(p: Progress, day: number): Rule {
  const { garden } = p;
  if (garden.stage !== "planted" && garden.stage !== "sprout" && garden.stage !== "delivered") return null;
  if (garden.stage === "delivered") return { state: "done" };
  if (garden.stage === "planted" && day <= garden.plantedOn) return { state: "tomorrow" };
  return { state: p.attempts.sprout ? "doing" : "new" };
}

function park(p: Progress, day: number): Rule {
  if (!isStreetOpen(p.garden)) return null;
  const closed = p.evidence.parkClosed;
  if (p.raincoat.earned) return { state: "done" };
  if (closed && !p.evidence.parkInside && day <= closed.day) return { state: "tomorrow" };
  const scene = parkScene(p, day);
  if (scene && p.attempts[scene]) return { state: "doing" };
  return { state: "new", status: closed ? parkSecondNotice : undefined };
}

function paint(p: Progress): Rule {
  if (!isStreetOpen(p.garden)) return null;
  if (p.evidence.paint) return { state: "done" };
  const { door, flower, count } = p.paint;
  return { state: door !== null || flower !== null || count !== null || p.attempts.paint ? "doing" : "new" };
}

function brush(p: Progress): Rule {
  if (!isStreetOpen(p.garden)) return null;
  if (brushCharacters.every((c) => cleared(p, c) === 5)) return { state: "done" };
  return { state: Object.keys(p.brush.practice).length > 0 || p.brush.sheets.length > 0 ? "doing" : "new" };
}

function memo(p: Progress, day: number): Rule {
  if (!reviewGroups.some((group) => p.evidence[group.prerequisite])) return null;
  if (nextReview(p, day) !== null) return { state: "new" };
  return p.lastReviewDay === day ? { state: "tomorrow" } : null;
}

function trial(p: Progress, day: number): Rule {
  if (!isStreetOpen(p.garden) || !trialReady()) return null;
  if (p.badges[collarBadge]) return { state: "done" };
  if (p.trial?.kind === "trial") {
    return { state: "doing", status: `つづきから（${Math.min(answeredCount(p.trial) + 1, 8)}/8）` };
  }
  const record = p.trials[trialId];
  const ran = record !== undefined && record.runs > 0;
  if (ran && record.passedOn === null && !retryUnlocked(p, day)) {
    return { state: "tomorrow", status: p.errand && !p.errand.done ? trialHomeworkFirst : undefined };
  }
  return { state: "new", status: ran ? trialRetryNew : undefined };
}

function studio(p: Progress): Rule {
  if (p.chapter > 9 || !p.badges[collarBadge]) return null;
  return { state: p.homeDoor !== null ? "done" : "new" };
}

/**
 * The homework entry. Today it is the open errand; step 4 will extend this provider to pick a due skill when no
 * errand is open, and it will return the same shape.
 */
export function practiceQuest(p: Progress, _day: number): QuestEntry | null {
  const { errand } = p;
  if (!errand) return null;
  if (errand.done) return entry(p, "homework", "done", homeworkStatuses.done);
  if (p.trial?.kind === "practice") return entry(p, "homework", "doing", homeworkStatuses.doing);
  return entry(p, "homework", "new", errand.line);
}

const openOrder: Record<QuestState, number> = { doing: 0, new: 1, tomorrow: 2, done: 3 };
const priority = (id: QuestId): number => questPriority.indexOf(id);

/** Open entries (doing, new, tomorrow, then story order), then done entries (newest story beat first). */
export function quests(p: Progress, day: number): QuestEntry[] {
  const rules: [Exclude<QuestId, "homework">, Rule][] = [
    ["mugi", mugi(p)], ["plant", plant(p)], ["sprout", sprout(p, day)], ["park", park(p, day)],
    ["paint", paint(p)], ["brush", brush(p)], ["memo", memo(p, day)], ["trial", trial(p, day)], ["studio", studio(p)],
  ];
  const list: QuestEntry[] = [];
  for (const [id, rule] of rules) {
    if (rule) list.push(entry(p, id, rule.state, rule.status ?? statuses[id][rule.state]));
  }
  const homework = practiceQuest(p, day);
  if (homework) list.push(homework);
  return list.sort((a, b) => {
    const aDone = a.state === "done";
    if (aDone !== (b.state === "done")) return aDone ? 1 : -1;
    if (aDone) return priority(b.id) - priority(a.id);
    return openOrder[a.state] - openOrder[b.state] || priority(a.id) - priority(b.id);
  });
}

/** The 手帳 dot: only `new` entries count, never `tomorrow`. */
export function hasNewQuest(p: Progress, day: number): boolean {
  return quests(p, day).some((e) => e.state === "new");
}
