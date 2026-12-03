// Save fixtures for the v1 → v5 migration tests (steps 05, 02, 16). Each value is what JSON.parse would return.
import type { Ink } from "../../brush";

export const fixtureDay = 200;

export const v1Saves = {
  choose: { version: 1, stage: "choose" },
  seeds: { version: 1, stage: "seeds", seed: "flower" },
  covered: { version: 1, stage: "covered", seed: "komatsuna" },
  planted: { version: 1, stage: "planted", seed: "flower" },
  sprout: { version: 1, stage: "sprout", seed: "komatsuna" },
  delivered: { version: 1, stage: "delivered", seed: "flower" },
} as const;

const blankPainting = { door: null, flower: null, count: null };
const emptyBrush = {
  mode: "model", character: "雨", draft: [], checked: false, passedRank: null,
  practice: {}, drafts: {}, sheets: [], hanging: null,
};

/** A tiny valid ink: integer points inside the 400 plane. */
export const smallInk = (strokes = 2): Ink =>
  Array.from({ length: strokes }, (_, s) => [{ x: 10 + s, y: 20 }, { x: 200, y: 200 + s }]);

/** The largest ink brush.ts accepts: 32 strokes × 161 points. */
export const maxInk = (): Ink =>
  Array.from({ length: 32 }, (_, s) => Array.from({ length: 161 }, (_, p) => ({ x: (s * 7 + p) % 401, y: (s * 13 + p * 3) % 401 })));

const fresh = {
  version: 2,
  garden: { stage: "choose" },
  place: "garden",
  mapOpen: true,
  introSeen: false,
  chapter: 10,
  attempts: {},
  evidence: {},
  reviews: {},
  raincoat: { earned: false, wearing: false },
  paint: blankPainting,
  reviewPaint: blankPainting,
  mailbox: { body: "white", flower: null },
  homeDoor: null,
  painterPreview: false,
  activeReview: null,
  lastReviewDay: null,
  brush: emptyBrush,
  street: { metMugi: false, greetingLine: null, discoveries: [] },
};

const midGreeting = { ...fresh, introSeen: true, street: { metMugi: false, greetingLine: 2, discoveries: [] } };

const planted = {
  ...fresh,
  introSeen: true,
  mapOpen: false,
  garden: { stage: "planted", seed: "flower", plantedOn: 150 },
  evidence: { plant: { variant: "mugi-plant-01", day: 150, hinted: true, retried: false } },
  reviews: { soil: { due: 151, lastDay: 150, streak: 0 }, water: { due: 151, lastDay: 150, streak: 0 } },
  street: { metMugi: true, greetingLine: null, discoveries: [] },
};

const delivered = {
  ...planted,
  place: "studio",
  garden: { stage: "delivered", seed: "flower" },
  attempts: { paint: { hinted: true, retried: false } },
  evidence: {
    plant: { variant: "mugi-plant-01", day: 150, hinted: true, retried: false },
    sprout: { variant: "mugi-rain-01", day: 151, hinted: false, retried: false },
    parkClosed: { variant: "park-closed-01", day: 151, hinted: false, retried: true },
    parkInside: { variant: "park-inside-01", day: 152, hinted: false, retried: false },
    paint: { variant: "paint-white-red-01", day: 152, hinted: false, retried: false },
  },
  reviews: {
    soil: { due: 154, lastDay: 151, streak: 2 }, water: { due: 154, lastDay: 151, streak: 2 },
    rain: { due: 155, lastDay: 152, streak: 1 }, break: { due: 153, lastDay: 152, streak: 0 },
    "paint-colors": { due: 153, lastDay: 152, streak: 1 },
  },
  raincoat: { earned: true, wearing: true },
  paint: { door: "red", flower: "white", count: 2 },
  reviewPaint: { door: "blue", flower: null, count: 1 },
  mailbox: { body: "blue", flower: "red" },
  homeDoor: "red",
  lastReviewDay: 153,
  brush: {
    mode: "recall", character: "水", draft: smallInk(1), checked: false, passedRank: null,
    practice: { 雨: { cleared: 3, best: 81 }, 土: { cleared: 1, best: 55 }, 水: { cleared: 0, best: 42 } },
    drafts: { 雨: { draft: smallInk(3), checked: true, passedRank: "B" } },
    sheets: [{ id: 1, ink: smallInk(8), character: "雨" }, { id: 2, ink: smallInk(3), character: "土" }],
    hanging: 2,
  },
  street: { metMugi: true, greetingLine: null, discoveries: ["daikon", "frog"] },
};

export const v2Saves = {
  fresh,
  midGreeting,
  planted,
  delivered,
  chapter9: { ...delivered, chapter: 9 },
};

/** An early v2 save written before street, chapter, homeDoor, introSeen and mapOpen existed. */
export const olderV2Save = () => {
  const { street, chapter, homeDoor, introSeen, mapOpen, ...rest } = planted;
  return rest;
};

