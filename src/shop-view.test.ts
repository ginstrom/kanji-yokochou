import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { balanceHtml } from "./balance-view";
import { newProgress } from "./progress";
import type { Progress } from "./progress";
import { baitCount, balance as balanceOf, buy, pickGrab } from "./rewards";
import { shops } from "./catalog";
import { canBuy, mountShop, mugiShop, shopCopy, shopHtml, tackleShop } from "./shop-view";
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
    const html = shopHtml(p, { confirm: null, line: mugiShop.boughtLine("scarecrow"), pop: -60, grab: null }, 10);
    expect(plain(html)).toContain("むぎ「まいど！ 畑に 飾ってみてね。」");
    expect(plain(html)).not.toContain("何か いる？");
    expect(html).toContain('<span class="balance-pop" aria-hidden="true">−60</span>');
    expect(plain(mugiShop.boughtLine("flower"))).toBe("むぎ「大事に 使ってね。」");
    expect(plain(mugiShop.boughtLine("sprinkler"))).toBe("むぎ「大事に 使ってね。」");
  });

  it("names no write-card target outside ruby, so the chrome mask can hide it", () => {
    // The mask turns ruby whose base holds the target into its reading; every kanji here is inside ruby.
    noBareKanji(shopHtml(rich(500), { confirm: "red-flower", line: mugiShop.boughtLine("flower"), pop: -10, grab: null }, 10));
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

describe("characterization: the shed's HTML is fixed (river fishing 05)", () => {
  // Rendered before the ShopConfig refactor and stored beside the test; the refactor must not move a byte.
  const states: [string, Progress, ShopState][] = [
    ["fresh save with some どんぐり", rich(60), idle],
    ["sprinkler and trowel owned", (() => { const p = rich(500); buy(p, "sprinkler"); p.inventory.tools.push("trowel"); return p; })(), idle],
    ["confirm card open", rich(60), { ...idle, confirm: "scarecrow" }],
    ["bag ask card", rich(60), { ...idle, grab: "ask" }],
    ["bag result card", rich(60), { ...idle, grab: { toy: "balloon" } }],
    ["bought line with a pop", rich(60), { confirm: null, line: mugiShop.boughtLine("flower"), pop: -10, grab: null }],
    ["today's pick taken", (() => { const p = rich(60); pickGrab(p, 10); return p; })(), idle],
  ];
  for (const [name, p, state] of states) {
    it(name, () => {
      expect(shopHtml(p, state, 10)).toMatchSnapshot();
      expect(shopHtml(p, state, 10, mugiShop)).toBe(shopHtml(p, state, 10));
    });
  }
});

describe("つり具屋 sheet (river fishing 05)", () => {
  const html = (p: Progress, state: ShopState = idle): string => shopHtml(p, state, 10, tackleShop);
  const ids = (h: string): string[] => [...h.matchAll(/data-item="([a-z-]+)"/g)].map((m) => m[1]!);

  it("has the title, back, greeting, balance and the sections さお then えさ, with ruby on every kanji", () => {
    const h = html(rich(40));
    const text = plain(h);
    expect(h).toContain('id="shop-title"');
    expect(plain(h.split('id="shop-title"')[1]!.split("</h2>")[0]!)).toContain("つり具屋");
    expect(text).toContain("‹ 川へ");
    expect(text).toContain("つり具屋さん「いらっしゃい。ゆっくり 見て いってね。」");
    expect(h).toContain(balanceHtml(40));
    expect(h).toContain('id="tackle-rods"');
    expect(h).toContain('id="tackle-bait"');
    expect(h.indexOf('id="tackle-rods"')).toBeLessThan(h.indexOf('id="tackle-bait"'));
    expect(text.indexOf(" さお ")).toBeLessThan(text.indexOf(" えさ "));
    expect(ids(h)).toEqual(["rod-bamboo", "rod-reel", "worms"]);
    expect(h).not.toContain("shop-grab");
    expect(h).not.toContain('data-item="trowel"');
    noBareKanji(h);
    for (const rt of h.matchAll(/<rt[^>]*>/g)) expect(rt[0]).toContain('aria-hidden="true"');
  });

  it("40 どんぐり, nothing owned: rod buyable with the bonus line, reel waits for the rod, worms buyable", () => {
    const h = html(rich(40));
    const rod = row(h, "rod-bamboo");
    expect(plain(rod)).toContain("竹の つりざお");
    expect(plain(rod)).toContain("みみず 3ひき おまけつき");
    expect(rod).toContain('data-shop-buy="rod-bamboo"');
    expect(rod).not.toContain("disabled");
    const reel = row(h, "rod-reel");
    expect(reel).toContain("disabled");
    expect(reel).not.toContain("data-shop-buy");
    expect(plain(reel)).toMatch(/竹の つりざおが 先だよ$/);
    expect(reel).toContain('aria-label="リールの つりざお 竹の つりざおが 先だよ"');
    const worms = row(h, "worms");
    expect(plain(worms)).toContain("みみず（5ひき）");
    expect(worms).toContain('data-shop-buy="worms"');
    expect(plain(row(h, "worms"))).not.toContain("おまけつき");
  });

  it("39 どんぐり: the rod shows あと 1", () => {
    const rod = row(html(rich(39)), "rod-bamboo");
    expect(rod).toContain("disabled");
    expect(plain(rod)).toMatch(/あと 1$/);
  });

  it("AC2: buying the rod with exactly 40 leaves 0, gives the rod and 3 worms; the reel then shows あと 150", () => {
    const p = rich(40);
    expect(buy(p, "rod-bamboo", "tackle")).toBe(true);
    const h = html(p);
    expect(h).toContain(balanceHtml(0));
    expect(plain(row(h, "rod-bamboo"))).toMatch(/持っている$/);
    expect(row(h, "rod-bamboo")).toContain("disabled");
    expect(baitCount(p)).toBe(3);
    expect(plain(row(h, "rod-reel"))).toMatch(/あと 150$/);
  });

  it("worms read いっぱい from 16 up and the count never passes 20", () => {
    const p = rich(500);
    const states: [number, boolean][] = [];
    while (baitCount(p) < 20 && buy(p, "worms", "tackle")) states.push([baitCount(p), true]);
    expect(baitCount(p)).toBe(20);
    expect(buy(p, "worms", "tackle")).toBe(false);
    for (const n of [0, 15]) {
      const q = rich(500);
      q.inventory.bait = { worms: n };
      expect(row(html(q), "worms")).toContain("data-shop-buy");
    }
    for (const n of [16, 18, 20]) {
      const q = rich(500);
      q.inventory.bait = { worms: n };
      const w = row(html(q), "worms");
      expect(w).toContain("disabled");
      expect(w).not.toContain("data-shop-buy");
      expect(plain(w)).toMatch(/いっぱい$/);
      expect(w).toContain('aria-label="みみず（5ひき） いっぱい"');
    }
  });

  it("the bought rod and worm lines differ; the confirm card asks for the item", () => {
    expect(plain(tackleShop.boughtLine("rod-bamboo"))).toBe("つり具屋さん「まいど！ 川で ためして ごらん。」");
    expect(plain(tackleShop.boughtLine("rod-reel"))).toBe("つり具屋さん「まいど！ 川で ためして ごらん。」");
    expect(plain(tackleShop.boughtLine("worms"))).toBe("つり具屋さん「たくさん つれると いいね。」");
    const h = html(rich(40), { ...idle, confirm: "worms" });
    expect(plain(h.split('class="shop-confirm"')[1]!)).toContain("みみず（5ひき）を どんぐり 5で 買う？");
    noBareKanji(h);
  });

  it("drops a confirm card for worms once the count reaches 16, and for a rod already held", () => {
    const p = rich(40);
    p.inventory.bait = { worms: 16 };
    expect(html(p, { ...idle, confirm: "worms" })).not.toContain("shop-confirm");
    const q = rich(40);
    buy(q, "rod-bamboo", "tackle");
    expect(html(q, { ...idle, confirm: "rod-bamboo" })).not.toContain("shop-confirm");
  });

  it("canBuy defaults to the shed: worms are not on its shelves", () => {
    const p = rich(40);
    expect(canBuy(p, "worms")).toBe(false);
    expect(canBuy(p, "worms", "tackle")).toBe(true);
    expect(canBuy(p, "rod-reel", "tackle")).toBe(false);
    expect(canBuy(p, "flower")).toBe(true);
  });
});

describe("mountShop with the tackle config (river fishing 05)", () => {
  let clock = 0;
  beforeEach(() => {
    clock = 0;
    vi.spyOn(performance, "now").mockImplementation(() => (clock += 1000));
    vi.useFakeTimers({ toFake: ["setTimeout"] });
  });
  afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

  function setup(start: Progress = rich(60)) {
    let progress = start;
    let other: Progress | null = null;
    const { dialog } = fakeDialog();
    const order: string[] = [];
    let onPersist: (() => void) | null = null;
    const deps: ShopDeps = {
      current: () => progress,
      catchUp: () => { order.push("catchUp"); if (!other) return false; progress = other; other = null; return true; },
      persist: () => { order.push("persist"); onPersist?.(); return true; },
      changed: () => {},
      available: () => true,
      day: () => 10,
      opener: () => null,
    };
    const view = mountShop(dialog as unknown as HTMLDialogElement, deps, tackleShop);
    return { view, dialog, order, get: () => progress, set: (p: Progress) => { progress = p; }, setOther: (o: Progress) => { other = o; }, persistAdopts: (p: Progress) => { onPersist = () => { progress = p; }; } };
  }

  it("opens the tackle sheet, asks, catches up before buying, then the worm line replaces the greeting", () => {
    const t = setup();
    t.view.open();
    expect(t.dialog.innerHTML).toContain("tackle-rods");
    t.order.length = 0;
    t.dialog.tap({ shopBuy: "worms" });
    expect(plain(t.dialog.innerHTML)).toContain("みみず（5ひき）を どんぐり 5で 買う？");
    t.dialog.tap({ shopConfirm: "worms" });
    expect(t.order).toEqual(["catchUp", "persist"]);
    expect(balanceOf(t.get())).toBe(55);
    expect(baitCount(t.get())).toBe(5);
    const text = plain(t.dialog.innerHTML);
    expect(text).toContain("つり具屋さん「たくさん つれると いいね。」");
    expect(text).not.toContain("いらっしゃい");
    expect(t.dialog.innerHTML).toContain("−5");
  });

  it("the rod line follows a rod; the rod and its 3 worms land together", () => {
    const t = setup(rich(40));
    t.view.open();
    t.dialog.tap({ shopBuy: "rod-bamboo" });
    t.dialog.tap({ shopConfirm: "rod-bamboo" });
    expect(plain(t.dialog.innerHTML)).toContain("つり具屋さん「まいど！ 川で ためして ごらん。」");
    expect(baitCount(t.get())).toBe(3);
    expect(balanceOf(t.get())).toBe(0);
  });

  it("a stale tab that adopts a save already holding the rod buys nothing and shows the adopted save", () => {
    const t = setup(rich(40));
    t.view.open();
    t.dialog.tap({ shopBuy: "rod-bamboo" });
    const other = rich(40);
    buy(other, "rod-bamboo", "tackle");
    t.setOther(other);
    t.dialog.tap({ shopConfirm: "rod-bamboo" });
    expect(t.order).not.toContain("persist");
    expect(t.get()).toBe(other);
    expect(t.dialog.innerHTML).toContain("持っている");
    expect(t.dialog.innerHTML).not.toContain("まいど");
    expect(t.dialog.open).toBe(true);
  });

  it("when persist adopts a newer save there is no thanks line", () => {
    const t = setup();
    t.view.open();
    t.dialog.tap({ shopBuy: "worms" });
    t.persistAdopts(rich(90));
    t.dialog.tap({ shopConfirm: "worms" });
    expect(t.dialog.innerHTML).not.toContain("たくさん つれると");
  });

  it("two taps on 買う or on the confirm within 400 ms act once", () => {
    const t = setup();
    t.view.open();
    clock = 0;
    vi.spyOn(performance, "now").mockImplementation(() => clock);
    clock = 1000;
    t.dialog.tap({ shopBuy: "worms" });
    clock = 1100;
    t.dialog.tap({ shopBuy: "worms" });
    clock = 2000;
    t.dialog.tap({ shopConfirm: "worms" });
    clock = 2100;
    t.dialog.tap({ shopConfirm: "worms" });
    expect(baitCount(t.get())).toBe(5);
    expect(balanceOf(t.get())).toBe(55);
  });

  it("a confirm card for worms is dropped when another tab's save brings the count to 16", () => {
    const t = setup();
    t.view.open();
    t.dialog.tap({ shopBuy: "worms" });
    expect(t.dialog.innerHTML).toContain("shop-confirm");
    const other = rich(60);
    other.inventory.bait = { worms: 16 };
    t.set(other);
    t.view.refresh();
    expect(t.dialog.innerHTML).not.toContain("shop-confirm");
    expect(plain(t.dialog.innerHTML)).toContain("いっぱい");
  });

  it("has no bag: the bag's buttons do nothing", () => {
    const t = setup();
    t.view.open();
    t.dialog.tap({ grabOpen: "" });
    expect(t.dialog.innerHTML).not.toContain("grab");
  });
});
