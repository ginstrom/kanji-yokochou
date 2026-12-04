import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { balanceHtml } from "./balance-view";
import { newProgress } from "./progress";
import type { Progress } from "./progress";
import { buy } from "./rewards";
import { shops } from "./catalog";
import { boughtLine, mountShop, shopCopy, shopHtml } from "./shop-view";
import type { ShopDeps } from "./shop-view";
import type { ShopState } from "./shop-view";

/** Visible text, with a space where elements meet (ruby bases stay joined to their word). */
const plain = (html: string): string => html.replace(/<rt[^>]*>.*?<\/rt>/g, "").replace(/<\/?(ruby|rt)[^>]*>/g, "")
  .replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const noBareKanji = (html: string): void => {
  const text = html.replace(/<ruby>.*?<\/ruby>/g, "").replace(/aria-label="[^"]*"/g, "").replace(/<[^>]+>/g, "");
  expect(text).not.toMatch(/[一-鿿]/);
};
const rich = (earned: number, spent = 0): Progress => {
  const p = newProgress(10);
  p.wallet.earned = earned;
  p.wallet.spent = spent;
  return p;
};
const idle: ShopState = { confirm: null, line: null, pop: 0, grab: null };
/** The row for `id`, from its opening tag to the end of the item. */
const row = (html: string, id: string): string => `<li ${html.split(`data-item="${id}"`)[1]?.split("</li>")[0] ?? ""}`;

