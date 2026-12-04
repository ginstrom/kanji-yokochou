import { describe, expect, it } from "vitest";
import { plainText as plain } from "./minigames/mask";
import { renderStudioDoor } from "./paint";

describe("renderStudioDoor", () => {
  it("shows the paint-your-door intro by default", () => {
    expect(plain(renderStudioDoor("red"))).toContain("好きな 色に ぬろう");
  });

  it("omits the intro while the painter's invitation is showing", () => {
    const html = renderStudioDoor(null, false);
    expect(plain(html)).not.toContain("好きな 色に ぬろう");
    expect(html).toContain('data-color="bare"');
  });
});
