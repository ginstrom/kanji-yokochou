import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { grantSpec } from "./catalog";
import { grantCardHtml } from "./grant-view";
import { baitCount, buy, takeBait } from "./rewards";
import { cast, chooseSpot, creatureIds, creatures, creaturesToday, fish, fishIds, sizeStamps, sizeWords, spotNames, spots } from "./river";
import type { CreatureId } from "./river";
import type { CastResult, Spot } from "./river";
import { newProgress, readSave, saveUnlessBehind, storedAhead, writeProgress } from "./progress";
import type { Progress } from "./progress";
import { createCaster, creaturesHtml, mountRiver, reelMs, riverControlsHtml, riverCopy, riverSceneHtml } from "./river-view";
import type { Caster, RiverClock, RiverDeps } from "./river-view";
import { memoryStorage } from "./test-support/memory-storage";
import { currentSaves, fixtureDay } from "./test-support/fixtures/saves";

/** Visible text: readings and tags removed. */
const plain = (html: string): string => html.replace(/<rt[^>]*>.*?<\/rt>/g, "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
const bare = (html: string): string => plain(html);
const attr = (html: string, selector: RegExp): string | undefined => selector.exec(html)?.[1];

/** A save at the open river: the shed is open and 40 どんぐり are in the wallet. */
function river(): Progress {
  const p = currentSaves.garden("sprout");
  p.wallet.earned = 40;
  p.place = "river";
  return p;
}
const withRod = (p: Progress): Progress => { expect(buy(p, "rod-bamboo", "tackle")).toBe(true); return p; };
const noWorms = (p: Progress): Progress => { while (takeBait(p)); return p; };

describe("river scene", () => {
  it("draws three sign buttons in spot order with the spot names as live text", () => {
    const html = riverSceneHtml(river(), false);
    const signs = [...html.matchAll(/<button[^>]*data-river-spot="(\w+)"[^>]*>([\s\S]*?)<\/button>/g)];
    expect(signs.map((m) => m[1])).toEqual([...spots]);
    spots.forEach((spot, i) => expect(plain(signs[i][2])).toBe(plain(spotNames[spot])));
    expect(html.match(/<button[^>]*type="button"/g)!.length).toBeGreaterThanOrEqual(4);
  });

  it("marks only the chosen sign pressed and puts the pup at it", () => {
    const p = withRod(river());
    expect(riverSceneHtml(p, false)).not.toContain('aria-pressed="true"');
    expect(riverSceneHtml(p, false)).toMatch(/class="river-pup"[^>]*data-spot="none"|data-spot="none"[^>]*class="river-pup"|river-pup[^>]*data-spot="none"/);
    chooseSpot(p, "reeds");
    const html = riverSceneHtml(p, false);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html).toMatch(/data-river-spot="reeds"[^>]*aria-pressed="true"/);
    expect(html).toMatch(/river-pup[^>]*data-spot="reeds"/);
  });

  it("has the hut button with a bare label and glows only when asked", () => {
    const html = riverSceneHtml(river(), false);
    expect(html).toMatch(/<button[^>]*data-river-shop[^>]*aria-label="つり具屋"/);
    expect(html).not.toContain("hut-glow");
    expect(riverSceneHtml(river(), true)).toContain("hut-glow");
  });

  it("breaks 大きな 木の 下 after 大きな on its sign and names every sign by its bare, unbroken name", () => {
    const html = riverSceneHtml(river(), false);
    const signs = [...html.matchAll(/<button([^>]*data-river-spot="(\w+)"[^>]*)>([\s\S]*?)<\/button>/g)];
    const text = (id: string) => signs.find((m) => m[2] === id)![3];
    const lines = (id: string) => text(id).replace(/<rt[^>]*>.*?<\/rt>/g, "").split("<br>").map((l) => l.replace(/<[^>]+>/g, "").trim());
    expect(lines("tree")).toEqual(["大きな", "木の 下"]);
    expect(lines("stone")).toEqual(["石の 下"]);
    expect(lines("reeds")).toEqual(["草の 中"]);
    expect(spotNames.tree).not.toContain("<br>");
    for (const [, attrs, id] of signs) expect(attr(attrs, /aria-label="([^"]*)"/)).toBe(plain(spotNames[id as keyof typeof spotNames]));
    expect(attr(html, /data-river-spot="tree"[^>]*aria-label="([^"]*)"/)).toBe("大きな 木の 下");
  });

  it("writes every reading through ruby with aria-hidden and keeps labels bare", () => {
    const html = riverSceneHtml(river(), true);
    expect(html.match(/<rt(?![^>]*aria-hidden="true")/g)).toBeNull();
    for (const label of html.matchAll(/aria-label="([^"]*)"/g)) expect(label[1]).not.toMatch(/[ぁ-ん]\(|<|\(/);
  });
});

describe("river controls: status line", () => {
  const status = (p: Progress): string => bare(attr(riverControlsHtml(p), /id="river-status"[^>]*>([\s\S]*?)<\/p>/)!);

  it("no rod wins even with no spot", () => {
    expect(status(river())).toBe("つりざおが ないよ。つり具屋で 買えるよ。");
    const p = river();
    chooseSpot(p, "stone");
    expect(status(p)).toBe("つりざおが ないよ。つり具屋で 買えるよ。");
  });

  it("a rod with no worms says so", () => {
    const p = noWorms(withRod(river()));
    expect(status(p)).toBe("みみずが ないよ。つり具屋で 買えるよ。");
  });

  it("a rod and worms with no spot asks where", () => {
    expect(status(withRod(river()))).toBe("どこで つる？");
  });

  it("a spot reads 「{spot}で つるよ。」 as ruby HTML", () => {
    const p = withRod(river());
    chooseSpot(p, "stone");
    expect(status(p)).toBe("石の 下で つるよ。");
    expect(riverControlsHtml(p)).toContain(`${spotNames.stone}で つるよ。`);
  });

  it("riverCopy holds the Appendix A lines the pup says", () => {
    expect(plain(riverCopy.choose)).toBe("どこで つる？");
    expect(plain(riverCopy.chosen("tree"))).toBe("大きな 木の 下で つるよ。");
    expect(plain(riverCopy.noRod)).toBe("つりざおが ないよ。つり具屋で 買えるよ。");
    expect(plain(riverCopy.noWorms)).toBe("みみずが ないよ。つり具屋で 買えるよ。");
    expect(plain(riverCopy.arrival)).toBe("川の 水が きらきら して いる。");
  });
});

