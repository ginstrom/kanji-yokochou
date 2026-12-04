import { describe, expect, it } from "vitest";
import { guideFor } from "./strokes";
import { brushScore, coachBrush, plane, shapeScore, strokeCountMismatch } from "./brush";
import type { Ink } from "./brush";

// Pins every 雨・土・水 score. First captured before the step 10 scorer changes; re-captured at stroke guides step 03, when
// the three switched from hand-authored guides to KanjiVG guides scored by the general scorer (before → after: plan log.md).
const characters = ["雨", "土", "水"] as const;
const guideOf = (c: (typeof characters)[number]): Ink => guideFor(c)!.strokes;

function prng(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
const clamp = (v: number) => Math.round(Math.min(plane, Math.max(0, v)));
function jitter(ink: Ink, amount: number, seed: number): Ink {
  const r = prng(seed);
  return ink.map((s) => s.map(({ x, y }) => ({ x: clamp(x + (r() * 2 - 1) * amount), y: clamp(y + (r() * 2 - 1) * amount) })));
}
const scaled = (ink: Ink, sx: number, sy: number): Ink =>
  ink.map((s) => s.map(({ x, y }) => ({ x: clamp(200 + (x - 200) * sx), y: clamp(200 + (y - 200) * sy) })));

function inks(c: (typeof characters)[number]): [string, Ink][] {
  const g = guideOf(c);
  const out: [string, Ink][] = [["guide", g], ["reversed", [...g].reverse()], ["short", g.slice(1)], ["narrow", scaled(g, 0.3, 1)],
    ["flat", scaled(g, 1, 0.3)], ["small", scaled(g, 0.6, 0.6)], ["wide", scaled(g, 1, 0.55)], ["tall", scaled(g, 0.55, 1)],
    ["swapped", g.length > 1 ? [g[1], g[0], ...g.slice(2)] : g]];
  for (const amount of [4, 8, 14, 22]) for (let seed = 1; seed <= 5; seed++) out.push([`j${amount}-${seed}`, jitter(g, amount, seed * 7 + amount)]);
  return out;
}

const hash = (text: string): string => {
  let h = 5381;
  for (const ch of text) h = (h * 33 + ch.codePointAt(0)!) % 1000003;
  return String(h);
};

const snapshot = (): string[] => characters.flatMap((c) => inks(c).map(([label, ink]) => {
  const coach = coachBrush(c, ink);
  return `${c} ${label} ${brushScore(c, ink)} ${shapeScore(c, ink)} ${ink.indexOf(coach.stroke)} ${hash(coach.message)} ${strokeCountMismatch(c, ink)}`;
}));

describe("雨・土・水 score pins (re-captured at stroke guides step 03 for the KanjiVG guides)", () => {
  it("matches the pinned scores, coaching and mismatches", () => {
    expect(snapshot()).toEqual(pinned);
  });
});

const pinned: string[] = [
  "雨 guide 100 100 0 868802 null",
  "雨 reversed null 100 2 836149 null",
  "雨 short null null 0 868802 8",
  "雨 narrow null null 2 836149 null",
  "雨 flat null null 0 868802 null",
  "雨 small 99 99 3 557145 null",
  "雨 wide null null 0 868802 null",
  "雨 tall 82 82 2 836149 null",
  "雨 swapped null 100 0 868802 null",
  "雨 j4-1 94 94 4 580875 null",
  "雨 j4-2 93 93 0 868802 null",
  "雨 j4-3 93 93 5 635615 null",
  "雨 j4-4 94 94 2 836149 null",
  "雨 j4-5 94 94 1 801155 null",
  "雨 j8-1 86 86 0 868802 null",
  "雨 j8-2 90 90 5 635615 null",
  "雨 j8-3 84 84 5 635615 null",
  "雨 j8-4 89 89 4 580875 null",
  "雨 j8-5 89 89 2 836149 null",
  "雨 j14-1 82 82 5 635615 null",
  "雨 j14-2 81 81 0 868802 null",
  "雨 j14-3 86 86 1 801155 null",
  "雨 j14-4 82 82 2 836149 null",
  "雨 j14-5 79 79 0 868802 null",
  "雨 j22-1 66 66 5 635615 null",
  "雨 j22-2 74 74 4 580875 null",
  "雨 j22-3 72 72 2 836149 null",
  "雨 j22-4 68 68 5 635615 null",
  "雨 j22-5 71 71 3 557145 null",
  "土 guide 100 100 0 498496 null",
  "土 reversed null 100 0 498496 null",
  "土 short null null 1 557145 3",
  "土 narrow null null 0 498496 null",
  "土 flat null null 2 227102 null",
  "土 small 99 99 0 498496 null",
  "土 wide null null 2 227102 null",
  "土 tall 82 82 0 498496 null",
  "土 swapped null 100 0 498496 null",
  "土 j4-1 96 96 0 498496 null",
  "土 j4-2 94 94 0 498496 null",
  "土 j4-3 95 95 0 498496 null",
  "土 j4-4 95 95 1 557145 null",
  "土 j4-5 94 94 0 498496 null",
  "土 j8-1 88 88 0 498496 null",
  "土 j8-2 89 89 0 498496 null",
  "土 j8-3 93 93 1 557145 null",
  "土 j8-4 91 91 1 557145 null",
  "土 j8-5 90 90 0 498496 null",
  "土 j14-1 84 84 1 557145 null",
  "土 j14-2 80 80 0 498496 null",
  "土 j14-3 83 83 0 498496 null",
  "土 j14-4 84 84 1 557145 null",
  "土 j14-5 82 82 0 498496 null",
  "土 j22-1 81 81 1 557145 null",
  "土 j22-2 74 74 1 557145 null",
  "土 j22-3 74 74 0 498496 null",
  "土 j22-4 81 81 0 498496 null",
  "土 j22-5 69 69 0 498496 null",
  "水 guide 100 100 0 873811 null",
  "水 reversed null 100 1 877091 null",
  "水 short null null 1 877091 4",
  "水 narrow null null 2 96073 null",
  "水 flat null null 2 96073 null",
  "水 small 99 99 0 873811 null",
  "水 wide 82 82 2 96073 null",
  "水 tall 82 82 1 877091 null",
  "水 swapped null 100 0 873811 null",
  "水 j4-1 95 95 3 736771 null",
  "水 j4-2 95 95 0 873811 null",
  "水 j4-3 94 94 0 873811 null",
  "水 j4-4 95 95 0 873811 null",
  "水 j4-5 95 95 2 96073 null",
  "水 j8-1 86 86 1 877091 null",
  "水 j8-2 90 90 1 877091 null",
  "水 j8-3 86 86 1 877091 null",
  "水 j8-4 88 88 0 873811 null",
  "水 j8-5 88 88 0 873811 null",
  "水 j14-1 80 80 1 877091 null",
  "水 j14-2 81 81 3 736771 null",
  "水 j14-3 86 86 0 873811 null",
  "水 j14-4 83 83 1 877091 null",
  "水 j14-5 83 83 0 873811 null",
  "水 j22-1 76 76 3 736771 null",
  "水 j22-2 68 68 3 736771 null",
  "水 j22-3 68 68 2 96073 null",
  "水 j22-4 73 73 1 877091 null",
  "水 j22-5 71 71 0 873811 null",
];
