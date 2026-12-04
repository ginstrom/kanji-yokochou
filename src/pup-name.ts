import { ruby } from "./scenes";

/** The pup's name. `reading` is hiragana and present only when `name` has a kanji. */
export interface PupName { name: string; reading: string | null }
export type NameError = "empty" | "long" | "chars" | "space" | "reading-needed" | "reading-chars" | "reading-long";
export type NameResult = { ok: true; value: PupName } | { ok: false; error: NameError };

export const maxNameLength = 8; // code points
export const maxReadingLength = 12; // code points
export const nameSuggestions = ["ハナ", "コロ", "タロウ"] as const;
export const fallbackName = "こいぬ"; // N1, N3 (and pupName's fallback)
export const fallbackStageName = "子犬"; // N2

const normalise = (raw: string) => raw.normalize("NFKC").trim();
const kanjiPattern = /\p{Script=Han}/u;
const allowedName = /^[\p{Script=Hiragana}\p{Script=Katakana}ー々\p{Script=Han}A-Za-z]+$/u;
const allowedReading = /^[\p{Script=Hiragana}ー]+$/u;
/** Prolonged-sound and iteration marks: allowed after a letter, but not a name on their own. */
const marksOnly = /^[ーヽヾゝゞ々〻]+$/u;

const toHiragana = (text: string) =>
  text.replace(/[ァ-ヶ]/g, (c) => String.fromCodePoint(c.codePointAt(0)! - 0x60));

export function hasKanji(rawName: string): boolean {
  return kanjiPattern.test(normalise(rawName));
}

export function validateName(rawName: string, rawReading: string): NameResult {
  const name = normalise(rawName);
  if (name === "") return { ok: false, error: "empty" };
  if (/\s/u.test(name)) return { ok: false, error: "space" };
  if (!allowedName.test(name) || marksOnly.test(name)) return { ok: false, error: "chars" };
  if ([...name].length > maxNameLength) return { ok: false, error: "long" };
  if (!kanjiPattern.test(name)) return { ok: true, value: { name, reading: null } };

  const reading = toHiragana(normalise(rawReading));
  if (reading === "") return { ok: false, error: "reading-needed" };
  if (!allowedReading.test(reading)) return { ok: false, error: "reading-chars" };
  if ([...reading].length > maxReadingLength) return { ok: false, error: "reading-long" };
  return { ok: true, value: { name, reading } };
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Visible HTML (escaped; ruby when there is a reading). Falls back to こいぬ. */
export function pupName(p: { pup: PupName | null }): string {
  if (!p.pup) return fallbackName;
  const name = escapeHtml(p.pup.name);
  return p.pup.reading ? ruby(name, escapeHtml(p.pup.reading)) : name;
}

/**
 * The bare, unescaped name for attributes. Callers must set it through the DOM
 * (`setAttribute`); one that builds attribute HTML by string must escape it first.
 */
export function pupNamePlain(p: { pup: PupName | null }, fallback: "こいぬ" | "子犬" = fallbackName): string {
  return p.pup ? p.pup.name : fallback;
}
