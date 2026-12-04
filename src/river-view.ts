import "./river.css";
import signArt from "./assets/sprites/river_sign.png";
import hutArt from "./assets/sprites/river_hut.png";
import pupArt from "./assets/sprites/pup_fish__wait.png";
import pupReelArt from "./assets/sprites/pup_fish__reel.png";
import bobberFloatArt from "./assets/sprites/river_bobber__float.png";
import bobberDipArt from "./assets/sprites/river_bobber__dip.png";
import { grantSpec } from "./catalog";
import type { GrantId } from "./catalog";
import { grantCardHtml } from "./grant-view";
import { cast, chooseSpot, creatures, creaturesToday, findCreature, fish, rodTier, sizeStamps, sizeWords, spotNames, spots } from "./river";
import type { CastResult, CreatureId, FishId, Spot } from "./river";
import { baitCount } from "./rewards";
import type { Progress } from "./progress";
import { ruby } from "./scenes";
import { createTapGuard } from "./tap-guard";
import { plainText } from "./minigames/mask";

/** Appendix A copy for the river view (ruby HTML). The pup's lines are listed in `pup-voice.test.ts`. */
export const riverCopy = {
  arrival: `${ruby("川", "かわ")}の ${ruby("水", "みず")}が きらきら して いる。`,
  choose: "どこで つる？",
  chosen: (spot: Spot): string => `${spotNames[spot]}で つるよ。`,
  noRod: `つりざおが ないよ。つり${ruby("具屋", "ぐや")}で ${ruby("買", "か")}えるよ。`,
  noWorms: `みみずが ないよ。つり${ruby("具屋", "ぐや")}で ${ruby("買", "か")}えるよ。`,
  worms: (n: number): string => `みみず ${n}`,
  cast: `${ruby("投", "な")}げる`,
  board: `${ruby("川", "かわ")}の ずかん`,
  shop: `つり${ruby("具屋", "ぐや")}`,
  // Step 07: the cast. Visible lines and their live-region forms (the live region reads bare text).
  waiting: "……",
  waitingLive: "まって いるよ",
  shadow: `${ruby("大", "おお")}きな かげが ${ruby("見", "み")}えた……`,
  bite: "ピクピク！",
  biteLive: `ピクピク！ ${ruby("何", "なに")}か かかったよ。`,
  reel: `${ruby("引", "ひ")}く！`,
  caught: (id: FishId): string => `${fish[id].name}が つれた！`,
  fresh: `はじめて つれた！ ${ruby("川", "かわ")}の ずかんに のったよ。`,
  release: `${ruby("川", "かわ")}に かえす`,
  bye: "またね。",
  // Step 08: the creatures (the pup's lines; `name` is the bare katakana name).
  found: (name: string): string => `${name}を ${ruby("見", "み")}つけた！`,
  again: (name: string): string => `${name}が いるね。`,
  /** The grant card's close button (the user approved とじる, 2026-12-04; the grant and letter UI had no close label). */
  grantDone: "とじる",
};

export interface RiverDeps {
  current: () => Progress;
  /** Re-reads storage and adopts a save this tab is behind (the page redraws through `refresh`). True when it adopted. */
  catchUp: () => boolean;
  /** One `saveUnlessBehind` write; it may adopt a newer stored save instead (then `current()` is a new object). */
  persist: () => boolean;
  changed: () => void;
  day: () => number;
  reducedMotion: () => boolean;
  /** The page plays the cue only when sound is on; the status and live lines are each cue's text. */
  sound: (cue: "cast" | "bite" | "splash") => void;
  openShop: () => void;
  openBoard: () => void;
  speak: (html: string) => void;
}
export interface RiverView { render(): void; refresh(): void; stop(): void }

// ── The cast (step 07) ─────────────────────────────────────────────────────────────────────────────────────────────

/** idle → waiting → bite → reeling → card (catch card, then each grant card) → idle. Kept in memory only, never saved. */
export type CastPhase = "idle" | "waiting" | "bite" | "reeling" | "card";
/** How long the reel plays before the card (skipped under reduced motion, or by a tap on the scene). */
export const reelMs = 1000;