describe("むぎの 納屋 sheet (step 21)", () => {
  it("has the header, Mugi's greeting and the three sections in order, with ruby on every kanji", () => {
    const html = shopHtml(rich(60), idle, 10);
    const text = plain(html);
    expect(text).toContain("‹ 畑へ");
    expect(text).toContain("むぎの 納屋");
    expect(html).toContain(balanceHtml(60));
    expect(text).toContain("むぎ「何か いる？ ゆっくり 見てね。」");
    const [seeds, tools, decorations] = ["種", "道具", "飾り"].map((h) => text.indexOf(` ${h} `));
    expect(seeds).toBeGreaterThan(0);
    expect(tools).toBeGreaterThan(seeds);
    expect(decorations).toBeGreaterThan(tools);
    expect(html).toContain('id="shop-title"');
    expect(html).toContain("data-shop-close");
    noBareKanji(html);
  });

  it("lists the offers in shops.mugi order, then the trowel; never the hanamaru lantern", () => {
    const html = shopHtml(rich(0), idle, 10);
    const order = [...html.matchAll(/data-item="([a-z-]+)"/g)].map((m) => m[1]);
    expect(order).toEqual([...shops.mugi.slice(0, 6), "trowel", ...shops.mugi.slice(6)]);
    expect(html).not.toContain("lantern-hanamaru");
    expect(plain(html)).not.toContain("花丸");
  });

  it("shows each price in どんぐり and a 44 px buy button named for the item", () => {
    const html = shopHtml(rich(60), idle, 10);
    const scarecrow = row(html, "scarecrow");
    expect(plain(scarecrow)).toContain("かかし");
    expect(scarecrow).toContain('class="shop-price"');
    expect(plain(scarecrow)).toMatch(/60 買う$/);
    expect(scarecrow).toContain('data-shop-buy="scarecrow"');
    expect(scarecrow).toContain('aria-label="かかしを 買う（どんぐり 60）"');
    expect(scarecrow).not.toContain("disabled");
  });

  it("disables what the player cannot afford with 「あと {n}」, never a scolding line", () => {
    const html = shopHtml(rich(45), idle, 10);
    const sprinkler = row(html, "sprinkler");
    expect(sprinkler).toContain("disabled");
    expect(plain(sprinkler)).toMatch(/あと 75$/);
    expect(sprinkler).toContain('aria-label="スプリンクラー どんぐり あと 75"');
    expect(row(html, "flower")).not.toContain("disabled");
    expect(plain(html)).not.toMatch(/たりない|だめ|ダメ|まちがい/);
  });

  it("shows 「持っている」 on an owned tool or decoration, disabled; seeds stay buyable", () => {
    const p = rich(200);
    buy(p, "scarecrow");
    buy(p, "flower");
    const html = shopHtml(p, idle, 10);
    const scarecrow = row(html, "scarecrow");
    expect(scarecrow).toContain("disabled");
    expect(plain(scarecrow)).toMatch(/持っている$/);
    expect(row(html, "flower")).not.toContain("disabled");
  });

  it("the trowel row is information only: the harvest hint, then 「持っている」", () => {
    const p = rich(500);
    expect(row(shopHtml(p, idle, 10), "trowel")).not.toContain("<button");
    expect(plain(row(shopHtml(p, idle, 10), "trowel"))).toBe("こて 初めて 収穫 すると もらえるよ");
    p.inventory.tools.push("trowel");
    expect(plain(row(shopHtml(p, idle, 10), "trowel"))).toBe("こて 持っている");
  });

  it("the confirm card asks 「{item}を どんぐり {n}で 買う？」, with 買う left of やめる and the list inert", () => {
    const html = shopHtml(rich(60), { ...idle, confirm: "scarecrow" }, 10);
    const card = html.split('class="shop-confirm"')[1] ?? "";
    expect(plain(card)).toContain("かかしを どんぐり 60で 買う？");
    expect(card.indexOf("data-shop-confirm")).toBeGreaterThan(0);
    expect(card.indexOf("data-shop-confirm")).toBeLessThan(card.indexOf("data-shop-cancel"));
    expect(plain(card)).toMatch(/買う やめる$/);
    expect(html).toMatch(/class="shop-body"[^>]*inert/);
    expect(html).toContain('role="alertdialog"');
    noBareKanji(html);
  });

  it("drops the card for an item that can no longer be bought (owned, or the balance fell in another tab)", () => {
    const p = rich(60);
    buy(p, "scarecrow");
    expect(shopHtml(p, { ...idle, confirm: "scarecrow" }, 10)).not.toContain("shop-confirm");
    expect(shopHtml(rich(10), { ...idle, confirm: "lantern" }, 10)).not.toContain("shop-confirm");
    expect(shopHtml(rich(10), { ...idle, confirm: "lantern" }, 10)).not.toMatch(/class="shop-body"[^>]*inert/);
  });

  it("Mugi thanks the player in place of her greeting, and the balance can show 「−n」", () => {
    const p = rich(60);
    buy(p, "scarecrow");
    const html = shopHtml(p, { confirm: null, line: boughtLine("scarecrow"), pop: -60, grab: null }, 10);
    expect(plain(html)).toContain("むぎ「まいど！ 畑に 飾ってみてね。」");
    expect(plain(html)).not.toContain("何か いる？");
    expect(html).toContain('<span class="balance-pop" aria-hidden="true">−60</span>');
    expect(plain(boughtLine("flower"))).toBe("むぎ「大事に 使ってね。」");
    expect(plain(boughtLine("sprinkler"))).toBe("むぎ「大事に 使ってね。」");
  });

  it("names no write-card target outside ruby, so the chrome mask can hide it", () => {
    // The mask turns ruby whose base holds the target into its reading; every kanji here is inside ruby.
    noBareKanji(shopHtml(rich(500), { confirm: "red-flower", line: boughtLine("flower"), pop: -10, grab: null }, 10));
  });

  it("holds the appendix copy", () => {
    expect(plain(shopCopy.title)).toBe("むぎの 納屋");
    expect(plain(shopCopy.back)).toBe("‹ 畑へ");
    expect(plain(shopCopy.pickerLine)).toBe("むぎの 納屋でも 買えるよ。");
    expect(plain(shopCopy.trowelHint)).toBe("初めて 収穫 すると もらえるよ");
    expect(plain(shopCopy.owned)).toBe("持っている");
    expect(plain(shopCopy.short(3))).toBe("あと 3");
  });
});

/** A stand-in for the `<dialog>` (tests run without a DOM): enough for `mountShop`'s open, draw, clicks and close. */
function fakeDialog() {
  const listeners: Record<string, ((event: unknown) => void)[]> = {};
  const focused: string[] = [];
  const dialog = {
    open: false,
    innerHTML: "",
    addEventListener(type: string, fn: (event: unknown) => void) { (listeners[type] ??= []).push(fn); },
    showModal() { dialog.open = true; },
    close() {
      if (!dialog.open) return;
      dialog.open = false;
      for (const fn of listeners.close ?? []) fn({});
    },
    contains: () => true,
    querySelector(selector: string) {
      if (selector === ".shop-confirm") return dialog.innerHTML.includes('class="shop-confirm"') ? {} : null;
      if (selector === ":focus") return null; // nothing in the sheet is focused in these tests
      return dialog.innerHTML === "" ? null : { focus: () => focused.push(selector) };
    },
    /** Dispatches a click on a button with these data attributes. */
    tap(data: Record<string, string>, attribute?: string) {
      const button = { dataset: data, disabled: false, hasAttribute: (name: string) => name === attribute };
      for (const fn of listeners.click ?? []) fn({ target: { closest: () => button } });
    },
  };
  return { dialog, focused };
}

