import { ruby } from "./scenes";

export type Speaker = "mugi" | "pup" | "teacher";
export interface Line { speaker: Speaker; line: string }
const training = ruby("修行", "しゅぎょう");

export const mugiGreeting = [
  { speaker: "mugi", line: `${ruby("引", "ひ")}っ${ruby("越", "こ")}して きた ${ruby("子", "こ")}？　${ruby("何", "なに")}しに ${ruby("来", "き")}たの？` },
  { speaker: "pup", line: `${training}です！` },
  { speaker: "mugi", line: `そう。じゃ、この ${ruby("袋", "ふくろ")}、${ruby("何", "なん")}の ${ruby("種", "たね")}か わかる？` },
  { speaker: "mugi", line: `${ruby("花", "はな")}が いい？　それとも、${ruby("小松菜", "こまつな")}？` },
] as const satisfies readonly Line[];

/** 先生's first-visit pages (natural play S1-S6) and labels (S0, S7). */
export const teacherIntro = [
  `ようこそ、${ruby("習字", "しゅうじ")}の ${ruby("教室", "きょうしつ")}へ。${ruby("毎日", "まいにち")} ${ruby("少", "すこ")}しずつ、${ruby("字", "じ")}を ${ruby("書", "か")}いて ${ruby("覚", "おぼ")}えようね。`,
  `${ruby("新", "あたら")}しい ${ruby("字", "じ")}は 1${ruby("日", "にち")} 5つ。${ruby("前", "まえ")}に ${ruby("書", "か")}いた ${ruby("字", "じ")}も、また ${ruby("出", "で")}てくるよ。`,
  `${ruby("上手", "じょうず")}に ${ruby("書", "か")}けると、${ruby("字", "じ")}の ランクが ${ruby("上", "あ")}がるよ。D から ${ruby("始", "はじ")}まって、${ruby("一番", "いちばん")} ${ruby("上", "うえ")}は S！`,
  `はじめは お${ruby("手本", "てほん")}を なぞろう。${ruby("上手", "じょうず")}に なったら、${ruby("自分", "じぶん")}の ${ruby("力", "ちから")}で ${ruby("書", "か")}いてね。`,
  `どんぐりも、${ruby("書", "か")}くと ${ruby("増", "ふ")}えるよ。${ruby("書", "か")}いた ${ruby("字", "じ")}は 「${ruby("字", "じ")}の ${ruby("壁", "かべ")}」で ${ruby("見", "み")}られるよ。`,
  `さあ、${ruby("書", "か")}いてみよう！`,
].map((line) => ({ speaker: "teacher", line }) as const satisfies Line);

export const teacherCopy = { name: ruby("先生", "せんせい"), start: "はじめる", back: `${ruby("戻", "もど")}る` };

export interface DialogueOpts {
  /** The last page's next label. */
  last: string;
  /** The pup's nameplate. */
  pupLabel: string;
  /** HTML inserted (aria-hidden) above the line. */
  illustration?: string;
  /** data-action values; default "dialogue-next" / "dialogue-skip". */
  actions?: { next: string; skip: string };
}

export function dialogueCard(script: readonly Line[], index: number, opts: DialogueOpts): string {
  const { speaker, line } = script[index];
  const next = index === script.length - 1 ? opts.last : ruby("次", "つぎ") + "へ";
  const actions = opts.actions ?? { next: "dialogue-next", skip: "dialogue-skip" };
  const name = speaker === "mugi" ? "むぎ" : speaker === "pup" ? opts.pupLabel : teacherCopy.name;
  const illustration = opts.illustration === undefined ? "" : `
      <span class="dialogue-illustration" aria-hidden="true">${opts.illustration}</span>`;

  return `<div class="mugi-dialogue">
    <button type="button" class="dialogue-page" data-action="${actions.next}" data-speaker="${speaker}">
      <span class="dialogue-name">${name}</span>${illustration}
      <span class="dialogue-line">「${line}」</span>
      <span class="dialogue-next">${next} <span aria-hidden="true">›</span></span>
    </button>
    <div class="dialogue-footer"><button type="button" data-action="${actions.skip}" aria-label="会話を スキップ">&gt;&gt;</button></div>
  </div>`;
}

export function greetingCard(index: number, replaying: boolean, pupLabel: string): string {
  const last = replaying ? `${ruby("戻", "もど")}る` : `${ruby("種", "たね")}を ${ruby("選", "えら")}ぶ`;
  return dialogueCard(mugiGreeting, index, { last, pupLabel });
}
