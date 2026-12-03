import { describe, expect, it } from "vitest";
import { guideFor } from "./strokes";
import { brushScore, coachBrush, plane, shapeScore, strokeCountMismatch } from "./brush";
import type { Ink } from "./brush";

// Step 10: pins every 雨・土・水 score as captured BEFORE the scorer changes (aspect-aware size check, normalisation).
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

describe("雨・土・水 score pins (captured before the step 10 scorer changes)", () => {
  it("matches the pinned scores, coaching and mismatches", () => {
    expect(snapshot()).toEqual(pinned);
  });
});

const pinned: string[] = [
  "雨 guide 100 100 4 714163 null",
  "雨 reversed null 100 2 207616 null",
  "雨 short null null 0 384265 8",
  "雨 narrow null null 4 714163 null",
  "雨 flat null null 4 714163 null",
  "雨 small 99 99 4 714163 null",
  "雨 wide 83 83 4 714163 null",
  "雨 tall 82 82 4 714163 null",
  "雨 swapped null 100 0 384265 null",
  "雨 j4-1 94 94 4 714163 null",
  "雨 j4-2 96 96 4 714163 null",
  "雨 j4-3 96 96 4 714163 null",
  "雨 j4-4 96 96 4 714163 null",
  "雨 j4-5 95 95 4 714163 null",
  "雨 j8-1 90 90 4 714163 null",
  "雨 j8-2 90 90 4 714163 null",
  "雨 j8-3 90 90 4 714163 null",
  "雨 j8-4 92 92 5 714163 null",
  "雨 j8-5 91 91 4 714163 null",
  "雨 j14-1 84 84 4 233212 null",
  "雨 j14-2 86 86 4 714163 null",
  "雨 j14-3 88 88 4 714163 null",
  "雨 j14-4 79 79 2 207616 null",
  "雨 j14-5 87 87 6 714163 null",
  "雨 j22-1 76 76 0 803854 null",
  "雨 j22-2 79 79 5 233212 null",
  "雨 j22-3 78 78 5 714163 null",
  "雨 j22-4 74 74 2 207616 null",
  "雨 j22-5 79 79 0 384265 null",
  "土 guide 100 100 0 575673 null",
  "土 reversed null 100 0 575673 null",
  "土 short null null 1 661560 3",
  "土 narrow null null 1 661560 null",
  "土 flat null null 0 575673 null",
  "土 small 99 99 0 575673 null",
  "土 wide 83 83 2 455895 null",
  "土 tall 83 83 0 575673 null",
  "土 swapped null 100 0 575673 null",
  "土 j4-1 97 97 0 575673 null",
  "土 j4-2 95 95 0 575673 null",
  "土 j4-3 95 95 1 661560 null",
  "土 j4-4 96 96 0 575673 null",
  "土 j4-5 96 96 0 575673 null",
  "土 j8-1 88 88 0 575673 null",
  "土 j8-2 90 90 0 575673 null",
  "土 j8-3 91 91 0 575673 null",
  "土 j8-4 93 93 0 575673 null",
  "土 j8-5 93 93 0 575673 null",
  "土 j14-1 87 87 0 575673 null",
  "土 j14-2 83 83 0 575673 null",
  "土 j14-3 85 85 0 575673 null",
  "土 j14-4 85 85 0 575673 null",
  "土 j14-5 85 85 0 575673 null",
  "土 j22-1 71 71 0 575673 null",
  "土 j22-2 81 81 0 575673 null",
  "土 j22-3 81 81 0 575673 null",
  "土 j22-4 77 77 0 575673 null",
  "土 j22-5 76 76 0 575673 null",
  "水 guide 100 100 0 572082 null",
  "水 reversed null 100 1 977827 null",
  "水 short null null 1 977827 4",
  "水 narrow null null 1 977827 null",
  "水 flat null null 1 977827 null",
  "水 small 99 99 1 977827 null",
  "水 wide 82 82 3 648966 null",
  "水 tall 83 83 0 572082 null",
  "水 swapped null 100 0 572082 null",
  "水 j4-1 96 96 1 977827 null",
  "水 j4-2 96 96 0 572082 null",
  "水 j4-3 94 94 1 977827 null",
  "水 j4-4 95 95 1 977827 null",
  "水 j4-5 95 95 2 770638 null",
  "水 j8-1 87 87 2 770638 null",
  "水 j8-2 91 91 2 770638 null",
  "水 j8-3 93 93 1 977827 null",
  "水 j8-4 91 91 0 572082 null",
  "水 j8-5 91 91 1 977827 null",
  "水 j14-1 83 83 0 572082 null",
  "水 j14-2 83 83 1 977827 null",
  "水 j14-3 91 91 1 977827 null",
  "水 j14-4 83 83 1 977827 null",
  "水 j14-5 87 87 2 770638 null",
  "水 j22-1 78 78 1 977827 null",
  "水 j22-2 77 77 0 572082 null",
  "水 j22-3 75 75 2 770638 null",
  "水 j22-4 71 71 1 977827 null",
  "水 j22-5 78 78 3 648966 null",
];
