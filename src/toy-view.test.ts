import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { catalog, grabPrize, toyIds } from "./catalog";
import type { ToyId } from "./catalog";
import { newProgress } from "./progress";
import type { Progress } from "./progress";
import { grabTaken, pickGrab, toyCount } from "./rewards";
import { mountShop, shopHtml } from "./shop-view";
import type { ShopDeps, ShopState } from "./shop-view";
import { createToyPlayer, dateHtml, memoriesHtml, mountToyScene, sceneHtml, toyCopy, toyRowsHtml } from "./toy-view";
import type { ToySceneDeps } from "./toy-view";

// Step 23b: the bag in むぎの 納屋, the おもちゃ rows in 持ち物, the play scene and the 手帳 おもいで list.

const day = 20_426; // 2025-12-04
const plain = (html: string): string => html.replace(/<rt[^>]*>.*?<\/rt>/g, "").replace(/<\/?(ruby|rt)[^>]*>/g, "")
  .replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const noBareKanji = (html: string): void => {
  const text = html.replace(/<ruby>.*?<\/ruby>/g, "").replace(/aria-label="[^"]*"/g, "").replace(/<[^>]+>/g, "");
  expect(text).not.toMatch(/[一-鿿]/);
};
const gachaWords = /レア|SSR|ＳＳＲ|当たり|あたり|はずれ|ハズレ|おしい|もう一回|もういっかい|残り|のこり|ガチャ/;
const idle: ShopState = { confirm: null, line: null, pop: 0, grab: null };
const shopSave = (): Progress => {
  const p = newProgress(day, 7);
  p.garden = { ...p.garden, opening: "delivered" };
  p.place = "garden";
  p.mapOpen = false;
  return p;
};

describe("おたのしみ ぶくろ in the shop", () => {
  it("is a section above the seeds with a free pick button, in ruby, and no rarity or pressure words", () => {
    const html = shopHtml(shopSave(), idle, day);
    const text = plain(html);
    expect(text.indexOf("おたのしみ 袋")).toBeGreaterThan(0);
    expect(text.indexOf("おたのしみ 袋")).toBeLessThan(text.indexOf(" 種 "));
    expect(html).toContain("data-grab-open");
    expect(html).toContain('aria-label="おたのしみ 袋を 開ける"');   // bare kanji, no ruby in the attribute
    expect(text).toContain(plain(toyCopy.bagNote));
    expect(text).not.toMatch(gachaWords);
    noBareKanji(html);
  });

  it("shows 「また あした！」 and no button once today's pick is taken; the next day it is back", () => {
    const p = shopSave();
    pickGrab(p, day);
    const html = shopHtml(p, idle, day);
    expect(plain(html)).toContain("また 明日！");
    expect(html).not.toContain("data-grab-open");
    expect(shopHtml(p, idle, day + 1)).toContain("data-grab-open");
  });

  it("the ask card says 「なにが 出るかな？」 with 手を 入れる left of やめる, and the list inert", () => {
    const html = shopHtml(shopSave(), { ...idle, grab: "ask" }, day);
    const card = html.split('class="shop-confirm grab-card"')[1] ?? "";
    expect(plain(card)).toMatch(/なにが 出るかな？ 手を 入れる やめる/);
    expect(card.indexOf("data-grab-pick")).toBeLessThan(card.indexOf("data-grab-cancel"));
    expect(html).toContain('class="shop-body" inert');
    expect(plain(card)).not.toMatch(gachaWords);
  });

  it("the result card names the toy, says where to play it, and its only button sits where やめる was, never where 手を 入れる was", () => {
    const html = shopHtml(shopSave(), { ...idle, grab: { toy: "sparkler" } }, day);
    const card = html.split('class="shop-confirm grab-card"')[1] ?? "";
    expect(plain(card)).toContain("線香花火が 出たよ！");
    expect(plain(card)).toContain("持ち物で 遊べるよ。");
    expect(card).not.toContain("data-grab-pick");
    expect(card).not.toContain("data-toy-play");
    // The buttons row keeps two cells: the left one (where 手を 入れる was) is empty.
    expect(card).toMatch(/<span class="grab-gap" aria-hidden="true"><\/span><button[^>]*data-grab-done/);
    expect(card).toContain(catalog.sparkler.art);
  });

  it("drops the ask card when the pick was taken meanwhile (another tab)", () => {
    const p = shopSave();
    pickGrab(p, day);
    expect(shopHtml(p, { ...idle, grab: "ask" }, day)).not.toContain("grab-card");
  });
});

