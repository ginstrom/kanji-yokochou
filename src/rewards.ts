import { catalog, decorationIds, frontSpots, grantSpec, rates, shops, validGrantId } from "./catalog";
import type { BaitId, CatalogId, DecorationId, FrontSpot, GrantId, GrantSpec, SeedId, ShopId, ToolId, ToyId } from "./catalog";
import type { Kanji10, KanjiSkill } from "./curriculum";
import type { Progress } from "./progress";
import { practiceRanks } from "./ranks";
import { assertNever } from "./assert-never";

export type { FrontSpot } from "./catalog";
export { grabPrize } from "./catalog";

// The only writer of wallet.earned, wallet.spent, inventory (bait included: worms leave only through takeBait), grants
// and memories (design 5.7, step 23b, river-fishing R11). Mutates in place; the caller persists once.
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

/**
 * The one place an item enters the inventory, by its catalog kind. Seeds and toys stack; bait stacks up to
 * `rates.baitCap` (any excess is dropped); a tool or decoration already held is never added twice. A new `ItemKind`
 * fails to compile here until it says where it is stored.
 */
export function addItem(p: Progress, id: CatalogId, count: number): void {
  const entry = catalog[id];
  switch (entry.kind) {
    case "seed":
      addSeeds(p, id as SeedId, count);
      return;
    case "toy":
      p.inventory.toys[id as ToyId] = toyCount(p, id as ToyId) + count;
      return;
    case "tool":
      if (!owns(p, id as ToolId)) p.inventory.tools.push(id as ToolId);
      return;
    case "decoration":
      if (!owns(p, id as DecorationId)) p.inventory.decorations.push(id as DecorationId);
      return;
    case "bait":
      if (!Number.isSafeInteger(count) || count <= 0) return;
      p.inventory.bait[id as BaitId] = Math.min(rates.baitCap, baitCount(p, id as BaitId) + count);
      return;
    default:
      return assertNever(entry.kind);
  }
}