describe("river controls: worms, action and buttons", () => {
  it("shows みみず {n} from the save", () => {
    const p = withRod(river());
    expect(plain(attr(riverControlsHtml(p), /id="river-worms"[^>]*>([\s\S]*?)<\/p>/)!)).toBe("みみず 3");
    const empty = noWorms(river());
    expect(plain(attr(riverControlsHtml(empty), /id="river-worms"[^>]*>([\s\S]*?)<\/p>/)!)).toBe("みみず 0");
  });

  const action = (p: Progress): string => /<button[^>]*id="river-action"[^>]*>[\s\S]*?<\/button>/.exec(riverControlsHtml(p))![0];

  it("the action is 投げる in the idle phase and disabled without rod, worm or spot", () => {
    const ready = withRod(river());
    chooseSpot(ready, "reeds");
    expect(action(ready)).toContain('data-phase="idle"');
    expect(plain(action(ready))).toBe("投げる");
    expect(action(ready)).not.toMatch(/\sdisabled/);
    expect(action(river())).toMatch(/\sdisabled/);
    const spotless = withRod(river());
    expect(action(spotless)).toMatch(/\sdisabled/);
    const wormless = noWorms(withRod(river()));
    chooseSpot(wormless, "reeds");
    expect(action(wormless)).toMatch(/\sdisabled/);
  });

  it("has the board and shop buttons and a polite live region", () => {
    const html = riverControlsHtml(river());
    expect(html).toMatch(/<button[^>]*id="river-board"/);
    expect(html).toMatch(/<button[^>]*id="river-shop"/);
    expect(html).toMatch(/id="river-live"[^>]*aria-live="polite"|aria-live="polite"[^>]*id="river-live"/);
    expect(plain(/<button[^>]*id="river-board"[^>]*>[\s\S]*?<\/button>/.exec(html)![0])).toBe("川の ずかん");
    expect(plain(/<button[^>]*id="river-shop"[^>]*>[\s\S]*?<\/button>/.exec(html)![0])).toBe("つり具屋");
  });

  it("puts the action before the two buttons (thumb zone, last in the stack)", () => {
    const html = riverControlsHtml(river());
    expect(html.indexOf("river-action")).toBeLessThan(html.indexOf("river-board"));
    expect(html.indexOf("river-status")).toBeLessThan(html.indexOf("river-worms"));
    expect(html.indexOf("river-worms")).toBeLessThan(html.indexOf("river-action"));
  });

  it("has no rt without aria-hidden", () => {
    expect(riverControlsHtml(newProgress(1)).match(/<rt(?![^>]*aria-hidden="true")/g)).toBeNull();
  });
});

// ── Casting (river fishing step 07) ─────────────────────────────────────────────────────────────────────────────────

const key = "kanji-no-sanpo:save";
const day = fixtureDay;

/** A save at the river with the bamboo rod, its 3 worms (plus `packs` of 5), the spot chosen and an explicit seed. */
function angling(spot: Spot = "reeds", seed = 7, packs = 0): Progress {
  const p = withRod(river());
  p.grabSeed = seed;
  p.wallet.earned += packs * 5;
  for (let i = 0; i < packs; i++) expect(buy(p, "worms", "tackle")).toBe(true);
  chooseSpot(p, spot);
  return p;
}

/** The first seed from 1 whose next cast at `spot` satisfies `want` (a deterministic search over explicit seeds). */
function seedWhere(spot: Spot, want: (r: CastResult) => boolean): number {
  for (let seed = 1; seed < 500; seed++) {
    const r = cast(angling(spot, seed), day);
    if (r && want(r)) return seed;
  }
  throw new Error("no seed found");
}

/** One tab on `storage`, wired as main.ts wires the river: catchUp and persist adopt, and an adopt redraws (refresh). */
function tab(storage: Storage, options: { reduced?: boolean } = {}) {
  let progress = readSave(storage, key, day).progress;
  const calls: string[] = [];
  const sounds: string[] = [];
  let caster!: Caster;
  const adopt = (next: Progress): void => { progress = next; calls.push("adopt"); caster.reset(); };
  const deps: RiverDeps = {
    current: () => progress,
    catchUp: () => {
      calls.push("catchUp");
      const newer = storedAhead(storage, key, progress, day);
      if (!newer) return false;
      adopt(newer.progress);
      return true;
    },
    persist: () => {
      calls.push("persist");
      try {
        const newer = saveUnlessBehind(storage, key, progress, day);
        if (newer) adopt(newer);
        return true;
      } catch {
        return false;
      }
    },
    changed: () => calls.push("changed"),
    day: () => day,
    reducedMotion: () => options.reduced ?? false,
    sound: (cue) => sounds.push(cue),
    openShop: () => {}, openBoard: () => {}, speak: () => {},
  };
  const clock: RiverClock = { now: () => Date.now(), setTimeout: (fn, ms) => setTimeout(fn, ms), clearTimeout: (id) => clearTimeout(id as ReturnType<typeof setTimeout>) };
  caster = createCaster(deps, () => calls.push("draw"), clock);
  return {
    caster, calls, sounds, deps,
    progress: () => progress,
    controls: () => riverControlsHtml(progress, caster.state),
    scene: (still = false) => riverSceneHtml(progress, false, caster.state, still),
    phase: () => caster.state.cast?.phase ?? "idle",
    status: () => plain(attr(riverControlsHtml(progress, caster.state), /id="river-status"[^>]*>([\s\S]*?)<\/p>/)!),
    live: () => caster.state.live,
    action: () => /<button[^>]*id="river-action"[^>]*>[\s\S]*?<\/button>/.exec(riverControlsHtml(progress, caster.state))![0],
  };
}

const stored = (p: Progress): Storage => { const s = memoryStorage(); writeProgress(s, key, p); return s; };
const savedIn = (s: Storage): Progress => readSave(s, key, day).progress;

