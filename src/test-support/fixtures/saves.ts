// Current-version save fixtures (player-onboarding contract C2). Every save is built with `newProgress` and the game's own
// actions, never written out as JSON, so a fixture always has the shape the game writes. A failed action throws: a fixture
// that silently stopped short would weaken every test built on it.
import type { Ink } from "../../brush";
import type { Item } from "../../curriculum-items";
import type { Opening, Plot } from "../../garden";
import { act, choosePacket, deliver } from "../../plot-board";
import { attempt, commit, openVisit } from "../../play";
import { finishScene, growOnVisit, newProgress, promoteGarden } from "../../progress";
import type { Progress } from "../../progress";
import { backPay, buy, earn, grant, pickGrab, place, useToy } from "../../rewards";
import { cast, chooseSpot, findCreature } from "../../river";
import { emptySession } from "../../scheduler";
import { guideFor } from "../../strokes";
import { answerItem, currentItem, startErrand, startRun } from "../../trial";
import type { AnswerValue } from "../../trial";

export const fixtureDay = 200;

/** A tiny valid ink: integer points inside the 400 plane. */
export const smallInk = (strokes = 2): Ink =>
  Array.from({ length: strokes }, (_, s) => [{ x: 10 + s, y: 20 }, { x: 200, y: 200 + s }]);

/** The largest ink brush.ts accepts: 32 strokes × 161 points. */
export const maxInk = (): Ink =>
  Array.from({ length: 32 }, (_, s) => Array.from({ length: 161 }, (_, p) => ({ x: (s * 7 + p) % 401, y: (s * 13 + p * 3) % 401 })));

/** The day the built saves start on; their actions run from here up to `fixtureDay`. */
const startDay = fixtureDay - 10;
/** The opening plant's cell. */
const openingCell = 8;

function must(done: boolean, what: string): void {
  if (!done) throw new Error(`save fixture: ${what} failed`);
}

/** The answer the game accepts for `item` (a write item gets its model strokes). */
const goodAnswer = (item: Item): AnswerValue => {
  switch (item.task) {
    case "read": return item.accepted[0];
    case "write": return guideFor(item.answer)!.strokes;
    default: return item.answer;
  }
};
const badAnswer = (item: Item): AnswerValue => (item.task === "read" ? "ちがう" : item.answer as number + 1);

/** Answers the current item of the active run; `ok` false answers it wrong (never used on a write item). */
function answer(p: Progress, day: number, ok = true): void {
  const item = currentItem(p);
  if (!item) throw new Error("save fixture: no current item");
  const result = answerItem(p, item.id, ok ? goodAnswer(item) : badAnswer(item), day);
  must(result === "advanced" || result === "finished", `answering ${item.id}`);
}

/** Past the move-in and Mugi's greeting (main.ts sets these flags), standing in the garden. */
function metMugi(): Progress {
  const p = newProgress(startDay);
  p.introSeen = true;
  p.mapOpen = false;
  p.street.metMugi = true;
  return p;
}

/** The opening reached through the board actions the garden view calls, as on the days a player would play them. */
function garden(opening: Opening): Progress {
  const p = metMugi();
  if (opening === "choose") return p;
  must(choosePacket(p, "flower", startDay), "choosePacket");
  must(act(p, openingCell, "dig", startDay) === "dug", "dig");
  must(act(p, openingCell, "sow", startDay) === "sown", "sow");
  if (opening === "planting") return p;
  must(act(p, openingCell, "cover", startDay) === "covered", "cover");
  must(act(p, openingCell, "water", startDay) === "plantedOpening", "water");
  finishScene(p, "plant", startDay);
  if (opening === "planted") return p;
  must(promoteGarden(p, startDay + 1), "promoteGarden");
  if (opening === "sprout") return p;
  must(deliver(p, startDay + 1), "deliver");
  must(grant(p, "quest:sprout", startDay + 1) !== null, "quest:sprout");
  finishScene(p, "sprout", startDay + 1);
  return p;
}

/**
 * Passes the trial on `day` (every item answered correctly): the collar badge and chapter 9, as trial.ts leaves them,
 * before main.ts's back pay grants `badge:collar-10` and its lantern.
 */
export function passTrial(p: Progress, day: number): Progress {
  must(startRun(p, day), "startRun");
  while (p.trial) answer(p, day);
  must(!!p.badges["collar-10"] && p.chapter === "9", "passing the trial");
  return p;
}

/** A passed trial: every item answered correctly, the collar, chapter 9 and the lantern main.ts pays on load. */
function collared(): Progress {
  const day = startDay + 2;
  const p = passTrial(garden("planted"), day);
  must(backPay(p, day).includes("badge:collar-10"), "the collar's lantern");
  p.notes = { backPay: null };
  return p;
}

/** A trial-kind run with two answers. */
function activeTrial(): Progress {
  const p = garden("planted");
  const day = startDay + 2;
  must(startRun(p, day), "startRun");
  answer(p, day);
  answer(p, day);
  return p;
}

