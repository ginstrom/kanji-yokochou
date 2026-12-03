import acorn from "./assets/sprites/acorn.png";

// The どんぐり balance (design §4.5): icon, 「どんぐり n」 and a 「+n」 pop when it rises. The pop is decorative and
// only animates under `prefers-reduced-motion: no-preference` (CSS); the number always updates. No Japanese here
// needs ruby: どんぐり is kana.

export const balanceLabel = (n: number): string => `どんぐり ${n}`;

/** The balance chip. `pop` is the change to show: 「+n」 for a rise, 「−n」 for a purchase (step 21), 0 for none. */
export function balanceHtml(n: number, pop = 0): string {
  return `<span class="balance" aria-label="${balanceLabel(n)}">`
    + `<img src="${acorn}" width="24" height="24" alt="" class="balance-icon">${balanceLabel(n)}`
    + (pop !== 0 ? `<span class="balance-pop" aria-hidden="true">${pop > 0 ? "+" : "−"}${Math.abs(pop)}</span>` : "")
    + `</span>`;
}

/** A view's memory of the balance it last drew, so it can pop the rise. The first draw never pops. */
export function balancePop(): { html(n: number): string } {
  let last: number | null = null;
  return {
    html(n) {
      const rise = last === null ? 0 : n - last;
      last = n;
      return balanceHtml(n, Math.max(rise, 0)); // only rises pop here; the shop shows its own 「−n」
    },
  };
}

/** 「+n」 beside a toast or line; a screen reader hears 「+nどんぐり」. */
export const gainHtml = (n: number): string => `<span class="toast-points">+${n}<span class="sr-only">どんぐり</span></span>`;