describe("casting: the state machine (step 07)", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(1_000_000); });
  afterEach(() => vi.useRealTimers());

  it("投げる catches up, casts, saves once and then waits: one worm used, the catch already in the save", () => {
    const t = tab(stored(angling()));
    t.caster.action();
    expect(t.calls.slice(0, 2)).toEqual(["catchUp", "persist"]);
    expect(t.phase()).toBe("waiting");
    expect(t.progress().fishing.casts).toBe(1);
    expect(baitCount(t.progress())).toBe(2);
    expect(plain(attr(t.controls(), /id="river-worms"[^>]*>([\s\S]*?)<\/p>/)!)).toBe("みみず 2");
    expect(t.sounds).toEqual(["cast"]);
    expect(t.action()).toContain('data-phase="waiting"');
    expect(t.action()).toMatch(/\sdisabled/);
    expect(plain(t.action())).toBe("投げる");
  });

  it("the save is written at 投げる, before any presentation", () => {
    const storage = stored(angling());
    const t = tab(storage);
    t.caster.action();
    const saved = savedIn(storage);
    expect(saved.fishing.casts).toBe(1);
    expect(baitCount(saved)).toBe(2);
    expect(Object.keys(saved.fishing.catches)).toHaveLength(1);
  });

  it("bites after exactly result.wait ms (never sooner than 1.5 s), then 引く！ is enabled in the same slot", () => {
    const t = tab(stored(angling()));
    t.caster.action();
    const { wait } = t.caster.state.cast!.result;
    expect(wait).toBeGreaterThanOrEqual(1500);
    expect(wait).toBeLessThan(3000);
    vi.advanceTimersByTime(wait - 1);
    expect(t.phase()).toBe("waiting");
    vi.advanceTimersByTime(1);
    expect(t.phase()).toBe("bite");
    expect(t.sounds).toEqual(["cast", "bite"]);
    expect(t.action()).toContain('data-phase="bite"');
    expect(t.action()).not.toMatch(/\sdisabled/);
    expect(plain(t.action())).toBe("引く！");
  });

  it("引く！ waits forever: no timer moves the bite on", () => {
    const t = tab(stored(angling()));
    t.caster.action();
    vi.advanceTimersByTime(3000);
    expect(t.phase()).toBe("bite");
    vi.advanceTimersByTime(10 * 60 * 1000);
    expect(t.phase()).toBe("bite");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("引く！ reels for about a second, then shows the catch card", () => {
    const t = tab(stored(angling()));
    t.caster.action();
    vi.advanceTimersByTime(3000);
    t.caster.action();
    expect(t.phase()).toBe("reeling");
    expect(reelMs).toBe(1000);
    vi.advanceTimersByTime(reelMs - 1);
    expect(t.phase()).toBe("reeling");
    vi.advanceTimersByTime(1);
    expect(t.phase()).toBe("card");
    expect(t.controls()).toContain('id="river-card"');
  });

  it("with reduced motion there is no reel: 引く！ shows the card at once", () => {
    const t = tab(stored(angling()), { reduced: true });
    t.caster.action();
    vi.advanceTimersByTime(3000);
    t.caster.action();
    expect(t.phase()).toBe("card");
  });

  it("a tap on the scene skips the wait to the bite and the reel to the card; 引く！ stays guarded after the skip", () => {
    const t = tab(stored(angling()));
    t.caster.action();
    vi.advanceTimersByTime(100);
    t.caster.skip(); // within 400 ms of 投げる: the second half of a double tap does nothing
    expect(t.phase()).toBe("waiting");
    vi.advanceTimersByTime(300);
    t.caster.skip();
    expect(t.phase()).toBe("bite");
    expect(t.sounds).toEqual(["cast", "bite"]);
    t.caster.action(); // the same instant as the skip: guarded
    expect(t.phase()).toBe("bite");
    vi.advanceTimersByTime(400);
    t.caster.action();
    expect(t.phase()).toBe("reeling");
    vi.advanceTimersByTime(400);
    t.caster.skip();
    expect(t.phase()).toBe("card");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("scene taps do nothing while idle, at the bite or on the card", () => {
    const t = tab(stored(angling()));
    t.caster.skip();
    expect(t.phase()).toBe("idle");
    t.caster.action();
    vi.advanceTimersByTime(3000);
    t.caster.skip();
    expect(t.phase()).toBe("bite");
    vi.advanceTimersByTime(400);
    t.caster.action();
    vi.advanceTimersByTime(reelMs);
    vi.advanceTimersByTime(400);
    t.caster.skip();
    expect(t.phase()).toBe("card");
  });

  it("川に かえす: splash, the pup says 「またね。」, and the slot is 投げる again at the same spot", () => {
    const t = tab(stored(angling("tree")));
    t.caster.action();
    vi.advanceTimersByTime(3000);
    t.caster.action();
    vi.advanceTimersByTime(reelMs + 400);
    t.caster.release();
    expect(t.phase()).toBe("idle");
    expect(t.sounds).toEqual(["cast", "bite", "splash"]);
    expect(t.status()).toBe("またね。");
    expect(t.live()).toBe("またね。");
    expect(t.progress().fishing.spot).toBe("tree");
    expect(t.action()).toContain('data-phase="idle"');
    expect(t.action()).not.toMatch(/\sdisabled/);
    expect(plain(t.action())).toBe("投げる");
    expect(t.controls()).not.toContain('id="river-card"');
  });

  it("after the last worm 投げる is disabled and the line says where to buy more", () => {
    const p = angling();
    while (baitCount(p) > 1) takeBait(p);
    const t = tab(stored(p));
    t.caster.action();
    vi.advanceTimersByTime(3000);
    t.caster.action();
    vi.advanceTimersByTime(reelMs + 400);
    t.caster.release();
    expect(t.phase()).toBe("idle");
    expect(t.status()).toBe("みみずが ないよ。つり具屋で 買えるよ。");
    expect(t.action()).toMatch(/\sdisabled/);
    t.caster.action();
    expect(t.progress().fishing.casts).toBe(1);
  });

  it("a cast that cannot happen (no spot) casts nothing and stays idle", () => {
    const p = withRod(river());
    const t = tab(stored(p));
    t.caster.action();
    expect(t.phase()).toBe("idle");
    expect(t.progress().fishing.casts).toBe(0);
    expect(t.sounds).toEqual([]);
  });

  it("reset() (refresh and stop) clears every timer and drops the presentation", () => {
    const t = tab(stored(angling()));
    t.caster.action();
    t.caster.reset();
    expect(t.phase()).toBe("idle");
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(10_000);
    expect(t.phase()).toBe("idle");
    expect(t.sounds).toEqual(["cast"]);
    t.caster.action();
    vi.advanceTimersByTime(3000);
    t.caster.action();
    t.caster.reset();
    vi.advanceTimersByTime(10_000);
    expect(t.phase()).toBe("idle");
    expect(t.progress().fishing.casts).toBe(2);
  });
});

describe("casting: taps (step 07)", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(1_000_000); });
  afterEach(() => vi.useRealTimers());

  it("two taps on 投げる within 400 ms cast once", () => {
    const t = tab(stored(angling()));
    const button = { disabled: false };
    t.caster.action(button);
    expect(button.disabled).toBe(true); // disabled synchronously, before anything else runs
    vi.advanceTimersByTime(100);
    t.caster.action({ disabled: false });
    expect(t.progress().fishing.casts).toBe(1);
    expect(baitCount(t.progress())).toBe(2);
    expect(t.sounds).toEqual(["cast"]);
  });

  it("a tap on 投げる then another in the same slot within 1.5 s does not reel", () => {
    const t = tab(stored(angling()));
    t.caster.action();
    let at = 0;
    for (const ms of [100, 400, 999, 1499]) {
      vi.advanceTimersByTime(ms - at);
      at = ms;
      t.caster.action();
      expect(t.phase()).toBe("waiting");
    }
    expect(t.progress().fishing.casts).toBe(1);
  });

  it("the guard is armed when 引く！ appears: a tap right at the bite does not reel", () => {
    const t = tab(stored(angling()));
    t.caster.action();
    vi.advanceTimersByTime(t.caster.state.cast!.result.wait);
    expect(t.phase()).toBe("bite");
    t.caster.action();
    expect(t.phase()).toBe("bite");
    vi.advanceTimersByTime(399);
    t.caster.action();
    expect(t.phase()).toBe("bite");
    vi.advanceTimersByTime(1);
    t.caster.action();
    expect(t.phase()).toBe("reeling");
  });

  it("two taps on 引く！ reel once", () => {
    const t = tab(stored(angling()), { reduced: true });
    t.caster.action();
    vi.advanceTimersByTime(3000 + 400);
    t.caster.action();
    expect(t.phase()).toBe("card");
    t.caster.action();
    vi.advanceTimersByTime(100);
    t.caster.action();
    expect(t.phase()).toBe("card");
    expect(t.progress().fishing.casts).toBe(1);
  });

  it("two taps on 川に かえす release once and do not skip a grant card", () => {
    const t = tab(stored(oneTier1Short()));
    t.caster.action();
    vi.advanceTimersByTime(3000 + 400);
    t.caster.action();
    vi.advanceTimersByTime(reelMs + 400);
    expect(t.caster.state.cast!.result.grants).toEqual(["quest:river-tier1"]);
    t.caster.release();
    t.caster.release();
    t.caster.closeGrant();
    vi.advanceTimersByTime(100);
    t.caster.closeGrant();
    expect(t.sounds.filter((s) => s === "splash")).toHaveLength(1);
    expect(t.controls()).toContain('id="river-grant"');
    vi.advanceTimersByTime(300);
    t.caster.closeGrant();
    expect(t.phase()).toBe("idle");
  });
});

