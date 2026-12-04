// KanjiVG import (step 11, contract C10): a development-time tool, not part of `npm run build`.
//
//   node scripts/kanjivg-import.mjs --fetch [--date YYYY-MM-DD]   download the pinned files into vendor/kanjivg/
//   node scripts/kanjivg-import.mjs                               convert vendor/kanjivg/*.svg to src/strokes/kanjivg-k10.json
//   node scripts/kanjivg-import.mjs --check                       regenerate in memory; fail if the JSON or a hash differs
//
// The kanji list and stroke counts are read from the text of src/curriculum.ts (the `kanji10` array and the ledger's
// `strokes`), so the script needs no TypeScript and cannot drift from the ledger; a unit test pins the parse.
//
// Downloaded files are untrusted data. They are only read as text and parsed with regular expressions over the known
// KanjiVG structure; nothing in vendor/kanjivg/ is executed, imported or passed to a shell. Pure Node, no dependency.

import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// --- Pinned release -------------------------------------------------------------------------------------------------
export const release = "r20260714";
export const commit = "d95a97627fd9fe5b2c8d06ca81e38149609c0c1e";
const releasePage = `https://github.com/KanjiVG/kanjivg/releases/tag/${release}`;
const rawBase = `https://raw.githubusercontent.com/KanjiVG/kanjivg/${release}/`;
const licenseName = "Creative Commons Attribution-Share Alike 3.0 (CC BY-SA 3.0)";
const licenseUrl = "https://creativecommons.org/licenses/by-sa/3.0/";
const copyrightLine = "Copyright (C) 2009/2010/2011 Ulrich Apel.";
const licenceSentence = "This work is distributed under the conditions of the Creative Commons Attribution-Share Alike 3.0 Licence.";
const website = "http://kanjivg.tagaini.net";
/** The notice asks users to state their use of KanjiVG and link to its website; the rest is the SVG header's own lines. */
const attribution = `KanjiVG (${website}). ${copyrightLine} ${licenceSentence} ${licenseUrl}`;
const changes = "Paths flattened to polylines on a 400-unit plane (a scoring polyline of at most 8 points and a demonstration polyline within 1 unit of the curve, after simplification and rounding to whole units); stroke numbers repositioned; component groups kept as stroke-index ranges; no strokes added, removed or reordered.";
const extraFiles = ["COPYING", "README.md"];

// --- Conversion constants (one place) ---------------------------------------------------------------------------------
/** KanjiVG's 109-unit box: content from about `from` to `from + span` maps onto `planeMin`..`planeMin + planeSpan`. */
const from = 4.5;
const span = 100;
const planeMin = 60;
const planeSpan = 280;
const plane = 400;
const curveSegments = 16;
/** The demonstration polyline (contract C7): cubics flattened finely, then Ramer–Douglas–Peucker with no point cap. */
const demoSegments = 32;
const demoTolerance = 0.5;
/** A point is a corner when the path turns by more than this many degrees across `cornerWindow` plane units each way. */
const cornerAngle = 45;
const cornerWindow = 6;
const maxPoints = 8;
/** Ramer–Douglas–Peucker fills the remaining slots while some point is further than this (plane units) from the line. */
const tolerance = 1;
/** After rounding, a point closer than this (plane units) to the previous kept point is dropped (the end point is kept). */
const minSegment = 3;
/** A turn's bend is the sharpest corner with at least this much stroke (plane units of arc) on each side, so a hook at
 * the end of a turn (㇆ ㇈) does not take the bend; when no corner turns more than `cornerAngle` with such legs, the
 * sharpest point anywhere is used. */
const minLeg = 30;
/** Must list every turn in src/strokes/coaching.ts, so that the coaching never names a bend the scorer does not measure. */
const turnTypes = new Set([..."㇕㇆㇗㇙㇇㇖㇄㇅㇈㇛㇜"]);
const hookTypes = new Set([..."㇚㇟㇁"]);

