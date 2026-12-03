import { describe, expect, it } from "vitest";

// AC4 (player-onboarding step 02, contract C3): the game reads one save version, so no source module keeps a reader,
// type or helper for an older one. Tests are not scanned: they may name what they check is gone.
const sources = import.meta.glob<string>(["./**/*.ts", "!./**/*.test.ts"], { query: "?raw", import: "default", eager: true });

/** Words that only an old-version reader would use. */
const banned: readonly (string | RegExp)[] = [
  "upgradeTo", "Legacy", "migrateLearning", "cardFromReview", "readGarden", "backupUnreadableSave",
  // A `normalize(` helper (the removed save normalizer), but not the string method `.normalize("NFKC")`.
  /(?<![.\w])normalize\(/,
];

describe("no old-version save reader remains", () => {
  it("scans every source module", () => {
    expect(Object.keys(sources)).toContain("./progress.ts");
    expect(Object.keys(sources)).toContain("./minigames/shuji.ts");
  });

  it.each(banned.map((word) => [String(word), word] as const))("no source module contains %s", (_, word) => {
    const found = Object.entries(sources)
      .filter(([, text]) => (typeof word === "string" ? text.includes(word) : word.test(text)))
      .map(([file]) => file);
    expect(found).toEqual([]);
  });

  it("the normalize( pattern ignores the string method", () => {
    const pattern = banned.find((word): word is RegExp => word instanceof RegExp)!;
    expect(pattern.test('name.normalize("NFKC")')).toBe(false);
    expect(pattern.test("function normalize(p) {}")).toBe(true);
    expect(pattern.test("const q = normalize(p);")).toBe(true);
  });
});