/** A save whose next cast at the tree catches the last tier-1 fish (built from `angler()` and casts at every spot). */
function oneTier1Short(): Progress {
  const p = currentSaves.angler();
  p.wallet.earned += 100;
  const castOnce = (): void => {
    if (baitCount(p) === 0) expect(buy(p, "worms", "tackle")).toBe(true);
    expect(cast(p, day)).not.toBeNull();
  };
  const tier1 = fishIds.filter((id) => fish[id].tier === 1);
  const left = () => tier1.filter((id) => !p.fishing.catches[id]);
  for (const spot of spots) {
    chooseSpot(p, spot);
    while (left().some((id) => fish[id].spot === spot) && left().length > 1) castOnce();
  }
  expect(left()).toHaveLength(1);
  chooseSpot(p, fish[left()[0]].spot);
  // Cast until the next cast is the one that completes tier 1 (the guarantee brings it within 3 casts).
  for (;;) {
    if (baitCount(p) === 0) expect(buy(p, "worms", "tackle")).toBe(true);
    const probe = structuredClone(p);
    if (cast(probe, day)!.grants.length > 0) break;
    castOnce();
  }
  if (baitCount(p) < 2) expect(buy(p, "worms", "tackle")).toBe(true);
  return p;
}

describe("casting: copy and cards (step 07)", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(1_000_000); });
  afterEach(() => vi.useRealTimers());

  it("riverCopy holds the Appendix A cast lines", () => {
    expect(plain(riverCopy.cast)).toBe("投げる");
    expect(plain(riverCopy.waiting)).toBe("……");
    expect(plain(riverCopy.waitingLive)).toBe("まって いるよ");
    expect(plain(riverCopy.shadow)).toBe("大きな かげが 見えた……");
    expect(plain(riverCopy.bite)).toBe("ピクピク！");
    expect(plain(riverCopy.biteLive)).toBe("ピクピク！ 何か かかったよ。");
    expect(plain(riverCopy.reel)).toBe("引く！");
    expect(plain(riverCopy.caught("ayu"))).toBe("アユが つれた！");
    expect(plain(riverCopy.fresh)).toBe("はじめて つれた！ 川の ずかんに のったよ。");
    expect(plain(riverCopy.release)).toBe("川に かえす");
    expect(plain(riverCopy.bye)).toBe("またね。");
    expect(riverCopy.grantDone).toBe("とじる");
    for (const html of [riverCopy.shadow, riverCopy.biteLive, riverCopy.reel, riverCopy.fresh, riverCopy.release]) {
      expect(html).toMatch(/<ruby>/);
      expect(html.match(/<rt(?![^>]*aria-hidden="true")/g)).toBeNull();
    }
  });

  it("status and live text per phase; the live region is polite and bare", () => {
    const seed = seedWhere("reeds", (r) => !r.shadow);
    const t = tab(stored(angling("reeds", seed)));
    expect(t.controls()).toMatch(/id="river-live"[^>]*aria-live="polite"/);
    t.caster.action();
    expect(t.status()).toBe("……");
    expect(t.live()).toBe("まって いるよ");
    vi.advanceTimersByTime(3000);
    expect(t.status()).toBe("ピクピク！");
    expect(t.live()).toBe("ピクピク！ 何か かかったよ。");
    vi.advanceTimersByTime(400);
    t.caster.action();
    vi.advanceTimersByTime(reelMs);
    const name = fish[t.caster.state.cast!.result.fish].name;
    expect(t.live()).toBe(`${name}が つれた！`);
    const live = attr(t.controls(), /id="river-live"[^>]*>([\s\S]*?)<\/p>/)!;
    expect(live).toBe(`${name}が つれた！`);
    expect(t.controls().match(/<rt(?![^>]*aria-hidden="true")/g)).toBeNull();
  });

  it("the shadow line shows during the wait only when the cast saw a shadow", () => {
    const shadowSeed = seedWhere("stone", (r) => r.shadow);
    const t = tab(stored(angling("stone", shadowSeed)));
    t.caster.action();
    expect(t.caster.state.cast!.result.shadow).toBe(true);
    expect(t.status()).toBe("大きな かげが 見えた……");
    // Review B2: a screen reader hears the hint once, in place of 「まって いるよ」.
    expect(t.live()).toBe("大きな かげが 見えた……");
    expect(t.live()).toBe(plain(riverCopy.shadow));
    expect(attr(t.controls(), /id="river-live"[^>]*>([\s\S]*?)<\/p>/)).toBe("大きな かげが 見えた……");
    vi.advanceTimersByTime(3000);
    expect(t.status()).toBe("ピクピク！");
    expect(t.live()).toBe("ピクピク！ 何か かかったよ。");

    const plainSeed = seedWhere("stone", (r) => !r.shadow);
    const u = tab(stored(angling("stone", plainSeed)));
    u.caster.action();
    expect(u.status()).toBe("……");
    expect(u.live()).toBe("まって いるよ");
    expect(u.controls()).not.toContain("かげ");
  });

  it("the catch card: picture, catch line, size word with its stamp, spot, first-catch line when new; one button; controls inert", () => {
    const t = tab(stored(angling("stone")), { reduced: true });
    t.caster.action();
    vi.advanceTimersByTime(3400);
    t.caster.action();
    const { result } = t.caster.state.cast!;
    expect(result.fresh).toBe(true);
    const html = t.controls();
    const card = /<div[^>]*id="river-card"[\s\S]*$/.exec(html)![0];
    expect(card).toContain(`src="${fish[result.fish].art}"`);
    expect(plain(card)).toContain(`${fish[result.fish].name}が つれた！`);
    expect(card).toContain(sizeWords[result.size]);
    expect(card).toMatch(new RegExp(`class="river-stamp"[^>]*>${sizeStamps[result.size].replace(/[()]/g, "\\$&")}<`));
    expect(card).toContain(spotNames.stone);
    expect(plain(card)).toContain("はじめて つれた！ 川の ずかんに のったよ。");
    expect(card.match(/<button/g)).toHaveLength(1);
    expect(card).toMatch(/<button[^>]*id="river-release"[^>]*>[\s\S]*川[\s\S]*に かえす<\/button>/);
    expect(html).toMatch(/class="river-controls"[^>]*\sinert/);
    expect(card.match(/<rt(?![^>]*aria-hidden="true")/g)).toBeNull();
  });

  it("no first-catch line for a species already caught", () => {
    const p = angling("stone");
    let r: CastResult | null;
    // Cast until the next cast at the stone repeats a species.
    for (;;) {
      const probe = structuredClone(p);
      r = cast(probe, day);
      if (r && !r.fresh) break;
      expect(cast(p, day)).not.toBeNull();
      if (baitCount(p) === 0) { p.wallet.earned += 5; expect(buy(p, "worms", "tackle")).toBe(true); }
    }
    const t = tab(stored(p), { reduced: true });
    t.caster.action();
    vi.advanceTimersByTime(3400);
    t.caster.action();
    expect(t.caster.state.cast!.result.fresh).toBe(false);
    expect(t.controls()).toContain('id="river-card"');
    expect(t.controls()).not.toContain("はじめて");
  });

  it("no rarity, countdown or near-miss words anywhere in the cast copy", () => {
    const all = Object.values(riverCopy).map((v) => (typeof v === "function" ? v("ayu" as never) : v)).join(" ");
    expect(plain(all)).not.toMatch(/レア|あと\s*\d|おしい|もうすこし|びょう|秒|ざんねん/);
  });
});