/** Fields a v2 save must keep exactly through the upgrade. */
export const keptFields = [
  "garden", "street", "attempts", "evidence", "reviews", "raincoat", "paint", "reviewPaint", "mailbox", "homeDoor",
  "brush", "chapter", "place", "mapOpen", "introSeen", "lastReviewDay", "activeReview", "painterPreview",
] as const;

const tally = (correct: number, total: number, unclear = 0) => ({ correct, total, unclear });

/** A full v3 save: active trial run with a writing draft, a finished record with lastRun, a badge, an errand, learning. */
export const v3Save = () => ({
  ...delivered,
  version: 3,
  place: "trial",
  mapOpen: false,
  chapter: 9,
  studyGrade: 10,
  learning: {
    skills: {
      "雨:read": { exposures: 2, firstSeen: 151, lastSeen: 153, hinted: 0, unaided: 1, missed: 0, review: { due: 155, lastDay: 154, streak: 1 } },
      "雨:order": { exposures: 0, firstSeen: null, lastSeen: null, hinted: 3, unaided: 0, missed: 0, review: null },
    },
    items: { "t10-read-ame-01": { day: 154, outcome: "correct", hinted: false } },
  },
  trial: {
    kind: "trial",
    trial: "trial-k10-town",
    run: 2,
    order: ["t10-read-ame-01", "t10-read-mizu-01", "t10-read-aka-01", "t10-order-ame-01", "t10-write-ame-01",
      "t10-count-ao-01", "t10-write-tsuchi-01", "t10-order-mizu-01"],
    current: 4,
    responses: {
      "t10-read-ame-01": { outcome: "correct", answer: "あめ", score: null, day: 154 },
      "t10-read-mizu-01": { outcome: "incorrect", answer: "すい", score: null, day: 154 },
      "t10-read-aka-01": { outcome: "correct", answer: "あか", score: null, day: 154 },
      "t10-order-ame-01": { outcome: "correct", answer: "3", score: null, day: 154 },
    },
    pending: { tries: 1, deferred: false, uncertain: false, draft: smallInk(4), tiles: [], choice: null, hinted: false },
    restSeen: true,
    startedOn: 154,
  },
  trials: {
    "trial-k10-town": {
      runs: 1,
      lastFinishedOn: 153,
      passedOn: 153,
      last: { read: tally(3, 3), write: tally(1, 2, 1), order: tally(2, 2), count: tally(1, 1) },
      variantsSeen: { "read-1": { "t10-read-ame-01": 1 }, "write-1": { "t10-write-ame-01": 1 } },
      lastRun: {
        order: ["t10-read-ame-01", "t10-write-ame-01"],
        responses: {
          "t10-read-ame-01": { outcome: "correct", answer: "あめ", score: null, day: 153 },
          "t10-write-ame-01": { outcome: "unclear", answer: "", score: 22, ink: smallInk(5), day: 153 },
        },
      },
    },
  },
  badges: { "collar-10": { day: 153, run: 1 } },
  errand: {
    kanji: "雨", task: "read", items: ["p10-read-ame-01", "p10-read-tsuchi-01"], line: "あめを よもう", createdOn: 153,
    done: false, brushLink: false,
  },
});

/** v3 fields a v2 save gains, with nothing in them. */
const v3Defaults = { version: 3, studyGrade: 10, learning: { skills: {}, items: {} }, trial: null, trials: {}, badges: {}, errand: null };

/**
 * Step 02 (AC4 save part): 雨 at B and 土 at D on the old desk, two sheets with the second hanging, a 水 draft,
 * a reviewed 雨:read and the raincoat.
 */
export const v3BrushedSave = () => ({
  ...delivered,
  ...v3Defaults,
  learning: {
    skills: {
      "雨:read": { exposures: 3, firstSeen: 150, lastSeen: 152, hinted: 0, unaided: 1, missed: 0, review: { due: 12, lastDay: 9, streak: 2 } },
      "雨:order": { exposures: 0, firstSeen: null, lastSeen: null, hinted: 3, unaided: 0, missed: 0, review: null },
    },
    items: {},
  },
  raincoat: { earned: true, wearing: false },
  brush: {
    mode: "model", character: "雨", draft: [], checked: false, passedRank: null,
    practice: { 雨: { cleared: 3, best: 40 }, 土: { cleared: 1, best: 0 } },
    drafts: { 水: { draft: smallInk(2), checked: false, passedRank: null } },
    sheets: [{ id: 1, ink: smallInk(8), character: "雨" }, { id: 2, ink: smallInk(3), character: "土" }],
    hanging: 2,
  },
});

/** Step 02: the collar-10 badge, a finished town trial record and an open errand, with no active run. */
export const v3BadgedSave = () => ({ ...v3Save(), place: "garden", trial: null });

