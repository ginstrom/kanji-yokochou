import type { Hint, Skill } from "./reading";

export const ruby = (base: string, reading: string) => `<ruby>${base}<rt aria-hidden="true">${reading}</rt></ruby>`;

function hint(base: string, reading: string, id: Hint, prefix = "", suffix = ""): string {
  return `<button class="word" type="button" data-word="${id}" aria-label="「${prefix}${base}${suffix}」のヒント" aria-controls="gloss" aria-expanded="false">${prefix}${ruby(base, reading)}${suffix}</button>`;
}

export const colors = ["white", "red", "blue"] as const;
export type PaintColor = (typeof colors)[number];
export const colorLabels: Record<PaintColor, string> = {
  white: ruby("白", "しろ"),
  red: ruby("赤", "あか"),
  blue: ruby("青", "あお"),
};

export type ChoiceAction = "cover" | "water" | "deliver" | "gate" | "home" | "hall" | "leave";
type SceneAction = ChoiceAction | "submit";

interface Scene {
  variant: string;
  title: string;
  note: string;
  signature: string;
  skills: readonly Skill[];
  actions: readonly SceneAction[];
  answer: SceneAction;
  decisive: string;
  rank: 10;
  source: "opening-story" | "first-chapter" | "local-variant";
  review: "design-copy" | "local-editorial";
}

interface PaintScene extends Scene {
  order: { door: PaintColor; flower: PaintColor; count: 1 | 2 };
}

const soil = hint("土", "つち", "soil");
const water = hint("水", "みず", "water");
const rain = hint("雨", "あめ", "rain");
const watering = hint("水", "みず", "watering", "", "やり");
const dayOff = hint("休", "やす", "break", "お", "み");
const today = ruby("今日", "きょう");
const little = ruby("少", "すこ");
const dog = ruby("犬", "いぬ");
const meetup = ruby("集", "あつ") + "まり";
const meetingRoom = hint("集会所", "しゅうかいじょ", "meeting-room");
const flower = ruby("花", "はな");
const door = ruby("戸", "と");
const park = ruby("公園", "こうえん");
const notice = `お${ruby("知", "し")}らせ`;
const newLabel = `${ruby("新", "あたら")}しい`;
const paintTitle = `ペンキ${ruby("屋", "や")}さんのお${ruby("願", "ねが")}い`;