/** Whether `html` holds an element `selector` (#id, .class, [data-x] or [data-x="v"]) would match. */
function holds(html: string, selector: string): boolean {
  const attr = /^\[([a-z-]+)(?:="([^"]*)")?\]$/.exec(selector);
  if (attr) return attr[2] === undefined ? new RegExp(`\\s${attr[1]}[\\s=>]`).test(html) : html.includes(`${attr[1]}="${attr[2]}"`);
  if (selector.startsWith("#")) return html.includes(`id="${selector.slice(1)}"`);
  if (selector.startsWith(".")) return new RegExp(`class="[^"]*\\b${selector.slice(1)}\\b`).test(html);
  return true;
}

function fakeDialog() {
  const listeners: Record<string, ((event: unknown) => void)[]> = {};
  const focused: string[] = [];
  /** The focused control inside the sheet, by its attributes (null: none). */
  let active: Record<string, string> | null = null;
  const dialog = {
    focusOn(attributes: Record<string, string> | null) { active = attributes; },
    open: false,
    innerHTML: "",
    dataset: {} as Record<string, string>,
    addEventListener(type: string, fn: (event: unknown) => void) { (listeners[type] ??= []).push(fn); },
    showModal() { dialog.open = true; },
    close() {
      if (!dialog.open) return;
      dialog.open = false;
      for (const fn of listeners.close ?? []) fn({});
    },
    contains: () => true,
    querySelector(selector: string) {
      if (selector === ".shop-confirm") return dialog.innerHTML.includes('class="shop-confirm') ? {} : null;
      if (selector === ":focus") {
        const a = active;
        return a ? { getAttributeNames: () => Object.keys(a), getAttribute: (n: string) => a[n] ?? null } : null;
      }
      if (dialog.innerHTML === "" || !holds(dialog.innerHTML, selector)) return null;
      return { focus: () => focused.push(selector), setAttribute() {}, textContent: "" };
    },
    tap(data: Record<string, string>, attribute?: string) {
      const button = { dataset: data, disabled: false, hasAttribute: (name: string) => name === attribute };
      for (const fn of listeners.click ?? []) fn({ target: { closest: () => button } });
      return button;
    },
    escape() {
      const event = { defaultPrevented: false, preventDefault() { event.defaultPrevented = true; } };
      for (const fn of listeners.cancel ?? []) fn(event);
      if (!event.defaultPrevented) dialog.close();
    },
  };
  return { dialog, focused };
}

