import type { Kanji10 } from "./curriculum";
import { maskTarget, plainText } from "./minigames/mask";

// Step 06 (PD25): while a `write` card's answer is hidden, its kanji appears nowhere on the page, including the
// persistent chrome outside the desk (masthead, place toolbar), e.g. 「音 あり」 on the 音 card. The mask is
// reversible: `apply(null)` puts back every node and attribute it changed that is still on the page.

const labels = ["aria-label", "title", "alt"] as const;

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
      if (!node.data.includes(target)) continue;
      const text = node;
      const original = text.data;
      text.data = maskTarget(original, target);
      undo.push(() => { if (text.isConnected) text.data = original; });
    }
    for (const element of [root, ...root.querySelectorAll("*")]) {
      for (const name of labels) {
        const original = element.getAttribute(name);
        if (original === null || !original.includes(target)) continue;
        element.setAttribute(name, plainText(maskTarget(original, target)));
        undo.push(() => { if (element.isConnected) element.setAttribute(name, original); });
      }
    }
  }

  return (target) => {
    restore();
    if (target) for (const root of roots()) mask(root, target);
  };
}