describe("casting: grant cards (step 07, AC9 view half)", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(1_000_000); });
  afterEach(() => vi.useRealTimers());

  it("the cast completing tier 1 shows the こいのぼり grant card after the catch card; the next cast shows none", () => {
    const t = tab(stored(oneTier1Short()), { reduced: true });
    t.caster.action();
    vi.advanceTimersByTime(3400);
    t.caster.action();
    expect(t.controls()).toContain('id="river-card"');
    expect(t.controls()).not.toContain('id="river-grant"');
    vi.advanceTimersByTime(400);
    t.caster.release();
    expect(t.phase()).toBe("card");
    const html = t.controls();
    expect(html).not.toContain('id="river-card"');
    expect(html).toContain('id="river-grant"');
    expect(html).toContain(grantCardHtml(grantSpec("quest:river-tier1", t.progress())!));
    expect(plain(/<button[^>]*id="river-grant-done"[^>]*>[\s\S]*?<\/button>/.exec(html)![0])).toBe("とじる");
    expect(html).toMatch(/class="river-controls"[^>]*\sinert/);
    expect(t.live()).toContain("こいのぼり");
    vi.advanceTimersByTime(400);
    t.caster.closeGrant();
    expect(t.phase()).toBe("idle");
    expect(t.controls()).not.toContain('id="river-grant"');

    vi.advanceTimersByTime(400);
    t.caster.action();
    vi.advanceTimersByTime(3400);
    t.caster.action();
    expect(t.caster.state.cast!.result.grants).toEqual([]);
    vi.advanceTimersByTime(400);
    t.caster.release();
    expect(t.phase()).toBe("idle");
    expect(t.controls()).not.toContain('id="river-grant"');
  });
});

describe("casting: two tabs and reloads (step 07, AC3, AC11)", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(1_000_000); });
  afterEach(() => vi.useRealTimers());

  it("a stale tab adopts the stored save at 投げる and casts nothing: the worm is spent once", () => {
    const p = angling();
    while (baitCount(p) > 1) takeBait(p);
    const storage = stored(p);
    const a = tab(storage);
    const b = tab(storage);
    a.caster.action();
    expect(a.phase()).toBe("waiting");
    b.caster.action();
    expect(b.calls).toContain("adopt");
    expect(b.calls).not.toContain("persist");
    expect(b.phase()).toBe("idle");
    expect(b.sounds).toEqual([]);
    expect(b.progress().fishing.casts).toBe(1);
    expect(baitCount(b.progress())).toBe(0);
    expect(b.status()).toBe("みみずが ないよ。つり具屋で 買えるよ。");
    expect(b.action()).toMatch(/\sdisabled/);
    expect(savedIn(storage).fishing.casts).toBe(1);
    expect(baitCount(savedIn(storage))).toBe(0);
  });

  it("when the save adopts another tab's save instead, nothing is shown won and the view redraws from it", () => {
    const storage = stored(angling("reeds", 7, 1));
    const b = tab(storage);
    // Tab A casts twice between B's catch-up and B's save.
    const catchUp = b.deps.catchUp;
    b.deps.catchUp = () => {
      const adopted = catchUp();
      const a = tab(storage);
      a.caster.action();
      vi.advanceTimersByTime(400);
      a.caster.reset();
      a.caster.action();
      a.caster.reset();
      return adopted;
    };
    const caster = createCaster(b.deps, () => {}, { now: () => Date.now(), setTimeout: (fn, ms) => setTimeout(fn, ms), clearTimeout: (id) => clearTimeout(id as ReturnType<typeof setTimeout>) });
    vi.advanceTimersByTime(400);
    caster.action();
    expect(b.calls).toContain("adopt");
    expect(caster.state.cast).toBeNull();
    expect(caster.state.live).toBe("");
    expect(b.sounds).toEqual([]);
    expect(b.progress().fishing.casts).toBe(2);
    expect(baitCount(b.progress())).toBe(6);
    expect(plain(attr(riverControlsHtml(b.progress(), caster.state), /id="river-worms"[^>]*>([\s\S]*?)<\/p>/)!)).toBe("みみず 6");
    expect(riverControlsHtml(b.progress(), caster.state)).not.toContain('id="river-card"');
  });

  it("when the save fails, nothing is shown won", () => {
    const p = angling();
    const storage = memoryStorage({ [key]: JSON.stringify(p) }, { failWrites: true });
    const t = tab(storage);
    t.caster.action();
    expect(t.calls).toContain("persist");
    expect(t.phase()).toBe("idle");
    expect(t.sounds).toEqual([]);
  });

  it("reloading mid-wait opens the river idle: the catch is saved and the worm is not returned (AC3, PD7)", () => {
    const storage = stored(angling());
    const t = tab(storage);
    t.caster.action();
    const { result } = t.caster.state.cast!;
    vi.advanceTimersByTime(result.wait - 500);
    expect(t.phase()).toBe("waiting");
    const reloaded = tab(storage);
    expect(reloaded.phase()).toBe("idle");
    expect(reloaded.progress().fishing.catches[result.fish]?.count).toBe(1);
    expect(reloaded.progress().fishing.casts).toBe(1);
    expect(baitCount(reloaded.progress())).toBe(2);
    expect(reloaded.action()).toContain('data-phase="idle"');
    expect(reloaded.controls()).not.toContain('id="river-card"');
    expect(reloaded.status()).toBe("草の 中で つるよ。");
  });
});

