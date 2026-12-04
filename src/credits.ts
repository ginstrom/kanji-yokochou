import { ruby } from "./scenes";
import type { KanjivgHeader } from "./strokes/kanjivg";

// このゲームについて (step 12, design §4.3, R11/AC6): the KanjiVG attribution and the trademark notice.
// The KanjiVG notice is read from the derived JSON's header and never retyped here (one source, one licence boundary).
// The wording below is provisional (design §A.2 and the user's trademark guidance, awaiting confirmation).

export const kanjivgLinks = {
  page: "https://kanjivg.tagaini.net/",
  licence: "https://creativecommons.org/licenses/by-sa/3.0/",
} as const;

/** Provisional (user guidance, docs/vision.md "Trademark usage"): plain text, no ruby, no links. */
export const trademarkNotice =
  "「漢検」「漢字検定」は、公益財団法人 日本漢字能力検定協会の登録商標です。『漢字横丁』は独自に開発した漢字学習ゲームで、同協会の公認・監修を受けたものではありません。";

/** Provisional copy (design §A.2). Ruby HTML. */
export const creditsCopy = {
  row: "このゲームについて",
  heading: "このゲームについて",
  subheading: `${ruby("書", "か")}き${ruby("順", "じゅん")}の データ`,
  // stroke-guides PD6: all 80 guides come from KanjiVG, so the body names no kanji and no count.
  body: `この ゲームの ${ruby("書", "か")}き${ruby("順", "じゅん")}は、KanjiVG を もとに しています。`,
  changes: `このゲームで ${ruby("使", "つか")}う ${ruby("形", "かたち")}に ${ruby("直", "なお")}して あります（${ruby("線", "せん")}の ${ruby("数", "かず")}と ${ruby("順番", "じゅんばん")}は ${ruby("変", "か")}えて いません）。`,
  pageLink: "KanjiVG のページ ›",
  licenceLink: "ライセンス ›",
  close: ruby("閉", "と") + "じる",
} as const;

const escapes: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (text: string): string => text.replace(/[&<>"']/g, (char) => escapes[char]);

const link = (href: string, label: string): string =>
  `<a class="credits-link" href="${href}" target="_blank" rel="noopener">${label}</a>`;

/** The dialog's inner HTML. `header` is the KanjiVG data file's provenance header (null when it is invalid). */
export function creditsHtml(header: KanjivgHeader | null): string {
  const data = header ? `
    <section class="credits-data">
      <h3>${creditsCopy.subheading}</h3>
      <p>${creditsCopy.body}</p>
      <p class="credits-notice">${escapeHtml(header.attribution)}</p>
      <p class="credits-license">${escapeHtml(header.license)}</p>
      <p class="credits-links">${link(kanjivgLinks.page, creditsCopy.pageLink)}${link(kanjivgLinks.licence, creditsCopy.licenceLink)}</p>
      <p>${creditsCopy.changes}</p>
    </section>` : "";
  return `<header>
    <h2 id="credits-title" tabindex="-1">${creditsCopy.heading}</h2>
    <button type="button" class="quiet-button" data-credits-close>${creditsCopy.close}</button>
  </header>${data}
    <p class="credits-trademark">${trademarkNotice}</p>`;
}

/** Fills and wires the credits `<dialog>`. `open()` remembers the opener and puts focus on the heading; closing returns it. */
export function mountCredits(dialog: HTMLDialogElement, header: KanjivgHeader | null): { open(): void } {
  dialog.innerHTML = creditsHtml(header);
  let opener: HTMLElement | null = null;
  // Safari does not focus a button on click, so `activeElement` would be the body or the dialog underneath: remember the last button clicked.
  let clicked: HTMLElement | null = null;
  document.addEventListener("click", (event) => {
    clicked = (event.target as Element).closest<HTMLElement>("button");
  }, true);
  dialog.addEventListener("click", (event) => {
    if ((event.target as Element).closest("[data-credits-close]")) dialog.close();
  });
  dialog.addEventListener("close", () => {
    const back = opener;
    opener = null;
    // After the browser's own focus restore (Safari puts it on the dialog underneath).
    setTimeout(() => { if (back?.isConnected) back.focus({ preventScroll: true }); });
  });
  return {
    open() {
      if (dialog.open) return;
      const active = document.activeElement;
      const plain = active instanceof HTMLElement && active !== document.body && !(active instanceof HTMLDialogElement);
      opener = plain ? active : clicked;
      dialog.showModal();
      dialog.querySelector<HTMLElement>("#credits-title")!.focus({ preventScroll: true });
    },
  };
}