export interface CastView {
  phase: Exclude<CastPhase, "idle">;
  result: CastResult;
  /** Where the line went (the spot at 投げる). */
  spot: Spot;
  /** The completion gifts this cast earned, each shown on its own card after the catch card. */
  grants: GrantId[];
  /** In the card phase: -1 for the catch card, else the index in `grants` of the grant card shown. */
  grant: number;
}
export interface CastState {
  cast: CastView | null;
  /** The live region's text (bare: no readings). */
  live: string;
  /** The pup's line after 川に かえす (「またね。」), until the next cast or a redraw from storage. */
  line: string | null;
  /** The fish just released, swimming off at its spot (drawn only with motion). */
  swim: { fish: FishId; spot: Spot } | null;
}
export const idleCast = (): CastState => ({ cast: null, live: "", line: null, swim: null });

/** Timers and the time for the tap guard; tests pass a fake clock. */
export interface RiverClock {
  now(): number;
  setTimeout(run: () => void, ms: number): unknown;
  clearTimeout(id: unknown): void;
}
const realClock: RiverClock = {
  now: () => performance.now(),
  setTimeout: (run, ms) => setTimeout(run, ms),
  clearTimeout: (id) => clearTimeout(id as ReturnType<typeof setTimeout>),
};

export interface Caster {
  readonly state: CastState;
  /** The river's one 400 ms tap guard, shared with the signs, the hut and the two buttons. */
  allow(): boolean;
  /** The action slot: 投げる when idle, 引く！ at the bite; nothing in between. `button` is disabled at once when it casts. */
  action(button?: { disabled: boolean }): void;
  /** A tap on the scene: the wait skips to the bite, the reel to the card. */
  skip(): void;
  /** 川に かえす. */
  release(): void;
  /** とじる on a grant card. */
  closeGrant(): void;
  /** Drops the presentation and every timer: back to idle (refresh after an adopt, stop when leaving). */
  reset(): void;
}

/**
 * The cast state machine (design 4.4). 投げる catches up with storage, then `cast` decides the catch and the one save
 * records it; everything after is presentation and writes nothing. The bite comes `result.wait` ms (1.5–3 s) later, and
 * 引く！ then waits as long as the child likes. Nothing is shown won when the catch-up or the save adopted another tab's
 * save, or the save failed. `changed` is called after every change of state.
 */
export function createCaster(deps: RiverDeps, changed: (state: CastState) => void = () => {}, clock: RiverClock = realClock): Caster {
  const guard = createTapGuard(() => clock.now());
  let state = idleCast();
  let timer: unknown = null;

  const clear = (): void => {
    if (timer !== null) clock.clearTimeout(timer);
    timer = null;
  };
  const later = (ms: number, run: () => void): void => {
    clear();
    timer = clock.setTimeout(() => { timer = null; run(); }, ms);
  };
  const set = (next: CastState): void => {
    state = next;
    changed(state);
  };
  const grantLive = (id: GrantId): string => plainText(grantCardHtml(grantSpec(id, deps.current())!));

  function throwLine(button?: { disabled: boolean }): void {
    if (!guard.allow()) return;
    if (button) button.disabled = true; // synchronously: a repeat activation finds it disabled
    clear();
    // Another tab saved first: this tab now shows that save (redrawn by the adopt) and casts nothing.
    if (deps.catchUp()) { set(idleCast()); return; }
    const p = deps.current();
    const spot = p.fishing.spot;
    const result = cast(p, deps.day());
    if (result === null || spot === null) { set(idleCast()); return; }
    const saved = deps.persist();
    // The save adopted another tab's save (this cast is undone) or failed: nothing is shown won.
    if (!saved || deps.current() !== p) { set(idleCast()); return; }
    deps.changed();
    deps.sound("cast");
    const grants = result.grants.filter((id) => grantSpec(id, p) !== null);
    // The shadow hint is announced once, in place of 「まって いるよ」 (review B2).
    const live = plainText(result.shadow ? riverCopy.shadow : riverCopy.waitingLive);
    set({ cast: { phase: "waiting", result, spot, grants, grant: -1 }, live, line: null, swim: null });
    later(result.wait, bite);
  }

  function bite(): void {
    const c = state.cast;
    if (c?.phase !== "waiting") return;
    clear();
    guard.arm(); // 引く！ appears under the finger: the tap that skipped (or a late double tap) must not reel
    deps.sound("bite");
    set({ ...state, cast: { ...c, phase: "bite" }, live: plainText(riverCopy.biteLive) });
  }

  function reel(): void {
    const c = state.cast;
    if (c?.phase !== "bite" || !guard.allow()) return;
    if (deps.reducedMotion()) { toCard(); return; }
    set({ ...state, cast: { ...c, phase: "reeling" } });
    later(reelMs, toCard);
  }

  function toCard(): void {
    const c = state.cast;
    if (c?.phase !== "bite" && c?.phase !== "reeling") return;
    clear();
    set({ ...state, cast: { ...c, phase: "card", grant: -1 }, live: plainText(riverCopy.caught(c.result.fish)) });
  }

  return {
    get state() { return state; },
    allow: () => guard.allow(),
    action(button) {
      const phase = state.cast?.phase ?? "idle";
      if (phase === "idle") throwLine(button);
      else if (phase === "bite") reel();
    },
    skip() {
      const phase = state.cast?.phase;
      if (phase === "waiting" && guard.allow()) bite();
      else if (phase === "reeling" && guard.allow()) toCard();
    },
    release() {
      const c = state.cast;
      if (c?.phase !== "card" || c.grant !== -1 || !guard.allow()) return;
      deps.sound("splash");
      const swim = { fish: c.result.fish, spot: c.spot };
      if (c.grants.length > 0) set({ cast: { ...c, grant: 0 }, live: grantLive(c.grants[0]), line: riverCopy.bye, swim });
      else set({ cast: null, live: plainText(riverCopy.bye), line: riverCopy.bye, swim });
    },
    closeGrant() {
      const c = state.cast;
      if (c?.phase !== "card" || c.grant < 0 || !guard.allow()) return;
      const next = c.grant + 1;
      if (next < c.grants.length) set({ ...state, cast: { ...c, grant: next }, live: grantLive(c.grants[next]) });
      else set({ ...state, cast: null, live: plainText(riverCopy.bye) });
    },
    reset() {
      clear();
      state = idleCast();
    },
  };
}

