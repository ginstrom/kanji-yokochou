import acorn from "./assets/sprites/acorn.png";
import { balanceHtml } from "./balance-view";
import { catalog, shops } from "./catalog";
import type { CatalogId, ShopId, ToyId } from "./catalog";
import type { Progress } from "./progress";
import { balance, buy, buyCheck, grabTaken, owns, pickGrab } from "./rewards";
import { bagCardHtml, bagRowHtml, toyCopy } from "./toy-view";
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

/**
 * What the sheet shows besides `Progress`: the item being confirmed, Mugi's line after a purchase, the 「−n」, and the
 * おたのしみ ぶくろ card (step 23b): asking, or showing the toy just picked.
 */
export interface ShopState { confirm: CatalogId | null; line: string | null; pop: number; grab: "ask" | { toy: ToyId } | null }

const fresh = (): ShopState => ({ confirm: null, line: null, pop: 0, grab: null });

/** つり具屋 (river fishing 05, design Appendix A). Ruby HTML. */
export const tackleCopy = {
  title: `つり${ruby("具屋", "ぐや")}`,
  back: `‹ ${ruby("川", "かわ")}へ`,
  greeting: `つり${ruby("具屋", "ぐや")}さん「いらっしゃい。ゆっくり ${ruby("見", "み")}て いってね。」`,
  rods: "さお",
  bait: "えさ",
  /** The line under a rod that comes with bait. */
  bonus: (count: number): string => `みみず ${count}ひき おまけつき`,
  full: "いっぱい",
  boughtRod: `つり${ruby("具屋", "ぐや")}さん「まいど！ ${ruby("川", "かわ")}で ためして ごらん。」`,
  boughtBait: `つり${ruby("具屋", "ぐや")}さん「たくさん つれると いいね。」`,
  /** `${rod}が 先だよ`, the reel rod's line until the bamboo rod is owned. */
  requires: (name: string): string => `${name}が ${ruby("先", "さき")}だよ`,
} as const;

/** One headed list of offers. `id` is the heading's element id. */
export interface ShopSection { id: string; heading: string; offers: readonly CatalogId[] }

/** What differs between the shops: the sheet is drawn and driven from this and `Progress` alone (design §5.6). */
export interface ShopConfig {
  /** Passed to `buy` and `buyCheck`. */
  id: ShopId;
  /** Ruby HTML. */
  title: string; back: string; greeting: string;
  sections: readonly ShopSection[];
  /** The keeper's thanks after a purchase. */
  boughtLine: (id: CatalogId) => string;
  /** The おたのしみ ぶくろ section and card (Mugi only). */
  grabBag: boolean;
  /** Rows added to a section after its offers (Mugi: the trowel's information row). */
  extraRows?: (p: Progress, sectionId: string) => string[];
}

const mugiOffers = (kind: "seed" | "tool" | "decoration"): CatalogId[] => shops.mugi.filter((id) => catalog[id].kind === kind);

/** Mugi's thanks after a purchase (design §4.5). */
const mugiBoughtLine = (id: CatalogId): string =>
  `むぎ「${catalog[id].kind === "decoration" ? shopCopy.boughtDecoration : shopCopy.boughtOther}」`;

export const mugiShop: ShopConfig = {
  id: "mugi",
  title: shopCopy.title,
  back: shopCopy.back,
  greeting: shopCopy.greeting,
  sections: [
    { id: "shop-seeds", heading: shopCopy.seeds, offers: mugiOffers("seed") },
    { id: "shop-tools", heading: shopCopy.tools, offers: mugiOffers("tool") },
    { id: "shop-decorations", heading: shopCopy.decorations, offers: mugiOffers("decoration") },
  ],
  boughtLine: mugiBoughtLine,
  grabBag: true,
  extraRows: (p, sectionId) => (sectionId === "shop-tools" ? [trowelRow(p)] : []),
};

export const tackleShop: ShopConfig = {
  id: "tackle",
  title: tackleCopy.title,
  back: tackleCopy.back,
  greeting: tackleCopy.greeting,
  sections: [
    { id: "tackle-rods", heading: tackleCopy.rods, offers: shops.tackle.filter((id) => catalog[id].kind === "tool") },
    { id: "tackle-bait", heading: tackleCopy.bait, offers: shops.tackle.filter((id) => catalog[id].kind === "bait") },
  ],
  boughtLine: (id) => (catalog[id].kind === "bait" ? tackleCopy.boughtBait : tackleCopy.boughtRod),
  grabBag: false,
};

/** Ruby HTML to the words an `aria-label` uses: bare kanji, no readings. */
const bare = (html: string): string => html.replace(/<rt[^>]*>.*?<\/rt>/g, "").replace(/<[^>]+>/g, "");

/** True when `buyCheck` says "ok" (on offer at `shop`, not held, prerequisite owned, bait cap not crossed, affordable): exactly the cases `buy` accepts. */
export function canBuy(p: Progress, id: CatalogId, shop: ShopId = "mugi"): boolean {
  return buyCheck(p, id, shop) === "ok";
}

