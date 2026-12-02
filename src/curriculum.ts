import { items, type Item } from "./curriculum-items";
import type { SceneId } from "./scenes";

export const kanji10 = ["一", "右", "雨", "円", "王", "音", "下", "火", "花", "貝", "学", "気", "九", "休", "玉", "金", "空", "月", "犬", "見", "五", "口", "校", "左", "三", "山", "子", "四", "糸", "字", "耳", "七", "車", "手", "十", "出", "女", "小", "上", "森", "人", "水", "正", "生", "青", "夕", "石", "赤", "千", "川", "先", "早", "草", "足", "村", "大", "男", "竹", "中", "虫", "町", "天", "田", "土", "二", "日", "入", "年", "白", "八", "百", "文", "木", "本", "名", "目", "立", "力", "林", "六"] as const;
export type Kanji10 = (typeof kanji10)[number];
export const tasks = ["read", "write", "order", "count"] as const;
export type Task = (typeof tasks)[number];
export type KanjiSkill = `${Kanji10}:${Task}`;
export type ReviewStatus = "provisional" | "approved" | "changes-requested" | "retired";
export interface Provenance {
  source: "original" | "opening-story" | "first-chapter" | "local-variant";
  author: string;
  basis: string;
  reviewer: string | null;
  reviewStatus: ReviewStatus;
  reviewedOn: string | null;
}
export interface LedgerEntry { kanji: Kanji10; strokes: number; kun: string[]; on: string[]; source: string }

