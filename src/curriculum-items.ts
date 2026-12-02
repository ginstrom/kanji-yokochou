import type { BrushCharacter } from "./brush";
import type { Kanji10, Provenance, Task } from "./curriculum";
import { ruby } from "./scenes";

export type Pool = "practice" | "trial" | "mock";
export type ItemId = `${"p" | "t" | "m"}10-${Task}-${string}`;
interface ItemBase { id: ItemId; pool: Pool; kanji: Kanji10; task: Task; rank: 10; provenance: Provenance }
export interface ReadItem extends ItemBase { task: "read"; before: string; term: string; after: string; answer: string; accepted: string[]; tiles: string[] }
export interface WriteItem extends ItemBase { task: "write"; before: string; kana: string; after: string; answer: BrushCharacter }
export interface OrderItem extends ItemBase { task: "order"; kanji: BrushCharacter; stroke: number; answer: number }
export interface CountItem extends ItemBase { task: "count"; choices: [number, number, number, number]; answer: number }
export type Item = ReadItem | WriteItem | OrderItem | CountItem;

const basis: Record<Task, string> = {
  read: "kanken-10-sample-section-1",
  write: "kanken-10-sample-section-7",
  order: "kanken-10-sample-section-2",
  count: "kanken-10-overview-stroke-count",
};

const provenance = (task: Task): Provenance => ({
  source: "original", author: "designer-draft", basis: basis[task],
  reviewer: null, reviewStatus: "provisional", reviewedOn: null,
});

const poolOf = (id: ItemId): Pool => (id.startsWith("t") ? "trial" : id.startsWith("p") ? "practice" : "mock");

function reading(id: ItemId, before: string, term: Kanji10, after: string, answer: string, tiles: string): ReadItem {
  return { id, pool: poolOf(id), kanji: term, task: "read", rank: 10, provenance: provenance("read"), before, term, after, answer, accepted: [answer], tiles: [...tiles] };
}

function writing(id: ItemId, before: string, kana: string, after: string, answer: BrushCharacter): WriteItem {
  return { id, pool: poolOf(id), kanji: answer, task: "write", rank: 10, provenance: provenance("write"), before, kana, after, answer };
}

function order(id: ItemId, kanji: BrushCharacter, stroke: number): OrderItem {
  return { id, pool: poolOf(id), kanji, task: "order", rank: 10, provenance: provenance("order"), stroke, answer: stroke };
}

function counting(id: ItemId, kanji: Kanji10, choices: [number, number, number, number], answer: number): CountItem {
  return { id, pool: poolOf(id), kanji, task: "count", rank: 10, provenance: provenance("count"), choices, answer };
}

const youbi = `よう${ruby("日", "び")}`;

const bank: Item[] = [
  // Trial bank (8 slots x 2 variants).
  reading("t10-read-ame-01", "あさから ", "雨", "が ふって いる。", "あめ", "あめうま"),
  reading("t10-read-mizu-01", "いけの ", "水", "が きらきら ひかる。", "みず", "みずすい"),
  reading("t10-read-do-01", "", "土", `${youbi}に こうえんへ いこう。`, "ど", "どつちと"),
  reading("t10-read-yasu-01", `あしたは ${ruby("学校", "がっこう")}が `, "休", "みです。", "やす", "やすきゅう"),
  reading("t10-read-aka-01", "", "赤", "い ぼうしを かぶる。", "あか", "あかせきお"),
  reading("t10-read-shiro-01", "", "白", "い くもが うかんで いる。", "しろ", "しろはく"),
  order("t10-order-ame-01", "雨", 4),
  order("t10-order-mizu-01", "水", 1),
  writing("t10-write-ame-01", "", "あめ", `が やんで、にじが ${ruby("出", "で")}た。`, "雨"),
  writing("t10-write-tsuchi-01", "たねに ", "つち", "を かける。", "土"),
  counting("t10-count-hana-01", "花", [6, 7, 8, 9], 7),
  counting("t10-count-ao-01", "青", [6, 7, 8, 9], 8),
  writing("t10-write-tsuchi-02", "くつに ", "つち", "が ついて いる。", "土"),
  writing("t10-write-mizu-01", "コップに ", "みず", `を ${ruby("入", "い")}れる。`, "水"),
  order("t10-order-tsuchi-01", "土", 2),
  order("t10-order-ame-02", "雨", 3),
  // Practice bank (errands; never used in a trial run).
  reading("p10-read-ame-01", "", "雨", "が ぽつぽつ ふって きた。", "あめ", "あめうま"),
  reading("p10-read-mizu-01", "", "水", "を ごくごく のんだ。", "みず", "みずすい"),
  reading("p10-read-sui-01", "", "水", `${youbi}に プールに ${ruby("入", "はい")}る。`, "すい", "すいみず"),
  reading("p10-read-tsuchi-01", "", "土", `の ${ruby("中", "なか")}に みみずが いる。`, "つち", "つちどと"),
  reading("p10-read-yasu-01", `${ruby("日", "にち")}${youbi}は おみせが `, "休", "みです。", "やす", "やすきゅう"),
  reading("p10-read-ao-01", "", "青", "い そらが ひろがる。", "あお", "あおせい"),
  writing("p10-write-ame-01", "", "あめ", `の ${ruby("中", "なか")}を あるく。`, "雨"),
  writing("p10-write-tsuchi-01", "", "つち", "で だんごを つくる。", "土"),
  writing("p10-write-mizu-01", "", "みず", "たまりを とびこえる。", "水"),
  order("p10-order-mizu-01", "水", 2),
  order("p10-order-tsuchi-01", "土", 1),
  order("p10-order-ame-01", "雨", 5),
  counting("p10-count-inu-01", "犬", [3, 4, 5, 6], 4),
  counting("p10-count-shiro-01", "白", [4, 5, 6, 7], 5),
  counting("p10-count-ame-01", "雨", [6, 7, 8, 9], 8),
];