/** The pup's line after a creature tap (status, with its bare live-region form), until the next cast, spot or redraw. */
export interface CreatureNote { html: string; live: string }

// ── HTML ───────────────────────────────────────────────────────────────────────────────────────────────────────────

/** The status line when idle: no rod, then no worms, then the pup's goodbye, then no spot, then the spot (design §4.4). */
function idleStatus(p: Progress, line: string | null): string {
  if (rodTier(p) === 0) return riverCopy.noRod;
  if (baitCount(p) === 0) return riverCopy.noWorms;
  if (line !== null) return line;
  const { spot } = p.fishing;
  return spot === null ? riverCopy.choose : riverCopy.chosen(spot);
}

/** The status line during a cast: 「……」 (or the shadow) while waiting, 「ピクピク！」 from the bite, 「またね。」 under a grant card. */
function castStatus(c: CastView): string {
  if (c.phase === "waiting") return c.result.shadow ? riverCopy.shadow : riverCopy.waiting;
  if (c.phase === "card" && c.grant >= 0) return riverCopy.bye;
  return riverCopy.bite;
}

/** A sign's text: 大きな 木の 下 breaks after 大きな so 下 is never stranded on a line of its own (the word space stays, so the text is still the name). */
const signLabel = (spot: Spot): string => spot === "tree" ? spotNames.tree.replace("きな ", "きな <br>") : spotNames[spot];

/**
 * Where the bobber lands, in `river_scene` pixels (80 x 104): open water in front of each spot, clear of the midstream
 * rock (x 17-42, y 38-49), the pup's head and the step 01 creature places. `river.css` places the bobber with the same numbers.
 */
export const bobberAt: Record<Spot, readonly [number, number]> = { stone: [11, 46], reeds: [47, 40], tree: [66, 45] };
/** The pup's rod tip in the reel frame (`pup_fish__reel`, x 23 y 9 of 24 at about 13 scene px wide), from the spot's x. */
const rodTip = (spot: Spot): readonly [number, number] => [{ stone: 15, reeds: 47.5, tree: 78.75 }[spot] * 0.8 + 6, 58];

/** The line from the rod tip to the bobber, drawn over the scene in scene pixels. */
function lineSvg(spot: Spot): string {
  const [x1, y1] = rodTip(spot);
  const [x2, y2] = bobberAt[spot];
  const cx = (x1 + x2) / 2 + (x2 > x1 ? -2 : 2);
  const cy = Math.min(y1, y2) - 3;
  return `<svg class="river-line" viewBox="0 0 80 104" preserveAspectRatio="none" aria-hidden="true" focusable="false">`
    + `<path d="M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}" pathLength="1"/></svg>`;
}