const source = "日本漢字能力検定協会 級別漢字表 2020 (10級, page 2); readings: draft core readings, provisional";
const ledgerRows = {
  一: { kanji: "一", strokes: 1, kun: ["ひと","ひと(つ)"], on: ["いち","いつ"], source },
  右: { kanji: "右", strokes: 5, kun: ["みぎ"], on: ["う","ゆう"], source },
  雨: { kanji: "雨", strokes: 8, kun: ["あめ","あま"], on: ["う"], source },
  円: { kanji: "円", strokes: 4, kun: ["まる(い)"], on: ["えん"], source },
  王: { kanji: "王", strokes: 4, kun: [], on: ["おう"], source },
  音: { kanji: "音", strokes: 9, kun: ["おと","ね"], on: ["おん"], source },
  下: { kanji: "下", strokes: 3, kun: ["した","さ(げる)","くだ(る)","お(りる)"], on: ["か","げ"], source },
  火: { kanji: "火", strokes: 4, kun: ["ひ"], on: ["か"], source },
  花: { kanji: "花", strokes: 7, kun: ["はな"], on: ["か"], source },
  貝: { kanji: "貝", strokes: 7, kun: ["かい"], on: [], source },
  学: { kanji: "学", strokes: 8, kun: ["まな(ぶ)"], on: ["がく"], source },
  気: { kanji: "気", strokes: 6, kun: [], on: ["き","け"], source },
  九: { kanji: "九", strokes: 2, kun: ["ここの","ここの(つ)"], on: ["きゅう","く"], source },
  休: { kanji: "休", strokes: 6, kun: ["やす(む)"], on: ["きゅう"], source },
  玉: { kanji: "玉", strokes: 5, kun: ["たま"], on: ["ぎょく"], source },
  金: { kanji: "金", strokes: 8, kun: ["かね"], on: ["きん"], source },
  空: { kanji: "空", strokes: 8, kun: ["そら","あ(く)","から"], on: ["くう"], source },
  月: { kanji: "月", strokes: 4, kun: ["つき"], on: ["げつ","がつ"], source },
  犬: { kanji: "犬", strokes: 4, kun: ["いぬ"], on: ["けん"], source },
  見: { kanji: "見", strokes: 7, kun: ["み(る)"], on: ["けん"], source },
  五: { kanji: "五", strokes: 4, kun: ["いつ","いつ(つ)"], on: ["ご"], source },
  口: { kanji: "口", strokes: 3, kun: ["くち"], on: ["こう","く"], source },
  校: { kanji: "校", strokes: 10, kun: [], on: ["こう"], source },
  左: { kanji: "左", strokes: 5, kun: ["ひだり"], on: ["さ"], source },
  三: { kanji: "三", strokes: 3, kun: ["み","みっ(つ)"], on: ["さん"], source },
  山: { kanji: "山", strokes: 3, kun: ["やま"], on: ["さん"], source },
  子: { kanji: "子", strokes: 3, kun: ["こ"], on: ["し","す"], source },
  四: { kanji: "四", strokes: 5, kun: ["よ","よっ(つ)","よん"], on: ["し"], source },
  糸: { kanji: "糸", strokes: 6, kun: ["いと"], on: ["し"], source },
  字: { kanji: "字", strokes: 6, kun: [], on: ["じ"], source },
  耳: { kanji: "耳", strokes: 6, kun: ["みみ"], on: ["じ"], source },
  七: { kanji: "七", strokes: 2, kun: ["なな","なの"], on: ["しち"], source },
  車: { kanji: "車", strokes: 7, kun: ["くるま"], on: ["しゃ"], source },
  手: { kanji: "手", strokes: 4, kun: ["て"], on: ["しゅ"], source },
  十: { kanji: "十", strokes: 2, kun: ["とお","と"], on: ["じゅう","じっ"], source },
  出: { kanji: "出", strokes: 5, kun: ["で(る)","だ(す)"], on: ["しゅつ"], source },
  女: { kanji: "女", strokes: 3, kun: ["おんな"], on: ["じょ"], source },
  小: { kanji: "小", strokes: 3, kun: ["ちい(さい)","こ","お"], on: ["しょう"], source },
  上: { kanji: "上", strokes: 3, kun: ["うえ","あ(げる)","のぼ(る)"], on: ["じょう"], source },
  森: { kanji: "森", strokes: 12, kun: ["もり"], on: ["しん"], source },
  人: { kanji: "人", strokes: 2, kun: ["ひと"], on: ["じん","にん"], source },
  水: { kanji: "水", strokes: 4, kun: ["みず"], on: ["すい"], source },
  正: { kanji: "正", strokes: 5, kun: ["ただ(しい)","まさ"], on: ["せい","しょう"], source },
  生: { kanji: "生", strokes: 5, kun: ["い(きる)","う(まれる)","は(える)","なま"], on: ["せい","しょう"], source },
  青: { kanji: "青", strokes: 8, kun: ["あお","あお(い)"], on: ["せい"], source },
  夕: { kanji: "夕", strokes: 3, kun: ["ゆう"], on: [], source },
  石: { kanji: "石", strokes: 5, kun: ["いし"], on: ["せき"], source },
  赤: { kanji: "赤", strokes: 7, kun: ["あか","あか(い)"], on: ["せき"], source },
  千: { kanji: "千", strokes: 3, kun: ["ち"], on: ["せん"], source },
  川: { kanji: "川", strokes: 3, kun: ["かわ"], on: ["せん"], source },
  先: { kanji: "先", strokes: 6, kun: ["さき"], on: ["せん"], source },
  早: { kanji: "早", strokes: 6, kun: ["はや(い)"], on: ["そう"], source },
  草: { kanji: "草", strokes: 9, kun: ["くさ"], on: ["そう"], source },
  足: { kanji: "足", strokes: 7, kun: ["あし","た(りる)"], on: ["そく"], source },
  村: { kanji: "村", strokes: 7, kun: ["むら"], on: ["そん"], source },
  大: { kanji: "大", strokes: 3, kun: ["おお","おお(きい)"], on: ["だい","たい"], source },
  男: { kanji: "男", strokes: 7, kun: ["おとこ"], on: ["だん","なん"], source },
  竹: { kanji: "竹", strokes: 6, kun: ["たけ"], on: ["ちく"], source },
  中: { kanji: "中", strokes: 4, kun: ["なか"], on: ["ちゅう"], source },
  虫: { kanji: "虫", strokes: 6, kun: ["むし"], on: ["ちゅう"], source },
  町: { kanji: "町", strokes: 7, kun: ["まち"], on: ["ちょう"], source },
  天: { kanji: "天", strokes: 4, kun: ["あめ","あま"], on: ["てん"], source },
  田: { kanji: "田", strokes: 5, kun: ["た"], on: ["でん"], source },
  土: { kanji: "土", strokes: 3, kun: ["つち"], on: ["ど","と"], source },
  二: { kanji: "二", strokes: 2, kun: ["ふた","ふた(つ)"], on: ["に"], source },
  日: { kanji: "日", strokes: 4, kun: ["ひ","か"], on: ["にち","じつ"], source },
  入: { kanji: "入", strokes: 2, kun: ["い(る)","はい(る)"], on: ["にゅう"], source },
  年: { kanji: "年", strokes: 6, kun: ["とし"], on: ["ねん"], source },
  白: { kanji: "白", strokes: 5, kun: ["しろ","しろ(い)"], on: ["はく"], source },
  八: { kanji: "八", strokes: 2, kun: ["や","やっ(つ)","よう"], on: ["はち"], source },
  百: { kanji: "百", strokes: 6, kun: [], on: ["ひゃく"], source },
  文: { kanji: "文", strokes: 4, kun: ["ふみ"], on: ["ぶん","もん"], source },
  木: { kanji: "木", strokes: 4, kun: ["き","こ"], on: ["もく","ぼく"], source },
  本: { kanji: "本", strokes: 5, kun: ["もと"], on: ["ほん"], source },
  名: { kanji: "名", strokes: 6, kun: ["な"], on: ["めい","みょう"], source },
  目: { kanji: "目", strokes: 5, kun: ["め"], on: ["もく"], source },
  立: { kanji: "立", strokes: 5, kun: ["た(つ)"], on: ["りつ"], source },
  力: { kanji: "力", strokes: 2, kun: ["ちから"], on: ["りょく","りき"], source },
  林: { kanji: "林", strokes: 8, kun: ["はやし"], on: ["りん"], source },
  六: { kanji: "六", strokes: 4, kun: ["む","むっ(つ)","むい"], on: ["ろく"], source },
} satisfies Record<Kanji10, LedgerEntry>;

