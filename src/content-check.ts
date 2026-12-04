import { coverageSummary, kanji10, ledger, sceneKanji, tasks, type ReviewStatus } from "./curriculum";
import type { Kanji10 } from "./curriculum";
import { items as shippedItems, served, trialPrompts, trialSlots as shippedSlots, type Item, type ItemId, type TrialSlot, type WriteItem } from "./curriculum-items";
import { brushScore, plane, strokeErrors } from "./brush";
import type { Ink } from "./brush";
import { guideFor, guidedKanji, kanjivgHeader, kanjivgLoadProblems } from "./strokes";
import { overrideProblems } from "./strokes/hand";
import type { StrokeGuide } from "./strokes/types";
import { isServed, servedKanji } from "./strokes/served";
import { scenes } from "./scenes";

export interface ContentData { items: Record<ItemId, Item>; trialSlots: readonly TrialSlot[] }

const officialKanji = "一右雨円王音下火花貝学気九休玉金空月犬見五口校左三山子四糸字耳七車手十出女小上森人水正生青夕石赤千川先早草足村大男竹中虫町天田土二日入年白八百文木本名目立力林六";
const statuses: readonly ReviewStatus[] = ["provisional", "approved", "changes-requested", "retired"];
const sources = ["original", "opening-story", "first-chapter", "local-variant"];
const han = /\p{Script=Han}/u;
const hanAll = /\p{Script=Han}/gu;
const poolPrefix = { practice: "p", trial: "t", mock: "m" } as const;

const stripRuby = (html: string) => html.replace(/<rt[^>]*>.*?<\/rt>/g, "").replace(/<[^>]+>/g, "");
const withoutRubyBlocks = (html: string) => html.replace(/<ruby>.*?<\/ruby>/g, "");
const rubyBases = (html: string) => [...html.matchAll(/<ruby>(.*?)<rt[^>]*>/g)].map((m) => m[1]);

function sentence(item: Item): string | null {
  if (item.task === "read") return stripRuby(item.before) + item.term + stripRuby(item.after);
  if (item.task === "write") return `${stripRuby(item.before)}□${stripRuby(item.after)}`;
  return null;
}

function multisetIncludes(tiles: string[], answer: string): boolean {
  const left = [...tiles];
  for (const kana of [...answer]) {
    const at = left.indexOf(kana);
    if (at < 0) return false;
    left.splice(at, 1);
  }
  return true;
}

function ledgerProblems(): string[] {
  const problems: string[] = [];
  if (kanji10.length !== 80 || new Set(kanji10).size !== 80) problems.push("ledger: expected 80 unique characters");
  if ([...kanji10].sort().join("") !== [...officialKanji].sort().join("")) problems.push("ledger: characters differ from the official 10級 list");
  for (const k of kanji10) if (!ledger[k] || ledger[k].kanji !== k) problems.push(`ledger: missing or mismatched entry for ${k}`);
  return problems;
}

function itemProblems(item: Item): string[] {
  const problems: string[] = [];
  const fail = (message: string) => problems.push(`${item.id}: ${message}`);
  const p = item.provenance;
  if (item.rank !== 10) fail("rank must be 10");
  if (!p || !sources.includes(p.source) || !p.author || !p.basis || p.reviewer === undefined || p.reviewedOn === undefined) fail("incomplete provenance");
  if (p && !statuses.includes(p.reviewStatus)) fail(`invalid reviewStatus ${String(p.reviewStatus)}`);
  if (!item.id.startsWith(`${poolPrefix[item.pool] ?? "?"}10-${item.task}-`)) fail(`pool ${item.pool} or task ${item.task} does not match the ID`);

  if (item.task === "read") {
    if (!multisetIncludes(item.tiles, item.answer)) fail(`tiles ${item.tiles.join("")} do not contain the answer ${item.answer}`);
    if (!item.accepted.includes(item.answer)) fail("accepted does not include the answer");
    if (!kanji10.includes(item.term as never) || item.term.length !== 1) fail("term must be a single 10級 kanji");
    if (item.kanji !== item.term) fail("kanji differs from term");
    if (/<ruby>|<rt[\s>]/.test(item.term)) fail("term must not carry ruby");
    if (stripRuby(item.before + item.after).includes(item.term)) fail(`term ${item.term} appears again in the sentence`);
  }
  if (item.task === "write") {
    const text = item.before + item.kana + item.after;
    if (text.includes(item.answer)) fail(`answer ${item.answer} appears in the item text`);
    if (/<ruby>|<rt[\s>]/.test(item.kana)) fail("kana must not carry ruby");
    if (item.kanji !== item.answer) fail("kanji differs from answer");
  }
  if (item.task === "read" || item.task === "write") {
    const text = item.before + item.after;
    if (withoutRubyBlocks(text).match(han)) fail("a kanji in the sentence has no ruby");
    for (const base of rubyBases(text)) for (const ch of base) if (!kanji10.includes(ch as never)) fail(`ruby on ${ch}, which is not a 10級 kanji`);
  }
  if ((item.task === "order" || item.task === "write") && served(item)) {
    const kanji = item.task === "order" ? item.kanji : item.answer;
    if (!guideFor(kanji)) fail(`${kanji} has no stroke guide`);
  }
  if (item.task === "order") {
    const length = guideFor(item.kanji)?.strokes.length ?? 0;
    if (item.stroke < 1 || item.stroke > length) fail(`stroke ${item.stroke} is outside 1..${length}`);
    if (item.answer !== item.stroke) fail("answer must equal stroke");
  }
  if (item.task === "count") {
    if (item.answer !== ledger[item.kanji]?.strokes) fail(`answer ${item.answer} differs from the ledger strokes ${ledger[item.kanji]?.strokes}`);
    if (!item.choices.includes(item.answer)) fail("choices do not include the answer");
    if (new Set(item.choices).size !== item.choices.length) fail("choices repeat a number");
  }
  return problems;
}