describe("mountShop: the bag (step 23b)", () => {
  let clock = 0;
  beforeEach(() => {
    clock = 0;
    vi.spyOn(performance, "now").mockImplementation(() => (clock += 1000));
    vi.useFakeTimers({ toFake: ["setTimeout"] });
  });
  afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

  function setup(other: Progress | null = null) {
    let progress = shopSave();
    const { dialog, focused } = fakeDialog();
    const calls = { changed: 0, persist: 0, catchUp: 0 };
    let onPersist: (() => void) | null = null;
    let saved = true;
    const deps: ShopDeps = {
      current: () => progress,
      catchUp: () => {
        calls.catchUp++;
        if (!other) return false;
        progress = other;
        other = null;
        return true;
      },
      persist: () => { calls.persist++; onPersist?.(); return saved; },
      changed: () => { calls.changed++; },
      available: () => progress.place === "garden" && !progress.mapOpen,
      opener: () => ({ focus: vi.fn() }) as unknown as HTMLElement,
      day: () => day,
    };
    const view = mountShop(dialog as unknown as HTMLDialogElement, deps);
    view.open();
    return {
      view, dialog, focused, calls, get: () => progress,
      setOther: (o: Progress) => { other = o; }, onPersist: (fn: () => void) => { onPersist = fn; },
      adopt: (o: Progress) => { progress = o; },
      failSave: () => { saved = false; },
    };
  }

  it("bag → ask → pick gives today's toy once, saves once, and shows it", () => {
    const t = setup();
    t.dialog.tap({ grabOpen: "" });
    expect(t.dialog.innerHTML).toContain("なにが");
    t.dialog.tap({ grabPick: "" });
    const toy = grabPrize(day, 7);
    expect(toyCount(t.get(), toy)).toBe(1);
    expect(t.calls.persist).toBe(1);
    expect(plain(t.dialog.innerHTML)).toContain(`${plain(catalog[toy].name)}が 出たよ！`);
    expect(t.focused.at(-1)).toBe("#grab-result");
  });

  it("checks storage before the bag opens and again before the pick", () => {
    const t = setup();
    const before = t.calls.catchUp;
    t.dialog.tap({ grabOpen: "" });
    t.dialog.tap({ grabPick: "" });
    expect(t.calls.catchUp - before).toBe(2);
  });

  it("a double tap on the pick grants once: the button disables itself and the guard drops the repeat", () => {
    const t = setup();
    t.dialog.tap({ grabOpen: "" });
    const first = t.dialog.tap({ grabPick: "" });
    expect(first.disabled).toBe(true);
    clock -= 999; // 1 ms after the pick
    t.dialog.tap({ grabPick: "" });
    clock -= 999;
    t.dialog.tap({ grabDone: "" }); // within 400 ms of the pick: ignored
    expect(t.calls.persist).toBe(1);
    expect(toyIds.reduce((n, id) => n + toyCount(t.get(), id), 0)).toBe(1);
    expect(t.dialog.innerHTML).toContain("data-grab-done");
  });

  it("a stale tab whose stored save already holds today's pick adopts it and picks nothing", () => {
    const t = setup();
    const other = structuredClone(t.get());
    pickGrab(other, day);
    t.setOther(other);
    t.dialog.tap({ grabOpen: "" }); // catch-up adopts at the bag
    expect(t.dialog.innerHTML).not.toContain("grab-card");
    expect(plain(t.dialog.innerHTML)).toContain("また 明日！");
    expect(t.calls.persist).toBe(0);
  });

  it("a stale tab adopted at the pick shows no prize and grants nothing", () => {
    const t = setup();
    t.dialog.tap({ grabOpen: "" });
    const other = structuredClone(t.get());
    pickGrab(other, day);
    t.setOther(other);
    t.dialog.tap({ grabPick: "" });
    expect(t.calls.persist).toBe(0);
    expect(plain(t.dialog.innerHTML)).not.toContain("出たよ");
    expect(plain(t.dialog.innerHTML)).toContain("また 明日！");
  });

  it("when the pick's save adopts another tab's save, or fails, no prize is claimed", () => {
    for (const mode of ["adopt", "fail"] as const) {
      const t = setup();
      t.dialog.tap({ grabOpen: "" });
      if (mode === "fail") t.failSave();
      else {
        const other = structuredClone(t.get());
        other.wallet.earned = 99;
        t.onPersist(() => { t.adopt(other); });
      }
      t.dialog.tap({ grabPick: "" });
      expect(plain(t.dialog.innerHTML), mode).not.toContain("出たよ");
    }
  });

  it("closes, empty, when the adopted save is elsewhere (a write card at the desk)", () => {
    const t = setup();
    t.dialog.tap({ grabOpen: "" });
    const desk = structuredClone(t.get());
    desk.place = "brush";
    t.setOther(desk);
    t.dialog.tap({ grabPick: "" });
    expect(t.dialog.open).toBe(false);
    expect(t.dialog.innerHTML).toBe("");
  });

  describe("another tab's save is adopted while the sheet is open (refresh): focus stays in the sheet", () => {
    const pickedElsewhere = (t: ReturnType<typeof setup>): void => {
      const other = structuredClone(t.get());
      pickGrab(other, day);
      t.adopt(other);
    };

    it("the ask card is open and the other tab took today's pick: focus goes to the sheet's title", () => {
      const t = setup();
      t.dialog.tap({ grabOpen: "" });
      t.dialog.focusOn({ "data-grab-pick": "" });
      pickedElsewhere(t);
      const n = t.focused.length;
      t.view.refresh();
      expect(t.dialog.innerHTML).not.toContain("grab-card");
      expect(t.focused.slice(n)).toEqual(["#shop-title"]);
    });

    it("the ask card is open and the other tab only earned: focus stays on the same button", () => {
      const t = setup();
      t.dialog.tap({ grabOpen: "" });
      t.dialog.focusOn({ "data-grab-pick": "" });
      const other = structuredClone(t.get());
      other.wallet.earned += 5;
      t.adopt(other);
      const n = t.focused.length;
      t.view.refresh();
      expect(t.dialog.innerHTML).toContain("grab-card");
      expect(t.focused.slice(n)).toEqual(["[data-grab-pick]"]);
    });

    it("focus on あける and the other tab took today's pick: focus goes to the sheet's title", () => {
      const t = setup();
      t.dialog.focusOn({ "data-grab-open": "", type: "button" });
      pickedElsewhere(t);
      const n = t.focused.length;
      t.view.refresh();
      expect(t.dialog.innerHTML).not.toContain("data-grab-open");
      expect(t.focused.slice(n)).toEqual(["#shop-title"]);
    });

    it("focus on a 買う button: the redrawn sheet focuses the same 買う button", () => {
      const t = setup();
      t.dialog.focusOn({ "data-shop-buy": "flower", type: "button" });
      const other = structuredClone(t.get());
      other.wallet.earned += 50; // enough どんぐり that 花 has its 買う button
      t.adopt(other);
      const n = t.focused.length;
      t.view.refresh();
      expect(t.focused.slice(n)).toEqual(['[data-shop-buy="flower"]']);
    });

    it("nothing in the sheet focused: the redrawn sheet focuses its title", () => {
      const t = setup();
      t.dialog.focusOn(null);
      const n = t.focused.length;
      t.view.refresh();
      expect(t.focused.slice(n)).toEqual(["#shop-title"]);
    });
  });

  it("やめる and Escape close the card first, then the sheet", () => {
    const t = setup();
    t.dialog.tap({ grabOpen: "" });
    t.dialog.tap({}, "data-grab-cancel");
    expect(t.dialog.innerHTML).not.toContain("grab-card");
    expect(t.focused.at(-1)).toBe("[data-grab-open]");
    t.dialog.tap({ grabOpen: "" });
    t.dialog.escape();
    expect(t.dialog.open).toBe(true);
    expect(t.dialog.innerHTML).not.toContain("grab-card");
    t.dialog.escape();
    expect(t.dialog.open).toBe(false);
  });
});