/** A failed run (only the write items right) leaves an errand; its practice run is started, answered once when it has two items. */
function openErrand(): Progress {
  const p = garden("planted");
  const day = startDay + 2;
  must(startRun(p, day), "startRun");
  while (p.trial) answer(p, day, currentItem(p)!.task === "write");
  must(!p.badges["collar-10"] && p.errand !== null, "failing the trial");
  must(startErrand(p, day + 1), "startErrand");
  if (p.trial!.order.length > 1) answer(p, day + 1);
  must((p.trial as Progress["trial"])?.kind === "practice", "the practice run");
  return p;
}

/**
 * A delivered garden with grants, どんぐり earned and spent, a memory, srs cards, a harvest and a second (covered) sowing, the trowel
 * and a placed lantern.
 */
function rich(): Progress {
  const p = garden("delivered");
  let day = startDay + 2;
  // 習字: one visit cleared D to S on 雨, graded once.
  openVisit(p, "雨:order", "new", day);
  for (let i = 0; i < 5; i++) attempt(p, { score: 100, mode: "model", peeked: false }, day);
  must(commit(p, day, emptySession()) !== null, "commit");
  must(earn(p, { bonus: true }, day) > 0, "the daily bonus");
  // The opening plant grows with a daily watering until it is ripe, then it is picked.
  while (p.garden.plots[0].growth < 4) {
    growOnVisit(p, day);
    if (p.garden.plots[0].growth < 4) act(p, openingCell, "water", day);
    day++;
  }
  must(act(p, openingCell, "harvest", day) === "harvested", "harvest");
  must(grant(p, "quest:first-harvest", day) !== null, "quest:first-harvest");
  must(act(p, 0, "dig", day) === "dug" && act(p, 0, "sow", day, "komatsuna") === "sown", "the second sowing");
  // Covered, as sowing leaves it once the cover step is gone (natural-play step 02): `readSave` repairs a stored `seeded`
  // plot (D5), so a `seeded` plot here would not read back unchanged.
  must(act(p, 0, "cover", day) === "covered", "covering the second sowing");
  must(buy(p, "lantern"), "buying the lantern");
  must(place(p, "lantern", { front: "door" }), "placing the lantern");
  const toy = pickGrab(p, day);
  must(toy !== null && useToy(p, toy, day), "playing the day's toy");
  must(day <= fixtureDay, "the days");
  return p;
}

/**
 * River fishing (river-fishing step 04): the shed is open, so the river is; どんぐり from a 習字 visit that cleared D to S
 * on 雨 (each tier pays its rank grant as it clears); the bamboo rod (3 worms with it) and a pack of worms from つり具屋;
 * three casts at 草の 中 (the first is always a new species) and カメ found.
 */
function angler(): Progress {
  const p = garden("sprout");
  const day = startDay + 2;
  openVisit(p, "雨:order", "new", day);
  for (let i = 0; i < 5; i++) attempt(p, { score: 100, mode: "model", peeked: false }, day);
  must(commit(p, day, emptySession()) !== null, "commit");
  must(buy(p, "rod-bamboo", "tackle"), "buying the bamboo rod");
  must(buy(p, "worms", "tackle"), "buying worms");
  chooseSpot(p, "reeds");
  for (let i = 0; i < 3; i++) must(cast(p, day) !== null, "casting");
  must(findCreature(p, "kame", day), "finding the turtle");
  return p;
}

/**
 * A save as an older tab may still store it (natural-play AC7, PD10): a delivered garden plus a hole on cell 0, a sown and
 * covered plot on cell 1 and a sown plot left uncovered on cell 2, all through the board actions. Cell 2's stage is then
 * set to `"seeded"` by hand, the fixtures' one hand edit: once the cover step is gone (natural-play step 02) the game
 * cannot produce `seeded`, but a stored v8 save written before then can still hold it, and `readSave` must repair it.
 */
function storedSeeded(): Progress {
  const p = garden("delivered");
  const day = startDay + 2;
  must(act(p, 0, "dig", day) === "dug", "digging cell 0");
  must(act(p, 1, "dig", day) === "dug" && act(p, 1, "sow", day, "flower") === "sown", "sowing cell 1");
  act(p, 1, "cover", day); // Covers it while the cover step exists; a no-op once sowing covers (step 02).
  must(p.garden.plots.find((plot) => plot.cell === 1)?.stage === "covered", "covering cell 1");
  must(act(p, 2, "dig", day) === "dug" && act(p, 2, "sow", day, "komatsuna") === "sown", "sowing cell 2");
  p.garden = {
    ...p.garden,
    plots: p.garden.plots.map((plot) => (plot.cell === 2 ? { ...plot, stage: "seeded" as string as Plot["stage"] } : plot)),
  };
  return p;
}

export const currentSaves = {
  fresh: (): Progress => newProgress(fixtureDay),
  garden,
  collared,
  activeTrial,
  openErrand,
  rich,
  angler,
  storedSeeded,
};

/** Every opening stage, in story order. */
export const openings: readonly Opening[] = ["choose", "planting", "planted", "sprout", "delivered"];
