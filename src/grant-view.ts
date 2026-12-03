import acorn from "./assets/sprites/acorn.png";
import { catalog, grantSpec, seedIds } from "./catalog";
import type { CatalogId, GrantId, GrantSpec } from "./catalog";
import type { Progress } from "./progress";
import { ruby } from "./scenes";

// Grant cards and Mugi's letter (step 20, design 4.5). Pure HTML builders: the garden and the paint stall place them.
// Nothing here names a kanji of the 習字 ledger, so a rank grant can never reveal a hidden write card's target.

const sprite = (art: string): string => `<img src="${art}" width="24" height="24" alt="" class="grant-sprite">`;

const itemLine = (id: CatalogId, count: number): string => {
  const entry = catalog[id];
  return `<span class="grant-item">${sprite(entry.art)}${entry.name}${entry.stackable ? ` ×${count}` : ""}</span>`;
};

/** A small card for a grant that happens where the player is: the items, then the speaker's line. Empty when there is nothing to show. */
export function grantCardHtml(spec: GrantSpec): string {
  if (spec.items.length === 0 && spec.acorns === 0) return "";
  return `<span class="grant-card">${spec.items.map((item) => itemLine(item.id, item.count)).join(" ")}`
    + (spec.line ? ` <span class="grant-line">${spec.line}</span>` : "") + `</span>`;
}

export const letterHead = `むぎからの お${ruby("手紙", "てがみ")}：これまで がんばった ${ruby("分", "ぶん")}、とって おいたよ。`;

/** Mugi's one-time note listing what arrived: items (seeds summed), one どんぐり total, and any teacher line. */
export function letterHtml(ids: readonly GrantId[], p: Progress): string {
  const specs = ids.map((id) => grantSpec(id, p)).filter((spec): spec is GrantSpec => spec !== null);
  const teacher = ids.filter((id) => id.startsWith("badge:")).map((id) => grantSpec(id, p)?.line);
  const counts = new Map<CatalogId, number>();
  for (const spec of specs) for (const { id, count } of spec.items) counts.set(id, (counts.get(id) ?? 0) + count);
  const acorns = specs.reduce((sum, spec) => sum + spec.acorns, 0);
  const order: CatalogId[] = [...seedIds, ...Object.keys(catalog).filter((id) => !(seedIds as readonly string[]).includes(id)) as CatalogId[]];
  const rows = order.filter((id) => counts.has(id)).map((id) => `<li>${itemLine(id, counts.get(id)!)}</li>`);
  if (acorns > 0) rows.push(`<li><span class="grant-item">${sprite(acorn)}どんぐり ${acorns}</span></li>`);
  const lines = teacher.filter((line) => line).map((line) => `<p class="letter-line">${line}</p>`);
  return `<div class="letter-card" role="status"><p class="letter-head">${letterHead}</p> `
    + `<ul class="letter-list">${rows.join(" ")}</ul> ${lines.join("")}</div>`;
}