describe("おもちゃ in 持ち物", () => {
  const holding = (toys: Partial<Record<ToyId, number>>) => {
    const p = newProgress(day, 7);
    p.inventory.toys = toys;
    return p;
  };

  it("lists held toys in catalog order with ×n and an あそぶ button named for the toy", () => {
    const html = toyRowsHtml(holding({ balloon: 2, sparkler: 1, bubbles: 0 }), true);
    expect(plain(html)).toMatch(/線香花火 ×1 遊ぶ .*紙ふうせん ×2 遊ぶ/);
    expect(html).not.toContain("シャボン");
    expect(html).toContain('data-toy-play="sparkler"');
    expect(html).toContain('aria-label="線香花火で 遊ぶ"');
    noBareKanji(html);
  });

  it("away from the garden says where to play instead of offering the button", () => {
    const html = toyRowsHtml(holding({ pinwheel: 1 }), false);
    expect(html).not.toContain("data-toy-play");
    expect(plain(html)).toContain("畑で 遊べるよ");
  });

  it("says 「まだ ないよ。」 with no toys", () => {
    expect(plain(toyRowsHtml(holding({}), true))).toBe("まだ ないよ。");
  });
});

describe("おもいで in 手帳", () => {
  it("writes dates with the counting reading over 「{n}日」 and ついたち for the 1st", () => {
    expect(plain(dateHtml(day))).toBe("12月4日");
    expect(dateHtml(day)).toContain("<ruby>4日<rt aria-hidden=\"true\">よっか</rt></ruby>");
    expect(dateHtml(day)).toContain("<ruby>月<rt aria-hidden=\"true\">がつ</rt></ruby>");
    expect(dateHtml(day - 3)).toContain("<ruby>1日<rt aria-hidden=\"true\">ついたち</rt></ruby>");
    expect(dateHtml(day + 7)).toContain(`11${"<ruby>日<rt aria-hidden=\"true\">にち</rt></ruby>"}`);
    expect(dateHtml(day + 16)).toContain("<ruby>20日<rt aria-hidden=\"true\">はつか</rt></ruby>");
  });

  it("lists memories newest first, one line each, 「12月4日　線香花火を した」", () => {
    const p = newProgress(day, 7);
    p.memories = [{ toy: "sparkler", day }, { toy: "bubbles", day: day + 1 }, { toy: "pinwheel", day: day + 1 }, { toy: "balloon", day: day + 2 }];
    const html = memoriesHtml(p);
    const lines = [...html.matchAll(/<li[^>]*>(.*?)<\/li>/g)].map((m) => plain(m[1]));
    expect(lines).toEqual([
      "12月6日 紙ふうせんで 遊んだ", "12月5日 かざぐるまを 回した", "12月5日 シャボン玉を とばした", "12月4日 線香花火を した",
    ]);
    expect(html.match(/　/g)).toHaveLength(4); // a full-width space after each date
    noBareKanji(html);
  });

  it("is empty with no memories", () => {
    expect(memoriesHtml(newProgress(day, 7))).toBe("");
  });
});

