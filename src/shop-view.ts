import acorn from "./assets/sprites/acorn.png";
import { balanceHtml } from "./balance-view";
import { catalog } from "./catalog";
import type { CatalogId, DecorationId, ToolId } from "./catalog";
import type { Progress } from "./progress";
import { balance, buy, owns, shopOffers } from "./rewards";
import { ruby } from "./scenes";
import { createTapGuard } from "./tap-guard";

// むぎの 納屋 (step 21, design §4.5): a full-screen sheet over the garden. Every purchase goes through `buy` after a
// confirm card, and only after this tab has caught up with storage, so a double tap, a reload or a stale second tab
// can never buy twice or overspend. The sheet is drawn from `Progress` alone; its own state is in memory.

/** Design §A.4 (provisional). Ruby HTML. */
export const shopCopy = {
  title: `むぎの ${ruby("納屋", "なや")}`,
  back: `‹ ${ruby("畑", "はたけ")}へ`,
  greeting: `むぎ「${ruby("何", "なに")}か いる？ ゆっくり ${ruby("見", "み")}てね。」`,
  seeds: ruby("種", "たね"),
  tools: ruby("道具", "どうぐ"),
  decorations: `${ruby("飾", "かざ")}り`,
  buy: `${ruby("買", "か")}う`,
  ask: (name: string, n: number): string => `${name}を どんぐり ${n}で ${ruby("買", "か")}う？`,
  cancel: "やめる",
  owned: `${ruby("持", "も")}っている`,
  short: (n: number): string => `あと ${n}`,
  boughtDecoration: `まいど！ ${ruby("畑", "はたけ")}に ${ruby("飾", "かざ")}ってみてね。`,
  boughtOther: `${ruby("大事", "だいじ")}に ${ruby("使", "つか")}ってね。`,
  trowelHint: `${ruby("初", "はじ")}めて ${ruby("収穫", "しゅうかく")} すると もらえるよ`,
  /** The seed picker's empty state adds this line once the shop is open (design §4.4). */
  pickerLine: `むぎの ${ruby("納屋", "なや")}でも ${ruby("買", "か")}えるよ。`,
} as const;

/** What the sheet shows besides `Progress`: the item being confirmed, Mugi's line after a purchase, and the 「−n」. */
export interface ShopState { confirm: CatalogId | null; line: string | null; pop: number }

/** Mugi's thanks after a purchase (design §4.5). */
export const boughtLine = (id: CatalogId): string =>
  `むぎ「${catalog[id].kind === "decoration" ? shopCopy.boughtDecoration : shopCopy.boughtOther}」`;

/** Ruby HTML to the words an `aria-label` uses: bare kanji, no readings. */
const bare = (html: string): string => html.replace(/<rt>.*?<\/rt>/g, "").replace(/<[^>]+>/g, "");

const held = (p: Progress, id: CatalogId): boolean => catalog[id].kind !== "seed" && owns(p, id as ToolId | DecorationId);

/** True when `id` is on offer, not held (unless it stacks) and affordable: exactly the cases `buy` accepts. */
export function canBuy(p: Progress, id: CatalogId): boolean {
  const price = catalog[id].price;
  return shopOffers.includes(id) && price !== null && !held(p, id) && balance(p) >= price;
}

function offerRow(p: Progress, id: CatalogId): string {
  const { art, name, price } = catalog[id];
  const n = price ?? 0;
  let button: string;
  if (held(p, id)) {
    button = `<button type="button" class="shop-buy" disabled aria-label="${bare(name)} ${bare(shopCopy.owned)}">${shopCopy.owned}</button>`;
  } else if (balance(p) < n) {
    const short = shopCopy.short(n - balance(p));
    button = `<button type="button" class="shop-buy shop-short" disabled aria-label="${bare(name)} どんぐり ${short}">${short}</button>`;
  } else {
    button = `<button type="button" class="shop-buy" data-shop-buy="${id}" aria-label="${bare(name)}を 買う（どんぐり ${n}）">${shopCopy.buy}</button>`;
  }
  return `<li class="shop-row" data-item="${id}"><img class="shop-art" src="${art}" width="32" height="32" alt="">`
    + `<span class="shop-name">${name}</span>`
    + `<span class="shop-price"><img src="${acorn}" width="16" height="16" alt="どんぐり">${n}</span>${button}</li>`;
}