export const items = Object.fromEntries(bank.map((item) => [item.id, item])) as Record<ItemId, Item>;

export function itemById(id: string): Item | undefined {
  return Object.hasOwn(items, id) ? items[id as ItemId] : undefined;
}

export interface TrialSlot { id: string; task: Task; variants: [ItemId, ItemId] }

export const trialSlots: readonly TrialSlot[] = [
  { id: "read-1", task: "read", variants: ["t10-read-ame-01", "t10-read-mizu-01"] },
  { id: "read-2", task: "read", variants: ["t10-read-do-01", "t10-read-yasu-01"] },
  { id: "read-3", task: "read", variants: ["t10-read-aka-01", "t10-read-shiro-01"] },
  { id: "order-1", task: "order", variants: ["t10-order-ame-01", "t10-order-mizu-01"] },
  { id: "write-1", task: "write", variants: ["t10-write-ame-01", "t10-write-tsuchi-01"] },
  { id: "count-1", task: "count", variants: ["t10-count-hana-01", "t10-count-ao-01"] },
  { id: "write-2", task: "write", variants: ["t10-write-tsuchi-02", "t10-write-mizu-01"] },
  { id: "order-2", task: "order", variants: ["t10-order-tsuchi-01", "t10-order-ame-02"] },
];

export const trialPrompts: Record<Task, string> = {
  read: `―せんの かん${ruby("字", "じ")}の よみかたを、もじを ならべて こたえてね。`,
  order: "ふとい あかい せんは、なんばんめに かくかな？",
  count: `この かん${ruby("字", "じ")}は、ぜんぶで なんかくで かくかな？`,
  write: `□に はいる かん${ruby("字", "じ")}を、かみに かいてね。`,
};

export function served(item: Item): boolean {
  return item.provenance.reviewStatus === "provisional" || item.provenance.reviewStatus === "approved";
}

/** The served practice `write` item for a kanji (the prompt and evidence record of its `write` card). */
export function practiceWriteItem(kanji: Kanji10): WriteItem | undefined {
  return bank.find((item): item is WriteItem =>
    item.pool === "practice" && item.task === "write" && item.answer === kanji && served(item));
}

function seedFrom(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function tileLayout(item: ReadItem): string[] {
  const random = mulberry32(seedFrom(item.id));
  const tiles = [...item.tiles];
  for (let i = tiles.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
  }
  return tiles;
}

export const suggestionLines = {
  readThenWrite: `{字}は ${ruby("読", "よ")}めたね。こんどは ${ruby("書", "か")}いてみよう。`,
  write: `{字}を ${ruby("書", "か")}く れんしゅうを しようね。`,
  read: "{字}の よみかた、もういちど たしかめよう。",
  order: "{字}の かきじゅんを、なぞって おぼえよう。",
  count: "{字}は なんかくかな？ ゆびで かぞえてみよう。",
};

export const resultLines = {
  perfect: `はなまる！ 10${ruby("級", "きゅう")}の しるしだよ。`,
  passWithMisses: `ごうかく！ 10${ruby("級", "きゅう")}の しるしだよ。{suggestion}`,
  notPassed: "あと すこし！ せんせいの しゅくだいを やってみてね。",
  uncertain: `うーん、よく ${ruby("見", "み")}えなかったよ。`,
  rest: "ここで ひとやすみ できるよ。",
  studioFirstVisit: `となりに ひっこして きたよ！ さいしょの おしごとは、きみの いえの ${ruby("戸", "と")}だね。`,
};
