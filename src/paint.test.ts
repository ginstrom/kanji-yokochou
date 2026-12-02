import { describe, expect, it } from "vitest";
import { renderStudioDoor } from "./paint";

describe("renderStudioDoor", () => {
  it("shows the paint-your-door intro by default", () => {
    expect(renderStudioDoor("red")).toContain("すきな いろに ぬろう");
  });

  it("omits the intro while the painter's invitation is showing", () => {
    const html = renderStudioDoor(null, false);
    expect(html).not.toContain("すきな いろに ぬろう");
    expect(html).toContain('data-color="bare"');
  });
});
