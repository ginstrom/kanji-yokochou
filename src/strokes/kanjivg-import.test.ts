import { describe, expect, it } from "vitest";
import { kanji10, ledger } from "../curriculum";
import {
  convertAll, convertSvg, encodeDemo, flattenPath, mergeSource, parsePath, readLedger, simplify, targets, toPlane, vendorFile,
} from "../../scripts/kanjivg-import.mjs";

import curriculum from "../curriculum.ts?raw";
import committed from "./kanjivg-k10.json?raw";

// Step 11: the development-time importer (scripts/kanjivg-import.mjs). No network: only the vendored files.
const vendored = import.meta.glob<string>("../../vendor/kanjivg/*.svg", { query: "?raw", import: "default", eager: true });
const read = (file: string): string => {
  const text = vendored[`../../vendor/kanjivg/${file}`];
  if (text === undefined) throw new Error(`not vendored: ${file}`);
  return text;
};
const near = (a: number, b: number) => expect(a).toBeCloseTo(b, 6);

describe("ledger and targets", () => {
  it("reads kanji10 and the stroke counts from src/curriculum.ts", () => {
    const read = readLedger(curriculum);
    expect(read.kanji).toEqual([...kanji10]);
    for (const k of kanji10) expect(read.strokes[k]).toBe(ledger[k].strokes);
  });

  it("targets all 80 kanji in ledger order, named by 5-digit hex code point", () => {
    const list = targets(readLedger(curriculum).kanji);
    expect(list.map((t) => t.kanji)).toEqual([...kanji10]);
    expect(list).toHaveLength(80);
    expect(vendorFile("水")).toBe("06c34.svg");
    expect(list[0]).toEqual({ kanji: "一", file: "04e00.svg" });
    const file = (k: string) => list.find((t) => t.kanji === k)?.file;
    expect([file("雨"), file("土"), file("水")]).toEqual(["096e8.svg", "0571f.svg", "06c34.svg"]);
  });
});

describe("mergeSource (SOURCE.md update, no network)", () => {
  const hash = (c: string) => c.repeat(64);
  const file = (name: string, kanji: string, c: string) => ({ file: name, kanji, hash: hash(c) });
  const a = file("04e00.svg", "一", "a");
  const b = file("096e8.svg", "雨", "b");
  const c = file("0571f.svg", "土", "c");
  const copying = file("COPYING", "", "d");

  it("writes the full document when there is no existing text", () => {
    const { text, problems } = mergeSource(null, [a, b], "2026-12-03");
    expect(problems).toEqual([]);
    expect(text).toContain("- Retrieved: 2026-12-03, with `node scripts/kanjivg-import.mjs --fetch --date 2026-12-03`");
    expect(text).toContain(`| \`04e00.svg\` | 一 | \`${hash("a")}\` |`);
  });

  it("appends only unlisted files, keeps listed rows byte-identical, and adds one retrieval line", () => {
    const first = mergeSource(null, [a, c, copying], "2026-12-03").text;
    const { text, problems } = mergeSource(first, [a, b, c, copying], "2026-12-04");
    expect(problems).toEqual([]);
    const rows = (t: string) => t.split("\n").filter((l) => l.startsWith("| `"));
    expect(rows(text).map((r) => r.split("`")[1])).toEqual(["04e00.svg", "096e8.svg", "0571f.svg", "COPYING"]);
    for (const row of rows(first)) expect(rows(text)).toContain(row);
    const lines = text.split("\n").filter((l) => l.startsWith("- Retrieved:"));
    expect(lines).toEqual([
      "- Retrieved: 2026-12-03, with `node scripts/kanjivg-import.mjs --fetch --date 2026-12-03`",
      "- Retrieved: 2026-12-04 (雨), with `node scripts/kanjivg-import.mjs --fetch --date 2026-12-04`",
    ]);
  });

  it("names every added kanji in the new retrieval line", () => {
    const first = mergeSource(null, [a], "2026-12-03").text;
    const { text } = mergeSource(first, [a, b, c], "2026-12-04");
    expect(text).toContain("- Retrieved: 2026-12-04 (雨・土), with `node scripts/kanjivg-import.mjs --fetch --date 2026-12-04`");
  });

  it("reports a listed file whose hash differs", () => {
    const first = mergeSource(null, [a, b], "2026-12-03").text;
    const { problems } = mergeSource(first, [a, { ...b, hash: hash("e") }], "2026-12-04");
    expect(problems).toEqual(["096e8.svg: SHA-256 differs from SOURCE.md"]);
  });

  it("returns the text unchanged when every file is listed and matching", () => {
    const first = mergeSource(null, [a, b, copying], "2026-12-03").text;
    expect(mergeSource(first, [a, b, copying], "2026-12-04")).toEqual({ text: first, problems: [] });
  });
});

