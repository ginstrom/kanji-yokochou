import type { BrushMode } from "./brush";
import type { Kanji10 } from "./curriculum";
import { catalog, shops } from "./catalog";
import { atLeast } from "./chapters";
import type { DecorationId, ToolId } from "./catalog";
import { gardenRain, openingPlot, shopOpen } from "./garden";
import { shujiFilter } from "./minigames/shuji-content";
import { needsWater } from "./plot-board";
import { nextReview } from "./progress";
import { balance, owns } from "./rewards";
import type { Place, Progress } from "./progress";
import { riverQuestState } from "./river";
import { remainingToday } from "./scheduler";
import { reviewGroups, ruby } from "./scenes";
import { isStreetOpen, parkScene } from "./street";
import { answeredCount, collarBadge, retryUnlocked, trialId, trialReady } from "./trial";

export type QuestId = "mugi" | "plant" | "sprout" | "park" | "paint" | "brush" | "memo" | "trial" | "homework" | "studio" | "garden" | "shop" | "river";
export type QuestState = "new" | "doing" | "tomorrow" | "done";
export type QuestTarget = { place: Place } | { brush: "study" } | { brush: { focus: Kanji10; mode?: BrushMode } }
  | { trial: "run" } | { trial: "errand" };
export type QuestIcon = "garden" | "park" | "paint" | "brush" | "studio" | "teacher" | "letter" | "river";
export interface QuestEntry {
  id: QuestId; state: QuestState; title: string; status: string; icon: QuestIcon; target: QuestTarget | null;
}

/** Story order, earliest beat first. Open entries sort by it within a state; done entries use it reversed. */
export const questPriority: readonly QuestId[] =
  ["mugi", "plant", "sprout", "homework", "trial", "studio", "park", "paint", "memo", "brush", "garden", "shop", "river"];

// Copy from the content appendix (手帳 quest log copy), as rewritten in player-onboarding appendix B (approved 2026-12-04). Titles and statuses are HTML with ruby.
const r = {
  hatake: ruby("畑", "はたけ"), shirase: `お${ruby("知", "し")}らせ`, mi: ruby("見", "み"),
  to: ruby("戸", "と"), kyou: ruby("今日", "きょう"), ashita: ruby("明日", "あした"),
  kyuu: `10${ruby("級", "きゅう")}`,
};

export const questCopy = {
  headings: {
    now: `${ruby("今", "いま")} やる こと`,
    more: (n: number): string => `ほかにも ${n}${ruby("個", "こ")}`,
    done: (n: number): string => `できた こと（${n}）`,
    memories: `${ruby("思", "おも")}い${ruby("出", "で")}`,
  },
  chips: { new: `${ruby("新", "あたら")}しい`, doing: `${ruby("途中", "とちゅう")}`, tomorrow: `${ruby("明日", "あした")}ね`, done: "できた" } satisfies Record<QuestState, string>,
  dotLabel: `${ruby("手帳", "てちょう")}（${ruby("新", "あたら")}しい ことが あるよ）`,
  empty: `${ruby("今日", "きょう")}は ここまで。また ${ruby("遊", "あそ")}びに ${ruby("来", "き")}てね。`,
  // First-open explanation (natural play appendix A.3): narration, no speaker; the 手帳 is the pup's own.
  intro: {
    lines: [
      `この ${ruby("手帳", "てちょう")}には、${ruby("今", "いま")} やる ことが ${ruby("書", "か")}いて あるよ。`,
      `タップすると、その ${ruby("場所", "ばしょ")}へ ${ruby("行", "い")}けるよ。`,
      `${ruby("新", "あたら")}しい お${ruby("知", "し")}らせが ${ruby("来", "く")}ると、${ruby("手帳", "てちょう")}が ${ruby("動", "うご")}くよ。`,
    ],
    ok: "わかった",
  } as const,
};