/** Today's creatures, in `creatureIds` order, each a 44 px button. Found and unfound look the same; only `data-found` differs. */
export function creaturesHtml(p: Progress, day: number): string {
  return creaturesToday(p, day).map((id) =>
    `<button type="button" class="river-creature" data-creature="${id}" data-found="${p.fishing.seen[id] !== undefined}" aria-label="${creatures[id].name}">`
    + `<img src="${creatures[id].art}" alt="" draggable="false"></button>`).join("");
}

/**
 * The scene's props: three signs (live text over the art), the hut and the pup at the chosen spot. During a cast, the
 * bobber at the cast's spot (afloat while waiting, dipped from the bite), the line and the fish coming up while reeling,
 * and after release the fish swimming off (only with motion: `still` is reduced motion). `day` picks today's creatures.
 */
export function riverSceneHtml(p: Progress, glow: boolean, state: CastState = idleCast(), still = false, day = 0): string {
  const { spot } = p.fishing;
  const c = state.cast;
  const signs = spots.map((id) =>
    `<button type="button" class="river-sign" data-river-spot="${id}" aria-pressed="${spot === id}" aria-label="${plainText(spotNames[id])}">`
    + `<img src="${signArt}" alt="" draggable="false"><span class="river-sign-text"><span class="river-sign-label">${signLabel(id)}</span></span></button>`).join("");
  const reeled = c?.phase === "reeling" || c?.phase === "card";
  const pup = `<span class="river-pup" data-spot="${spot ?? "none"}" aria-hidden="true"><img src="${reeled ? pupReelArt : pupArt}" alt="" draggable="false"></span>`;
  let water = "";
  if (c && c.phase !== "card") {
    const hooked = c.phase === "reeling" ? `<img class="river-hooked" src="${fish[c.result.fish].art}" alt="" draggable="false">` : "";
    water = (c.phase === "reeling" ? lineSvg(c.spot) : "") + `<span class="river-bobber" data-spot="${c.spot}" data-phase="${c.phase}" aria-hidden="true">`
      + `<img src="${c.phase === "waiting" ? bobberFloatArt : bobberDipArt}" data-frame="${c.phase === "waiting" ? "float" : "dip"}" alt="" draggable="false">${hooked}</span>`;
  } else if (!c && state.swim && !still) {
    water = `<img class="river-swim" data-spot="${state.swim.spot}" src="${fish[state.swim.fish].art}" alt="" aria-hidden="true" draggable="false">`;
  }
  return `${water}${creaturesHtml(p, day)}${pup}${signs}<button type="button" class="river-hut${glow ? " hut-glow" : ""}" data-river-shop aria-label="つり具屋">`
    + `<img src="${hutArt}" alt="" draggable="false"></button>`;
}

/** The catch card (over the controls): picture, the pup's catch line, size word with its kanji stamp, the spot, a first-catch line. */
export function catchCardHtml(result: CastResult, spot: Spot): string {
  return `<div id="river-card" class="river-card" data-fish="${result.fish}" role="group" aria-labelledby="river-card-title">`
    + `<img class="river-card-art" src="${fish[result.fish].art}" width="64" height="32" alt="" draggable="false">`
    + `<p id="river-card-title" class="river-card-title">${riverCopy.caught(result.fish)}</p>`
    + `<p class="river-card-size"><span class="river-stamp" aria-hidden="true">${sizeStamps[result.size]}</span> ${sizeWords[result.size]}</p>`
    + `<p class="river-card-spot">${spotNames[spot]}</p>`
    // The first-catch line breaks after its first sentence (the space stays, so the text is unchanged).
    + (result.fresh ? `<p class="river-card-new">${riverCopy.fresh.replace("！ ", "！ <br>")}</p>` : "")
    + `<button type="button" id="river-release" class="river-card-button">${riverCopy.release}</button></div>`;
}

/** A completion gift's card (after the catch card): the shared grant card and とじる. */
export function riverGrantHtml(id: GrantId, p: Progress): string {
  return `<div id="river-grant" class="river-card river-grant" role="group" aria-labelledby="river-grant-text">`
    + `<p id="river-grant-text" class="river-grant-text">${grantCardHtml(grantSpec(id, p)!)}</p>`
    + `<button type="button" id="river-grant-done" class="river-card-button">${riverCopy.grantDone}</button></div>`;
}

