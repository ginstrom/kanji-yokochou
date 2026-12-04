import grabBagArt from "./assets/sprites/grab_bag.png";
import sparkArt from "./assets/sprites/fx_spark__main.png";
import sparkTwigArt from "./assets/sprites/fx_spark__twig.png";
import bubbleArt from "./assets/sprites/fx_bubble.png";
import pinwheelMainArt from "./assets/sprites/toy_pinwheel__main.png";
import pinwheelSpinArt from "./assets/sprites/toy_pinwheel__spin.png";
import pupArt from "./assets/sprites/trainee.png";
import laneArt from "./assets/sprites/lane_world.png";
import { catalog, toyIds } from "./catalog";
import type { ToyId } from "./catalog";
import { dayReading } from "./minigames/shuji";
import type { Progress } from "./progress";
import { toyCount, useToy } from "./rewards";
import { ruby } from "./scenes";
import { createTapGuard } from "./tap-guard";

// Step 23b: the おたのしみ ぶくろ's toys. The bag is a section of むぎの 納屋 (shop-view.ts); this module holds its copy,
// the おもちゃ rows of 持ち物, the play scene (3–5 s, skippable, a still frame under reduced motion) and the 手帳 おもいで
// list. Toys only ever change through `rewards.ts` (`pickGrab`, `useToy`). Every line is provisional (user copy review).

const name = (toy: ToyId): string => catalog[toy].name;

/** Provisional copy (step 23b). Ruby HTML; never a word about rarity, chance or time running out. */
export const toyCopy = {
  bagTitle: `おたのしみ ${ruby("袋", "ぶくろ")}`,
  bagNote: `${ruby("一日", "いちにち")} ${ruby("一", "ひと")}つ、ただで もらえるよ。`,
  bagOpen: `${ruby("開", "あ")}ける`,
  ask: `なにが ${ruby("出", "で")}るかな？`,
  pick: `${ruby("手", "て")}を ${ruby("入", "い")}れる`,
  cancel: "やめる",
  got: (toy: ToyId): string => `${name(toy)}が ${ruby("出", "で")}たよ！`,
  gotNote: `${ruby("持", "も")}ち${ruby("物", "もの")}で ${ruby("遊", "あそ")}べるよ。`,
  done: `${ruby("閉", "と")}じる`,
  tomorrow: `また ${ruby("明日", "あした")}！`,
  toys: "おもちゃ",
  play: `${ruby("遊", "あそ")}ぶ`,
  playHere: `${ruby("畑", "はたけ")}で ${ruby("遊", "あそ")}べるよ`,
  noToys: "まだ ないよ。",
  skip: "とばす",
  /** The scene in words: shown under the picture and read by screen readers in place of it. */
  scene: {
    sparkler: `ぱちぱち、ぱちぱち。${ruby("小", "ちい")}さな ${ruby("火", "ひ")}の ${ruby("玉", "たま")}から、${ruby("光", "ひかり")}の ${ruby("花", "はな")}が さいたよ。${ruby("最後", "さいご")}は ぽとり。`,
    bubbles: `ふーっ。シャボン${ruby("玉", "だま")}が ふわふわ、${ruby("空", "そら")}へ のぼって いったよ。`,
    pinwheel: `${ruby("風", "かぜ")}が ふいて、かざぐるまが くるくる ${ruby("回", "まわ")}ったよ。`,
    balloon: `ぽーん、ぽーん。${ruby("紙", "かみ")}ふうせんを ${ruby("高", "たか")}く ついたよ。`,
  } satisfies Record<ToyId, string>,
  ended: (toy: ToyId): string => `${name(toy)}の ${ruby("思", "おも")}い${ruby("出", "で")}が ${ruby("手帳", "てちょう")}に ${ruby("残", "のこ")}ったよ。`,
  /** The 手帳 line after the date: what the child did. */
  did: {
    sparkler: `${ruby("線香花火", "せんこうはなび")}を した`,
    bubbles: `シャボン${ruby("玉", "だま")}を とばした`,
    pinwheel: `かざぐるまを ${ruby("回", "まわ")}した`,
    balloon: `${ruby("紙", "かみ")}ふうせんで ${ruby("遊", "あそ")}んだ`,
  } satisfies Record<ToyId, string>,
  memoriesTitle: `おもちゃの ${ruby("思", "おも")}い${ruby("出", "で")}`,
} as const;

/** Ruby HTML to the words an `aria-label` uses: bare kanji, no readings. */
const bare = (html: string): string => html.replace(/<rt[^>]*>.*?<\/rt>/g, "").replace(/<[^>]+>/g, "");

// ── The bag (a section of the shop) ──────────────────────────────────────────

/** The bag's row in the shop: the free pick while today's is not taken, else a calm 「また あした！」. */
export function bagRowHtml(taken: boolean): string {
  const end = taken
    ? `<span class="shop-note grab-tomorrow">${toyCopy.tomorrow}</span>`
    : `<button type="button" class="shop-buy grab-open" data-grab-open aria-label="${bare(toyCopy.bagTitle)}を ${bare(toyCopy.bagOpen)}">${toyCopy.bagOpen}</button>`;
  return `<li class="shop-row grab-row" data-grab-row><img class="shop-art" src="${grabBagArt}" width="32" height="32" alt="">`
    + `<span class="shop-name grab-note">${toyCopy.bagNote}</span>${end}</li>`;
}

