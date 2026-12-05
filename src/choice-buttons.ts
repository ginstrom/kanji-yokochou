import { ruby } from "./scenes";
import type { ChoiceAction } from "./scenes";

const actionLabels: Record<ChoiceAction, string> = {
  // `cover` is data of the plant note (scenes.plant.actions); the board never draws it as a button (natural-play R3).
  cover: `${ruby("土", "つち")}を かぶせる`,
  water: `${ruby("水", "みず")}を やる`,
  deliver: `むぎに <span class="note-phrase">${ruby("苗", "なえ")}を${ruby("届", "とど")}ける</span>`,
  gate: `${ruby("門", "もん")}で${ruby("待", "ま")}つ`,
  home: `かごを${ruby("持", "も")}って${ruby("帰", "かえ")}る`,
  hall: `${ruby("集会所", "しゅうかいじょ")}へ${ruby("行", "い")}く`,
  leave: "じょうろを おいておく",
};

export function choiceButtons(choices: readonly ChoiceAction[], disabled?: ChoiceAction): string {
  return `<div class="choices">${choices.map((action) =>
    `<button type="button" data-action="${action}" ${action === disabled ? "disabled" : ""}>${actionLabels[action]}</button>`,
  ).join("")}</div>`;
}