/** The line under a name for what comes with the purchase (a rod's worms), or "". */
function bonusNote(id: CatalogId): string {
  const worms = catalog[id].bonus?.find((b) => b.id === "worms");
  return worms === undefined ? "" : `<span class="shop-note">${tackleCopy.bonus(worms.count)}</span>`;
}

function offerRow(p: Progress, id: CatalogId, shop: ShopId): string {
  const { art, name, price } = catalog[id];
  const n = price ?? 0;
  const check = buyCheck(p, id, shop);
  let button: string;
  let cls = "shop-row";
  if (check === "held") {
    button = `<button type="button" class="shop-buy" disabled aria-label="${bare(name)} ${bare(shopCopy.owned)}">${shopCopy.owned}</button>`;
  } else if (check === "requires") {
    const text = tackleCopy.requires(catalog[catalog[id].requires!].name);
    cls += " shop-locked";
    button = `<button type="button" class="shop-buy shop-needs" disabled aria-label="${bare(name)} ${bare(text)}">${text}</button>`;
  } else if (check === "full") {
    button = `<button type="button" class="shop-buy" disabled aria-label="${bare(name)} ${tackleCopy.full}">${tackleCopy.full}</button>`;
  } else if (check === "short" || check === "unavailable") {
    const short = shopCopy.short(n - balance(p));
    button = `<button type="button" class="shop-buy shop-short" disabled aria-label="${bare(name)} どんぐり ${short}">${short}</button>`;
  } else {
    button = `<button type="button" class="shop-buy" data-shop-buy="${id}" aria-label="${bare(name)}を 買う（どんぐり ${n}）">${shopCopy.buy}</button>`;
  }
  return `<li class="${cls}" data-item="${id}"><img class="shop-art" src="${art}" width="32" height="32" alt="">`
    + `<span class="shop-name">${name}${bonusNote(id)}</span>`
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

/**
 * The dialog's inner HTML on `day`. A confirm for an item that can no longer be bought is not drawn, nor the bag's ask
 * once today's pick is taken. The bag comes first (step 23b): it is free, once a day.
 */
export function shopHtml(p: Progress, state: ShopState, day: number, config: ShopConfig = mugiShop): string {
  const sections = config.sections.map((s) => section(s.id, s.heading, [...s.offers.map((id) => offerRow(p, id, config.id)), ...(config.extraRows?.(p, s.id) ?? [])]));
  const confirm = state.confirm !== null && canBuy(p, state.confirm, config.id) ? state.confirm : null;
  const grab = config.grabBag && !(state.grab === "ask" && grabTaken(p, day)) ? state.grab : null;
  const card = grab !== null ? bagCardHtml(grab) : confirm === null ? "" : `<div class="shop-confirm" role="alertdialog" aria-modal="true" aria-labelledby="shop-ask">
    <p id="shop-ask">${shopCopy.ask(catalog[confirm].name, catalog[confirm].price!)}</p>
    <div class="shop-confirm-buttons"><button type="button" class="shop-yes" data-shop-confirm="${confirm}">${shopCopy.buy}</button>`
    + `<button type="button" class="quiet-button shop-no" data-shop-cancel>${shopCopy.cancel}</button></div></div>`;
  return `<div class="shop-body"${card === "" ? "" : " inert"}>
    <header class="shop-header">
      <button type="button" class="quiet-button shop-back" data-shop-close>${config.back}</button>
      <h2 id="shop-title" tabindex="-1">${config.title}</h2>
      ${balanceHtml(balance(p), state.pop)}
    </header>
    <p class="shop-line" role="status">${state.line ?? config.greeting}</p>
    ${config.grabBag ? section("shop-grab", toyCopy.bagTitle, [bagRowHtml(grabTaken(p, day))]) : ""}
    ${sections.join("\n    ")}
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
  /** The game day (playtest offset included): the bag gives one pick per day. */
  day: () => number;
}

export interface ShopView {
  open(): void;
  /** Redraws an open sheet from `current()` (another tab's save was adopted). */
  refresh(): void;
  close(): void;
  isOpen(): boolean;
}

export function mountShop(dialog: HTMLDialogElement, deps: ShopDeps, config: ShopConfig = mugiShop): ShopView {
  let state: ShopState = fresh();
  /** Buy, confirm, やめる and the bag's buttons share one quiet period: the second tap of a double tap does nothing. */
  const guard = createTapGuard(() => performance.now());

  /**
   * Redraws the sheet. `focus` names the control to focus afterwards; when the redraw removed it (another tab's save
   * took the pick, or closed the card), the sheet's title takes focus, so it never falls to <body>.
   */
  function draw(focus: string | null): void {
    if (state.grab === "ask" && grabTaken(deps.current(), deps.day())) state.grab = null; // (never set for a shop without the bag)
    dialog.innerHTML = shopHtml(deps.current(), state, deps.day(), config);
    state.pop = 0;
    if (state.confirm !== null && !dialog.querySelector(".shop-confirm")) state.confirm = null;
    if (focus === null) return;
    const target = dialog.querySelector<HTMLElement>(focus) ?? dialog.querySelector<HTMLElement>("#shop-title");
    target?.focus({ preventScroll: true });
  }

  /** A selector for the control focused in the sheet (its id or first data attribute), to find it again after a redraw. */
  function focusedSelector(): string | null {
    const active = dialog.querySelector<HTMLElement>(":focus");
    if (!active) return null;
    const id = active.getAttribute("id");
    if (id) return `#${id}`;
    const name = active.getAttributeNames().find((n) => n.startsWith("data-"));
    if (!name) return null;
    const value = active.getAttribute(name) ?? "";
    return value === "" ? `[${name}]` : `[${name}="${value}"]`;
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
      state = fresh();
      if (!stillHere()) return;
      draw("#shop-title");
      deps.changed();
      return;
    }
    const progress = deps.current();
    const before = balance(progress);
    if (!buy(progress, id, config.id)) {
      draw("#shop-title");
      return;
    }
    const saved = deps.persist();
    const adopted = deps.current() !== progress;
    // An adopted save means the purchase did not land in this tab: no thanks, and the sheet shows the stored save.
    state = adopted || !saved ? fresh() : { ...fresh(), line: config.boughtLine(id), pop: balance(progress) - before };
    if (!stillHere()) return;
    draw("#shop-title");
    deps.changed(); // after the draw, so the chrome mask sees the sheet as drawn
  }

  /** The bag's button: catch up with storage first; a tab that missed another tab's pick shows 「また あした！」. */
  function openBag(): void {
    if (state.confirm !== null || state.grab !== null) return;
    if (deps.catchUp()) {
      state = fresh();
      if (!stillHere()) return;
      draw("#shop-title");
      deps.changed();
      return;
    }
    if (grabTaken(deps.current(), deps.day())) return;
    state = { ...fresh(), grab: "ask" };
    draw("[data-grab-cancel]");
  }

  /**
   * 手を 入れる: one pick through `pickGrab` (a grant, so once per day whatever the taps or tabs), after catching up with
   * storage. The toy shows only when this tab's save holds it; an adopted or failed save shows nothing won.
   */
  function pick(button: HTMLButtonElement): void {
    if (button.disabled || state.grab !== "ask") return;
    button.disabled = true;
    if (deps.catchUp()) {
      state = fresh();
      if (!stillHere()) return;
      draw("#shop-title");
      deps.changed();
      return;
    }
    const progress = deps.current();
    const toy = pickGrab(progress, deps.day());
    if (toy === null) {
      state = fresh();
      draw("#shop-title");
      return;
    }
    const saved = deps.persist();
    const adopted = deps.current() !== progress;
    state = adopted || !saved ? fresh() : { ...fresh(), grab: { toy } };
    if (!stillHere()) return;
    draw(state.grab === null ? "#shop-title" : "#grab-result");
    deps.changed();
  }

  function closeBag(): void {
    const asked = state.grab === "ask";
    state.grab = null;
    draw(asked ? "[data-grab-open]" : "#shop-title");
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
    const { shopBuy, shopConfirm, grabOpen, grabPick, grabDone } = button.dataset;
    const bag = grabOpen !== undefined || grabPick !== undefined || grabDone !== undefined || button.hasAttribute("data-grab-cancel");
    if (bag && !config.grabBag) return;
    if (shopBuy === undefined && shopConfirm === undefined && !bag && !button.hasAttribute("data-shop-cancel")) return;
    if (!guard.allow()) return;
    if (grabOpen !== undefined) openBag();
    else if (grabPick !== undefined) pick(button);
    else if (bag) { if (state.grab !== null) closeBag(); }
    else if (shopBuy !== undefined) {
      if (state.confirm !== null || !canBuy(deps.current(), shopBuy as CatalogId, config.id)) return;
      state = { ...fresh(), confirm: shopBuy as CatalogId };
      draw(".shop-no");
    } else if (shopConfirm !== undefined) confirm(button, shopConfirm as CatalogId);
    else cancel();
  });
  // Escape closes the confirm card first, then the sheet.
  dialog.addEventListener("cancel", (event) => {
    if (state.confirm === null && state.grab === null) return;
    event.preventDefault();
    if (state.grab !== null) closeBag();
    else cancel();
  });
  dialog.addEventListener("close", () => {
    state = fresh();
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
      state = fresh();
      draw(null);
      dialog.showModal();
      dialog.querySelector<HTMLElement>("#shop-title")!.focus({ preventScroll: true });
    },
    refresh() {
      if (!dialog.open || !stillHere()) return;
      state.line = null;
      // innerHTML replaces every control, so focus is put back: the same control if the redraw kept it, else the title.
      const card = state.confirm !== null || state.grab !== null;
      draw(focusedSelector() ?? (card ? ".shop-no" : "#shop-title"));
    },
    close() { if (dialog.open) dialog.close(); },
    isOpen: () => dialog.open,
  };
}
