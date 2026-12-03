import type { Kanji10 } from "./curriculum";
import { maskTarget, plainText } from "./minigames/mask";

// Step 06 (PD25): while a `write` card's answer is hidden, its kanji appears nowhere on the page, including the
// persistent chrome outside the desk: the masthead, the place toolbar (「音 あり」 on the 音 card) and the 手帳
// (its quest rows). The mask is reversible: `apply(null)` puts back every node and attribute it changed that
// still holds what the mask wrote (the page may have rewritten it meanwhile).

/** The masked text or attribute value (plain kana for the target), or null when `value` does not hold the target. */
export function maskValue(value: string, target: Kanji10): string | null {
  return value.includes(target) ? plainText(maskTarget(value, target)) : null;
}

/** The value to put back, or null to leave the page's current value alone (it changed after the mask). */
export function restoreValue(current: string | null, masked: string, original: string): string | null {
  return current === masked ? original : null;
}

/**
 * Whether the mask may rewrite attribute `name` of `element`. A form control's `value` is what the player edits and
 * what a save stores (the rename field holds 雨子): the page text around it is masked, the field is not (step 06 review).
 */
export function maskableAttribute(element: Element, name: string): boolean {
  return !(name === "value" && /^(input|textarea|select|option)$/i.test(element.tagName));
}

export function createChromeMask(roots: () => readonly Element[]): (target: Kanji10 | null) => void {
  let undo: (() => void)[] = [];

  function restore(): void {
    for (const step of undo.reverse()) step();
    undo = [];
  }

  function mask(root: Element, target: Kanji10): void {
    // A ruby word whose base holds the target becomes its reading (お手本 → おてほん).
    for (const word of [...root.querySelectorAll("ruby")]) {
      const base = [...word.childNodes].filter((n) => n.nodeName !== "RT" && n.nodeName !== "RP").map((n) => n.textContent).join("");
      if (!base.includes(target)) continue;
      const reading = document.createTextNode([...word.querySelectorAll("rt")].map((rt) => rt.textContent).join(""));
      word.replaceWith(reading);
      undo.push(() => { if (reading.isConnected) reading.replaceWith(word); });
    }
    // Any bare target left in text becomes the kanji's reading.
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
      const text = node;
      const original = text.data;
      const masked = maskValue(original, target);
      if (masked === null) continue;
      text.data = masked;
      undo.push(() => {
        const back = text.isConnected ? restoreValue(text.data, masked, original) : null;
        if (back !== null) text.data = back;
      });
    }
    // Every attribute: labels, titles and data-* on any chrome.
    for (const element of [root, ...root.querySelectorAll("*")]) {
      for (const { name, value: original } of [...element.attributes]) {
        const masked = maskableAttribute(element, name) ? maskValue(original, target) : null;
        if (masked === null) continue;
        element.setAttribute(name, masked);
        undo.push(() => {
          const back = element.isConnected ? restoreValue(element.getAttribute(name), masked, original) : null;
          if (back !== null) element.setAttribute(name, back);
        });
      }
    }
  }

  return (target) => {
    restore();
    if (target) for (const root of roots()) mask(root, target);
  };
}