const plain = (text: string) => stripRuby(text);

/** The practice write items, which are the kana prompts of the `write` card. */
function practicePrompts(list: Item[]): WriteItem[] {
  return list.filter((item): item is WriteItem => item.pool === "practice" && item.task === "write");
}

/** Every 10級 kanji has exactly one practice write item, and each ID is p10-write-{romaji}[-{on}]-01. */
function promptProblems(list: Item[]): string[] {
  const problems: string[] = [];
  const prompts = practicePrompts(list);
  for (const kanji of kanji10) {
    const own = prompts.filter((item) => item.answer === kanji);
    if (own.length === 0) problems.push(`${kanji}: no practice write item`);
    else if (own.length > 1) problems.push(`${kanji}: ${own.length} practice write items (${own.map((item) => item.id).join(", ")}), expected 1`);
  }
  for (const item of prompts) {
    if (!/^p10-write-[a-z]+(-[a-z]+)?-01$/.test(item.id)) problems.push(`${item.id}: practice write ID must match p10-write-{romaji}-01`);
  }
  return problems;
}

export interface HomophoneGroup { kana: string; items: WriteItem[] }

/** Practice prompts that box the same kana (日 and 火 both box ひ). Their texts must differ; the sentence check enforces it. */
export function writeHomophones(data: ContentData = { items: shippedItems, trialSlots: shippedSlots }): HomophoneGroup[] {
  const byKana = new Map<string, WriteItem[]>();
  for (const item of practicePrompts(Object.values(data.items))) byKana.set(item.kana, [...(byKana.get(item.kana) ?? []), item]);
  return [...byKana].filter(([, list]) => list.length > 1).map(([kana, list]) => ({ kana, items: list }));
}

export function contentProblems(data: ContentData = { items: shippedItems, trialSlots: shippedSlots }): string[] {
  const problems = [...ledgerProblems(), ...guideProblems()];
  const all = Object.entries(data.items);

  const seen = new Map<string, string>();
  for (const [key, item] of all) {
    if (key !== item.id) problems.push(`${item.id}: stored under the key ${key}`);
    problems.push(...itemProblems(item));
    const text = sentence(item);
    if (text === null) continue;
    const other = seen.get(text);
    if (other) problems.push(`${item.id} and ${other} have the same sentence: ${text}`);
    else seen.set(text, item.id);
  }

  for (const slot of data.trialSlots) {
    if (slot.variants.length !== 2 || slot.variants[0] === slot.variants[1]) problems.push(`slot ${slot.id}: needs 2 distinct variants`);
    for (const id of slot.variants) {
      const item = data.items[id];
      if (!item) problems.push(`slot ${slot.id}: unknown item ${id}`);
      else {
        if (item.task !== slot.task) problems.push(`slot ${slot.id}: ${id} is a ${item.task} item`);
        if (item.pool !== "trial") problems.push(`slot ${slot.id}: ${id} is not in the trial pool`);
        if (!served(item)) problems.push(`slot ${slot.id}: ${id} is not served`);
      }
    }
  }

  problems.push(...promptProblems(all.map(([, item]) => item)));

  // Trial and mock items are assessed under the trial prompts; practice prompts may name any other kanji.
  const assessed = new Set<string>();
  for (const [, item] of all.filter(([, item]) => item.pool !== "practice")) {
    assessed.add(item.kanji);
    if (item.task === "read") assessed.add(item.term);
    if (item.task === "write") assessed.add(item.answer);
  }
  for (const task of tasks) {
    for (const ch of trialPrompts[task].match(hanAll) ?? []) {
      if (assessed.has(ch)) problems.push(`prompt ${task}: contains the assessed kanji ${ch}`);
    }
  }

  for (const [scene, list] of Object.entries(sceneKanji)) {
    if (!(scene in scenes)) problems.push(`sceneKanji: ${scene} is not a scene`);
    for (const k of list) if (!kanji10.includes(k)) problems.push(`sceneKanji ${scene}: ${k} is not in the ledger`);
  }
  for (const scene of Object.keys(scenes)) if (!(scene in sceneKanji)) problems.push(`sceneKanji: no entry for ${scene}`);
  return problems;
}