const titles: Record<QuestId, string> = {
  mugi: "むぎに あいさつ",
  plant: `${ruby("種", "たね")}を ${ruby("植", "う")}えよう`,
  sprout: `${r.hatake}の ${ruby("様子", "ようす")}`,
  park: `${ruby("公園", "こうえん")}の ${r.shirase}`,
  paint: `ペンキやさんの お${ruby("願", "ねが")}い`,
  brush: `${ruby("習字", "しゅうじ")}の おけいこ`,
  memo: `${ruby("言葉", "ことば")}の メモ`,
  trial: `${ruby("町", "まち")}の おためし（${r.kyuu}）`,
  homework: `${ruby("先生", "せんせい")}の ${ruby("宿題", "しゅくだい")}`,
  studio: `ペンキ${ruby("工房", "こうぼう")}で ${r.to}を ぬろう`,
  garden: `${r.hatake}の ${ruby("世話", "せわ")}`,
  shop: `むぎの ${ruby("納屋", "なや")}`,
  river: `${ruby("川", "かわ")}で つり`,
};

const icons: Record<QuestId, QuestIcon> = {
  mugi: "garden", plant: "garden", sprout: "garden", park: "park", paint: "paint", brush: "brush", memo: "letter",
  trial: "teacher", homework: "teacher", studio: "studio", garden: "garden", shop: "garden", river: "river",
};

const dash = "";
const statuses: Record<Exclude<QuestId, "homework">, Record<QuestState, string>> = {
  mugi: { new: `${r.hatake}で むぎが ${ruby("待", "ま")}ってるよ`, doing: `むぎと お${ruby("話", "はな")}し${ruby("中", "ちゅう")}`, tomorrow: dash,
    done: `むぎと ${ruby("仲", "なか")}よく なった` },
  plant: { new: `むぎの ${ruby("種", "たね")}を ${ruby("選", "えら")}ぼう`, doing: `むぎの メモを ${ruby("読", "よ")}んでね`, tomorrow: dash, done: `${ruby("種", "たね")}を ${ruby("植", "う")}えた` },
  sprout: {
    new: "じょうろに メモが ついてるよ", doing: `メモを もう ${ruby("一度", "いちど")} ${ruby("読", "よ")}んでみよう`,
    tomorrow: `${r.ashita}、${r.hatake}を のぞいてみよう`, done: `${ruby("苗", "なえ")}を むぎに ${ruby("届", "とど")}けた`,
  },
  park: {
    new: `${r.shirase}が はってあるよ`, doing: `${r.shirase}を ${ruby("読", "よ")}んでみよう`,
    tomorrow: `${r.ashita} また ${r.shirase}を ${r.mi}に ${ruby("行", "い")}こう`, done: `${ruby("黄色", "きいろ")}い レインコートを もらった`,
  },
  paint: {
    new: `お${ruby("願", "ねが")}いの メモが ${ruby("届", "とど")}いたよ`, doing: `${ruby("色", "いろ")}と ${ruby("数", "かず")}を ${ruby("確", "たし")}かめよう`, tomorrow: dash,
    done: "ポストを ぬれるように なった",
  },
  brush: { new: dash, doing: dash, tomorrow: `${r.kyou}の おけいこは おしまい。${r.ashita}も あるよ`, done: dash },
  memo: {
    new: `メモが ${ruby("届", "とど")}いたよ`, doing: dash,
    tomorrow: `${r.kyou}の メモは おしまい。${r.ashita}も ${ruby("届", "とど")}くかな`, done: dash,
  },
  trial: {
    new: `${ruby("先生", "せんせい")}が ${ruby("待", "ま")}ってるよ。8${ruby("問", "もん")} だよ`, doing: dash, tomorrow: `${r.ashita} また ${ruby("受", "う")}けられるよ`,
    done: `${r.kyuu}の しるしを もらった！`,
  },
  studio: { new: `${ruby("隣", "となり")}に ペンキやさんが ${ruby("来", "き")}たよ`, doing: dash, tomorrow: dash, done: `おうちの ${r.to}を ぬった` },
  garden: { new: dash, doing: dash, tomorrow: dash, done: dash },
  shop: {
    new: `むぎの ${ruby("納屋", "なや")}で ${ruby("買", "か")}い${ruby("物", "もの")} できるよ`, doing: dash, tomorrow: dash,
    done: `${ruby("初", "はじ")}めての ${ruby("買", "か")}い${ruby("物", "もの")}`,
  },
  // The two `new` statuses are picked by the rule (`riverStatus`); this one is the done line.
  river: { new: "", doing: dash, tomorrow: dash, done: `はじめての ${ruby("一", "いっ")}ぴき` },
};
const riverStatus = {
  "buy-rod": `つり${ruby("具屋", "ぐや")}で つりざおを ${ruby("買", "か")}おう`,
  try: `${ruby("川", "かわ")}で つってみよう`,
};
const gardenWater = (n: number): string => `${ruby("水", "みず")}が ほしい ${r.hatake}が ${n}つ`;
const gardenRipe = `とれごろの ${r.hatake}が あるよ`;
const plantDig = `${r.hatake}で ${ruby("種", "たね")}を ${ruby("植", "う")}えよう`;
const parkSecondNotice = `${ruby("新", "あたら")}しい ${r.shirase}が ${ruby("出", "で")}たよ`;
const trialRetryNew = `もう ${ruby("一度", "いちど")} ${ruby("受", "う")}けられるよ`;
const trialHomeworkFirst = `${ruby("宿題", "しゅくだい")}を すると、すぐ ${ruby("受", "う")}けられるよ`;
const homeworkStatuses = {
  doing: `${ruby("宿題", "しゅくだい")}の ${ruby("続", "つづ")}き`, done: `${ruby("宿題", "しゅくだい")} できた`,
};