describe("parsePath", () => {
  it("parses the compact relative cubics of 水's first stroke", () => {
    const segments = parsePath("M52.77,15.08c1.08,1.08,1.67,2.49,1.76,5.52c0.4,14.55-0.26,62.16-0.26,67.12c0,9.78-7.52,0.03-9.02-1.22");
    expect(segments).toHaveLength(3);
    const [a, b, c] = segments;
    near(a.points[0].x, 52.77); near(a.points[0].y, 15.08);
    near(a.points[3].x, 54.53); near(a.points[3].y, 20.6);
    near(b.points[1].x, 54.93); near(b.points[1].y, 35.15);
    near(b.points[3].x, 54.27); near(b.points[3].y, 87.72);
    near(c.points[3].x, 45.25); near(c.points[3].y, 86.5);
    expect(segments.every((s) => s.points.length === 4)).toBe(true);
  });

  it("reflects the previous control point for S and s", () => {
    const [, abs] = parsePath("M10,10 C20,0 30,0 40,10 S60,20 70,10");
    expect(abs.points).toEqual([{ x: 40, y: 10 }, { x: 50, y: 20 }, { x: 60, y: 20 }, { x: 70, y: 10 }]);
    const [, rel] = parsePath("M10,10c10-10 20-10 30,0s20,10 30,0");
    expect(rel.points).toEqual([{ x: 40, y: 10 }, { x: 50, y: 20 }, { x: 60, y: 20 }, { x: 70, y: 10 }]);
  });

  it("parses L, l, implicit lineto after M, Z and numbers without separators", () => {
    const segments = parsePath("M1.5.5L10,0l0,10 5-5Z");
    expect(segments.map((s) => s.points.at(-1))).toEqual([
      { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 15, y: 5 }, { x: 1.5, y: 0.5 },
    ]);
    expect(segments.map((s) => s.points.length)).toEqual([2, 2, 2, 2]);
    expect(parsePath("M0,0 10,10 20,0").map((s) => s.points.at(-1))).toEqual([{ x: 10, y: 10 }, { x: 20, y: 0 }]);
    expect(parsePath("M-.5-1e1L2,3")[0].points[0]).toEqual({ x: -0.5, y: -10 });
  });

  it("rejects an unknown command", () => {
    expect(() => parsePath("M0,0A1,1,0,0,1,5,5")).toThrow(/A/);
  });
});

describe("flattenPath and simplify", () => {
  it("flattens each cubic into 16 segments, ends exact", () => {
    const flat = flattenPath("M0,0C0,10 0,20 0,30C10,30 20,30 30,30");
    expect(flat.points).toHaveLength(33);
    expect(flat.points[16]).toEqual({ x: 0, y: 30 });
    expect(flat.points[32]).toEqual({ x: 30, y: 30 });
  });

  it("refuses a stroke with a second subpath", () => {
    expect(() => flattenPath("M0,0L10,0M20,0L30,0")).toThrow(/subpath/);
  });

  it("keeps at most 8 integer points, both ends and a right-angle corner", () => {
    const points = [
      ...Array.from({ length: 50 }, (_, i) => ({ x: 60 + i * 4.1, y: 100 + Math.sin(i / 3) * 0.4 })),
      ...Array.from({ length: 50 }, (_, i) => ({ x: 265, y: 100 + i * 4.3 })),
    ];
    const out = simplify(points);
    expect(out.length).toBeGreaterThanOrEqual(3);
    expect(out.length).toBeLessThanOrEqual(8);
    expect(out[0]).toEqual({ x: 60, y: 100 });
    expect(out.at(-1)).toEqual({ x: 265, y: 311 });
    expect(out.every(({ x, y }) => Number.isInteger(x) && Number.isInteger(y))).toBe(true);
    expect(out.some(({ x, y }) => Math.abs(x - 265) <= 2 && Math.abs(y - 100) <= 2)).toBe(true);
  });

  it("drops a tiny tail segment, keeping the true end point (review N1, 七 stroke 2)", () => {
    const points = [
      ...Array.from({ length: 50 }, (_, i) => ({ x: 120, y: 60 + i * 4.2 })),
      ...Array.from({ length: 40 }, (_, i) => ({ x: 120 + i * 4, y: 270 })),
      { x: 277, y: 271 },
    ];
    const out = simplify(points);
    expect(out[0]).toEqual({ x: 120, y: 60 });
    expect(out.at(-1)).toEqual({ x: 277, y: 271 });
    for (let k = 1; k < out.length; k++) expect(Math.hypot(out[k].x - out[k - 1].x, out[k].y - out[k - 1].y)).toBeGreaterThanOrEqual(3);
  });

  it("reduces a long smooth curve to at most 8 points and keeps 2 for a dot", () => {
    const arc = Array.from({ length: 200 }, (_, i) => ({ x: 200 + 140 * Math.cos(i / 63), y: 200 + 140 * Math.sin(i / 63) }));
    expect(simplify(arc).length).toBeLessThanOrEqual(8);
    expect(simplify([{ x: 10.2, y: 10.2 }, { x: 10.3, y: 10.4 }])).toHaveLength(2);
  });

  it("maps the 109-unit viewBox onto the 400-unit plane with one transform", () => {
    expect(toPlane({ x: 4.5, y: 104.5 })).toEqual({ x: 60, y: 340 });
    expect(toPlane({ x: -100, y: 500 })).toEqual({ x: 0, y: 400 });
  });
});