/** The panel: status, worm count, the action slot, the two buttons, and over them (inert) the catch or grant card. */
export function riverPanelHtml(p: Progress, state: CastState = idleCast(), note: string | null = null): string {
  const c = state.cast;
  const phase: CastPhase = c?.phase ?? "idle";
  const ready = rodTier(p) > 0 && baitCount(p) > 0 && p.fishing.spot !== null;
  const enabled = phase === "idle" ? ready : phase === "bite";
  const label = phase === "idle" || phase === "waiting" ? riverCopy.cast : riverCopy.reel;
  const card = c?.phase === "card" ? (c.grant < 0 ? catchCardHtml(c.result, c.spot) : riverGrantHtml(c.grants[c.grant], p)) : "";
  const busy = c === null ? "" : " disabled";
  return `<div class="river-controls"${card === "" ? "" : " inert"}><p id="river-status" class="river-status">${c ? castStatus(c) : note ?? idleStatus(p, state.line)}</p>`
    + `<p id="river-worms" class="river-worms">${riverCopy.worms(baitCount(p))}</p>`
    + `<button type="button" id="river-action" class="river-action" data-phase="${phase}"${enabled ? "" : " disabled"}>${label}</button>`
    + `<div class="river-buttons"><button type="button" id="river-board"${busy}>${riverCopy.board}</button>`
    + `<button type="button" id="river-shop"${busy}>${riverCopy.shop}</button></div></div>${card}`;
}

/** The controls: the live region (kept across redraws), then the panel. A creature's line (`note`) takes the status while idle. */
export function riverControlsHtml(p: Progress, state: CastState = idleCast(), note: CreatureNote | null = null): string {
  return `<p id="river-live" class="sr-only" aria-live="polite">${note?.live ?? state.live}</p>`
    + `<div class="river-panel" tabindex="-1">${riverPanelHtml(p, state, note?.html ?? null)}</div>`;
}

// ── Mount ──────────────────────────────────────────────────────────────────────────────────────────────────────────