const targets: Record<QuestId, QuestTarget | null> = {
  mugi: { place: "garden" }, plant: { place: "garden" }, sprout: { place: "garden" }, park: { place: "park" },
  paint: { place: "paint" }, brush: { brush: "study" }, memo: { place: "review" }, trial: { trial: "run" },
  homework: { trial: "errand" }, studio: { place: "studio" }, garden: { place: "garden" },
  shop: { place: "garden" }, river: { place: "river" },
};

function entry(id: QuestId, state: QuestState, status: string): QuestEntry {
  const open = state === "new" || state === "doing";
  return { id, state, title: titles[id], status, icon: icons[id], target: open ? targets[id] : null };
}

type Rule = { state: QuestState; status?: string } | null;

function mugi(p: Progress): Rule {
  if (p.street.metMugi) return { state: "done" };
  return { state: p.street.greetingLine !== null ? "doing" : "new" };
}

function plant(p: Progress): Rule {
  if (!p.street.metMugi) return null;
  const { opening } = p.garden;
  if (opening === "choose") return { state: "new" };
  if (opening !== "planting") return { state: "done" };
  const stage = openingPlot(p.garden)?.stage;
  return { state: "doing", status: stage === "covered" ? undefined : plantDig };
}

function sprout(p: Progress, day: number): Rule {
  const { garden } = p;
  if (garden.opening !== "planted" && garden.opening !== "sprout" && garden.opening !== "delivered") return null;
  if (garden.opening === "delivered") return { state: "done" };
  if (garden.opening === "planted" && garden.plantedOn !== null && day <= garden.plantedOn) return { state: "tomorrow" };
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

/** The daily 習字 entry: never `doing` or `done`, and a count that follows the shared queue (design §5.12). */
function brush(p: Progress, day: number): Rule {
  if (!isStreetOpen(p.garden)) return null;
  const { due, fresh } = remainingToday(p, day, shujiFilter);
  const left = due + fresh;
  return left > 0 ? { state: "new", status: `${r.kyou}は あと ${left}${ruby("枚", "まい")}` } : { state: "tomorrow" };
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
    return { state: "doing", status: `${ruby("続", "つづ")}きから（${Math.min(answeredCount(p.trial) + 1, 8)}/8）` };
  }
  const record = p.trials[trialId];
  const ran = record !== undefined && record.runs > 0;
  if (ran && record.passedOn === null && !retryUnlocked(p, day)) {
    return { state: "tomorrow", status: p.errand && !p.errand.done ? trialHomeworkFirst : undefined };
  }
  return { state: "new", status: ran ? trialRetryNew : undefined };
}

/**
 * 「畑の 世話」 (step 18): new while any plot can be watered today (the board's own `needsWater`, rain included) or is
 * ripe; hidden otherwise. The opening plant's watering belongs to the sprout scene and is never counted here.
 */
function gardenCare(p: Progress, day: number): Rule {
  if (!isStreetOpen(p.garden)) return null;
  const thirsty = thirstyPlots(p, day);
  if (thirsty > 0) return { state: "new", status: gardenWater(thirsty) };
  return anyRipe(p) ? { state: "new", status: gardenRipe } : null;
}