/** The こて: never sold (D5), shown so the player knows how to get it. */
function trowelRow(p: Progress): string {
  const { art, name } = catalog.trowel;
  return `<li class="shop-row shop-info" data-item="trowel"><img class="shop-art" src="${art}" width="32" height="32" alt="">`
    + `<span class="shop-name">${name}</span>`
    + `<span class="shop-note">${owns(p, "trowel") ? shopCopy.owned : shopCopy.trowelHint}</span></li>`;
}

function section(id: string, heading: string, rows: string[]): string {
  return `<section aria-labelledby="${id}"><h3 id="${id}">${heading}</h3><ul class="shop-list">${rows.join("")}</ul></section>`;
}

/** The dialog's inner HTML. A confirm for an item that can no longer be bought is not drawn. */
export function shopHtml(p: Progress, state: ShopState): string {
  const kind = (k: "seed" | "tool" | "decoration") => shopOffers.filter((id) => catalog[id].kind === k).map((id) => offerRow(p, id));
  const confirm = state.confirm !== null && canBuy(p, state.confirm) ? state.confirm : null;
  const card = confirm === null ? "" : `<div class="shop-confirm" role="alertdialog" aria-modal="true" aria-labelledby="shop-ask">
    <p id="shop-ask">${shopCopy.ask(catalog[confirm].name, catalog[confirm].price!)}</p>
    <div class="shop-confirm-buttons"><button type="button" class="shop-yes" data-shop-confirm="${confirm}">${shopCopy.buy}</button>`
    + `<button type="button" class="quiet-button shop-no" data-shop-cancel>${shopCopy.cancel}</button></div></div>`;
  return `<div class="shop-body"${confirm === null ? "" : " inert"}>
    <header class="shop-header">
      <button type="button" class="quiet-button shop-back" data-shop-close>${shopCopy.back}</button>
      <h2 id="shop-title" tabindex="-1">${shopCopy.title}</h2>
      ${balanceHtml(balance(p), state.pop)}
    </header>
    <p class="shop-line" role="status">${state.line ?? shopCopy.greeting}</p>
    ${section("shop-seeds", shopCopy.seeds, kind("seed"))}
    ${section("shop-tools", shopCopy.tools, [...kind("tool"), trowelRow(p)])}
    ${section("shop-decorations", shopCopy.decorations, kind("decoration"))}
  </div>${card}`;
}

export interface ShopDeps {
  current: () => Progress;
  /** Re-reads storage and adopts a save this tab is behind (re-rendering the page). True when it adopted one. */
  catchUp: () => boolean;
  /** One `saveUnlessBehind` write; it may adopt a newer stored save instead (then `current()` is a new object). */
  persist: () => boolean;
  /** After a purchase: redraw the page under the sheet (the garden's balance, the picker) and re-apply the chrome mask. */
  changed: () => void;
  /** Where focus goes when the sheet closes: the 「むぎの 納屋」 button, or the page's heading once this tab left the garden. */
  opener: () => HTMLElement | null;
  /** True while the sheet may be shown (`shopAvailable`). After adopting another tab's save elsewhere it closes. */
  available: () => boolean;
}

export interface ShopView {
  open(): void;
  /** Redraws an open sheet from `current()` (another tab's save was adopted). */
  refresh(): void;
  close(): void;
  isOpen(): boolean;
}