export function mountRiver(scene: () => HTMLElement | null, controls: HTMLElement, deps: RiverDeps, clock: RiverClock = realClock): RiverView {
  const wired = new WeakSet<HTMLElement>();
  const caster = createCaster(deps, () => draw(), clock);
  /**
   * True from `render()` until `stop()`: the page shows the river. `#actions` belongs to whichever place the
   * page shows, so after an adopt moved the page elsewhere (main.ts calls `stop()` first) the river never draws again
   * until main shows it (review B1: over a masked write card, the river's panel would hide or reveal that page).
   */
  let shown = false;
  /** The last creature line, shown in the status while idle; any cast, spot choice or redraw from storage drops it. */
  let note: CreatureNote | null = null;

  /** Draws the controls: all of them when main shows the river, else (a cast's change of state) only the panel and live text. */
  function drawControls(full = false): void {
    const p = deps.current();
    const { state } = caster;
    const line = state.cast ? null : note;
    const panel = controls.querySelector<HTMLElement>(".river-panel");
    const live = controls.querySelector<HTMLElement>("#river-live");
    if (!panel || !live) {
      if (full) controls.innerHTML = riverControlsHtml(p, state, line);
      return;
    }
    // The live region stays the same element, so screen readers announce each new line.
    panel.innerHTML = riverPanelHtml(p, state, line?.html ?? null);
    const said = line?.live ?? state.live;
    if (live.textContent !== said) live.textContent = said;
  }

  function drawScene(glow: boolean): void {
    const el = scene();
    if (!el) return;
    el.innerHTML = riverSceneHtml(deps.current(), glow, caster.state, deps.reducedMotion(), deps.day());
    if (!wired.has(el)) {
      wired.add(el);
      el.addEventListener("click", (event) => {
        if (!shown) return;
        const target = event.target as Element;
        // A creature never skips: it is met only when idle, and ignored (no skip, no status, no write) during a cast.
        const creature = target.closest<HTMLElement>("[data-creature]");
        if (creature) { if (!caster.state.cast) meet(creature.dataset.creature as CreatureId); return; }
        // During a cast the whole scene is the skip: the signs and the hut wait for the cast to end.
        if (caster.state.cast) { caster.skip(); return; }
        const sign = target.closest<HTMLElement>("[data-river-spot]");
        if (sign) {
          if (caster.allow()) pick(sign.dataset.riverSpot as Spot);
        } else if (target.closest("[data-river-shop]") && caster.allow()) deps.openShop();
      });
    }
  }

  /** Redraws after a change of cast state. A card takes focus; otherwise focus that was in the controls stays there. */
  function draw(): void {
    note = null; // a cast moved on (or ended): the status is the cast's again
    if (!shown || !scene()) return;
    const hadFocus = typeof document !== "undefined" && controls.contains(document.activeElement);
    drawScene(false);
    drawControls();
    const card = controls.querySelector<HTMLElement>("#river-release, #river-grant-done");
    const target = card ?? (hadFocus ? controls.querySelector<HTMLElement>("#river-action:not(:disabled)") ?? controls.querySelector<HTMLElement>(".river-panel") : null);
    target?.focus({ preventScroll: true });
  }

  /** Moves the pup and the pressed state in place, so the pup's CSS transition slides it. */
  function syncScene(): void {
    const el = scene();
    const p = deps.current();
    const pup = el?.querySelector<HTMLElement>(".river-pup");
    if (!el || !pup) { drawScene(false); return; }
    pup.dataset.spot = p.fishing.spot ?? "none";
    for (const sign of el.querySelectorAll<HTMLElement>("[data-river-spot]")) {
      sign.setAttribute("aria-pressed", String(sign.dataset.riverSpot === p.fishing.spot));
    }
  }

  // Choosing a spot is not progress (last writer wins), so there is no catch-up; it persists once.
  function pick(spot: Spot): void {
    caster.reset();
    note = null; // the pup's goodbye gives way to the new spot's line
    chooseSpot(deps.current(), spot);
    const before = deps.current();
    deps.persist();
    // An adopted save replaced the progress: main.ts already redrew the page from it (the river refreshed, or stopped
    // when that save is elsewhere), so there is nothing more to draw here.
    if (deps.current() !== before || !shown) return;
    syncScene();
    drawControls();
  }

  /** Redraws the shown river from `current()` (an adopted save, a purchase). Nothing while the page shows another place. */
  function refresh(): void {
    caster.reset();
    note = null;
    if (!shown) return;
    drawScene(false);
    drawControls(true);
  }

  /**
   * A tap on a creature while idle. Unfound: catch up with storage (an adopted save is shown as it is, nothing found
   * here), find it through `findCreature`, one save, then the pup's line. Found: only the pup's line, nothing written.
   */
  function meet(id: CreatureId): void {
    if (!caster.allow()) return;
    const name = creatures[id].name;
    if (deps.current().fishing.seen[id] !== undefined) { say(riverCopy.again(name), id); return; }
    if (deps.catchUp()) { refresh(); return; }
    const p = deps.current();
    if (!findCreature(p, id, deps.day())) { drawScene(false); return; }
    const saved = deps.persist();
    // The save adopted another tab's save (nothing is found here) or failed: draw what the progress now holds.
    if (!saved || deps.current() !== p) { refresh(); return; }
    say(riverCopy.found(name), id);
    deps.changed();
  }

  /** Shows the pup's creature line in the status and the live region (the found creature's button is redrawn too). */
  function say(html: string, id: CreatureId): void {
    note = { html, live: plainText(html) };
    drawScene(false);
    drawControls();
    scene()?.querySelector<HTMLElement>(`[data-creature="${id}"]`)?.focus({ preventScroll: true }); // the redraw replaced the button the child tapped
  }

  controls.addEventListener("click", (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>("button");
    if (!shown || !button || !controls.contains(button) || !controls.querySelector(".river-controls")) return;
    switch (button.id) {
      case "river-action": caster.action(button); break;
      case "river-release": caster.release(); break;
      case "river-grant-done": caster.closeGrant(); break;
      case "river-shop": if (!caster.state.cast && caster.allow()) deps.openShop(); break;
      case "river-board": if (!caster.state.cast && caster.allow()) deps.openBoard(); break;
    }
  });

  return {
    render() {
      caster.reset();
      note = null;
      shown = true;
      const p = deps.current();
      const arriving = rodTier(p) === 0;
      drawScene(arriving && !deps.reducedMotion());
      drawControls(true);
      if (arriving) deps.speak(riverCopy.arrival);
    },
    refresh,
    stop() { caster.reset(); note = null; shown = false; },
  };
}