const jitterAmount = 8;
export const jitterSeed = 20260307;
// Since stroke-guides step 03 the guide is also the scoring reference (there is no hand-made guide to compare it with), so
// writing a guide's own strokes against itself scores 100 by construction and this check can no longer fail. It stays as
// a cheap tripwire for the scorer itself (a regression there would break it first), not as a check on the data.
const selfScore = 96;
const jitterScore = 50;
/** Reversed strokes count as "differently shaped" when some stroke error against the original is at least this. */
const differentShape = 0.1;

/** Mulberry32: a small deterministic PRNG, so the jitter check never depends on `Math.random`. */
function prng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The content check's ±8 jitter with a fixed seed (the calibration gate; exported for its test). */
export function jittered(ink: Ink, seed: number): Ink {
  const random = prng(seed);
  const move = (value: number) => Math.round(Math.min(plane, Math.max(0, value + (random() * 2 - 1) * jitterAmount)));
  return ink.map((stroke) => stroke.map(({ x, y }) => ({ x: move(x), y: move(y) })));
}

/** Component ranges outside the strokes, a child that escapes its parent, and overlaps that are not nesting (C6). */
function componentProblems({ strokes, components }: StrokeGuide): string[] {
  const problems: string[] = [];
  const ancestors = (i: number): number[] => {
    const chain: number[] = [];
    for (let at = components[i].parent; at !== null && at < i && !chain.includes(at); at = components[at].parent) chain.push(at);
    return chain;
  };
  components.forEach((c, i) => {
    if (c.from < 0 || c.to < c.from || c.to >= strokes.length) problems.push(`component ${i} (${c.from}-${c.to}) is outside the ${strokes.length} strokes`);
    const parent = c.parent === null ? undefined : components[c.parent];
    if (parent && (c.from < parent.from || c.to > parent.to)) problems.push(`component ${i} escapes its parent's strokes`);
  });
  for (let b = 1; b < components.length; b++) {
    for (let a = 0; a < b; a++) {
      const overlap = components[a].from <= components[b].to && components[b].from <= components[a].to;
      if (overlap && !ancestors(b).includes(a)) problems.push(`components ${a} and ${b} overlap without nesting`);
    }
  }
  return problems;
}

/** A demo path per stroke, each starting and ending within `demoEndGap` plane units of the scoring stroke's ends (C7). */
const demoEndGap = 2;
function demoProblems({ strokes, demo }: StrokeGuide): string[] {
  if (demo.length !== strokes.length) return [`demo has ${demo.length} strokes, the guide has ${strokes.length}`];
  const problems: string[] = [];
  demo.forEach((path, i) => {
    if (path.length < 2) { problems.push(`demo stroke ${i + 1} has fewer than 2 points`); return; }
    const start = Math.hypot(path[0].x - strokes[i][0].x, path[0].y - strokes[i][0].y);
    const end = Math.hypot(path.at(-1)!.x - strokes[i].at(-1)!.x, path.at(-1)!.y - strokes[i].at(-1)!.y);
    if (start > demoEndGap) problems.push(`demo stroke ${i + 1} starts ${start.toFixed(1)} units from the scoring stroke (at most ${demoEndGap})`);
    if (end > demoEndGap) problems.push(`demo stroke ${i + 1} ends ${end.toFixed(1)} units from the scoring stroke (at most ${demoEndGap})`);
  });
  return problems;
}

/**
 * All 80 kanji have a guide (R10). Every registered guide, served or not: stroke count, plane, self score, jitter,
 * reverse order (design §5.5). The KanjiVG provenance header is present and the data loaded cleanly. The coaching
 * overrides (strokes/hand.ts) match the registered guides' stroke counts and types.
 */
