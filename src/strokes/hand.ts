import { ruby } from "../scenes";
import type { StrokeGuide } from "./types";

// Hand coaching for 雨・土・水 (step 05 addendum C): natural kanji with ruby under the furigana setting.
const ue = ruby("上", "うえ");
const shita = ruby("下", "した");
const hidari = ruby("左", "ひだり");
const sen = ruby("線", "せん");
const yokosen = ruby("横線", "よこせん");
const sukoshi = ruby("少", "すこ");
const naga = ruby("長", "なが");
const bent = ruby("曲", "ま");
const mannaka = `${ruby("真", "ま")}ん${ruby("中", "なか")}`;

const hand = (guide: Pick<StrokeGuide, "strokes" | "turns" | "coaching">): StrokeGuide =>
  ({ ...guide, numbers: null, types: null, source: "hand", reviewStatus: "approved" });

/** 雨・土・水: the hand-authored guides, moved verbatim from `brush.ts` (project-owned). */
export const handGuides: Record<"雨" | "土" | "水", StrokeGuide> = {
  雨: hand({
    strokes: [
      [{ x: 93, y: 78 }, { x: 306, y: 74 }],
      [{ x: 61, y: 151 }, { x: 75, y: 332 }],
      [{ x: 65, y: 153 }, { x: 337, y: 139 }, { x: 334, y: 205 }, { x: 325, y: 268 }, { x: 307, y: 335 }, { x: 281, y: 317 }],
      [{ x: 199, y: 78 }, { x: 199, y: 337 }],
      [{ x: 108, y: 194 }, { x: 152, y: 222 }],
      [{ x: 107, y: 252 }, { x: 151, y: 282 }],
      [{ x: 241, y: 187 }, { x: 282, y: 215 }],
      [{ x: 237, y: 244 }, { x: 279, y: 272 }],
    ],
    turns: { 2: 1 },
    coaching: [],
  }),
  土: hand({
    strokes: [
      [{ x: 96, y: 180 }, { x: 303, y: 172 }],
      [{ x: 199, y: 77 }, { x: 200, y: 303 }],
      [{ x: 62, y: 310 }, { x: 340, y: 299 }],
    ],
    turns: {},
    coaching: [
      `${ue}の ${yokosen}は、${sukoshi}し ${ruby("短", "みじか")}く。`,
      `${mannaka}の ${sen}を、まっすぐ ${shita}へ。`,
      `${shita}の ${yokosen}を、${ue}より ${naga}く。`,
    ],
  }),
  水: hand({
    strokes: [
      [{ x: 193, y: 68 }, { x: 195, y: 307 }, { x: 183, y: 328 }, { x: 164, y: 309 }],
      [{ x: 76, y: 175 }, { x: 147, y: 157 }, { x: 135, y: 200 }, { x: 108, y: 235 }, { x: 76, y: 260 }],
      [{ x: 306, y: 111 }, { x: 274, y: 143 }, { x: 216, y: 173 }],
      [{ x: 211, y: 181 }, { x: 255, y: 234 }, { x: 327, y: 285 }],
    ],
    turns: { 0: 2, 1: 1 },
    coaching: [
      `${mannaka}を ${shita}へ。${ruby("終", "お")}わりで、${hidari}に はねよう。`,
      `${hidari}の ${sen}は、${bent}がってから ${shita}へ。`,
      `${ruby("右上", "みぎうえ")}から、${mannaka}に ${ruby("向", "む")}かって はらおう。`,
      `${mannaka}から、${ruby("右下", "みぎした")}へ はらおう。`,
    ],
  }),
};
