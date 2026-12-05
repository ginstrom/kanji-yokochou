import { describe, expect, it } from "vitest";
import { mugiGreeting } from "./dialogue";
import { moveInLine } from "./onboarding-view";
import { riverCopy } from "./river-view";
import { spots } from "./river";

/**
 * The pup's voice is gender-neutral (user decision 2026-12-04; design appendix A.2.7): the game never asks the player's
 * gender. The pup's own lines use no first-person pronoun and no strongly gendered sentence ending, and nobody puts
 * くん/ちゃん/さん after the pup's name. NPCs (Mugi, the frog) keep their own voices and are not checked.
 *
 * The lines are collected from their source data (the pup's entries of `mugiGreeting`, the move-in line N1 rendered for
 * several names), never by grepping whole files. A new pup line must be added to `pupLines` below.
 */

/** A line as the child sees it: tags and `<rt>` readings removed. */
function visibleText(html: string): string {
  return html.replace(/<rt\b[^>]*>[\s\S]*?<\/rt>/g, "").replace(/<[^>]*>/g, "");
}

const pronoun = /(?<![ぁ-ん])(?:ぼく|わたくし|わたし|おれ|あたし)|(?<![ぁ-ん])うち(?=[のがはをも、])|[僕私俺]/u;
/** Gendered endings, only as a sentence ending (before 。！？」… or the end), so かわいい and わかった pass. */
const ending = /(?:わよ|のよ|だぜ|わ|ぜ|ぞ)(?=[。！？!?」』…～〜\s]*$|[。！？!?」』…])/u;

/** The rule violations in one pup line (empty when the line is fine). */
export function pupVoiceViolations(html: string): string[] {
  const text = visibleText(html);
  const found: string[] = [];
  const p = pronoun.exec(text);
  if (p) found.push(`first-person pronoun 「${p[0]}」`);
  const e = ending.exec(text);
  if (e) found.push(`gendered ending 「${e[0]}」`);
  return found;
}

const honorific = /\$\{\s*pupName(?:Plain)?\([^}]*\)\s*\}\s*(?:くん|ちゃん|さん|君|様)/u;

/** Every line the pup speaks, with where it comes from. */
function pupLines(): { source: string; line: string }[] {
  const greeting = mugiGreeting
    .filter((card) => card.speaker === "pup")
    .map((card, i) => ({ source: `mugiGreeting pup line ${i}`, line: card.line }));
  const moveIn = ["ハナ", "雨子", ""].flatMap((name) => [
    { source: `moveInLine(${name || "no name"})`, line: moveInLine({ pup: name ? { name, reading: "はな" } : null }) },
  ]);
  // River fishing step 06: the pup's lines at the river (the spot line for each spot).
  const river = [
    { source: "riverCopy.choose", line: riverCopy.choose },
    ...spots.map((spot) => ({ source: `riverCopy.chosen(${spot})`, line: riverCopy.chosen(spot) })),
    { source: "riverCopy.noRod", line: riverCopy.noRod },
    { source: "riverCopy.noWorms", line: riverCopy.noWorms },
    // Step 07: the catch line (for a sample name) and the goodbye after 川に かえす.
    { source: "riverCopy.caught(ayu)", line: riverCopy.caught("ayu") },
    { source: "riverCopy.bye", line: riverCopy.bye },
    // Step 08: finding a creature, and greeting one already found.
    { source: "riverCopy.found(カメ)", line: riverCopy.found("カメ") },
    { source: "riverCopy.again(カメ)", line: riverCopy.again("カメ") },
  ];
  return [...greeting, ...moveIn, ...river];
}

describe("pup voice (gender-neutral)", () => {
  it("collects the pup's lines from their sources", () => {
    const lines = pupLines();
    expect(lines.length).toBeGreaterThanOrEqual(4);
    expect(lines.some((l) => visibleText(l.line).includes("修行です"))).toBe(true);
    expect(lines.some((l) => visibleText(l.line).includes("めざす"))).toBe(true);
  });

  it.each(pupLines().map((l) => [l.source, l.line] as const))("%s has no gendered pronoun or ending", (_source, line) => {
    expect(pupVoiceViolations(line)).toEqual([]);
  });

  it("never puts くん/ちゃん/さん after the pup's name in a template", () => {
    const sources = import.meta.glob<string>(["./**/*.ts", "!./**/*.test.ts"], { query: "?raw", import: "default", eager: true });
    const hits = Object.entries(sources).filter(([, text]) => honorific.test(text)).map(([file]) => file);
    expect(hits).toEqual([]);
  });

  describe("checker", () => {
    it("catches an honorific after the name template", () => {
      expect(honorific.test("`${pupName(p)}くん、おはよう`")).toBe(true);
      expect(honorific.test("`${pupNamePlain(p, \"子犬\")}ちゃんが 来た`")).toBe(true);
      expect(honorific.test("`${pupName(p)}、さんぽに 行こう`")).toBe(false);
      expect(honorific.test("`${pupName(p)}の 漢字手帳`")).toBe(false);
    });
    it.each(["ぼくは 修行です！", "わたしが 行く", "おれ、がんばる", "あたしの こいぬ", "僕", "うちの 犬", "ぼくたち", "ぼくら"])(
      "flags the pronoun in %s", (line) => expect(pupVoiceViolations(line)).not.toEqual([]));
    it.each(["行くわ。", "いいわよ！", "行くのよ", "行くぜ！", "行くぞ」", "いいだぜ", "がんばるわ"])(
      "flags the ending in %s", (line) => expect(pupVoiceViolations(line)).not.toEqual([]));
    it.each(["かわいい！", "わかった！", "ありがとう。", "おうちの 前", "修行です！", "ハナ、一級を めざす。", "木(ぼく)の 前", "あたたかい"])(
      "passes %s", (line) => expect(pupVoiceViolations(line.replace(/^木\(ぼく\)/, "<ruby>木<rt>ぼく</rt></ruby>"))).toEqual([]));
  });
});