export const scenes = {
  plant: {
    variant: "mugi-plant-01", title: "むぎのメモ",
    note: `<span class="note-phrase">${soil}をかぶせて、</span><wbr><span class="note-phrase">${water}を${little}し。</span>`,
    signature: "むぎ", skills: ["soil", "water"], actions: ["cover", "water"], answer: "water",
    decisive: "土をかぶせて、水を少し", rank: 10, source: "opening-story", review: "design-copy",
  },
  sprout: {
    variant: "mugi-rain-01", title: `むぎの${newLabel}メモ`,
    note: `<span class="note-phrase">${today}は${rain}。</span><wbr><span class="note-phrase">${watering}は${dayOff}！</span>`,
    signature: "むぎ", skills: ["water", "rain", "break"], actions: ["water", "deliver"], answer: "deliver",
    decisive: "水やりはお休み", rank: 10, source: "opening-story", review: "design-copy",
  },
  parkClosed: {
    variant: "park-closed-01", title: `${park}の${notice}`,
    note: `${rain}のため、${today}の${dog}の${meetup}は${dayOff}です。`,
    signature: "こうえん", skills: ["rain", "break"], actions: ["gate", "home"], answer: "home",
    decisive: "今日の犬の集まりはお休み", rank: 10, source: "first-chapter", review: "design-copy",
  },
  parkInside: {
    variant: "park-inside-01", title: `${park}の${newLabel}${notice}`,
    note: `${rain}なので、${today}の${dog}の${meetup}は${meetingRoom}で ひらきます。`,
    signature: "こうえん", skills: ["rain"], actions: ["hall", "home"], answer: "hall",
    decisive: "集会所でひらきます", rank: 10, source: "local-variant", review: "local-editorial",
  },
  paint: {
    variant: "paint-white-red-01", title: paintTitle,
    note: `${hint("白", "しろ", "white")}い${door}に、${hint("赤", "あか", "red")}い${flower}を${ruby("一", "ひと")}つ。`,
    signature: "ペンキやさん", skills: ["paint-colors"], actions: ["submit"], answer: "submit",
    order: { door: "white", flower: "red", count: 1 },
    decisive: "白い戸に、赤い花を一つ", rank: 10, source: "first-chapter", review: "design-copy",
  } satisfies PaintScene,
  reviewDry: {
    variant: "mugi-dry-review-01", title: "むぎのメモ",
    note: `${soil}が かわいたよ。${today}は、${water}を${little}し。`,
    signature: "むぎ", skills: ["soil", "water"], actions: ["water", "leave"], answer: "water",
    decisive: "土がかわいた、水を少し", rank: 10, source: "local-variant", review: "local-editorial",
  },
  reviewWet: {
    variant: "mugi-wet-review-01", title: "むぎのメモ",
    note: `${rain}で${soil}が ぬれたよ。${watering}は${dayOff}。`,
    signature: "むぎ", skills: ["soil", "water", "rain", "break"], actions: ["water", "leave"], answer: "leave",
    decisive: "土がぬれた、水やりはお休み", rank: 10, source: "local-variant", review: "local-editorial",
  },
  reviewParkInside: {
    variant: "park-inside-review-01", title: `${park}の${notice}`,
    note: `${rain}でも、${dayOff}では ありません。${today}は${meetingRoom}に きて ください。`,
    signature: "こうえん", skills: ["rain", "break"], actions: ["hall", "home"], answer: "hall",
    decisive: "お休みではありません、集会所にきてください", rank: 10, source: "local-variant", review: "local-editorial",
  },
  reviewParkClosed: {
    variant: "park-closed-review-01", title: `${park}の${notice}`,
    note: `${today}は${rain}。${meetingRoom}での${meetup}も${dayOff}です。`,
    signature: "こうえん", skills: ["rain", "break"],
    actions: ["hall", "home"], answer: "home",
    decisive: "集会所での集まりもお休み", rank: 10, source: "local-variant", review: "local-editorial",
  },
  reviewPaint: {
    variant: "paint-blue-white-01", title: paintTitle,
    note: `${hint("青", "あお", "blue")}い${door}に、${hint("白", "しろ", "white")}い${flower}を${ruby("二", "ふた")}つ。`,
    signature: "ペンキやさん", skills: ["paint-colors"], actions: ["submit"], answer: "submit",
    order: { door: "blue", flower: "white", count: 2 },
    decisive: "青い戸に、白い花を二つ", rank: 10, source: "local-variant", review: "local-editorial",
  },
  reviewPaintAgain: {
    variant: "paint-red-blue-01", title: paintTitle,
    note: `${hint("赤", "あか", "red")}い${door}に、${hint("青", "あお", "blue")}い${flower}を${ruby("一", "ひと")}つ。`,
    signature: "ペンキやさん", skills: ["paint-colors"], actions: ["submit"], answer: "submit",
    order: { door: "red", flower: "blue", count: 1 },
    decisive: "赤い戸に、青い花を一つ", rank: 10, source: "local-variant", review: "local-editorial",
  },
} as const satisfies Record<string, Scene | PaintScene>;

export type SceneId = keyof typeof scenes;
export type ReviewSceneId = Extract<SceneId, `review${string}`>;
export const reviewGroups = [
  { prerequisite: "sprout", variants: ["reviewDry", "reviewWet"] },
  { prerequisite: "parkInside", variants: ["reviewParkClosed", "reviewParkInside"] },
  { prerequisite: "paint", variants: ["reviewPaint", "reviewPaintAgain"] },
] as const;
