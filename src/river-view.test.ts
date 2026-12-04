import { describe, expect, it } from "vitest";
import { buy, takeBait } from "./rewards";
import { chooseSpot, spotNames, spots } from "./river";
import { newProgress } from "./progress";
import type { Progress } from "./progress";
import { riverControlsHtml, riverCopy, riverSceneHtml } from "./river-view";
import { currentSaves } from "./test-support/fixtures/saves";

/** Visible text: readings and tags removed. */
const plain = (html: string): string => html.replace(/<rt[^>]*>.*?<\/rt>/g, "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
const bare = (html: string): string => plain(html);
const attr = (html: string, selector: RegExp): string | undefined => selector.exec(html)?.[1];

/** A save at the open river: the shed is open and 40 どんぐり are in the wallet. */
function river(): Progress {
  const p = currentSaves.garden("sprout");
  p.wallet.earned = 40;
  p.place = "river";
  return p;
}
const withRod = (p: Progress): Progress => { expect(buy(p, "rod-bamboo", "tackle")).toBe(true); return p; };
const noWorms = (p: Progress): Progress => { while (takeBait(p)); return p; };

describe("river scene", () => {
  it("draws three sign buttons in spot order with the spot names as live text", () => {
    const html = riverSceneHtml(river(), false);
    const signs = [...html.matchAll(/<button[^>]*data-river-spot="(\w+)"[^>]*>([\s\S]*?)<\/button>/g)];
    expect(signs.map((m) => m[1])).toEqual([...spots]);
    spots.forEach((spot, i) => expect(plain(signs[i][2])).toBe(plain(spotNames[spot])));
    expect(html.match(/<button[^>]*type="button"/g)!.length).toBeGreaterThanOrEqual(4);
  });

  it("marks only the chosen sign pressed and puts the pup at it", () => {
    const p = withRod(river());
    expect(riverSceneHtml(p, false)).not.toContain('aria-pressed="true"');
    expect(riverSceneHtml(p, false)).toMatch(/class="river-pup"[^>]*data-spot="none"|data-spot="none"[^>]*class="river-pup"|river-pup[^>]*data-spot="none"/);
    chooseSpot(p, "reeds");
    const html = riverSceneHtml(p, false);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html).toMatch(/data-river-spot="reeds"[^>]*aria-pressed="true"/);
    expect(html).toMatch(/river-pup[^>]*data-spot="reeds"/);
  });

  it("has the hut button with a bare label and glows only when asked", () => {
    const html = riverSceneHtml(river(), false);
    expect(html).toMatch(/<button[^>]*data-river-shop[^>]*aria-label="つり具屋"/);
    expect(html).not.toContain("hut-glow");
    expect(riverSceneHtml(river(), true)).toContain("hut-glow");
  });

  it("breaks 大きな 木の 下 after 大きな on its sign and names every sign by its bare, unbroken name", () => {
    const html = riverSceneHtml(river(), false);
    const signs = [...html.matchAll(/<button([^>]*data-river-spot="(\w+)"[^>]*)>([\s\S]*?)<\/button>/g)];
    const text = (id: string) => signs.find((m) => m[2] === id)![3];
    const lines = (id: string) => text(id).replace(/<rt[^>]*>.*?<\/rt>/g, "").split("<br>").map((l) => l.replace(/<[^>]+>/g, "").trim());
    expect(lines("tree")).toEqual(["大きな", "木の 下"]);
    expect(lines("stone")).toEqual(["石の 下"]);
    expect(lines("reeds")).toEqual(["草の 中"]);
    expect(spotNames.tree).not.toContain("<br>");
    for (const [, attrs, id] of signs) expect(attr(attrs, /aria-label="([^"]*)"/)).toBe(plain(spotNames[id as keyof typeof spotNames]));
    expect(attr(html, /data-river-spot="tree"[^>]*aria-label="([^"]*)"/)).toBe("大きな 木の 下");
  });

  it("writes every reading through ruby with aria-hidden and keeps labels bare", () => {
    const html = riverSceneHtml(river(), true);
    expect(html.match(/<rt(?![^>]*aria-hidden="true")/g)).toBeNull();
    for (const label of html.matchAll(/aria-label="([^"]*)"/g)) expect(label[1]).not.toMatch(/[ぁ-ん]\(|<|\(/);
  });
});