export const ledger: Record<Kanji10, LedgerEntry> = ledgerRows;

/** First `kun` reading, else first `on`, with okurigana in parentheses removed. */
export function kanjiReading(kanji: Kanji10): string {
  const entry = ledger[kanji];
  return (entry.kun[0] ?? entry.on[0]).replace(/\(.*?\)/g, "");
}

// The 10級 characters in each scene's note (今日 is a special reading and is not counted).
export const sceneKanji: Record<SceneId, Kanji10[]> = {
  plant: ["土", "水"],
  sprout: ["雨", "水", "休"],
  parkClosed: ["雨", "犬", "休"],
  parkInside: ["雨", "犬"],
  paint: ["白", "赤", "花", "一"],
  reviewDry: ["土", "水"],
  reviewWet: ["雨", "土", "水", "休"],
  reviewParkInside: ["雨", "休"],
  reviewParkClosed: ["雨", "休"],
  reviewPaint: ["青", "白", "花", "二"],
  reviewPaintAgain: ["赤", "青", "花", "一"],
};

export interface CellCoverage { exposure: boolean; practice: number; trial: number }

const poolCount = (item: Item) => (item.pool === "practice" ? "practice" : item.pool === "trial" ? "trial" : null);

export function coverage(): Record<Kanji10, Record<Task, CellCoverage>> {
  const exposed = new Set<Kanji10>(Object.values(sceneKanji).flat());
  const cells = {} as Record<Kanji10, Record<Task, CellCoverage>>;
  for (const k of kanji10) {
    cells[k] = Object.fromEntries(
      tasks.map((task) => [task, { exposure: task === "read" && exposed.has(k), practice: 0, trial: 0 }]),
    ) as Record<Task, CellCoverage>;
  }
  for (const item of Object.values(items)) {
    const pool = poolCount(item);
    if (pool) cells[item.kanji][item.task][pool] += 1;
  }
  return cells;
}

export interface TaskCoverage {
  task: Task;
  practiceKanji: Kanji10[];
  practiceItems: number;
  trialKanji: Kanji10[];
  trialItems: number;
  gap: number;
}

export function coverageSummary(): TaskCoverage[] {
  const cells = coverage();
  return tasks.map((task) => {
    const practiceKanji = kanji10.filter((k) => cells[k][task].practice > 0);
    const trialKanji = kanji10.filter((k) => cells[k][task].trial > 0);
    const covered = new Set<Kanji10>([...practiceKanji, ...trialKanji]);
    return {
      task,
      practiceKanji,
      practiceItems: kanji10.reduce((sum, k) => sum + cells[k][task].practice, 0),
      trialKanji,
      trialItems: kanji10.reduce((sum, k) => sum + cells[k][task].trial, 0),
      gap: kanji10.length - covered.size,
    };
  });
}
