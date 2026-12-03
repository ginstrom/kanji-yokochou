import { describe, expect, it } from "vitest";
import { plotArt, plotMessage, puddleMessage } from "./garden-view";

describe("garden view helpers", () => {
  it("draws the packet before sprouting, the sprout with its alt, then the gift", () => {
    expect(plotArt("flower", "seeds")).toMatch(/^<img src="[^"]+" width="40" height="40" alt="">$/);
    expect(plotArt("flower", "sprout")).toMatch(/alt="はなの め">$/);
    expect(plotArt("komatsuna", "sprout")).toMatch(/alt="こまつなの め">$/);
    expect(plotArt("flower", "delivered")).not.toBe(plotArt("flower", "seeds"));
    expect(plotArt("flower", "sprout")).not.toBe(plotArt("komatsuna", "sprout"));
  });

  it("says the same words at every stage", () => {
    expect(plotMessage("seeds", "flower", false)).toBe("たねを はたけに おいたよ。");
    expect(plotMessage("covered", "flower", false)).toBe("たねに つちを かぶせたよ。");
    expect(plotMessage("planted", "komatsuna", false)).toBe("こまつなの たねを うえたよ。むぎが にっこり。");
    expect(plotMessage("sprout", "flower", false)).toBe("はなの めが でたよ。");
    expect(plotMessage("sprout", "flower", true)).toBe(puddleMessage);
    expect(plotMessage("delivered", "flower", false)).toBe("むぎに なえを とどけたよ。はなが さいたら、まちに わけようね。");
    expect(plotMessage("delivered", "komatsuna", false)).toBe("むぎに なえを とどけたよ。こまつなを そだてて、おすそわけしようね。");
  });
});
