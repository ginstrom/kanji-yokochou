import { catalog, grantSpec } from "./catalog";
import type { DecorationId, GrantId, GrantSpec, SeedId, ToolId } from "./catalog";
import type { Progress } from "./progress";

export type { FrontSpot } from "./catalog";

// The only writer of wallet.earned, inventory and grants (design 5.7). Mutates in place; the caller persists once.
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

/** Applies the grant once per ID. Returns the spec, or null when already granted or the ID has no spec. */
export function grant(p: Progress, id: GrantId, day: number): GrantSpec | null {
  if (p.grants[id] !== undefined) return null;
  const spec = grantSpec(id, p);
  if (!spec) return null;
  for (const { id: item, count } of spec.items) {
    const entry = catalog[item];
    if (entry.kind === "seed") addSeeds(p, item as SeedId, count);
    else if (!owns(p, item as ToolId | DecorationId)) {
      if (entry.kind === "tool") p.inventory.tools.push(item as ToolId);
      else p.inventory.decorations.push(item as DecorationId);
    }
  }
  if (spec.acorns > 0) p.wallet.earned += spec.acorns;
  p.grants[id] = day;
  return spec;
}