const svg = (paths: string, numbers: string) => `<?xml version="1.0" encoding="UTF-8"?>
<!--
Copyright (C) 2009/2010/2011 Ulrich Apel.
This work is distributed under the conditions of the Creative Commons
Attribution-Share Alike 3.0 Licence. This means you are free:
-->
<svg xmlns="http://www.w3.org/2000/svg" width="109" height="109" viewBox="0 0 109 109">
<g id="kvg:StrokePaths_04e8c" style="fill:none">
<g id="kvg:04e8c" kvg:element="二">
${paths}
</g>
</g>
<g id="kvg:StrokeNumbers_04e8c" style="font-size:8;fill:#808080">
${numbers}
</g>
</svg>
`;
const two = svg(
  `<path id="kvg:04e8c-s1" kvg:type="㇐" d="M29.5,32.5c5,0.5,40,-1,50,-1"/>
	<g id="kvg:04e8c-g1"><path id="kvg:04e8c-s2" kvg:type="㇐a" d="M14.5,79.5L94.5,78.5"/></g>`,
  `<text transform="matrix(1 0 0 1 22.5 34.5)">1</text>
	<text transform="matrix(1 0 0 1 8.5 81.5)">2</text>`,
);

describe("convertSvg", () => {
  it("reads strokes in document order through nested groups, with types, numbers and no turns for straight strokes", () => {
    const guide = convertSvg(two, "二", 2);
    expect(guide.types).toEqual(["㇐", "㇐a"]);
    expect(guide.strokes).toHaveLength(2);
    expect(guide.strokes[1]).toEqual([[88, 270], [312, 267]]);
    expect(guide.numbers).toEqual([[110, 144], [71, 276]]);
    expect(guide.turns).toEqual({});
    expect(guide.reviewStatus).toBe("provisional");
  });

  it("stops on a stroke count that differs from the ledger, naming the kanji", () => {
    expect(() => convertSvg(two, "二", 3)).toThrow(/二.*2.*3/);
  });

  it("stops when a stroke id is out of order", () => {
    expect(() => convertSvg(two.replace("-s2", "-s3"), "二", 2)).toThrow(/二.*s3/);
  });

  it("stops when the stroke numbers do not cover every stroke", () => {
    expect(() => convertSvg(two.replace(">2</text>", ">5</text>"), "二", 2)).toThrow(/二.*number/);
  });

  it("records the sharpest interior corner of a turning stroke", () => {
    const turn = svg(
      `<path id="kvg:04e8c-s1" kvg:type="㇕" d="M20,30L80,30L80,90"/>
	<path id="kvg:04e8c-s2" kvg:type="㇐" d="M20,60L70,60"/>`,
      `<text transform="matrix(1 0 0 1 15 30)">1</text><text transform="matrix(1 0 0 1 15 60)">2</text>`,
    );
    const guide = convertSvg(turn, "二", 2);
    expect(guide.turns).toEqual({ 0: 1 });
    expect(guide.strokes[0][1]).toEqual([271, 131]);
  });
});

