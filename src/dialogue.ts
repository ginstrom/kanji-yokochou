import { ruby } from "./scenes";

export type Speaker = "mugi" | "pup";
const training = ruby("修行", "しゅぎょう");

export const mugiGreeting = [
  { speaker: "mugi", line: `${ruby("引", "ひ")}っ${ruby("越", "こ")}して きた ${ruby("子", "こ")}？　${ruby("何", "なに")}しに ${ruby("来", "き")}たの？` },
  { speaker: "pup", line: `${training}です！` },
  { speaker: "mugi", line: `そう。じゃ、この ${ruby("袋", "ふくろ")}、${ruby("何", "なん")}の ${ruby("種", "たね")}か わかる？` },
  { speaker: "mugi", line: `${ruby("花", "はな")}が いい？　それとも、${ruby("小松菜", "こまつな")}？` },
] as const satisfies readonly { speaker: Speaker; line: string }[];

export function greetingCard(index: number, replaying: boolean, pupLabel: string): string {
  const { speaker, line } = mugiGreeting[index];
  const last = index === mugiGreeting.length - 1;
  const next = last
    ? replaying ? `${ruby("戻", "もど")}る` : `${ruby("種", "たね")}を ${ruby("選", "えら")}ぶ`
    : `${ruby("次", "つぎ")}へ`;

  return `<div class="mugi-dialogue">
    <button type="button" class="dialogue-page" data-action="dialogue-next" data-speaker="${speaker}">
      <span class="dialogue-name">${speaker === "mugi" ? "むぎ" : pupLabel}</span>
      <span class="dialogue-line">「${line}」</span>
      <span class="dialogue-next">${next} <span aria-hidden="true">›</span></span>
    </button>
    <div class="dialogue-footer"><button type="button" data-action="dialogue-skip" aria-label="会話を スキップ">&gt;&gt;</button></div>
  </div>`;
}