export function mountShop(dialog: HTMLDialogElement, deps: ShopDeps): ShopView {
  let state: ShopState = { confirm: null, line: null, pop: 0 };
  /** Buy, confirm and やめる share one quiet period: the second tap of a double tap does nothing. */
  const guard = createTapGuard(() => performance.now());

  function draw(focus: string | null): void {
    dialog.innerHTML = shopHtml(deps.current(), state);
    state.pop = 0;
    if (state.confirm !== null && !dialog.querySelector(".shop-confirm")) state.confirm = null;
    if (focus) dialog.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true });
  }

  function cancel(): void {
    const id = state.confirm;
    state.confirm = null;
    draw(id === null ? "#shop-title" : `[data-shop-buy="${id}"]`);
  }

  function confirm(button: HTMLButtonElement, id: CatalogId): void {
    if (button.disabled || state.confirm !== id) return;
    button.disabled = true; // synchronously: a repeat activation finds it disabled before anything else runs
    state.confirm = null;
    if (deps.catchUp()) {
      // Another tab saved first: this tab now shows that save and buys nothing. If that save is somewhere else (a write
      // card, the park), the sheet closes: drawn over a masked page it would show a hidden answer (review B1).
      state = { confirm: null, line: null, pop: 0 };
      if (!stillHere()) return;
      draw("#shop-title");
      deps.changed();
      return;
    }
    const progress = deps.current();
    const before = balance(progress);
    if (!buy(progress, id)) {
      draw("#shop-title");
      return;
    }
    const saved = deps.persist();
    const adopted = deps.current() !== progress;
    // An adopted save means the purchase did not land in this tab: no thanks, and the sheet shows the stored save.
    state = adopted || !saved ? { confirm: null, line: null, pop: 0 } : { confirm: null, line: boughtLine(id), pop: balance(progress) - before };
    if (!stillHere()) return;
    draw("#shop-title");
    deps.changed(); // after the draw, so the chrome mask sees the sheet as drawn
  }

  /** Closes the sheet unless it may stay (`available`); true when it stays. */
  function stillHere(): boolean {
    if (deps.available()) return true;
    if (dialog.open) dialog.close();
    return false;
  }

  dialog.addEventListener("click", (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>("button");
    if (!button || !dialog.contains(button)) return;
    if (button.hasAttribute("data-shop-close")) {
      dialog.close();
      return;
    }
    const { shopBuy, shopConfirm } = button.dataset;
    if (shopBuy === undefined && shopConfirm === undefined && !button.hasAttribute("data-shop-cancel")) return;
    if (!guard.allow()) return;
    if (shopBuy !== undefined) {
      if (state.confirm !== null || !canBuy(deps.current(), shopBuy as CatalogId)) return;
      state = { confirm: shopBuy as CatalogId, line: null, pop: 0 };
      draw(".shop-no");
    } else if (shopConfirm !== undefined) confirm(button, shopConfirm as CatalogId);
    else cancel();
  });
  // Escape closes the confirm card first, then the sheet.
  dialog.addEventListener("cancel", (event) => {
    if (state.confirm === null) return;
    event.preventDefault();
    cancel();
  });
  dialog.addEventListener("close", () => {
    state = { confirm: null, line: null, pop: 0 };
    dialog.innerHTML = ""; // nothing stays in the page while closed (the write-card mask, step 06)
    setTimeout(() => deps.opener()?.focus({ preventScroll: true }));
  });

  return {
    open() {
      if (dialog.open) return;
      deps.catchUp(); // a tab that missed another tab's save shows the stored balance and items
      if (!deps.available()) {
        // That save is somewhere else: the page now shows it, so the sheet stays shut and focus goes to the page.
        deps.opener()?.focus({ preventScroll: true });
        return;
      }
      state = { confirm: null, line: null, pop: 0 };
      draw(null);
      dialog.showModal();
      dialog.querySelector<HTMLElement>("#shop-title")!.focus({ preventScroll: true });
    },
    refresh() {
      if (!dialog.open || !stillHere()) return;
      state.line = null;
      draw(state.confirm === null ? null : ".shop-no");
    },
    close() { if (dialog.open) dialog.close(); },
    isOpen: () => dialog.open,
  };
}