/** Adds a spec's items and どんぐり through `addItem` (bait clamped to the cap; a held tool or decoration is not added twice). */
function give(p: Progress, spec: GrantSpec): void {
  for (const { id, count } of spec.items) addItem(p, id, count);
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
 * queued for `day` (an unseen earlier day is kept, so a second back pay never hides the first). A trial pass records the
 * collar badge only (trial.ts does not import this module), so the lantern is paid here, by `badge:collar-10`, once.
 * Reads only `Progress` fields; the trial is never touched.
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

/** How many of `bait` (default worms) the player holds. */
export const baitCount = (p: Progress, bait: BaitId = "worms"): number => p.inventory.bait[bait] ?? 0;

/** Uses one of `bait` (default worms), as a cast does: −1, or false with nothing changed when none is held. */
export function takeBait(p: Progress, bait: BaitId = "worms"): boolean {
  const n = baitCount(p, bait);
  if (n <= 0) return false;
  p.inventory.bait[bait] = n - 1;
  return true;
}

/** Why `buy` would refuse an item, or "ok" (river-fishing PD5: the shop rows read the same answer). */
export type BuyCheck = "ok" | "unavailable" | "held" | "requires" | "full" | "short";

const held = (p: Progress, id: CatalogId): boolean => owns(p, id as ToolId | DecorationId);

/**
 * Checked in this order: "unavailable" (not sold at `shop`, or never sold), "held" (unique and owned), "requires" (its
 * prerequisite is not owned), "full" (bait whose pack would cross `rates.baitCap`, PD4), "short" (price above the
 * balance), else "ok".
 */
export function buyCheck(p: Progress, id: CatalogId, shop: ShopId = "mugi"): BuyCheck {
  if (!shops[shop].includes(id)) return "unavailable";
  const entry = catalog[id];
  if (entry.price === null) return "unavailable";
  if (entry.unique && held(p, id)) return "held";
  if (entry.requires !== undefined && !held(p, entry.requires)) return "requires";
  if (entry.kind === "bait" && baitCount(p, id as BaitId) + (entry.pack ?? 1) > rates.baitCap) return "full";
  if (balance(p) < entry.price) return "short";
  return "ok";
}

/**
 * Buys one of `id` at `shop` (default Mugi's shed) for its price (design 5.7): the only writer of `wallet.spent`. False,
 * with nothing changed, unless `buyCheck` says "ok". Adds `pack` units (default 1), then each bonus item, all through
 * `addItem` (bait clamped to the cap). A purchase is not a grant: `grants` and `earned` are never touched. Tools and
 * decorations are only ever added, so `isBehind`'s rule 5a still holds.
 */
export function buy(p: Progress, id: CatalogId, shop: ShopId = "mugi"): boolean {
  if (buyCheck(p, id, shop) !== "ok") return false;
  const entry = catalog[id];
  p.wallet.spent += entry.price!;
  addItem(p, id, entry.pack ?? 1);
  for (const bonus of entry.bonus ?? []) addItem(p, bonus.id, bonus.count);
  return true;
}

/** A decoration's place (design 4.5, A4): a garden cell or one of the three spots in front of the house. */
export type Spot = { cell: number } | { front: FrontSpot };

const gardenCells = 12;

/** The decoration standing at `spot`, if any. */
export const placedAt = (p: Progress, spot: Spot): DecorationId | undefined =>
  "front" in spot ? p.placements.front[spot.front] : p.placements.garden[spot.cell];

/** Where `id` stands, or null when it is not placed. */
export function spotOf(p: Progress, id: DecorationId): Spot | null {
  for (const [cell, held] of Object.entries(p.placements.garden)) if (held === id) return { cell: Number(cell) };
  for (const spot of frontSpots) if (p.placements.front[spot] === id) return { front: spot };
  return null;
}

/** Owned decorations that stand nowhere, in catalog order. */
export const unplacedDecorations = (p: Progress): DecorationId[] =>
  decorationIds.filter((id) => owns(p, id) && spotOf(p, id) === null);

/**
 * Places an owned decoration at a free spot, or moves it there (design 5.7). False, with nothing changed, for a
 * decoration not owned, a cell outside 0-11 or holding a plot (any stage), a spot held by another decoration, and its
 * own current spot. Never touches `inventory`: a placed decoration stays owned (isBehind rule 5a). The only writer of `placements`.
 */
export function place(p: Progress, id: DecorationId, spot: Spot): boolean {
  if (!owns(p, id)) return false;
  if ("front" in spot) {
    if (!frontSpots.includes(spot.front)) return false;
  } else if (!Number.isInteger(spot.cell) || spot.cell < 0 || spot.cell >= gardenCells || p.garden.plots.some((plot) => plot.cell === spot.cell)) {
    return false;
  }
  if (placedAt(p, spot) !== undefined) return false;
  unplace(p, id);
  if ("front" in spot) p.placements.front[spot.front] = id;
  else p.placements.garden[spot.cell] = id;
  return true;
}

/** Puts a placed decoration away: its spot empties, it stays in the inventory (rule 5a). False when it is not placed. */
export function unplace(p: Progress, id: DecorationId): boolean {
  const spot = spotOf(p, id);
  if (spot === null) return false;
  if ("front" in spot) delete p.placements.front[spot.front];
  else delete p.placements.garden[spot.cell];
  return true;
}

// おたのしみ ぶくろ (step 23b): one free toy a day from むぎの 納屋. The pick is a grant (`grab:{day}`), so it is applied
// once per day whatever the taps, reloads or tabs; nothing buys, earns or refreshes another one.

/** The grant ID of `day`'s pick. */
export const grabId = (day: number): GrantId => `grab:${day}`;

/** True when `day`'s pick has been taken. */
export const grabTaken = (p: Progress, day: number): boolean => p.grants[grabId(day)] !== undefined;

/** Takes `day`'s pick: returns the toy given, or null when it was already taken (nothing changes). */
export function pickGrab(p: Progress, day: number): ToyId | null {
  const spec = grant(p, grabId(day), day);
  return spec ? spec.items[0].id as ToyId : null;
}

/** How many of `toy` the player holds. */
export const toyCount = (p: Progress, toy: ToyId): number => p.inventory.toys[toy] ?? 0;

/**
 * Plays one `toy` on `day`: the count drops by one and `{ toy, day }` is appended to `memories` (the toy leaves the
 * inventory, the memory stays). False, with nothing changed, when none is held. `memories` only ever grows: it is the
 * progress `isBehind` compares, since the toy count alone cannot tell a played toy from one never picked.
 */
export function useToy(p: Progress, toy: ToyId, day: number): boolean {
  const n = toyCount(p, toy);
  if (n <= 0) return false;
  p.inventory.toys[toy] = n - 1;
  p.memories.push({ toy, day });
  return true;
}
