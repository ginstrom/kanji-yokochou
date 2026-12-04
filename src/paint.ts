import type { Painting } from "./progress";
import { colorLabels, colors, ruby } from "./scenes";
import type { PaintColor } from "./scenes";

/** Bare kanji for the mailbox `aria-label` (§A.2.6). */
const colorNames: Record<PaintColor, string> = { white: "白", red: "赤", blue: "青" };

function flower(color: PaintColor): string {
  return `<span class="paint-flower" data-color="${color}"></span>`;
}

export function mailboxArt(body: PaintColor, decal: PaintColor | null): string {
  const label = `${colorNames[body]}い ポスト${decal ? `、${colorNames[decal]}い 花` : ""}`;
  return `<span class="mailbox-art" data-color="${body}" role="img" aria-label="${label}">${decal ? flower(decal) : ""}</span>`;
}

function palette(field: string, selected: PaintColor | null, allowNone = false): string {
  return `<div class="swatches">
    ${colors.map((color) => `<button type="button" data-${field}="${color}" aria-pressed="${color === selected}">
      <span class="swatch" data-color="${color}" aria-hidden="true"></span>${colorLabels[color]}</button>`).join("")}
    ${allowNone ? `<button type="button" data-${field}="none" aria-pressed="${selected === null}">なし</button>` : ""}
  </div>`;
}

export function renderOrder(paint: Painting): string {
  const preview = `<div class="door-art" data-color="${paint.door ?? "bare"}" aria-hidden="true">
    ${paint.flower ? flower(paint.flower) : ""}${paint.flower && paint.count === 2 ? flower(paint.flower) : ""}
  </div>`;
  return `<div class="paint-station">
    ${preview}
    <div class="paint-picks">
      <fieldset><legend>${ruby("戸", "と")}の ${ruby("色", "いろ")}</legend>${palette("door", paint.door)}</fieldset>
      <fieldset><legend>${ruby("花", "はな")}の ${ruby("色", "いろ")}</legend>${palette("flower", paint.flower)}</fieldset>
      <fieldset><legend>${ruby("花", "はな")}の ${ruby("数", "かず")}</legend>
        <div class="swatches">
          <button type="button" data-count="1" aria-pressed="${paint.count === 1}">ひとつ</button>
          <button type="button" data-count="2" aria-pressed="${paint.count === 2}">ふたつ</button>
        </div>
      </fieldset>
    </div>
  </div>
  <div class="choices single"><button type="button" data-action="submit" ${paint.door && paint.flower && paint.count ? "" : "disabled"}>${ruby("届", "とど")}ける</button></div>`;
}

export function renderMailbox(body: PaintColor, decal: PaintColor | null): string {
  return `<div class="paint-station">
    <div class="mailbox-stand">${mailboxArt(body, decal)}</div>
    <div class="paint-picks">
      <fieldset><legend>ポストの ${ruby("色", "いろ")}</legend>${palette("body", body)}</fieldset>
      <fieldset><legend>${ruby("花", "はな")}の ${ruby("色", "いろ")}</legend>${palette("decal", decal, true)}</fieldset>
    </div>
  </div>`;
}

/** The studio's door picker. `intro` is off while the painter's invitation line already says the same thing. */
export function renderStudioDoor(color: PaintColor | null, intro = true): string {
  return `${intro ? `<p class="intro">おうちの ${ruby("戸", "と")}を、${ruby("好", "す")}きな ${ruby("色", "いろ")}に ぬろう。</p>` : ""}
    <div class="paint-station">
      <div class="door-art" data-color="${color ?? "bare"}" aria-hidden="true"></div>
      <div class="paint-picks"><fieldset><legend>${ruby("戸", "と")}の ${ruby("色", "いろ")}</legend>${palette("home-door", color)}</fieldset></div>
    </div>`;
}