/** The bag's card: the ask (pick on the left, やめる on the right) or the result (one button, on the right). */
export function bagCardHtml(card: "ask" | { toy: ToyId }): string {
  if (card === "ask") {
    return `<div class="shop-confirm grab-card" role="alertdialog" aria-modal="true" aria-labelledby="grab-ask">
    <img class="grab-card-art" src="${grabBagArt}" width="64" height="64" alt="">
    <p id="grab-ask">${toyCopy.ask}</p>
    <div class="shop-confirm-buttons"><button type="button" class="shop-yes" data-grab-pick>${toyCopy.pick}</button>`
      + `<button type="button" class="quiet-button shop-no" data-grab-cancel>${toyCopy.cancel}</button></div></div>`;
  }
  // The pick's place stays empty: the second tap of a double tap on 手を 入れる lands on nothing.
  return `<div class="shop-confirm grab-card" role="alertdialog" aria-modal="true" aria-labelledby="grab-result">
    <img class="grab-card-art" src="${catalog[card.toy].art}" width="64" height="64" alt="">
    <p id="grab-result" tabindex="-1">${toyCopy.got(card.toy)}</p>
    <p class="grab-where">${toyCopy.gotNote}</p>
    <div class="shop-confirm-buttons"><span class="grab-gap" aria-hidden="true"></span>`
    + `<button type="button" class="quiet-button shop-no" data-grab-done>${toyCopy.done}</button></div></div>`;
}

// ── 持ち物 ─────────────────────────────────────────────────────────────────

/**
 * The おもちゃ section's body: each held toy with ×n and, in the garden, an あそぶ button; elsewhere a line saying where
 * to play (the scene belongs to the lane, and never opens over the desk).
 */
export function toyRowsHtml(p: Progress, playable: boolean): string {
  const held = toyIds.filter((toy) => toyCount(p, toy) > 0);
  if (held.length === 0) return `<p class="inventory-empty">${toyCopy.noToys}</p>`;
  const rows = held.map((toy) => {
    const end = playable
      ? `<button type="button" class="toy-play" data-toy-play="${toy}" aria-label="${bare(name(toy))}で ${bare(toyCopy.play)}">${toyCopy.play}</button>`
      : `<span class="toy-where">${toyCopy.playHere}</span>`;
    return `<li class="inventory-item toy-item"><img src="${catalog[toy].art}" width="32" height="32" alt="">`
      + `<span class="inventory-name">${name(toy)}</span><span class="inventory-count">×${toyCount(p, toy)}</span>${end}</li>`;
  });
  return `<ul class="inventory-list">${rows.join("")}</ul>`;
}

// ── 手帳 おもいで ──────────────────────────────────────────────────────────

/** 「12月4日」 for a game day, with the counting reading over 「{n}日」 (ついたち for the 1st). */
export function dateHtml(day: number): string {
  const date = new Date(day * 86_400_000);
  const month = date.getUTCMonth() + 1;
  const d = date.getUTCDate();
  const reading = d === 1 ? "ついたち" : dayReading(d);
  return `${month}${ruby("月", "がつ")}${reading ? ruby(`${d}日`, reading) : `${d}${ruby("日", "にち")}`}`;
}

/** The おもいで list items, newest first: 「12月4日　線香花火を した」. Empty with no memories. */
export function memoriesHtml(p: Progress): string {
  return [...p.memories].reverse().map((m) => `<li>${dateHtml(m.day)}　${toyCopy.did[m.toy]}</li>`).join("");
}

// ── The play scene ─────────────────────────────────────────────────────────

/** How long a scene plays before its end line (3–5 s). */
export const sceneMs = 4_000;

const many = (n: number, make: (i: number) => string): string => Array.from({ length: n }, (_, i) => make(i)).join("");
const img = (src: string, className: string, i?: number): string =>
  `<img src="${src}" class="${className}" alt="" draggable="false"${i === undefined ? "" : ` style="--i:${i}"`}>`;

/** The picture: the lane, the pup and the toy's own parts. CSS animates them; under reduced motion it is one still frame. */
function stageHtml(toy: ToyId, still: boolean): string {
  let parts: string;
  switch (toy) {
    case "sparkler":
      parts = `<span class="toy-dusk"></span>${img(catalog.sparkler.art, "toy-held")}<span class="toy-bead"></span>`
        + many(8, (i) => img(i % 2 ? sparkTwigArt : sparkArt, "toy-spark", i));
      break;
    case "bubbles":
      parts = img(catalog.bubbles.art, "toy-held") + many(7, (i) => img(bubbleArt, "toy-bubble", i));
      break;
    case "pinwheel":
      parts = many(3, (i) => `<i class="toy-wind" style="--i:${i}"></i>`)
        + `<span class="toy-wheel">${img(pinwheelMainArt, "toy-wheel-a")}${img(pinwheelSpinArt, "toy-wheel-b")}</span>`;
      break;
    case "balloon":
      parts = img(catalog.balloon.art, "toy-ball");
      break;
  }
  return `<div class="toy-stage" data-toy="${toy}" aria-hidden="true"${still ? " data-still" : ""} style="--lane:url('${laneArt}')">`
    + `${parts}${img(pupArt, "toy-pup")}</div>`;
}