describe("turn detection (review N1, N2)", () => {
  const one = (type: string, d: string) => svg(
    `<path id="kvg:04e8c-s1" kvg:type="${type}" d="${d}"/>\n\t<path id="kvg:04e8c-s2" kvg:type="㇐" d="M20,60L70,60"/>`,
    `<text transform="matrix(1 0 0 1 15 30)">1</text><text transform="matrix(1 0 0 1 15 60)">2</text>`,
  );

  it("records the corner of a turn that ends in a hook, not the hook tip (円 stroke 2)", () => {
    const guide = convertSvg(one("㇆a", "M20,30L80,30L80,90L73,83"), "二", 2);
    const corner = guide.strokes[0][guide.turns[0]];
    expect(corner).toEqual([271, 131]);
  });

  it("still records the hook of a hook stroke", () => {
    const guide = convertSvg(one("㇚", "M50,20L50,90L42,83"), "二", 2);
    expect(guide.strokes[0][guide.turns[0]]).toEqual([187, 299]);
  });

  it.each(["㇈", "㇛", "㇜"])("records a turn for %s", (type) => {
    const guide = convertSvg(one(type, "M20,30L80,30L80,90"), "二", 2);
    expect(guide.turns).toEqual({ 0: 1 });
  });
});

describe("the committed conversion", () => {
  it("is deterministic and equals src/strokes/kanjivg-k10.json byte for byte", () => {
    expect(Object.keys(vendored)).toHaveLength(80);
    const first = convertAll(read, curriculum);
    expect(convertAll(read, curriculum)).toBe(first);
    expect(committed).toBe(first);
  });

  it("has no segment shorter than 3 plane units and puts 円's turn on the top-right corner", () => {
    const { guides } = JSON.parse(committed) as { guides: Record<string, { strokes: [number, number][][]; turns: Record<string, number> }> };
    const short: string[] = [];
    for (const [kanji, { strokes }] of Object.entries(guides)) {
      strokes.forEach((stroke, i) => {
        if (stroke.length === 2) return;
        for (let k = 1; k < stroke.length; k++) {
          if (Math.hypot(stroke[k][0] - stroke[k - 1][0], stroke[k][1] - stroke[k - 1][1]) < 3) short.push(`${kanji} s${i + 1}`);
        }
      });
    }
    expect(short).toEqual([]);
    const [x, y] = guides.円.strokes[1][guides.円.turns[1]];
    expect(x).toBeGreaterThan(270);
    expect(y).toBeLessThan(110);
  });
});

describe("component groups (stroke guides step 05, C6)", () => {
  const components = (kanji: string) => convertSvg(read(vendorFile(kanji)), kanji, ledger[kanji as keyof typeof ledger].strokes).components;

  it("keeps 森 as 木 (top) plus 林 (bottom) = 木 木, with nesting", () => {
    expect(components("森")).toEqual([
      { element: "木", position: "top", radical: "general", from: 0, to: 3, parent: null },
      { element: "林", position: "bottom", from: 4, to: 11, parent: null },
      { element: "木", from: 4, to: 7, parent: 1 },
      { element: "木", from: 8, to: 11, parent: 1 },
    ]);
  });

  it("keeps the parts of a split element as separate components with their own ranges", () => {
    const four = components("四").filter((c) => c.element === "囗");
    expect(four).toHaveLength(2);
    expect(four.map((c) => c.part)).toEqual([1, 2]);
    expect(four.every((c) => c.position === "kamae" && c.radical === "general")).toBe(true);
    expect(four[0].to).toBeLessThan(four[1].from);
    for (const kanji of ["五", "年"]) {
      expect(components(kanji).filter((c) => c.part !== undefined).map((c) => c.part).sort()).toEqual([1, 2]);
    }
  });

  it("lists a position-only group without an element, and drops phon", () => {
    expect(components("三").some((c) => c.position === "bottom" && !("element" in c))).toBe(true);
    const phonOnly = components("円").find((c) => !("element" in c) && !("position" in c));
    expect(phonOnly).toBeDefined();
    expect(JSON.stringify(components("円"))).not.toMatch(/phon|員/);
  });

  it("gives a kanji with no groups an empty list", () => {
    expect(components("一")).toEqual([]);
  });

  describe("structural failures", () => {
    const svg = read(vendorFile("森"));
    const mori = (text: string) => () => convertSvg(text, "森", 12);
    it("rejects an empty group, naming it", () => {
      expect(mori(svg.replace('<g id="kvg:068ee-g2"', '<g id="kvg:068ee-g9"></g>\n<g id="kvg:068ee-g2"'))).toThrow(/森.*g9/);
    });
    it("rejects a group whose strokes are not contiguous", () => {
      // Pull stroke 5's path out of its group (g3) and put it after the group, so g3 spans a gap.
      const path = svg.match(/\t*<path id="kvg:068ee-s5"[^>]*\/>\n/)![0];
      const moved = svg.replace(path, "").replace(/(<path id="kvg:068ee-s6"[^>]*\/>\n)/, `$1${path}`);
      expect(mori(moved)).toThrow(/森/);
    });
    it("rejects an unbalanced closing tag", () => {
      expect(mori(svg.replace('<g id="kvg:068ee-g2"', "</g>\n<g id=\"kvg:068ee-g2\""))).toThrow(/森/);
    });
  });
});