/** A full v4 save (step 02): cards, ranks with a C and an S, grants, a used wallet, inventory and a mid-visit study. */
export const v4FullSave = () => {
  const { practice, ...brush } = v3BrushedSave().brush;
  return {
    ...v3BadgedSave(),
    version: 4,
    brush: {
      ...brush,
      study: {
        card: "土:order", source: "queue", checks: 1, best: 58, correct: false, firstCorrect: false,
        peeked: false, traced: false, revealed: false,
      },
    },
    srs: {
      cards: {
        "雨:read": { due: 203, interval: 3, ease: 2.5, reps: 2, lapses: 0, lastDay: 200 },
        "土:order": { due: 200, interval: 1, ease: 2.35, reps: 1, lapses: 1, lastDay: 199 },
      },
      intro: { day: 200, kanji: ["土"] },
      done: 7,
    },
    ranks: { shuji: { 雨: { cleared: 2, best: 45 }, 水: { cleared: 5, best: 0 } } },
    grants: { "quest:park": 199, "badge:collar-10": 199, "rank:shuji:水:S": 200 },
    wallet: { earned: 30, spent: 10, today: { day: 200, cards: ["雨:read", "土:order"], bonus: true } },
    inventory: { seeds: { flower: 2, daikon: 1 }, tools: ["sprinkler"], decorations: ["tanuki"] },
  };
};

/** The six v4 garden stages (the v3 union, kept unchanged in v4: PD13). */
export const v4Gardens = {
  choose: { stage: "choose" },
  seeds: { stage: "seeds", seed: "flower" },
  covered: { stage: "covered", seed: "komatsuna" },
  planted: { stage: "planted", seed: "flower", plantedOn: 198 },
  sprout: { stage: "sprout", seed: "komatsuna" },
  delivered: { stage: "delivered", seed: "flower" },
} as const;

/**
 * Step 16 (AC11): one v4 save per garden stage, each with brush ranks (the legacy `practice` v4 still carried) and
 * sheets, an active trial run, a passed badge, `srs` cards, grants, a used wallet, inventory and `review` records.
 */
export const v4StageSave = (stage: keyof typeof v4Gardens) => {
  const full = v4FullSave();
  return {
    ...full,
    garden: v4Gardens[stage],
    trial: v3Save().trial,
    brush: { ...full.brush, practice: { 雨: { cleared: 3, best: 40 }, 土: { cleared: 1, best: 0 } } },
  };
};

const v5Learning = {
  skills: {
    "雨:read": { exposures: 2, firstSeen: 151, lastSeen: 153, hinted: 0, unaided: 1, missed: 0 },
    "雨:order": { exposures: 0, firstSeen: null, lastSeen: null, hinted: 3, unaided: 0, missed: 0 },
  },
  items: { "t10-read-ame-01": { day: 154, outcome: "correct", hinted: false } },
};

const growingPlot = (cell: number, seed: string, plantedOn: number, growth: number) =>
  ({ cell, stage: "growing", seed, plantedOn, wateredOn: plantedOn + growth - 1, grewOn: plantedOn + growth, growth });

/** v5 saves (step 16), written as the game writes them. */
export const v5Saves = {
  fresh: () => ({
    ...fresh, ...v3Defaults, version: 5,
    garden: { opening: "choose", openingSeed: null, openingCell: null, plantedOn: null, plots: [], sown: 0, harvested: 0 },
    brush: (({ practice: _practice, ...brush }) => ({ ...brush, study: null }))(emptyBrush),
    srs: { cards: {}, intro: { day: 200, kanji: [] }, done: 0 }, ranks: { shuji: {} }, grants: {},
    wallet: { earned: 0, spent: 0, today: { day: 200, cards: [], bonus: false } },
    inventory: { seeds: {}, tools: [], decorations: [] },
    placements: { garden: {}, front: {} }, notes: { backPay: null },
  }),
  midPlanting: () => ({
    ...v4FullSave(), version: 5, learning: v5Learning,
    garden: {
      opening: "planting", openingSeed: "komatsuna", openingCell: 8, plantedOn: null, sown: 1, harvested: 0,
      plots: [{ cell: 8, stage: "covered", seed: "komatsuna", plantedOn: null, wateredOn: null, grewOn: null, growth: 0 }],
    },
    grants: { ...v4FullSave().grants, "story:first-packets": 200 },
    inventory: { seeds: { flower: 3, daikon: 1 }, tools: ["sprinkler"], decorations: ["tanuki"] },
    placements: { garden: {}, front: {} }, notes: { backPay: null },
  }),
  delivered: () => ({
    ...v4FullSave(), version: 5, learning: v5Learning,
    garden: {
      opening: "delivered", openingSeed: "flower", openingCell: 8, plantedOn: 190, sown: 3, harvested: 1,
      plots: [growingPlot(2, "daikon", 195, 4), growingPlot(8, "flower", 190, 2)],
    },
    grants: { ...v4FullSave().grants, "story:first-packets": 190 },
    inventory: { seeds: { komatsuna: 1, daikon: 1 }, tools: ["sprinkler"], decorations: ["tanuki", "scarecrow"] },
    placements: { garden: { 5: "scarecrow" }, front: { door: "tanuki" } }, notes: { backPay: 199 },
  }),
};