/** The dialog's inner HTML: heading, picture, the scene in words, then (at the end) the memory line. */
export function sceneHtml(toy: ToyId, ended: boolean, still = ended): string {
  return `<div class="toy-scene" data-toy="${toy}" data-phase="${ended ? "end" : "play"}">
    <h2 id="toy-scene-title" tabindex="-1">${name(toy)}</h2>
    ${stageHtml(toy, still)}
    <p id="toy-scene-text" class="toy-caption">${toyCopy.scene[toy]}</p>
    <p class="toy-ended" role="status">${ended ? toyCopy.ended(toy) : ""}</p>
    <button type="button" class="toy-scene-button" data-toy-skip>${ended ? toyCopy.done : toyCopy.skip}</button>
  </div>`;
}

export interface ToySceneDeps {
  /** True under `prefers-reduced-motion: reduce`: the still frame and the end line at once. */
  reducedMotion: () => boolean;
  /** The toy's sound cue; the page plays it only when sound is on. */
  sound: (toy: ToyId) => void;
  /** Where focus goes when the scene closes (持ち物, or the page's heading). */
  returnTo: () => HTMLElement | null;
}

export interface ToyScene { play(toy: ToyId): void; close(): void; isOpen(): boolean }

/**
 * The play scene in its own `<dialog>` over 持ち物. A tap anywhere on it (or its button) skips to the end; the next tap
 * closes it. Taps within 400 ms of opening (the second half of a double tap on あそぶ) or of a skip do nothing.
 */
export function mountToyScene(dialog: HTMLDialogElement, deps: ToySceneDeps): ToyScene {
  const guard = createTapGuard(() => performance.now());
  let toy: ToyId | null = null;
  let phase: "play" | "end" = "play";
  let timer: ReturnType<typeof setTimeout> | undefined;

  function end(): void {
    clearTimeout(timer);
    if (toy === null || !dialog.open) return;
    phase = "end";
    dialog.innerHTML = sceneHtml(toy, true, deps.reducedMotion());
    dialog.querySelector<HTMLElement>(".toy-scene-button")?.focus({ preventScroll: true });
  }

  dialog.addEventListener("click", (event) => {
    const hit = (event.target as Element).closest<HTMLElement>("button, .toy-stage");
    if (!hit || toy === null || !guard.allow()) return;
    if (phase === "play") end();
    else dialog.close();
  });
  dialog.addEventListener("close", () => {
    clearTimeout(timer);
    toy = null;
    dialog.innerHTML = "";
    setTimeout(() => deps.returnTo()?.focus({ preventScroll: true }));
  });

  return {
    play(next) {
      if (dialog.open) return;
      toy = next;
      guard.arm();
      const still = deps.reducedMotion();
      phase = still ? "end" : "play";
      dialog.innerHTML = sceneHtml(next, still);
      dialog.showModal();
      dialog.querySelector<HTMLElement>("#toy-scene-title")?.focus({ preventScroll: true });
      deps.sound(next);
      if (!still) timer = setTimeout(end, sceneMs);
    },
    close() { if (dialog.open) dialog.close(); },
    isOpen: () => dialog.open,
  };
}

export interface ToyPlayDeps {
  current: () => Progress;
  /** Re-reads storage and adopts a save this tab is behind; true when it adopted one (as the shop does before buying). */
  catchUp: () => boolean;
  /** One `saveUnlessBehind` write; it may adopt a newer stored save instead (then `current()` is a new object). */
  persist: () => boolean;
  day: () => number;
  /** True while a toy may be played here (`shopAvailable`: the garden, the map closed). */
  available: () => boolean;
  /** Redraws 持ち物 (and re-masks) after a play or an adopted save. */
  changed: () => void;
  scene: Pick<ToyScene, "play">;
}

/**
 * The あそぶ button: catch up with storage first (a toy another tab played must not play again here), then `useToy` in
 * one save, then the scene. Nothing plays when the save adopted another tab's save or failed. Shares one 400 ms guard.
 */
export function createToyPlayer(deps: ToyPlayDeps): (toy: ToyId) => boolean {
  const guard = createTapGuard(() => performance.now());
  return (toy) => {
    if (!guard.allow() || !deps.available()) return false;
    if (deps.catchUp()) {
      deps.changed();
      return false;
    }
    const progress = deps.current();
    if (!useToy(progress, toy, deps.day())) return false;
    const saved = deps.persist();
    const adopted = deps.current() !== progress;
    deps.changed();
    if (!saved || adopted || !deps.available()) return false;
    deps.scene.play(toy);
    return true;
  };
}