describe("casting: the scene (step 07)", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(1_000_000); });
  afterEach(() => vi.useRealTimers());

  it("draws the bobber at the cast's spot while waiting (float) and at the bite (dip), the line and fish while reeling", () => {
    const t = tab(stored(angling("stone")));
    expect(t.scene()).not.toContain("river-bobber");
    t.caster.action();
    expect(t.scene()).toMatch(/class="river-bobber"[^>]*data-spot="stone"[^>]*data-phase="waiting"/);
    expect(t.scene()).toMatch(/river_bobber__float/);
    vi.advanceTimersByTime(3000);
    expect(t.scene()).toMatch(/river_bobber__dip/);
    vi.advanceTimersByTime(400);
    t.caster.action();
    expect(t.scene()).toContain("river-line");
    expect(t.scene()).toContain(`src="${fish[t.caster.state.cast!.result.fish].art}"`);
    expect(t.scene()).toMatch(/pup_fish__reel/);
  });

  it("after release the fish swims off (not drawn as a still frame under reduced motion)", () => {
    const t = tab(stored(angling("stone")));
    t.caster.action();
    vi.advanceTimersByTime(3400);
    t.caster.action();
    vi.advanceTimersByTime(reelMs + 400);
    t.caster.release();
    expect(t.scene()).toContain("river-swim");
    expect(t.scene(true)).not.toContain("river-swim");
  });
});

// ── Review B1: an adopted save elsewhere ────────────────────────────────────────────────────────────────────────────

/** A stand-in element (tests run without a DOM): enough of `#actions` or `#river-scene` for `mountRiver`. */
function fakeElement() {
  const listeners: ((event: unknown) => void)[] = [];
  const el = {
    innerHTML: "",
    addEventListener(_type: string, fn: (event: unknown) => void) { listeners.push(fn); },
    contains: () => true,
    querySelector(selector: string): unknown {
      if (selector === ".river-panel") {
        if (!el.innerHTML.includes('class="river-panel"')) return null;
        return { set innerHTML(html: string) { el.innerHTML = el.innerHTML.replace(/(<div class="river-panel"[^>]*>)[\s\S]*$/, `$1${html}</div>`); }, focus() {} };
      }
      if (selector === "#river-live") {
        if (!el.innerHTML.includes('id="river-live"')) return null;
        return {
          get textContent() { return /id="river-live"[^>]*>([^<]*)</.exec(el.innerHTML)![1]; },
          set textContent(text: string) { el.innerHTML = el.innerHTML.replace(/(id="river-live"[^>]*>)[^<]*</, `$1${text}<`); },
        };
      }
      if (selector === ".river-controls") return el.innerHTML.includes('class="river-controls"') ? {} : null;
      return null;
    },
    /** A tap on the creature button `id` in the scene (the scene's click handler reads it with `closest`). */
    tapCreature(id: string) {
      const target = { closest: (selector: string) => (selector.includes("data-creature") ? { dataset: { creature: id } } : null) };
      for (const fn of listeners) fn({ target });
    },
    /** A click on the button with this id. */
    tap(id: string) {
      const button = { id, disabled: false };
      for (const fn of listeners) fn({ target: { closest: () => button } });
    },
  };
  return el;
}

/**
 * main.ts around the river, in miniature: `render()` stops the river when the save is elsewhere and draws that place into
 * `#actions` (the river's `#river-scene` is gone), else refreshes the river; catch-up and persist adopt and render.
 */
function page(storage: Storage) {
  let progress = readSave(storage, key, day).progress;
  const actions = fakeElement();
  const scene = fakeElement();
  let shown = false;
  const other = '<p id="write-card">masked write card</p>';
  const atRiver = () => progress.place === "river" && !progress.mapOpen;
  const render = (): void => {
    if (shown && !atRiver()) { view.stop(); shown = false; }
    if (!atRiver()) { actions.innerHTML = other; return; }
    if (shown) view.refresh(); else { shown = true; view.render(); }
  };
  const adopt = (next: Progress): void => { progress = next; render(); };
  const deps: RiverDeps = {
    current: () => progress,
    catchUp: () => {
      const newer = storedAhead(storage, key, progress, day);
      if (!newer) return false;
      adopt(newer.progress);
      return true;
    },
    persist: () => {
      const newer = saveUnlessBehind(storage, key, progress, day);
      if (newer) adopt(newer);
      return true;
    },
    changed: () => {}, day: () => day, reducedMotion: () => false, sound: () => {},
    openShop: () => {}, openBoard: () => {}, speak: () => {},
  };
  const clock: RiverClock = { now: () => Date.now(), setTimeout: (fn, ms) => setTimeout(fn, ms), clearTimeout: (id) => clearTimeout(id as ReturnType<typeof setTimeout>) };
  const view = mountRiver(() => (atRiver() ? scene as unknown as HTMLElement : null), actions as unknown as HTMLElement, deps, clock);
  render();
  return { actions, scene, deps, other, view, progress: () => progress };
}

/** Another tab's save, `casts` casts further on, standing somewhere else. */
function elsewhere(p: Progress, casts: number): Progress {
  const q = structuredClone(p);
  for (let i = 0; i < casts; i++) expect(cast(q, day)).not.toBeNull();
  q.place = "garden";
  return q;
}

