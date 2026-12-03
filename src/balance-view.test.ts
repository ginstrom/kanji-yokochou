import { describe, expect, it } from "vitest";
import { balanceHtml, balancePop, gainHtml } from "./balance-view";

const plain = (html: string): string => html.replace(/<[^>]+>/g, "");

describe("どんぐり balance (step 19)", () => {
  it("shows the icon and 「どんぐり n」, named for assistive tech, without a status role of its own (the queue's is the live region)", () => {
    const html = balanceHtml(7);
    expect(html).not.toContain("role=");
    expect(html).toContain('aria-label="どんぐり 7"');
    expect(html).toMatch(/<img[^>]*alt=""/);
    expect(plain(html)).toBe("どんぐり 7");
  });

  it("pops 「+n」 only when the balance rose since it was last shown, aria-hidden", () => {
    const pop = balancePop();
    expect(pop.html(5)).not.toContain("balance-pop");
    expect(pop.html(5)).not.toContain("balance-pop");
    const up = pop.html(8);
    expect(up).toContain("balance-pop");
    expect(up).toContain('<span class="balance-pop" aria-hidden="true">+3</span>');
    expect(plain(up)).toBe("どんぐり 8+3");
    expect(pop.html(8)).not.toContain("balance-pop");
    expect(pop.html(2)).not.toContain("balance-pop");
  });

  it("gainHtml names the acorns for a screen reader", () => {
    expect(plain(gainHtml(3))).toBe("+3どんぐり");
    expect(gainHtml(3)).toContain("toast-points");
  });
});
