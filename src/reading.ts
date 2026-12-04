import { ruby } from "./scenes";

export const skillIds = ["soil", "water", "rain", "break", "paint-colors"] as const;
export type Skill = (typeof skillIds)[number];
export type Hint = Skill | "watering" | "meeting-room" | "white" | "red" | "blue";

/** `meaning` is ruby HTML (static; set with innerHTML). The glossed word itself stays in kana in its own line. */
export const hints: Record<Hint, { reading: string; meaning: string }> = {
  soil: { reading: "つち", meaning: `${ruby("種", "たね")}は つちの ${ruby("中", "なか")}で ${ruby("育", "そだ")}つよ。` },
  water: { reading: "みず", meaning: `じょうろに ${ruby("入", "はい")}っているよ。` },
  watering: { reading: "みずやり", meaning: `じょうろで ${ruby("花", "はな")}や ${ruby("野菜", "やさい")}に ${ruby("水", "みず")}を あげる こと。` },
  rain: { reading: "あめ", meaning: `${ruby("空", "そら")}から ${ruby("水", "みず")}が ふってくるよ。` },
  break: { reading: "おやすみ", meaning: `いつも する ことを、その ${ruby("日", "ひ")}は しないよ。` },
  "meeting-room": { reading: "しゅうかいじょ", meaning: `みんなで ${ruby("集", "あつ")}まる ${ruby("部屋", "へや")}だよ。` },
  white: { reading: "しろ", meaning: `${ruby("雪", "ゆき")}の ${ruby("色", "いろ")}。` },
  red: { reading: "あか", meaning: `いちごの ${ruby("色", "いろ")}。` },
  blue: { reading: "あお", meaning: `${ruby("晴", "は")}れた ${ruby("空", "そら")}の ${ruby("色", "いろ")}。` },
  "paint-colors": { reading: "いろ", meaning: `${ruby("赤", "あか")}や ${ruby("青", "あお")}、${ruby("白", "しろ")}などの こと。` },
};

export interface ReadingAttempt {
  hinted: boolean;
  retried: boolean;
}

export interface ReadingEvidence extends ReadingAttempt {
  variant: string;
  day: number;
}

export interface Review {
  due: number;
  lastDay: number;
  streak: number;
}

export function scheduleReview(previous: Review | undefined, attempt: ReadingAttempt, day: number): Review {
  if (attempt.hinted || attempt.retried) return { due: day + 1, lastDay: day, streak: 0 };
  if (previous && day <= previous.lastDay) return previous;

  const streak = Math.min((previous?.streak ?? 0) + 1, 3);
  const intervals = [1, 3, 7];
  return { due: day + intervals[streak - 1], lastDay: day, streak };
}