describe("river controls: status line", () => {
  const status = (p: Progress): string => bare(attr(riverControlsHtml(p), /id="river-status"[^>]*>([\s\S]*?)<\/p>/)!);

  it("no rod wins even with no spot", () => {
    expect(status(river())).toBe("つりざおが ないよ。つり具屋で 買えるよ。");
    const p = river();
    chooseSpot(p, "stone");
    expect(status(p)).toBe("つりざおが ないよ。つり具屋で 買えるよ。");
  });

  it("a rod with no worms says so", () => {
    const p = noWorms(withRod(river()));
    expect(status(p)).toBe("みみずが ないよ。つり具屋で 買えるよ。");
  });

  it("a rod and worms with no spot asks where", () => {
    expect(status(withRod(river()))).toBe("どこで つる？");
  });

  it("a spot reads 「{spot}で つるよ。」 as ruby HTML", () => {
    const p = withRod(river());
    chooseSpot(p, "stone");
    expect(status(p)).toBe("石の 下で つるよ。");
    expect(riverControlsHtml(p)).toContain(`${spotNames.stone}で つるよ。`);
  });

  it("riverCopy holds the Appendix A lines the pup says", () => {
    expect(plain(riverCopy.choose)).toBe("どこで つる？");
    expect(plain(riverCopy.chosen("tree"))).toBe("大きな 木の 下で つるよ。");
    expect(plain(riverCopy.noRod)).toBe("つりざおが ないよ。つり具屋で 買えるよ。");
    expect(plain(riverCopy.noWorms)).toBe("みみずが ないよ。つり具屋で 買えるよ。");
    expect(plain(riverCopy.arrival)).toBe("川の 水が きらきら して いる。");
  });
});

describe("river controls: worms, action and buttons", () => {
  it("shows みみず {n} from the save", () => {
    const p = withRod(river());
    expect(plain(attr(riverControlsHtml(p), /id="river-worms"[^>]*>([\s\S]*?)<\/p>/)!)).toBe("みみず 3");
    const empty = noWorms(river());
    expect(plain(attr(riverControlsHtml(empty), /id="river-worms"[^>]*>([\s\S]*?)<\/p>/)!)).toBe("みみず 0");
  });

  const action = (p: Progress): string => /<button[^>]*id="river-action"[^>]*>[\s\S]*?<\/button>/.exec(riverControlsHtml(p))![0];

  it("the action is 投げる in the idle phase and disabled without rod, worm or spot", () => {
    const ready = withRod(river());
    chooseSpot(ready, "reeds");
    expect(action(ready)).toContain('data-phase="idle"');
    expect(plain(action(ready))).toBe("投げる");
    expect(action(ready)).not.toMatch(/\sdisabled/);
    expect(action(river())).toMatch(/\sdisabled/);
    const spotless = withRod(river());
    expect(action(spotless)).toMatch(/\sdisabled/);
    const wormless = noWorms(withRod(river()));
    chooseSpot(wormless, "reeds");
    expect(action(wormless)).toMatch(/\sdisabled/);
  });

  it("has the board and shop buttons and a polite live region", () => {
    const html = riverControlsHtml(river());
    expect(html).toMatch(/<button[^>]*id="river-board"/);
    expect(html).toMatch(/<button[^>]*id="river-shop"/);
    expect(html).toMatch(/id="river-live"[^>]*aria-live="polite"|aria-live="polite"[^>]*id="river-live"/);
    expect(plain(/<button[^>]*id="river-board"[^>]*>[\s\S]*?<\/button>/.exec(html)![0])).toBe("川の ずかん");
    expect(plain(/<button[^>]*id="river-shop"[^>]*>[\s\S]*?<\/button>/.exec(html)![0])).toBe("つり具屋");
  });

  it("puts the action before the two buttons (thumb zone, last in the stack)", () => {
    const html = riverControlsHtml(river());
    expect(html.indexOf("river-action")).toBeLessThan(html.indexOf("river-board"));
    expect(html.indexOf("river-status")).toBeLessThan(html.indexOf("river-worms"));
    expect(html.indexOf("river-worms")).toBeLessThan(html.indexOf("river-action"));
  });

  it("has no rt without aria-hidden", () => {
    expect(riverControlsHtml(newProgress(1)).match(/<rt(?![^>]*aria-hidden="true")/g)).toBeNull();
  });
});