describe("the play scene", () => {
  it("each toy has its own stage, a screen-reader description and an end line, in ruby", () => {
    for (const toy of toyIds) {
      const html = sceneHtml(toy, false);
      expect(html).toContain(`data-toy="${toy}"`);
      expect(html).toContain('class="toy-stage"');
      expect(html).toContain('aria-hidden="true"');
      expect(html).toContain('id="toy-scene-text"');
      expect(plain(html)).toContain(plain(toyCopy.scene[toy]));
      expect(html).toContain("data-toy-skip");
      noBareKanji(html);
    }
    expect(plain(toyCopy.ended("sparkler"))).toBe("線香花火の 思い出が 手帳に 残ったよ。");
  });

  function sceneSetup(reduced = false, soundOn = true) {
    const { dialog, focused } = fakeDialog();
    const sounds: ToyId[] = [];
    const deps: ToySceneDeps = {
      reducedMotion: () => reduced,
      sound: (toy) => { if (soundOn) sounds.push(toy); },
      returnTo: () => ({ focus: vi.fn() }) as unknown as HTMLElement,
    };
    const scene = mountToyScene(dialog as unknown as HTMLDialogElement, deps);
    return { dialog, focused, scene, sounds };
  }

  let clock = 0;
  beforeEach(() => {
    clock = 0;
    vi.spyOn(performance, "now").mockImplementation(() => (clock += 1000));
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });
  afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

  it("plays for 4 seconds, then shows the end line and 閉じる", () => {
    const t = sceneSetup();
    t.scene.play("bubbles");
    expect(t.dialog.open).toBe(true);
    expect(t.dialog.innerHTML).toContain('data-phase="play"');
    expect(t.sounds).toEqual(["bubbles"]);
    vi.advanceTimersByTime(3_999);
    expect(t.dialog.innerHTML).toContain('data-phase="play"');
    vi.advanceTimersByTime(1);
    expect(t.dialog.innerHTML).toContain('data-phase="end"');
    expect(plain(t.dialog.innerHTML)).toContain("シャボン玉の 思い出が 手帳に 残ったよ。");
    expect(plain(t.dialog.innerHTML)).toContain("閉じる");
  });

  it("a tap skips to the end; the tap that opened it (within 400 ms) does not", () => {
    const t = sceneSetup();
    clock -= 1000;
    t.scene.play("pinwheel");
    clock -= 999; // 1 ms after the play tap
    t.dialog.tap({ toySkip: "" });
    expect(t.dialog.innerHTML).toContain('data-phase="play"');
    t.dialog.tap({ toySkip: "" });
    expect(t.dialog.innerHTML).toContain('data-phase="end"');
    t.dialog.tap({ toySkip: "" });
    expect(t.dialog.open).toBe(false);
  });

  it("with reduced motion shows the still frame and the end line at once", () => {
    const t = sceneSetup(true);
    t.scene.play("sparkler");
    expect(t.dialog.innerHTML).toContain('data-phase="end"');
    expect(t.dialog.innerHTML).toContain("data-still");
    expect(plain(t.dialog.innerHTML)).toContain(plain(toyCopy.scene.sparkler));
  });

  it("asks for the sound through deps only (the page plays it when sound is on)", () => {
    const t = sceneSetup(false, false);
    t.scene.play("balloon");
    expect(t.sounds).toEqual([]);
  });

  it("close() empties it and stops the timer", () => {
    const t = sceneSetup();
    t.scene.play("balloon");
    t.scene.close();
    expect(t.dialog.open).toBe(false);
    expect(t.dialog.innerHTML).toBe("");
    vi.advanceTimersByTime(5_000);
    expect(t.dialog.innerHTML).toBe("");
  });
});