describe("casting: an adopted save elsewhere (review B1)", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(1_000_000); });
  afterEach(() => vi.useRealTimers());

  it("the mounted river draws its controls and casts (the fake page works)", () => {
    const pg = page(stored(angling("reeds", seedWhere("reeds", (r) => !r.shadow))));
    expect(pg.actions.innerHTML).toContain('class="river-panel"');
    pg.actions.tap("river-action");
    expect(pg.progress().fishing.casts).toBe(1);
    expect(pg.actions.innerHTML).toContain('data-phase="waiting"');
    expect(pg.actions.innerHTML).toMatch(/id="river-live"[^>]*>まって いるよ</);
  });

  it("catch-up before the cast adopts a save at another place: the river casts nothing and draws nothing over that page", () => {
    const p = angling();
    const storage = stored(p);
    const pg = page(storage);
    writeProgress(storage, key, elsewhere(p, 1));
    pg.actions.tap("river-action");
    expect(pg.progress().place).toBe("garden");
    expect(pg.progress().fishing.casts).toBe(1);
    expect(pg.actions.innerHTML).toBe(pg.other);
    vi.advanceTimersByTime(10_000);
    expect(pg.actions.innerHTML).toBe(pg.other);
  });

  it("the save adopts a save at another place instead: nothing shown won, nothing drawn over that page", () => {
    const p = angling("reeds", 7, 1);
    const storage = stored(p);
    const pg = page(storage);
    const catchUp = pg.deps.catchUp;
    // Another tab saves two casts further on, from the garden, between this tab's catch-up and its save.
    pg.deps.catchUp = () => { const adopted = catchUp(); writeProgress(storage, key, elsewhere(p, 2)); return adopted; };
    pg.actions.tap("river-action");
    expect(pg.progress().place).toBe("garden");
    expect(pg.progress().fishing.casts).toBe(2);
    expect(pg.actions.innerHTML).toBe(pg.other);
    vi.advanceTimersByTime(10_000);
    expect(pg.actions.innerHTML).toBe(pg.other);
  });

  it("a save adopted mid-wait (another tab's storage event) moves the page elsewhere: no bite is drawn over it", () => {
    const p = angling();
    const storage = stored(p);
    const pg = page(storage);
    pg.actions.tap("river-action");
    writeProgress(storage, key, elsewhere(savedIn(storage), 1));
    expect(pg.deps.catchUp()).toBe(true);
    expect(pg.actions.innerHTML).toBe(pg.other);
    vi.advanceTimersByTime(10_000);
    expect(pg.actions.innerHTML).toBe(pg.other);
  });
});

describe("creature taps while the river is not shown (step 08 review nit 1)", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(1_000_000); });
  afterEach(() => vi.useRealTimers());

  it("a creature tap after stop() writes nothing and leaves #actions alone", () => {
    const storage = stored(riverSeed(1));
    const pg = page(storage);
    const raw = storage.getItem(key);
    const persist = vi.spyOn(pg.deps, "persist");
    pg.view.stop();
    const html = pg.actions.innerHTML;
    pg.scene.tapCreature("kame");
    expect(persist).not.toHaveBeenCalled();
    expect(storage.getItem(key)).toBe(raw);
    expect(pg.progress().fishing.seen).toEqual({});
    expect(pg.actions.innerHTML).toBe(html);
  });

  it("a creature tap after catch-up adopted a save at another place writes nothing and leaves #actions alone", () => {
    const p = riverSeed(1);
    const storage = stored(p);
    const pg = page(storage);
    const newer = elsewhere(p, 0);
    newer.fishing.seen.kawasemi = day; // a found creature is progress, so this tab is behind
    writeProgress(storage, key, newer);
    expect(pg.deps.catchUp()).toBe(true); // main.ts stopped the river and drew the other place
    expect(pg.actions.innerHTML).toBe(pg.other);
    const raw = storage.getItem(key);
    const persist = vi.spyOn(pg.deps, "persist");
    vi.advanceTimersByTime(1000);
    pg.scene.tapCreature("kame");
    expect(persist).not.toHaveBeenCalled();
    expect(storage.getItem(key)).toBe(raw);
    expect(pg.progress().fishing.seen).toEqual({ kawasemi: day });
    expect(pg.actions.innerHTML).toBe(pg.other);
  });
});

describe("refresh() while another page is showing (review round 2 nit)", () => {
  it("a tackle change after the page left the river leaves #actions alone", () => {
    const p = angling();
    const storage = stored(p);
    const pg = page(storage);
    writeProgress(storage, key, elsewhere(p, 1));
    expect(pg.deps.catchUp()).toBe(true); // the page is now the garden; main.ts stopped the river
    expect(pg.actions.innerHTML).toBe(pg.other);
    pg.view.refresh(); // the tackle sheet's `changed`, as main.ts called it on atRiver()
    expect(pg.actions.innerHTML).toBe(pg.other);
  });
});

// ── Creatures (river fishing step 08) ──────────────────────────────────────────────────────────────────────────────

/** A save at the river (no rod, no worms) with an explicit seed. */
function riverSeed(seed: number): Progress {
  const p = river();
  p.grabSeed = seed;
  return p;
}
const buttons = (html: string): { id: CreatureId; attrs: string; inner: string }[] =>
  [...html.matchAll(/<button([^>]*data-creature="(\w+)"[^>]*)>([\s\S]*?)<\/button>/g)].map((m) => ({ id: m[2] as CreatureId, attrs: m[1], inner: m[3] }));
/** The first seed from 1 on which at least `n` creatures are there on `day`. */
function seedWithCreatures(n: number): number {
  for (let seed = 1; seed < 500; seed++) if (creaturesToday(riverSeed(seed), day).length >= n) return seed;
  throw new Error("no seed found");
}
const statusOf = (html: string): string => plain(attr(html, /id="river-status"[^>]*>([\s\S]*?)<\/p>/)!);

describe("creatures: the scene (step 08)", () => {
  it("draws exactly today's creatures as buttons in creatureIds order with bare katakana labels", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const p = riverSeed(seed);
      const drawn = buttons(creaturesHtml(p, day));
      expect(drawn.map((b) => b.id)).toEqual(creaturesToday(p, day));
      for (const b of drawn) {
        expect(attr(b.attrs, /aria-label="([^"]*)"/)).toBe(creatures[b.id].name);
        expect(b.attrs).toContain('type="button"');
        expect(b.attrs).toContain('data-found="false"');
        expect(b.inner).toContain(`src="${creatures[b.id].art}"`);
        expect(b.inner).toMatch(/alt=""/);
      }
    }
  });

  it("has カメ on each of 10 consecutive days, and the same markup for the same seed and day", () => {
    for (let d = day; d < day + 10; d++) expect(buttons(creaturesHtml(riverSeed(5), d)).map((b) => b.id)).toContain("kame");
    expect(creaturesHtml(riverSeed(9), day)).toBe(creaturesHtml(riverSeed(9), day));
    expect(riverSceneHtml(riverSeed(9), false, undefined, false, day)).toContain(creaturesHtml(riverSeed(9), day));
  });

  it("marks found creatures data-found=true and draws found and unfound the same otherwise", () => {
    const p = riverSeed(seedWithCreatures(2));
    const [first] = creaturesToday(p, day);
    const before = buttons(creaturesHtml(p, day));
    p.fishing.seen[first] = day;
    const after = buttons(creaturesHtml(p, day));
    expect(after.find((b) => b.id === first)!.attrs).toContain('data-found="true"');
    expect(after.find((b) => b.id === first)!.attrs.replace("true", "false")).toBe(before.find((b) => b.id === first)!.attrs);
    expect(after.filter((b) => b.id !== first).every((b) => b.attrs.includes('data-found="false"'))).toBe(true);
  });

  it("draws creatures with no rod and no worms, with no marker that reads as rarity", () => {
    const html = riverSceneHtml(riverSeed(1), false, undefined, false, day);
    expect(buttons(html).length).toBeGreaterThan(0);
    expect(html).not.toMatch(/rare|new/i);
  });

  it("has the Appendix A strings", () => {
    expect(plain(riverCopy.found("カメ"))).toBe("カメを 見つけた！");
    expect(plain(riverCopy.again("カメ"))).toBe("カメが いるね。");
    expect(riverCopy.found("カメ")).toBe("カメを <ruby>見<rt aria-hidden=\"true\">み</rt></ruby>つけた！");
  });
});