const thirstyPlots = (p: Progress, day: number): number => {
  const rain = gardenRain(p, day);
  return p.garden.plots.filter((plot) => needsWater(p.garden, plot, day, rain)).length;
};
const anyRipe = (p: Progress): boolean => p.garden.plots.some((plot) => plot.stage === "growing" && plot.growth === 4);

/**
 * 「むぎの 納屋」 (step 21): done once anything was bought; new while nothing was and the balance reaches the cheapest
 * offer not yet held (seeds are never held for good, so in practice 10); hidden before the garden shows the shop button.
 */
function shop(p: Progress): Rule {
  if (!shopOpen(p.garden)) return null;
  if (p.wallet.spent > 0) return { state: "done" };
  const unowned = shops.mugi.filter((id) => !catalog[id].unique || !owns(p, id as ToolId | DecorationId));
  return unowned.some((id) => balance(p) >= (catalog[id].price ?? Infinity)) ? { state: "new" } : null;
}

/** 「川で つり」 (river fishing step 06): hidden until the river opens; done at the first cast (PD12). */
function riverQuest(p: Progress): Rule {
  const state = riverQuestState(p);
  if (state === "hidden") return null;
  return state === "done" ? { state: "done" } : { state: "new", status: riverStatus[state] };
}

function studio(p: Progress): Rule {
  if (!atLeast(p.chapter, "9") || !p.badges[collarBadge]) return null;
  return { state: p.homeDoor !== null ? "done" : "new" };
}

/**
 * The homework entry. Today it is the open errand; step 4 will extend this provider to pick a due skill when no
 * errand is open, and it will return the same shape.
 */
export function practiceQuest(p: Progress, _day: number): QuestEntry | null {
  const { errand } = p;
  if (!errand) return null;
  if (errand.done) return entry("homework", "done", homeworkStatuses.done);
  if (p.trial?.kind === "practice") return entry("homework", "doing", homeworkStatuses.doing);
  return entry("homework", "new", errand.line);
}

const openOrder: Record<QuestState, number> = { doing: 0, new: 1, tomorrow: 2, done: 3 };
const priority = (id: QuestId): number => questPriority.indexOf(id);

/** Open entries (doing, new, tomorrow, then story order), then done entries (newest story beat first). */
export function quests(p: Progress, day: number): QuestEntry[] {
  const rules: [Exclude<QuestId, "homework">, Rule][] = [
    ["mugi", mugi(p)], ["plant", plant(p)], ["sprout", sprout(p, day)], ["park", park(p, day)],
    ["paint", paint(p)], ["brush", brush(p, day)], ["garden", gardenCare(p, day)], ["memo", memo(p, day)],
    ["trial", trial(p, day)], ["studio", studio(p)], ["shop", shop(p)], ["river", riverQuest(p)],
  ];
  const list: QuestEntry[] = [];
  for (const [id, rule] of rules) {
    if (rule) list.push(entry(id, rule.state, rule.status ?? statuses[id][rule.state]));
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

/** The attention key of one `new` entry (design §4.9): it changes only when the entry is news again. */
function attentionKey(p: Progress, day: number, id: QuestId): string {
  switch (id) {
    case "park": return p.evidence.parkClosed ? "park:2" : "park:1";
    case "brush": return `brush@${day}`;
    case "memo": return `memo@${day}`;
    case "garden": return `garden@${day}:${thirstyPlots(p, day) > 0 ? "water" : "ripe"}`;
    case "trial": return `trial:${p.trials[trialId]?.runs ?? 0}`;
    case "homework": return p.errand ? `homework@${p.errand.createdOn}` : id; // `new` only with an open errand
    case "river": return `river:${riverQuestState(p)}`;
    default: return id;
  }
}

/** One stable key per open `new` entry of quests(p, day), in list order. */
export function attentionKeys(p: Progress, day: number): string[] {
  return quests(p, day).filter((e) => e.state === "new").map((e) => attentionKey(p, day, e.id));
}

/** attentionKeys minus the keys the player has already seen in the 手帳. */
export function unseenKeys(p: Progress, day: number): string[] {
  const seen = new Set(p.guide?.notebookSeen ?? []);
  return attentionKeys(p, day).filter((k) => !seen.has(k));
}