const root = fileURLToPath(new URL("../", import.meta.url));
const vendorDir = join(root, "vendor/kanjivg");
const jsonPath = join(root, "src/strokes/kanjivg-k10.json");
const curriculumPath = join(root, "src/curriculum.ts");

// --- Ledger and targets -----------------------------------------------------------------------------------------------
export function readLedger(text) {
  const list = text.match(/export const kanji10 = \[([^\]]*)\]/);
  if (!list) throw new Error("src/curriculum.ts: kanji10 not found");
  const kanji = [...list[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  const strokes = {};
  for (const m of text.matchAll(/^\s*(\S): \{ kanji: "(\S)", strokes: (\d+),/gmu)) {
    if (m[1] !== m[2]) throw new Error(`src/curriculum.ts: ledger key ${m[1]} holds ${m[2]}`);
    strokes[m[1]] = Number(m[3]);
  }
  for (const k of kanji) if (!strokes[k]) throw new Error(`src/curriculum.ts: no ledger stroke count for ${k}`);
  return { kanji, strokes };
}

export const vendorFile = (kanji) => `${kanji.codePointAt(0).toString(16).padStart(5, "0")}.svg`;

export const targets = (kanji) => kanji.map((k) => ({ kanji: k, file: vendorFile(k) }));

// --- Path parsing and flattening -------------------------------------------------------------------------------------
const tokenPattern = /[A-Za-z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g;

/** Absolute segments: cubic `C` (4 points) or straight `L` (2 points). Supports M L H V C S Z, absolute and relative. */
export function parsePath(d) {
  const tokens = d.match(tokenPattern) ?? [];
  if (d.replace(tokenPattern, "").replace(/[\s,]/g, "") !== "") throw new Error(`path: unexpected characters in ${d}`);
  const segments = [];
  let i = 0;
  let command = null;
  let current = { x: 0, y: 0 };
  let start = current;
  let lastControl = null;
  const number = () => {
    const token = tokens[i++];
    if (token === undefined || /^[A-Za-z]$/.test(token)) throw new Error(`path: missing number in ${d}`);
    return Number(token);
  };
  const point = (relative) => {
    const x = number();
    const y = number();
    return relative ? { x: current.x + x, y: current.y + y } : { x, y };
  };
  const line = (to) => {
    segments.push({ type: "L", points: [current, to] });
    current = to;
    lastControl = null;
  };
  const cubic = (c1, c2, to) => {
    segments.push({ type: "C", points: [current, c1, c2, to] });
    current = to;
    lastControl = c2;
  };
  while (i < tokens.length) {
    if (/^[A-Za-z]$/.test(tokens[i])) command = tokens[i++];
    else if (command === null) throw new Error(`path: no command before a number in ${d}`);
    const relative = command === command.toLowerCase();
    switch (command.toUpperCase()) {
      case "M":
        current = start = point(relative);
        lastControl = null;
        command = relative ? "l" : "L";
        break;
      case "L": line(point(relative)); break;
      case "H": line({ x: (relative ? current.x : 0) + number(), y: current.y }); break;
      case "V": line({ x: current.x, y: (relative ? current.y : 0) + number() }); break;
      case "C": {
        const c1 = point(relative);
        const c2 = point(relative);
        cubic(c1, c2, point(relative));
        break;
      }
      case "S": {
        const c1 = lastControl ? { x: 2 * current.x - lastControl.x, y: 2 * current.y - lastControl.y } : current;
        const c2 = point(relative);
        cubic(c1, c2, point(relative));
        break;
      }
      case "Z":
        line(start);
        command = null;
        break;
      default:
        throw new Error(`path: unsupported command ${command} in ${d}`);
    }
  }
  return segments;
}

function bezier([p0, p1, p2, p3], t) {
  const u = 1 - t;
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, e = t * t * t;
  return { x: a * p0.x + b * p1.x + c * p2.x + e * p3.x, y: a * p0.y + b * p1.y + c * p2.y + e * p3.y };
}

/** One polyline: cubics by fixed subdivision, lines by their end points; consecutive duplicates dropped. */
export function flattenPath(d, perCurve = curveSegments) {
  const segments = parsePath(d);
  if (segments.length === 0) throw new Error(`path: no segments in ${d}`);
  const points = [segments[0].points[0]];
  for (const { type, points: p } of segments) {
    const end = points.at(-1);
    if (end.x !== p[0].x || end.y !== p[0].y) throw new Error(`path: more than one subpath in ${d}`);
    if (type === "L") points.push(p[1]);
    else for (let s = 1; s <= perCurve; s++) points.push(s === perCurve ? p[3] : bezier(p, s / perCurve));
  }
  return { points: points.filter((q, k) => k === 0 || q.x !== points[k - 1].x || q.y !== points[k - 1].y) };
}

const clamp = (value) => Math.min(plane, Math.max(0, value));
/** The one transform from KanjiVG's viewBox to the 400-unit plane (clamped, not rounded). */
export const toPlane = ({ x, y }) => ({
  x: clamp(planeMin + ((x - from) * planeSpan) / span),
  y: clamp(planeMin + ((y - from) * planeSpan) / span),
});

// --- Simplification ---------------------------------------------------------------------------------------------------
const degrees = (a, b) => {
  const la = Math.hypot(a.x, a.y), lb = Math.hypot(b.x, b.y);
  if (la === 0 || lb === 0) return 0;
  return (Math.acos(Math.max(-1, Math.min(1, (a.x * b.x + a.y * b.y) / (la * lb)))) * 180) / Math.PI;
};
const minus = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });

const arcLengths = (points) => {
  const arc = [0];
  for (let k = 1; k < points.length; k++) arc.push(arc[k - 1] + Math.hypot(points[k].x - points[k - 1].x, points[k].y - points[k - 1].y));
  return arc;
};

/** Turn angle at each interior point, measured `cornerWindow` units of arc back and forward. */
function turnAngles(points) {
  const arc = arcLengths(points);
  return points.map((p, k) => {
    if (k === 0 || k === points.length - 1) return 0;
    let back = k - 1;
    while (back > 0 && arc[k] - arc[back] < cornerWindow) back--;
    let ahead = k + 1;
    while (ahead < points.length - 1 && arc[ahead] - arc[k] < cornerWindow) ahead++;
    return degrees(minus(p, points[back]), minus(points[ahead], p));
  });
}

function corners(points) {
  const angles = turnAngles(points);
  const arc = arcLengths(points);
  const candidates = angles.map((angle, k) => ({ angle, k })).filter(({ angle }) => angle > cornerAngle)
    .sort((a, b) => b.angle - a.angle || a.k - b.k);
  const kept = [];
  for (const c of candidates) if (kept.every((o) => Math.abs(arc[o.k] - arc[c.k]) > 2 * cornerWindow)) kept.push(c);
  return kept;
}

function distanceToSegment(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/**
 * At most 8 integer points: both ends, the corners (sharpest first), then Ramer–Douglas–Peucker. After rounding, points
 * closer than `minSegment` to the previous kept point are dropped; a near-duplicate before the end gives way to the end.
 */
export function simplify(points) {
  const keep = new Set([0, points.length - 1]);
  for (const { k } of corners(points).slice(0, maxPoints - 2)) keep.add(k);
  while (keep.size < maxPoints) {
    const sorted = [...keep].sort((a, b) => a - b);
    let worst = { gap: tolerance, k: -1 };
    for (let s = 1; s < sorted.length; s++) {
      for (let k = sorted[s - 1] + 1; k < sorted[s]; k++) {
        const gap = distanceToSegment(points[k], points[sorted[s - 1]], points[sorted[s]]);
        if (gap > worst.gap) worst = { gap, k };
      }
    }
    if (worst.k < 0) break;
    keep.add(worst.k);
  }
  const rounded = [...keep].sort((a, b) => a - b).map((k) => ({ x: Math.round(points[k].x), y: Math.round(points[k].y) }));
  const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < minSegment;
  const out = [rounded[0]];
  for (const p of rounded.slice(1, -1)) if (!near(p, out.at(-1))) out.push(p);
  const end = rounded.at(-1);
  if (out.length > 1 && near(end, out.at(-1))) out[out.length - 1] = end;
  else out.push(end);
  return out;
}

/** Ramer–Douglas–Peucker, no point cap: the indices kept, in order, so that no dropped point is farther than `limit` from the result. */
function douglasPeucker(points, limit) {
  const keep = new Set([0, points.length - 1]);
  const pending = [[0, points.length - 1]];
  while (pending.length) {
    const [a, b] = pending.pop();
    let worst = { gap: limit, k: -1 };
    for (let k = a + 1; k < b; k++) {
      const gap = distanceToSegment(points[k], points[a], points[b]);
      if (gap > worst.gap) worst = { gap, k };
    }
    if (worst.k < 0) continue;
    keep.add(worst.k);
    pending.push([a, worst.k], [worst.k, b]);
  }
  return [...keep].sort((a, b) => a - b).map((k) => points[k]);
}

/**
 * The demonstration path of one stroke (contract C7, the only encoder): a flat integer array `[x0, y0, x1, y1, …]` on the
 * 400-unit plane, within `demoTolerance` of the curve (plus at most 0.71 from rounding), consecutive duplicates dropped.
 */
export function encodeDemo(d) {
  const kept = douglasPeucker(flattenPath(d, demoSegments).points.map(toPlane), demoTolerance)
    .map(({ x, y }) => [Math.round(x), Math.round(y)]);
  const out = kept.filter(([x, y], k) => k === 0 || x !== kept[k - 1][0] || y !== kept[k - 1][1]);
  if (out.length < 2) out.push(out[0]);
  return out.flat();
}

/**
 * Index of the bend of a simplified stroke, or undefined when it has no interior point: the sharpest interior point
 * (turn angle over `cornerWindow`, as for corners). For a turn, only corners sharper than `cornerAngle` with `minLeg` of
 * stroke on each side count, when there is one.
 */
function bend(stroke, turn) {
  const angles = turnAngles(stroke);
  const arc = arcLengths(stroke);
  const interior = angles.map((angle, k) => ({ angle, k })).slice(1, -1);
  const legs = interior.filter(({ angle, k }) => angle > cornerAngle && arc[k] >= minLeg && arc.at(-1) - arc[k] >= minLeg);
  const pool = turn && legs.length ? legs : interior;
  return pool.reduce((best, c) => (best === undefined || c.angle > best.angle ? c : best), undefined)?.k;
}

// --- SVG ----------------------------------------------------------------------------------------------------------------
const attributes = (tag) => Object.fromEntries([...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
const hexOf = (kanji) => vendorFile(kanji).slice(0, 5);

/** The structural checks every vendored SVG must pass (also run on download). */
export function svgProblems(svg, kanji) {
  const hex = hexOf(kanji);
  const problems = [];
  if (!svg.startsWith("<?xml")) problems.push("does not start with the XML declaration");
  if (!svg.includes(`id="kvg:StrokePaths_${hex}"`)) problems.push(`has no kvg:StrokePaths_${hex}`);
  if (!svg.includes(`id="kvg:StrokeNumbers_${hex}"`)) problems.push(`has no kvg:StrokeNumbers_${hex}`);
  const comment = svg.match(/<!--([\s\S]*?)-->/)?.[1].replace(/\s+/g, " ") ?? "";
  if (!comment.includes(copyrightLine) || !comment.includes(licenceSentence)) problems.push("lacks the Ulrich Apel CC BY-SA 3.0 notice");
  return problems.map((problem) => `${kanji} (${hex}.svg): ${problem}`);
}

/**
 * The component groups of one SVG (contract C6): every `<g id="kvg:<hex>-g<n>">` below the root group, in document order,
 * as inclusive stroke-index ranges with the nearest listed ancestor. Tag text only, no XML library (the vendored files are untrusted).
 * `section` is the text from the StrokePaths id up to the StrokeNumbers id. Throws, naming the kanji and the group.
 */
function readComponents(section, kanji, hex, strokeCount) {
  const groupId = new RegExp(`^kvg:${hex}-g\\d+$`);
  const list = [];
  const stack = [{ id: `kvg:StrokePaths_${hex}`, listed: null }];   // the section starts inside this group's opening tag
  let seen = 0;
  for (const m of section.slice(section.indexOf(">") + 1).matchAll(/<(\/?)(g|path)\b([^>]*?)(\/?)>/g)) {
    const [, closing, name, rest, selfClosing] = m;
    if (name === "g" && closing) {
      if (stack.length === 0) throw new Error(`${kanji}: unbalanced </g> in the stroke paths`);
      stack.pop();
    } else if (name === "g") {
      const attrs = attributes(rest);
      if (attrs.id === `kvg:${hex}` || groupId.test(attrs.id ?? "")) {
        const listed = groupId.test(attrs.id) ? list.length : null;
        if (listed !== null) {
          if (attrs["kvg:part"] !== undefined && !/^\d+$/.test(attrs["kvg:part"])) {
            throw new Error(`${kanji}: group ${attrs.id} has kvg:part "${attrs["kvg:part"]}"`);
          }
          const parent = [...stack].reverse().find((open) => open.listed !== null)?.listed ?? null;
          list.push({ id: attrs.id, attrs, from: null, to: null, count: 0, parent });
        }
        if (!selfClosing) stack.push({ id: attrs.id, listed });
      } else {
        throw new Error(`${kanji}: unexpected group ${attrs.id ?? "(no id)"} in the stroke paths`);
      }
    } else if (name === "path" && !closing) {
      const n = Number(attributes(rest).id?.match(/-s(\d+)$/)?.[1]) - 1;
      if (!(n >= 0 && n < strokeCount)) throw new Error(`${kanji}: a stroke index is outside 0-${strokeCount - 1}`);
      seen += 1;
      for (const open of stack) {
        if (open.listed === null) continue;
        const group = list[open.listed];
        group.from ??= n;
        group.to = n;
        group.count += 1;
      }
    }
  }
  if (stack.length) throw new Error(`${kanji}: unbalanced <g> in the stroke paths (${stack.at(-1).id} is not closed)`);
  if (seen !== strokeCount) throw new Error(`${kanji}: ${seen} strokes in the groups, expected ${strokeCount}`);
  return list.map(({ id, attrs, from, to, count, parent }) => {
    if (from === null) throw new Error(`${kanji}: group ${id} has no strokes`);
    if (count !== to - from + 1) throw new Error(`${kanji}: group ${id} is not contiguous (strokes ${from + 1}-${to + 1}, ${count} inside)`);
    const part = attrs["kvg:part"];
    return {
      ...(attrs["kvg:element"] !== undefined && { element: attrs["kvg:element"] }),
      ...(attrs["kvg:original"] !== undefined && { original: attrs["kvg:original"] }),
      ...(attrs["kvg:position"] !== undefined && { position: attrs["kvg:position"] }),
      ...(attrs["kvg:radical"] !== undefined && { radical: attrs["kvg:radical"] }),
      ...(part !== undefined && { part: Number(part) }),
      from, to, parent,
    };
  });
}

/** One KanjiVG SVG to a guide on the 400-unit plane (design §5.5). Throws, naming the kanji, on anything unexpected. */
export function convertSvg(svg, kanji, ledgerStrokes) {
  const problems = svgProblems(svg, kanji);
  if (problems.length) throw new Error(problems.join("; "));
  const hex = hexOf(kanji);
  const pathsAt = svg.indexOf(`id="kvg:StrokePaths_${hex}"`);
  const numbersAt = svg.indexOf(`id="kvg:StrokeNumbers_${hex}"`);
  if (numbersAt < pathsAt) throw new Error(`${kanji}: stroke numbers come before the stroke paths`);

  const paths = [...svg.slice(pathsAt, numbersAt).matchAll(/<path\b([^>]*?)\/?>/g)].map((m) => attributes(m[1]));
  if (paths.length !== ledgerStrokes) throw new Error(`${kanji}: KanjiVG has ${paths.length} strokes, the ledger says ${ledgerStrokes}`);
  const strokes = [];
  const demo = [];
  const types = [];
  const turns = {};
  paths.forEach((path, i) => {
    if (path.id !== `kvg:${hex}-s${i + 1}`) throw new Error(`${kanji}: stroke ${i + 1} has id ${path.id}`);
    if (!path.d) throw new Error(`${kanji}: stroke ${i + 1} has no path data`);
    const type = path["kvg:type"] ?? "";
    const stroke = simplify(flattenPath(path.d).points.map(toPlane));
    strokes.push(stroke.map(({ x, y }) => [x, y]));
    demo.push(encodeDemo(path.d));
    types.push(type);
    const first = [...type][0];
    if (turnTypes.has(first) || hookTypes.has(first)) {
      const at = bend(stroke, turnTypes.has(first));
      if (at !== undefined) turns[i] = at;
    }
  });

  const labels = [...svg.slice(numbersAt).matchAll(/<text\b[^>]*transform="matrix\(1 0 0 1 ([-+\d.eE]+) ([-+\d.eE]+)\)"[^>]*>\s*(\d+)\s*<\/text>/g)]
    .map((m) => ({ n: Number(m[3]), at: toPlane({ x: Number(m[1]), y: Number(m[2]) }) }));
  const numbers = strokes.map((_, i) => {
    const found = labels.filter(({ n }) => n === i + 1);
    if (found.length !== 1) throw new Error(`${kanji}: stroke number ${i + 1} appears ${found.length} times`);
    return [Math.round(found[0].at.x), Math.round(found[0].at.y)];
  });
  if (labels.length !== strokes.length) throw new Error(`${kanji}: ${labels.length} stroke number labels for ${strokes.length} strokes`);

  const components = readComponents(svg.slice(pathsAt, numbersAt), kanji, hex, strokes.length);
  return { strokes, numbers, types, turns, components, demo, reviewStatus: "provisional" };
}

// --- Output -------------------------------------------------------------------------------------------------------------
const primitive = (value) => value === null || typeof value !== "object";
const flat = (value) => value.every((v) => primitive(v) || (Array.isArray(v) && v.every(primitive)));

/** 2-space JSON; arrays of numbers or of points stay on one line, so a stroke is one line. */
function format(value, indent = "") {
  const inner = `${indent}  `;
  if (Array.isArray(value)) {
    if (flat(value)) return JSON.stringify(value);
    return `[\n${value.map((v) => inner + format(v, inner)).join(",\n")}\n${indent}]`;
  }
  if (!primitive(value)) {
    if (Object.values(value).every(primitive) && "from" in value && "to" in value) return JSON.stringify(value);   // a component: one line
    const keys = Object.keys(value);
    if (keys.length === 0) return "{}";
    return `{\n${keys.map((k) => `${inner}${JSON.stringify(k)}: ${format(value[k], inner)}`).join(",\n")}\n${indent}}`;
  }
  return JSON.stringify(value);
}

/**
 * The whole JSON file, from the vendored SVGs, as a string (deterministic: ledger order, fixed keys, no timestamps).
 * `read(file)` returns a vendored file's text (the script reads vendor/kanjivg/; tests pass Vite's raw imports).
 */
export function convertAll(read, curriculumText) {
  const { kanji, strokes } = readLedger(curriculumText);
  const guides = {};
  for (const target of targets(kanji)) {
    guides[target.kanji] = convertSvg(read(target.file), target.kanji, strokes[target.kanji]);
  }
  const data = { source: "KanjiVG", release, commit, license: "CC BY-SA 3.0", attribution, changes, demo: { format: "polyline", tolerance: demoTolerance }, guides };
  return `${format(data)}\n`;
}

// --- Provenance (SOURCE.md) ----------------------------------------------------------------------------------------------
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

function readHashes(text) {
  return new Map([...text.matchAll(/^\| `([^`]+)` \| (\S*) \| `([0-9a-f]{64})` \|$/gm)].map((m) => [m[1], m[3]]));
}

function sourceMarkdown(files, date) {
  return [
    "# KanjiVG source (vendored)",
    "",
    "These files are copied unchanged from KanjiVG and are licensed separately from the rest of this repository.",
    "They are data: nothing here is executed. `scripts/kanjivg-import.mjs` converts the SVGs into",
    "`src/strokes/kanjivg-k10.json` (same licence).",
    "",
    `- Release: \`${release}\` (published 2026-07-14), tag commit \`${commit}\``,
    `- Release page: ${releasePage}`,
    `- Raw URL pattern: \`${rawBase}kanji/<5-digit lowercase hex code point>.svg\`, plus \`${rawBase}COPYING\` and \`${rawBase}README.md\``,
    `- Licence: ${licenseName}, ${licenseUrl}`,
    `- ${copyrightLine}`,
    `- Retrieved: ${date}, with \`node scripts/kanjivg-import.mjs --fetch --date ${date}\``,
    `- Website: ${website}`,
    "- Changes: none to these files. The converted JSON records its own changes in its `changes` field.",
    "",
    "| file | kanji | sha256 |",
    "| --- | --- | --- |",
    ...files.map(({ file, kanji, hash }) => `| \`${file}\` | ${kanji} | \`${hash}\` |`),
    "",
  ].join("\n");
}

/**
 * The SOURCE.md text after a fetch (pure, so it needs no network). Listed files are verified against their hash and their
 * rows are never rewritten; unlisted files are appended as rows (the table is re-emitted in `files` order) with one extra
 * retrieval line. `existing` null means a first fetch.
 */
export function mergeSource(existing, files, date) {
  if (existing === null) return { text: sourceMarkdown(files, date), problems: [] };
  const listed = readHashes(existing);
  const problems = files.filter(({ file, hash }) => listed.has(file) && listed.get(file) !== hash).map(({ file }) => `${file}: SHA-256 differs from SOURCE.md`);
  const added = files.filter(({ file }) => !listed.has(file));
  if (problems.length || !added.length) return { text: existing, problems };
  const rows = new Map(existing.split("\n").filter((line) => /^\| `[^`]+` \|/.test(line)).map((line) => [line.split("`")[1], line]));
  const table = files.map(({ file, kanji, hash }) => rows.get(file) ?? `| \`${file}\` | ${kanji} | \`${hash}\` |`);
  const names = added.map(({ kanji }) => kanji).filter(Boolean).join("・");
  const retrieved = `- Retrieved: ${date}${names ? ` (${names})` : ""}, with \`node scripts/kanjivg-import.mjs --fetch --date ${date}\``;
  const lines = existing.split("\n");
  const lastRetrieved = lines.map((line) => line.startsWith("- Retrieved:")).lastIndexOf(true);
  const first = lines.findIndex((line) => line.startsWith("| `"));
  let last = first;
  while (lines[last + 1]?.startsWith("| `")) last++;
  const out = [...lines.slice(0, lastRetrieved + 1), retrieved, ...lines.slice(lastRetrieved + 1, first), ...table, ...lines.slice(last + 1)];
  return { text: out.join("\n"), problems: [] };
}

function hashProblems(dir, files) {
  const sourcePath = join(dir, "SOURCE.md");
  if (!existsSync(sourcePath)) return ["vendor/kanjivg/SOURCE.md is missing"];
  const listed = readHashes(readFileSync(sourcePath, "utf8"));
  const problems = [];
  for (const { file } of files) {
    const path = join(dir, file);
    if (!listed.has(file)) problems.push(`${file}: not listed in SOURCE.md`);
    else if (!existsSync(path)) problems.push(`${file}: missing`);
    else if (sha256(readFileSync(path)) !== listed.get(file)) problems.push(`${file}: SHA-256 differs from SOURCE.md`);
  }
  const expected = new Set(files.map(({ file }) => file));
  for (const file of listed.keys()) if (!expected.has(file)) problems.push(`${file}: listed in SOURCE.md but not expected`);
  return problems;
}

const allFiles = (kanji) => [...targets(kanji), ...extraFiles.map((file) => ({ file, kanji: "" }))];

async function fetchAll(date) {
  const { kanji, strokes } = readLedger(readFileSync(curriculumPath, "utf8"));
  const files = allFiles(kanji);
  const temp = mkdtempSync(join(tmpdir(), "kanjivg-fetch-"));
  try {
    for (const entry of files) {
      const url = `${rawBase}${entry.kanji ? "kanji/" : ""}${entry.file}`;
      const response = await fetch(url);
      if (response.status !== 200) throw new Error(`${url}: HTTP ${response.status}`);
      const bytes = Buffer.from(await response.arrayBuffer());
      if (entry.kanji) {
        const problems = svgProblems(bytes.toString("utf8"), entry.kanji);
        if (problems.length) throw new Error(problems.join("; "));
        convertSvg(bytes.toString("utf8"), entry.kanji, strokes[entry.kanji]);
      }
      writeFileSync(join(temp, entry.file), bytes);
      entry.hash = sha256(bytes);
    }
    const sourcePath = join(vendorDir, "SOURCE.md");
    const existing = existsSync(sourcePath) ? readFileSync(sourcePath, "utf8") : null;
    const { text, problems } = mergeSource(existing, files, date);
    if (problems.length) throw new Error(problems.join("\n"));
    const listed = existing === null ? 0 : readHashes(existing).size;
    mkdirSync(vendorDir, { recursive: true });
    for (const { file } of files) copyFileSync(join(temp, file), join(vendorDir, file));
    if (text !== existing) writeFileSync(sourcePath, text);
    const verified = files.filter(({ file }) => existing !== null && readHashes(existing).has(file)).length;
    console.log(`fetched ${files.length} files at ${release} into vendor/kanjivg/; ${verified} verified against SOURCE.md, ${files.length - verified} added (${listed} rows were listed)`);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

function firstDifference(expected, actual) {
  let a, b;
  try {
    a = JSON.parse(expected);
    b = JSON.parse(actual);
  } catch {
    return "the committed JSON does not parse";
  }
  for (const key of Object.keys(a)) if (key !== "guides" && JSON.stringify(a[key]) !== JSON.stringify(b[key])) return `header field ${key}`;
  for (const k of new Set([...Object.keys(a.guides ?? {}), ...Object.keys(b.guides ?? {})])) {
    if (JSON.stringify(a.guides?.[k]) !== JSON.stringify(b.guides?.[k])) return `guide ${k}`;
  }
  return "formatting";
}

async function main(args) {
  const curriculum = readFileSync(curriculumPath, "utf8");
  if (args.includes("--fetch")) {
    const at = args.indexOf("--date");
    const date = at >= 0 ? args[at + 1] : new Date().toISOString().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? "")) throw new Error("--date needs YYYY-MM-DD");
    await fetchAll(date);
    return 0;
  }
  const output = convertAll((file) => readFileSync(join(vendorDir, file), "utf8"), curriculum);
  if (args.includes("--check")) {
    const problems = hashProblems(vendorDir, allFiles(readLedger(curriculum).kanji));
    const committed = existsSync(jsonPath) ? readFileSync(jsonPath, "utf8") : "";
    if (committed !== output) problems.unshift(`src/strokes/kanjivg-k10.json differs from the conversion: first difference at ${firstDifference(output, committed)}`);
    if (problems.length) {
      for (const problem of problems) console.error(problem);
      return 1;
    }
    console.log("kanjivg:check ok: vendored hashes match SOURCE.md and the committed JSON equals the conversion");
    return 0;
  }
  writeFileSync(jsonPath, output);
  console.log(`wrote src/strokes/kanjivg-k10.json (${Object.keys(JSON.parse(output).guides).length} guides)`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    process.exitCode = await main(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