describe("copy", () => {
  it("never mentions rarity, chance or a countdown", () => {
    const all = JSON.stringify(toyCopy) + toyIds.map((t) => toyCopy.scene[t] + toyCopy.got(t) + toyCopy.ended(t)).join("");
    expect(plain(all)).not.toMatch(gachaWords);
  });

  it("grabTaken and the bag agree", () => {
    const p = shopSave();
    expect(grabTaken(p, day)).toBe(false);
    expect(shopHtml(p, idle, day)).toContain("data-grab-open");
  });
});

describe("あそぶ (createToyPlayer)", () => {
  let clock = 0;
  beforeEach(() => {
    clock = 0;
    vi.spyOn(performance, "now").mockImplementation(() => (clock += 1000));
  });
  afterEach(() => { vi.restoreAllMocks(); });

  function setup(toys: Partial<Record<ToyId, number>> = { sparkler: 1 }) {
    let progress = shopSave();
    progress.inventory.toys = { ...toys };
    let other: Progress | null = null;
    let onPersist: (() => void) | null = null;
    let saved = true;
    const played: ToyId[] = [];
    const calls = { persist: 0, changed: 0, catchUp: 0 };
    const play = createToyPlayer({
      current: () => progress,
      catchUp: () => {
        calls.catchUp++;
        if (!other) return false;
        progress = other;
        other = null;
        return true;
      },
      persist: () => { calls.persist++; onPersist?.(); return saved; },
      day: () => day,
      available: () => progress.place === "garden" && !progress.mapOpen,
      changed: () => { calls.changed++; },
      scene: { play: (toy) => { played.push(toy); } },
    });
    return {
      play, played, calls, get: () => progress, setOther: (o: Progress) => { other = o; },
      adoptOnSave: (o: Progress) => { onPersist = () => { progress = o; }; }, failSave: () => { saved = false; },
    };
  }

  it("checks storage, plays the toy in one save, then shows its scene", () => {
    const t = setup();
    expect(t.play("sparkler")).toBe(true);
    expect(t.calls).toMatchObject({ catchUp: 1, persist: 1 });
    expect(toyCount(t.get(), "sparkler")).toBe(0);
    expect(t.get().memories).toEqual([{ toy: "sparkler", day }]);
    expect(t.played).toEqual(["sparkler"]);
  });

  it("a double tap plays once", () => {
    const t = setup({ sparkler: 2 });
    clock -= 1000;
    t.play("sparkler");
    clock -= 999;
    expect(t.play("sparkler")).toBe(false);
    expect(toyCount(t.get(), "sparkler")).toBe(1);
    expect(t.played).toHaveLength(1);
  });

  it("a toy another tab played is adopted, not played again", () => {
    const t = setup();
    const other = structuredClone(t.get());
    other.inventory.toys = { sparkler: 0 };
    other.memories = [{ toy: "sparkler", day }];
    t.setOther(other);
    expect(t.play("sparkler")).toBe(false);
    expect(t.calls.persist).toBe(0);
    expect(t.calls.changed).toBe(1);
    expect(t.played).toEqual([]);
    expect(t.play("sparkler")).toBe(false); // the adopted save has none left
    expect(t.get().memories).toHaveLength(1);
  });

  it("no scene when the save adopts another tab's save or fails", () => {
    for (const mode of ["adopt", "fail"] as const) {
      const t = setup();
      if (mode === "fail") t.failSave();
      else t.adoptOnSave(structuredClone(t.get()));
      expect(t.play("sparkler"), mode).toBe(false);
      expect(t.played, mode).toEqual([]);
    }
  });

  it("plays nothing away from the garden or with none held", () => {
    const t = setup({});
    expect(t.play("balloon")).toBe(false);
    const away = setup();
    away.get().place = "brush";
    expect(away.play("sparkler")).toBe(false);
    expect(away.calls.persist).toBe(0);
  });
});
