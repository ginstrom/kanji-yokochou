import wateringCan from "./assets/sprites/watering_can.png";
import { catalog, seedIds } from "./catalog";
import type { DecorationId, ToolId, ToyId } from "./catalog";
import type { Progress } from "./progress";
import { seedCount } from "./rewards";
import { ruby } from "./scenes";
import { toyCopy, toyRowsHtml } from "./toy-view";

// もちもの (step 18, design §4.4 and §A.3): the seeds, tools, decorations and toys the player holds, built from `Progress`
// alone. Actions happen on the board, except あそぶ on a toy (step 23b), offered only in the garden. The garden and the
// 手帳 おもいで fold open the same dialog.

/** Design §A.3 (provisional where the appendix has no line). Ruby HTML. */
export const inventoryCopy = {
  title: `${ruby("持", "も")}ち${ruby("物", "もの")}`,
  seeds: ruby("種", "たね"),
  tools: ruby("道具", "どうぐ"),
  decorations: `${ruby("飾", "かざ")}り`,
  placed: `${ruby("飾", "かざ")}っている`,
  noSeeds: `${ruby("種", "たね")}が ないよ。${ruby("収穫", "しゅうかく")} すると ${ruby("種", "たね")}が とれるよ。`,
  noDecorations: "まだ ないよ。",
  wateringCan: "じょうろ",
  close: `${ruby("閉", "と")}じる`,
} as const;

const item = (art: string, name: string, note = ""): string =>
  `<li class="inventory-item"><img src="${art}" width="32" height="32" alt=""><span class="inventory-name">${name}</span>${note}</li>`;

const list = (items: string[], empty: string): string =>
  items.length === 0 ? `<p class="inventory-empty">${empty}</p>` : `<ul class="inventory-list">${items.join("")}</ul>`;

const section = (id: string, heading: string, body: string): string =>
  `<section id="${id}" aria-labelledby="${id}-heading"><h3 id="${id}-heading">${heading}</h3>${body}</section>`;

/** Every decoration standing in the garden or in front of the house. */
const placedDecorations = (p: Progress): Set<string> => {
  const placed = new Set<string>();
  for (const id of [...Object.values(p.placements.garden), ...Object.values(p.placements.front)]) if (id) placed.add(id);
  return placed;
};

/**
 * The dialog's inner HTML. Seeds with a count of 0 are left out; the watering can and the こて are always listed (neither is stored for everyone; a stored trowel is not listed twice).
 * `playable`: toys get an あそぶ button (the garden); elsewhere the list stays read-only.
 */
export function inventoryHtml(p: Progress, playable = false): string {
  const seeds = seedIds.filter((id) => seedCount(p, id) > 0)
    .map((id) => item(catalog[id].art, catalog[id].name, `<span class="inventory-count">×${seedCount(p, id)}</span>`));
  const tools = [item(wateringCan, inventoryCopy.wateringCan),
    item(catalog.trowel.art, catalog.trowel.name),
    ...p.inventory.tools.filter((id: ToolId) => id !== "trowel").map((id: ToolId) => item(catalog[id].art, catalog[id].name))];
  const placed = placedDecorations(p);
  const decorations = p.inventory.decorations.map((id: DecorationId) =>
    item(catalog[id].art, catalog[id].name, placed.has(id) ? `<span class="inventory-placed">${inventoryCopy.placed}</span>` : ""));
  return `<header>
    <h2 id="inventory-title" tabindex="-1">${inventoryCopy.title}</h2>
    <button type="button" class="quiet-button" data-inventory-close>${inventoryCopy.close}</button>
  </header>
  ${section("inventory-seeds", inventoryCopy.seeds, list(seeds, inventoryCopy.noSeeds))}
  ${section("inventory-tools", inventoryCopy.tools, list(tools, ""))}
  ${section("inventory-decorations", inventoryCopy.decorations, list(decorations, inventoryCopy.noDecorations))}
  ${section("inventory-toys", toyCopy.toys, toyRowsHtml(p, playable))}`;
}

/** Step 23b: what the dialog needs to offer あそぶ. */
export interface InventoryToys {
  /** True while toys may be played (the garden): rows get an あそぶ button. */
  playable: () => boolean;
  /** あそぶ on `toy` (catch-up, `useToy`, save, then the scene). */
  play: (toy: ToyId) => void;
  /** Focus after closing when the opener is gone or hidden (another tab's save moved the page). */
  fallback: () => HTMLElement | null;
}

export interface InventoryView {
  open(opener?: HTMLElement): void;
  /** Redraws an open dialog from the current save (after a play, or another tab's save), keeping focus in it. */
  refresh(): void;
  close(): void;
  isOpen(): boolean;
}

/**
 * Wires the `<dialog>`. `open(opener)` fills it from the current save, moves focus to the heading and returns focus to
 * the opener on close (Escape and the close button both close it). Safari does not focus a clicked button, so the last
 * clicked button is remembered when nothing else holds focus.
 */
export function mountInventory(dialog: HTMLDialogElement, current: () => Progress, toys?: InventoryToys): InventoryView {
  let opener: HTMLElement | null = null;
  const draw = () => { dialog.innerHTML = inventoryHtml(current(), toys?.playable() ?? false); };
  let clicked: HTMLElement | null = null;
  document.addEventListener("click", (event) => {
    clicked = (event.target as Element).closest<HTMLElement>("button");
  }, true);
  dialog.addEventListener("click", (event) => {
    const target = event.target as Element;
    if (target.closest("[data-inventory-close]")) dialog.close();
    const play = target.closest<HTMLElement>("[data-toy-play]");
    if (play && toys) toys.play(play.dataset.toyPlay as ToyId);
  });
  dialog.addEventListener("close", () => {
    const back = opener;
    opener = null;
    dialog.innerHTML = ""; // nothing stays in the page while closed (the write-card mask, step 06)
    setTimeout(() => {
      // The opener can be gone or hidden once another tab's save moved the page: focus its heading, never <body>.
      const target = back?.isConnected && back.getClientRects().length > 0 ? back : toys?.fallback() ?? null;
      target?.focus({ preventScroll: true });
    });
  });
  return {
    open(from) {
      if (dialog.open) return;
      const active = document.activeElement;
      const plain = active instanceof HTMLElement && active !== document.body && !(active instanceof HTMLDialogElement);
      opener = from ?? (plain ? active : clicked);
      draw();
      dialog.showModal();
      dialog.querySelector<HTMLElement>("#inventory-title")!.focus({ preventScroll: true });
    },
    refresh() {
      if (!dialog.open) return;
      const was = (document.activeElement as HTMLElement | null)?.dataset?.toyPlay;
      draw();
      const back = (was && dialog.querySelector<HTMLElement>(`[data-toy-play="${was}"]`)) || dialog.querySelector<HTMLElement>("#inventory-title");
      back?.focus({ preventScroll: true });
    },
    close() { if (dialog.open) dialog.close(); },
    isOpen: () => dialog.open,
  };
}
