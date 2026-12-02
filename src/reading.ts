export const skillIds = ["soil", "water", "rain", "break", "paint-colors"] as const;
export type Skill = (typeof skillIds)[number];
export type Hint = Skill | "watering" | "meeting-room" | "white" | "red" | "blue";

export const hints: Record<Hint, { reading: string; meaning: string }> = {
  soil: { reading: "つち", meaning: "たねは つちの なかで そだつよ。" },
  water: { reading: "みず", meaning: "じょうろに はいっているよ。" },
  watering: { reading: "みずやり", meaning: "じょうろで はなや やさいに みずを あげること。" },
  rain: { reading: "あめ", meaning: "そらから みずが ふってくるよ。" },
  break: { reading: "おやすみ", meaning: "いつも することを、その ひは しないよ。" },
  "meeting-room": { reading: "しゅうかいじょ", meaning: "みんなで あつまる へやだよ。" },
  white: { reading: "しろ", meaning: "ゆきの いろ。" },
  red: { reading: "あか", meaning: "いちごの いろ。" },
  blue: { reading: "あお", meaning: "はれた そらの いろ。" },
  "paint-colors": { reading: "いろ", meaning: "あかや あお、しろなどの こと。" },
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