describe("mountShop leaves with the garden (step 21 review B1)", () => {
  let clock = 0;
  beforeEach(() => {
    clock = 0;
    vi.spyOn(performance, "now").mockImplementation(() => (clock += 1000)); // every tap is past the 400 ms guard
    vi.useFakeTimers({ toFake: ["setTimeout"] }); // performance.now stays the spy above
  });
  afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

  /** A tab in the garden with 60 どんぐり. `other` is what another tab saved: catching up adopts it when set. */
  function setup(other: Progress | null = null) {
    let progress = rich(60);
    progress.garden = { ...progress.garden, opening: "delivered" };
    progress.place = "garden";
    progress.mapOpen = false;
    const { dialog, focused } = fakeDialog();
    const fallback = { focus: vi.fn() };
    const shopButton = { focus: vi.fn() };
    const calls = { changed: 0, persist: 0 };
    let onPersist: (() => void) | null = null;
    const deps: ShopDeps = {
      current: () => progress,
      catchUp: () => {
        if (!other) return false;
        progress = other;
        other = null;
        return true;
      },
      persist: () => { calls.persist++; onPersist?.(); return true; },
      changed: () => { calls.changed++; },
      available: () => progress.place === "garden" && !progress.mapOpen && progress.garden.opening === "delivered",
      day: () => 10,
      opener: () => (progress.place === "garden" ? shopButton as unknown as HTMLElement : fallback as unknown as HTMLElement),
    };
    const view = mountShop(dialog as unknown as HTMLDialogElement, deps);
    return { view, dialog, focused, fallback, shopButton, calls, setOther: (o: Progress) => { other = o; }, set: (p: Progress) => { progress = p; },
      persistAdopts: (p: Progress) => { onPersist = () => { progress = p; }; } };
  }
  /** Another tab's save: on a 花 write card at the desk (or elsewhere), and ahead. */
  const elsewhere = (place: Progress["place"]): Progress => {
    const p = rich(80);
    p.garden = { ...p.garden, opening: "delivered" };
    p.place = place;
    p.mapOpen = false;
    return p;
  };

  it("does not open when catching up moved this tab out of the garden; focus goes to the page", () => {
    const t = setup(elsewhere("park"));
    t.view.open();
    expect(t.dialog.open).toBe(false);
    expect(t.dialog.innerHTML).toBe("");
    expect(t.fallback.focus).toHaveBeenCalled();
  });

  it("closes and empties itself when confirm's catch-up adopts a save at the desk: no 花 left in the page", () => {
    const t = setup();
    t.view.open();
    t.dialog.tap({ shopBuy: "scarecrow" });
    expect(t.dialog.innerHTML).toContain("shop-confirm");
    t.setOther(elsewhere("brush"));
    t.dialog.tap({ shopConfirm: "scarecrow" });
    expect(t.dialog.open).toBe(false);
    expect(t.dialog.innerHTML).toBe("");
    expect(t.calls.persist).toBe(0);
    vi.runAllTimers();
    expect(t.fallback.focus).toHaveBeenCalled();
  });

  it("stays open and redraws, then re-masks, when the adopted save is still in the garden", () => {
    const t = setup();
    t.view.open();
    t.dialog.tap({ shopBuy: "scarecrow" });
    const other = elsewhere("garden");
    other.inventory.decorations.push("scarecrow");
    t.setOther(other);
    t.dialog.tap({ shopConfirm: "scarecrow" });
    expect(t.dialog.open).toBe(true);
    expect(t.dialog.innerHTML).toContain("持っている");
    expect(t.dialog.innerHTML).not.toContain("まいど");
    expect(t.calls.changed).toBe(1);
    expect(t.calls.persist).toBe(0);
  });

  it("closes when the save it adopts while saving the purchase is elsewhere", () => {
    const t = setup();
    t.view.open();
    t.dialog.tap({ shopBuy: "lantern" });
    t.persistAdopts(elsewhere("brush"));
    t.dialog.tap({ shopConfirm: "lantern" }); // buys, then persist adopts another tab's newer save at the desk
    expect(t.calls.persist).toBe(1);
    expect(t.dialog.open).toBe(false);
    expect(t.dialog.innerHTML).toBe("");
  });

  it("refresh closes the sheet when a storage event moved this tab away, and redraws it otherwise", () => {
    const t = setup();
    t.view.open();
    t.view.refresh();
    expect(t.dialog.open).toBe(true);
    t.set(elsewhere("paint"));
    t.view.refresh();
    expect(t.dialog.open).toBe(false);
  });
});
