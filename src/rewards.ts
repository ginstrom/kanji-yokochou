import { catalog, grantSpec, rates, validGrantId } from "./catalog";
import type { CatalogId, DecorationId, GrantId, GrantSpec, SeedId, ToolId } from "./catalog";
import type { Kanji10, KanjiSkill } from "./curriculum";
import type { Progress } from "./progress";
import { practiceRanks } from "./ranks";

export type { FrontSpot } from "./catalog";

// The only writer of wallet.earned, wallet.spent, inventory and grants (design 5.7). Mutates in place; the caller persists once.
// Nothing here imports the trial: rewards never feed evidence.

export const seedCount = (p: Progress, seed: SeedId): number => p.inventory.seeds[seed] ?? 0;

export function addSeeds(p: Progress, seed: SeedId, count: number): void {
  if (!Number.isSafeInteger(count) || count <= 0) return;
  p.inventory.seeds[seed] = seedCount(p, seed) + count;
}

export function takeSeed(p: Progress, seed: SeedId): boolean {
  const n = seedCount(p, seed);
  if (n <= 0) return false;
  p.inventory.seeds[seed] = n - 1;
  return true;
}

export function owns(p: Progress, id: ToolId | DecorationId): boolean {
  return (p.inventory.tools as string[]).includes(id) || (p.inventory.decorations as string[]).includes(id);
}

/** Adds a spec's items and どんぐり. Seeds stack; a tool or decoration already held is never added twice. */
function give(p: Progress, spec: GrantSpec): void {
  for (const { id: item, count } of spec.items) {
    const entry = catalog[item];
    if (entry.kind === "seed") addSeeds(p, item as SeedId, count);
    else if (!owns(p, item as ToolId | DecorationId)) {
      if (entry.kind === "tool") p.inventory.tools.push(item as ToolId);
      else p.inventory.decorations.push(item as DecorationId);
    }
  }
  if (spec.acorns > 0) p.wallet.earned += spec.acorns;
}

/** Applies the grant once per ID. Returns the spec, or null when already granted or the ID has no spec. */
export function grant(p: Progress, id: GrantId, day: number): GrantSpec | null {
  if (p.grants[id] !== undefined) return null;
  const spec = grantSpec(id, p);
  if (!spec) return null;
  give(p, spec);
  p.grants[id] = day;
  return spec;
}

/** True when the spec gives the player something to list in Mugi's letter. */
const visible = (spec: GrantSpec | null): boolean => spec !== null && (spec.items.length > 0 || spec.acorns > 0);

/**
 * Pays, once, what an existing save already earned (design 5.7): every held rank tier, the finished seedling and
 * painter's order, the raincoat, the first harvest and the badge. Safe on every load: it grants only what is owed and
 * writes nothing when nothing is. Returns the IDs newly granted; when any of them gave something, the letter note is
 * queued for `day` (an unseen earlier day is kept, so a second back pay never hides the first). The v4 migration records
 * `badge:collar-10` without the lantern, so a held badge whose lantern is missing is completed here, once, and restamped
 * to `day` so the note lists it. Reads only `Progress` fields; the trial is never touched.
 */
export function backPay(p: Progress, day: number): GrantId[] {
  const owed: GrantId[] = [];
  for (const [kanji, rank] of Object.entries(p.ranks.shuji)) {
    for (const tier of practiceRanks.slice(0, rank?.cleared ?? 0)) owed.push(`rank:shuji:${kanji as Kanji10}:${tier}`);
  }
  if (p.evidence.sprout) owed.push("quest:sprout");
  if (p.evidence.paint) owed.push("quest:paint");
  if (p.raincoat.earned) owed.push("quest:park");
  if (p.garden.harvested > 0) owed.push("quest:first-harvest");
  if (p.badges["collar-10"]) owed.push("badge:collar-10");

  const paid: GrantId[] = [];
  const listed: GrantId[] = [];
  for (const id of owed) {
    const spec = grant(p, id, day);
    if (spec) {
      paid.push(id);
      if (visible(spec)) listed.push(id);
    } else if (id === "badge:collar-10" && !owns(p, "lantern-hanamaru")) {
      give(p, grantSpec(id, p)!);
      p.grants[id] = day;
      paid.push(id);
      listed.push(id);
    }
  }
  if (listed.length > 0) {
    // The letter lists exactly what back pay granted, so rewards earned in play are never counted as back pay.
    p.notes = { backPay: p.notes.backPay === null ? day : Math.min(p.notes.backPay, day), backPayIds: [...new Set([...(p.notes.backPayIds ?? []), ...listed])] };
  }
  return paid;
}

/**
 * Mugi's letter (design 4.5): what back pay granted since the note was queued, once. Clears the note (the caller
 * persists). The story packets and recorded-only grants are never recorded, so they are never listed.
 */
export function takeBackPayNote(p: Progress): GrantId[] {
  if (p.notes.backPay === null) return [];
  const ids = (p.notes.backPayIds ?? []).filter((id) => validGrantId(id) && !id.startsWith("story:") && visible(grantSpec(id, p)));
  p.notes = { backPay: null };
  return [...new Set(ids)];
}

export type EarnReason = { visit: KanjiSkill } | { bonus: true } | { harvest: true };

/** どんぐり earned − spent. */
export const balance = (p: Progress): number => p.wallet.earned - p.wallet.spent;

/** Pays one reason on `day` under the §5.9 caps (wallet.today); returns the どんぐり added. Never writes `spent`. */
export function earn(p: Progress, reason: EarnReason, day: number): number {
  const w = p.wallet;
  if (w.today.day !== day) w.today = { day, cards: [], bonus: false };
  let paid = 0;
  if ("visit" in reason) {
    if (!w.today.cards.includes(reason.visit)) {
      w.today.cards.push(reason.visit);
      paid = rates.visit;
    }
  } else if ("bonus" in reason) {
    if (!w.today.bonus) {
      w.today.bonus = true;
      paid = rates.dailyBonus;
    }
  } else paid = rates.harvest;
  w.earned += paid;
  return paid;
}

/** Mugi's shed (design 4.5): seeds, then the sprinkler, then decorations. The trowel and the hanamaru lantern are never sold. */
export const shopOffers: readonly CatalogId[] =
  ["flower", "komatsuna", "red-flower", "blue-flower", "daikon", "sprinkler", "scarecrow", "lantern", "tanuki"];

/**
 * Buys one of `id` for its price (design 5.7): the only writer of `wallet.spent`. False, with nothing changed, for an
 * id not on offer, a unique item already held, or a price above the balance. A purchase is not a grant: `grants` and
 * `earned` are never touched. Items are only ever added, so `isBehind`'s inventory rule (step 20) still holds.
 */
export function buy(p: Progress, id: CatalogId): boolean {
  if (!shopOffers.includes(id)) return false;
  const entry = catalog[id];
  if (entry.price === null || balance(p) < entry.price) return false;
  if (entry.kind !== "seed" && owns(p, id as ToolId | DecorationId)) return false;
  p.wallet.spent += entry.price;
  if (entry.kind === "seed") addSeeds(p, id as SeedId, 1);
  else if (entry.kind === "tool") p.inventory.tools.push(id as ToolId);
  else p.inventory.decorations.push(id as DecorationId);
  return true;
}