describe("creatures: taps (step 08)", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(1_000_000); });
  afterEach(() => vi.useRealTimers());

  /** The page with a spy on persist and the order of catchUp and persist. */
  function spied(p: Progress) {
    const storage = stored(p);
    const pg = page(storage);
    const calls: string[] = [];
    const { catchUp, persist } = pg.deps;
    pg.deps.catchUp = () => { calls.push("catchUp"); return catchUp(); };
    pg.deps.persist = () => { calls.push("persist"); return persist(); };
    return { ...pg, storage, calls, status: () => statusOf(pg.actions.innerHTML), live: () => /id="river-live"[^>]*>([^<]*)</.exec(pg.actions.innerHTML)![1] };
  }

  it("an unfound tap catches up first, writes seen once, persists once and says 見つけた", () => {
    const pg = spied(riverSeed(1));
    pg.scene.tapCreature("kame");
    expect(pg.calls).toEqual(["catchUp", "persist"]);
    expect(pg.progress().fishing.seen).toEqual({ kame: day });
    expect(savedIn(pg.storage).fishing.seen).toEqual({ kame: day });
    expect(pg.status()).toBe("カメを 見つけた！");
    expect(pg.live()).toBe("カメを 見つけた！");
    expect(pg.actions.innerHTML).toContain("カメを <ruby>");
    expect(pg.scene.innerHTML).toMatch(/data-creature="kame"[^>]*data-found="true"/);
  });

  it("a second tap writes nothing and says いるね, with no catch-up", () => {
    const pg = spied(riverSeed(1));
    pg.scene.tapCreature("kame");
    const saved = JSON.stringify(savedIn(pg.storage));
    vi.advanceTimersByTime(500);
    pg.calls.length = 0;
    pg.scene.tapCreature("kame");
    expect(pg.calls).toEqual([]);
    expect(pg.status()).toBe("カメが いるね。");
    expect(pg.live()).toBe("カメが いるね。");
    expect(JSON.stringify(savedIn(pg.storage))).toBe(saved);
  });

  it("works with no rod and no worms, and leaves worms, casts and wallet alone", () => {
    const p = riverSeed(1);
    const before = { worms: baitCount(p), casts: p.fishing.casts, wallet: structuredClone(p.wallet) };
    const pg = spied(p);
    pg.scene.tapCreature("kame");
    expect(pg.progress().wallet).toEqual(before.wallet);
    expect(pg.progress().fishing.casts).toBe(before.casts);
    expect(baitCount(pg.progress())).toBe(before.worms);
    expect(pg.status()).toBe("カメを 見つけた！"); // wins over 「つりざおが ないよ。」
  });

  it("a double tap finds once and writes once (400 ms guard)", () => {
    const seed = seedWithCreatures(2);
    const [a, b] = creaturesToday(riverSeed(seed), day);
    const pg = spied(riverSeed(seed));
    pg.scene.tapCreature(a);
    vi.advanceTimersByTime(100);
    pg.scene.tapCreature(b);
    expect(pg.calls).toEqual(["catchUp", "persist"]);
    expect(Object.keys(pg.progress().fishing.seen)).toEqual([a]);
    vi.advanceTimersByTime(400);
    pg.scene.tapCreature(b);
    expect(Object.keys(pg.progress().fishing.seen).sort()).toEqual([a, b].sort());
  });

  it("a creature that is not here today is not found", () => {
    const seed = seedWithCreatures(1);
    const absent = creatureIds.find((id) => !creaturesToday(riverSeed(seed), day).includes(id));
    if (!absent) return;
    const pg = spied(riverSeed(seed));
    pg.scene.tapCreature(absent);
    expect(pg.calls).toEqual(["catchUp"]);
    expect(pg.progress().fishing.seen).toEqual({});
  });

  it("when catch-up adopts another tab's save nothing is found here and nothing is saved", () => {
    const p = riverSeed(1);
    const pg = spied(p);
    const newer = structuredClone(p);
    newer.fishing.seen.kame = day;
    writeProgress(pg.storage, key, newer);
    pg.scene.tapCreature("kame");
    expect(pg.calls).toEqual(["catchUp"]);
    expect(pg.progress().fishing.seen).toEqual({ kame: day });
    expect(pg.status()).not.toContain("見つけた");
    expect(pg.scene.innerHTML).toMatch(/data-creature="kame"[^>]*data-found="true"/); // redrawn from the adopted save
  });

  it("when the save adopts another tab's save instead, nothing is shown found", () => {
    const p = riverSeed(1);
    const pg = spied(p);
    const { persist } = pg.deps;
    pg.deps.persist = () => {
      const newer = structuredClone(p);
      newer.fishing.seen.kame = day;
      newer.fishing.casts = 1;
      writeProgress(pg.storage, key, newer);
      return persist();
    };
    pg.scene.tapCreature("kame");
    expect(pg.progress().fishing.casts).toBe(1);
    expect(pg.status()).not.toContain("見つけた");
    expect(pg.live()).not.toContain("見つけた");
  });

  it("a creature tap in every phase of a cast changes nothing and never skips, reels or releases", () => {
    const seed = seedWhere("reeds", (r) => !r.shadow);
    const p = angling("reeds", seed);
    const pg = spied(p);
    pg.actions.tap("river-action");
    const snapshot = () => ({ status: pg.status(), phase: /data-phase="(\w+)"/.exec(pg.actions.innerHTML)![1], seen: JSON.stringify(pg.progress().fishing), saved: JSON.stringify(savedIn(pg.storage)) });
    const tapAndCompare = (phase: string) => {
      const before = snapshot();
      expect(before.phase).toBe(phase);
      vi.advanceTimersByTime(500);
      pg.calls.length = 0;
      const during = snapshot();
      pg.scene.tapCreature("kame");
      expect(pg.calls).toEqual([]);
      expect(snapshot()).toEqual(during);
    };
    tapAndCompare("waiting");
    vi.advanceTimersByTime(3000);
    tapAndCompare("bite");
    pg.actions.tap("river-action");
    tapAndCompare("reeling");
    vi.advanceTimersByTime(reelMs);
    tapAndCompare("card");
  });
});