export function guideProblems(): string[] {
  const problems: string[] = [...kanjivgLoadProblems];
  for (const kanji of kanji10) if (!guideFor(kanji)) problems.push(`guide ${kanji}: no stroke guide`);
  if (guidedKanji().length > 0 && !kanjivgHeader()) {
    problems.push("kanjivg: the provenance header (source, release, commit, license, attribution, changes) is invalid");
  }
  problems.push(...overrideProblems(guideFor));
  for (const kanji of guidedKanji()) {
    const guide = guideFor(kanji)!;
    const fail = (message: string) => problems.push(`guide ${kanji}: ${message}`);
    const { strokes } = guide;
    if (strokes.length !== ledger[kanji].strokes) fail(`has ${strokes.length} strokes, the ledger says ${ledger[kanji].strokes}`);
    if (strokes.some((stroke) => stroke.length === 0)) { fail("has an empty stroke"); continue; }
    const onPlane = strokes.every((stroke) => stroke.every(({ x, y }) =>
      Number.isInteger(x) && Number.isInteger(y) && x >= 0 && x <= plane && y >= 0 && y <= plane));
    if (!onPlane) { fail(`has a point that is not an integer on the 0-${plane} plane`); continue; }
    if (!statuses.includes(guide.reviewStatus)) fail(`invalid reviewStatus ${String(guide.reviewStatus)}`);
    for (const message of componentProblems(guide)) fail(message);
    for (const message of demoProblems(guide)) fail(message);

    const self = brushScore(kanji, strokes);
    if (self === null || self < selfScore) fail(`scores ${self ?? "null"} against itself (needs ${selfScore})`);
    const noisy = brushScore(kanji, jittered(strokes, jitterSeed + kanji.codePointAt(0)!));
    if (noisy === null || noisy < jitterScore) fail(`a +-${jitterAmount} jitter scores ${noisy ?? "null"} (needs ${jitterScore})`);

    if (strokes.length >= 2) {
      const reversed = [...strokes].reverse();
      const differs = strokeErrors(kanji, reversed).some((error) => error >= differentShape);
      const score = brushScore(kanji, reversed);
      if (differs && score !== null && score >= jitterScore) fail(`written in reverse order it still scores ${score} (needs null or below ${jitterScore})`);
    }
  }
  return problems;
}

/** Every registered guide that is not approved: served ones first, then unserved, each in ledger order. */
export function unapprovedGuides(): Kanji10[] {
  const open = guidedKanji().filter((kanji) => guideFor(kanji)!.reviewStatus !== "approved");
  return [...open.filter(isServed), ...open.filter((kanji) => !isServed(kanji))];
}

export function unapprovedServedItems(): ItemId[] {
  return Object.values(shippedItems).filter((item) => served(item) && item.provenance.reviewStatus !== "approved").map((item) => item.id);
}

const promptLine = (item: WriteItem) => `${item.answer} ${plain(item.before)}［${item.kana}］${plain(item.after)}`;

/** The kana prompts, served kanji first so the copy review starts with what players see. */
function promptReport(): string[] {
  const prompts = practicePrompts(Object.values(shippedItems));
  const inLedgerOrder = (list: WriteItem[]) => [...list].sort((a, b) => kanji10.indexOf(a.answer) - kanji10.indexOf(b.answer));
  const servedPrompts = inLedgerOrder(prompts.filter((item) => isServed(item.answer)));
  const waiting = inLedgerOrder(prompts.filter((item) => !isServed(item.answer)));
  const lines = [`write prompts, served (${servedPrompts.length}):`, ...servedPrompts.map(promptLine)];
  lines.push(`write prompts, not served yet (${waiting.length}):`, ...waiting.map(promptLine));
  for (const group of writeHomophones()) lines.push(`same kana ${group.kana}: ${group.items.map(promptLine).join(" / ")}`);
  return lines;
}

export function coverageReport(): string {
  const names = { read: "read", write: "write", order: "order", count: "count" } as const;
  const lines = ["Coverage by task (80 characters)", "task   practice (kanji / items)   trial (kanji / items)   gap"];
  for (const row of coverageSummary()) {
    lines.push(`${names[row.task].padEnd(6)} ${row.practiceKanji.join(" ")} / ${row.practiceItems}`.padEnd(34) + `${row.trialKanji.join(" ")} / ${row.trialItems}`.padEnd(24) + row.gap);
  }
  const exposed = new Set(Object.values(sceneKanji).flat());
  const read = coverageSummary().find((row) => row.task === "read");
  const withItem = new Set([...(read?.practiceKanji ?? []), ...(read?.trialKanji ?? [])]);
  const exposureOnly = kanji10.filter((k) => exposed.has(k) && !withItem.has(k));
  lines.push(`exposure only (scene text, no reading item): ${exposureOnly.join(" ")}`);
  lines.push(`all scene exposure (${exposed.size}): ${kanji10.filter((k) => exposed.has(k)).join(" ")}`);
  lines.push(`guides: ${guidedKanji().length}/80 registered, ${servedKanji.filter((k) => guideFor(k)).length} served`);
  lines.push(`provisional served items: ${unapprovedServedItems().length}`);
  lines.push(...promptReport());
  return lines.join("\n");
}
