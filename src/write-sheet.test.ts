import { describe, expect, it } from "vitest";

// Step 07c. The test environment has no DOM, so the desk's click handlers are checked at the source and the
// behaviour is exercised in the browser run (.git/orchestrator/step07c-browser.mjs, see the task's execution record).
import desk from "./brush-desk.ts?raw";
import css from "./style.css?raw";

describe("新しい紙 (step 07c)", () => {
  it("the clear handler never asks for confirmation", () => {
    const handler = desk.split('clear.addEventListener("click"')[1]?.split("modeButtons.forEach")[0] ?? "";
    expect(handler).toContain("clearDraft(");
    expect(handler).not.toMatch(/confirm|alert|prompt\(/);
  });
});

describe("write card sheet (step 07c)", () => {
  it("no rule keeps an invisible model box beside the sheet", () => {
    expect(css).not.toMatch(/data-task="write"\][^{]*\.brush-model[^{]*\{[^}]*visibility:\s*hidden/);
  });

  it("the model sits in the write-tools row, not beside the sheet, on a write card", () => {
    expect(desk).toContain('class="write-model-slot"');
  });
});
