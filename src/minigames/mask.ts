import { kanjiReading } from "../curriculum";
import type { Kanji10 } from "../curriculum";

// While a `write` card's answer is hidden, its kanji appears nowhere on the desk, not even inside another word
// (index "Copy", exception 2). Pure: no DOM.

const rubyWord = /<ruby>([^<]*)<rt[^>]*>([^<]*)<\/rt><\/ruby>/g;

/** Replaces every ruby word whose base contains `target` with its reading, then any bare `target` with its reading. */
export function maskTarget(html: string, target: Kanji10): string {
  return html
    .replace(rubyWord, (word, base: string, reading: string) => base.includes(target) ? reading : word)
    .replaceAll(target, kanjiReading(target));
}

const entities: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": "\"", "&#39;": "'" };

/** Ruby HTML as plain text for `aria-label`s: readings and tags dropped, so kanji stay bare (exception 4). */
export function plainText(html: string): string {
  return html
    .replace(/<rt[^>]*>[^<]*<\/rt>|<rp>[^<]*<\/rp>/g, "")
    .replace(/<[^>]*>/g, "")
    .replace(/&(amp|lt|gt|quot|#39);/g, (entity) => entities[entity]);
}