describe("demonstration paths (stroke guides step 06, C7)", () => {
  const first = "M52.77,15.08c1.08,1.08,1.67,2.49,1.76,5.52c0.4,14.55-0.26,62.16-0.26,67.12c0,9.78-7.52,0.03-9.02-1.22";
  const pairs = (flatArray: number[]) => Array.from({ length: flatArray.length / 2 }, (_, k) => ({ x: flatArray[2 * k], y: flatArray[2 * k + 1] }));

  it("encodes a curve as integers with more points than the scoring stroke, ends on the rounded path ends", () => {
    const demo = encodeDemo(first);
    const points = pairs(demo);
    expect(demo.length % 2).toBe(0);
    expect(demo.every((n) => Number.isInteger(n) && n >= 0 && n <= 400)).toBe(true);
    expect(points.length).toBeGreaterThan(simplify(flattenPath(first).points.map(toPlane)).length);
    const start = toPlane({ x: 52.77, y: 15.08 });
    const end = toPlane(flattenPath(first).points.at(-1)!);
    expect(points[0]).toEqual({ x: Math.round(start.x), y: Math.round(start.y) });
    expect(points.at(-1)).toEqual({ x: Math.round(end.x), y: Math.round(end.y) });
    expect(points.every((p, k) => k === 0 || p.x !== points[k - 1].x || p.y !== points[k - 1].y)).toBe(true);
  });

  it("encodes a straight line as exactly 2 points", () => {
    expect(encodeDemo("M10,10L60,10")).toHaveLength(4);
    expect(encodeDemo("M10,10L30,10L60,10")).toHaveLength(4);
  });

  it("keeps every vendored stroke within 1.2 plane units of the 128-segment curve, both ways (worst value reported)", () => {
    const toSegment = (p: { x: number; y: number }, line: { x: number; y: number }[]) =>
      Math.min(...line.slice(1).map((b, k) => {
        const a = line[k];
        const dx = b.x - a.x, dy = b.y - a.y;
        const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
        return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
      }));
    let worst = 0;
    for (const kanji of kanji10) {
      const svg = read(vendorFile(kanji));
      const ds = [...svg.slice(0, svg.indexOf("kvg:StrokeNumbers")).matchAll(/<path\b[^>]*?\sd="([^"]+)"/g)].map((m) => m[1]);
      expect(ds).toHaveLength(ledger[kanji].strokes);
      ds.forEach((d) => {
        const demo = pairs(encodeDemo(d));
        const fine = flattenPath(d, 128).points.map(toPlane);
        const gap = Math.max(...fine.map((p) => toSegment(p, demo)), ...demo.map((p) => toSegment(p, fine)));
        worst = Math.max(worst, gap);
        expect(gap, `${kanji}`).toBeLessThanOrEqual(1.2);
      });
    }
    // Pinned to the measured worst (竹, stroke 1: 1.0004); the licence `changes` text says "within 1 unit".
    expect(worst).toBeGreaterThan(0.99);
    expect(worst).toBeLessThanOrEqual(1.01);
  });

  it("leaves the scoring flattening at 16 segments per cubic", () => {
    expect(flattenPath(first).points).toHaveLength(1 + 3 * 16);
    expect(flattenPath(first, 32).points).toHaveLength(1 + 3 * 32);
  });

  it("puts a demo array per stroke in every converted guide, between components and reviewStatus", () => {
    const guide = convertSvg(read("06c34.svg"), "水", ledger["水"].strokes);
    expect(guide.demo).toHaveLength(4);
    expect(Object.keys(guide)).toEqual(["strokes", "numbers", "types", "turns", "components", "demo", "reviewStatus"]);
    expect(JSON.parse(committed).demo).toEqual({ format: "polyline", tolerance: 0.5 });
  });
});
