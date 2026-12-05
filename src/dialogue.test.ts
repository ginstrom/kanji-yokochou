import { describe, expect, it } from "vitest";
import { dialogueCard, greetingCard, teacherCopy, teacherIntro } from "./dialogue";
import { pupName } from "./pup-name";
import { ruby } from "./scenes";

const plate = (html: string) => html.match(/<span class="dialogue-name">([\s\S]*?)<\/span>(?=\s*<span class="dialogue-line")/)?.[1];
const named = (name: string, reading: string | null = null) => pupName({ pup: { name, reading } });

describe("greetingCard nameplate (N3)", () => {
  it("shows the pup's name on the pup's line", () => {
    expect(plate(greetingCard(1, false, named("ハナ")))).toBe("ハナ");
  });

  it("keeps むぎ on Mugi's lines", () => {
    for (const index of [0, 2, 3]) expect(plate(greetingCard(index, false, named("ハナ")))).toBe("むぎ");
  });

  it("falls back to こいぬ and never says ぼく", () => {
    expect(plate(greetingCard(1, false, pupName({ pup: null })))).toBe("こいぬ");
    expect(greetingCard(1, true, named("ハナ"))).not.toContain("ぼく");
  });

  it("renders a kanji name as ruby with an aria-hidden reading", () => {
    expect(plate(greetingCard(1, false, named("花子", "はなこ")))).toBe(ruby("花子", "はなこ"));
    expect(ruby("花子", "はなこ")).toContain('<rt aria-hidden="true">はなこ</rt>');
  });
});

describe("greetingCard skip button", () => {
  it("names the 「>>」 button in Japanese for screen readers (bare kanji, appendix B row 186)", () => {
    expect(greetingCard(0, false, named("ハナ"))).toMatch(/<button type="button" data-action="dialogue-skip" aria-label="会話を スキップ">&gt;&gt;<\/button>/);
  });
});

describe("greetingCard characterization (byte-identical through step 06)", () => {
  const all = (label: string) => [false, true].flatMap((replaying) => [0, 1, 2, 3].map((index) => greetingCard(index, replaying, label))).join("\n---\n");

  it("every index, not replaying then replaying", () => {
    expect(all("こいぬ")).toMatchInlineSnapshot(`
      "<div class="mugi-dialogue">
          <button type="button" class="dialogue-page" data-action="dialogue-next" data-speaker="mugi">
            <span class="dialogue-name">むぎ</span>
            <span class="dialogue-line">「<ruby>引<rt aria-hidden="true">ひ</rt></ruby>っ<ruby>越<rt aria-hidden="true">こ</rt></ruby>して きた <ruby>子<rt aria-hidden="true">こ</rt></ruby>？　<ruby>何<rt aria-hidden="true">なに</rt></ruby>しに <ruby>来<rt aria-hidden="true">き</rt></ruby>たの？」</span>
            <span class="dialogue-next"><ruby>次<rt aria-hidden="true">つぎ</rt></ruby>へ <span aria-hidden="true">›</span></span>
          </button>
          <div class="dialogue-footer"><button type="button" data-action="dialogue-skip" aria-label="会話を スキップ">&gt;&gt;</button></div>
        </div>
      ---
      <div class="mugi-dialogue">
          <button type="button" class="dialogue-page" data-action="dialogue-next" data-speaker="pup">
            <span class="dialogue-name">こいぬ</span>
            <span class="dialogue-line">「<ruby>修行<rt aria-hidden="true">しゅぎょう</rt></ruby>です！」</span>
            <span class="dialogue-next"><ruby>次<rt aria-hidden="true">つぎ</rt></ruby>へ <span aria-hidden="true">›</span></span>
          </button>
          <div class="dialogue-footer"><button type="button" data-action="dialogue-skip" aria-label="会話を スキップ">&gt;&gt;</button></div>
        </div>
      ---
      <div class="mugi-dialogue">
          <button type="button" class="dialogue-page" data-action="dialogue-next" data-speaker="mugi">
            <span class="dialogue-name">むぎ</span>
            <span class="dialogue-line">「そう。じゃ、この <ruby>袋<rt aria-hidden="true">ふくろ</rt></ruby>、<ruby>何<rt aria-hidden="true">なん</rt></ruby>の <ruby>種<rt aria-hidden="true">たね</rt></ruby>か わかる？」</span>
            <span class="dialogue-next"><ruby>次<rt aria-hidden="true">つぎ</rt></ruby>へ <span aria-hidden="true">›</span></span>
          </button>
          <div class="dialogue-footer"><button type="button" data-action="dialogue-skip" aria-label="会話を スキップ">&gt;&gt;</button></div>
        </div>
      ---
      <div class="mugi-dialogue">
          <button type="button" class="dialogue-page" data-action="dialogue-next" data-speaker="mugi">
            <span class="dialogue-name">むぎ</span>
            <span class="dialogue-line">「<ruby>花<rt aria-hidden="true">はな</rt></ruby>が いい？　それとも、<ruby>小松菜<rt aria-hidden="true">こまつな</rt></ruby>？」</span>
            <span class="dialogue-next"><ruby>種<rt aria-hidden="true">たね</rt></ruby>を <ruby>選<rt aria-hidden="true">えら</rt></ruby>ぶ <span aria-hidden="true">›</span></span>
          </button>
          <div class="dialogue-footer"><button type="button" data-action="dialogue-skip" aria-label="会話を スキップ">&gt;&gt;</button></div>
        </div>
      ---
      <div class="mugi-dialogue">
          <button type="button" class="dialogue-page" data-action="dialogue-next" data-speaker="mugi">
            <span class="dialogue-name">むぎ</span>
            <span class="dialogue-line">「<ruby>引<rt aria-hidden="true">ひ</rt></ruby>っ<ruby>越<rt aria-hidden="true">こ</rt></ruby>して きた <ruby>子<rt aria-hidden="true">こ</rt></ruby>？　<ruby>何<rt aria-hidden="true">なに</rt></ruby>しに <ruby>来<rt aria-hidden="true">き</rt></ruby>たの？」</span>
            <span class="dialogue-next"><ruby>次<rt aria-hidden="true">つぎ</rt></ruby>へ <span aria-hidden="true">›</span></span>
          </button>
          <div class="dialogue-footer"><button type="button" data-action="dialogue-skip" aria-label="会話を スキップ">&gt;&gt;</button></div>
        </div>
      ---
      <div class="mugi-dialogue">
          <button type="button" class="dialogue-page" data-action="dialogue-next" data-speaker="pup">
            <span class="dialogue-name">こいぬ</span>
            <span class="dialogue-line">「<ruby>修行<rt aria-hidden="true">しゅぎょう</rt></ruby>です！」</span>
            <span class="dialogue-next"><ruby>次<rt aria-hidden="true">つぎ</rt></ruby>へ <span aria-hidden="true">›</span></span>
          </button>
          <div class="dialogue-footer"><button type="button" data-action="dialogue-skip" aria-label="会話を スキップ">&gt;&gt;</button></div>
        </div>
      ---
      <div class="mugi-dialogue">
          <button type="button" class="dialogue-page" data-action="dialogue-next" data-speaker="mugi">
            <span class="dialogue-name">むぎ</span>
            <span class="dialogue-line">「そう。じゃ、この <ruby>袋<rt aria-hidden="true">ふくろ</rt></ruby>、<ruby>何<rt aria-hidden="true">なん</rt></ruby>の <ruby>種<rt aria-hidden="true">たね</rt></ruby>か わかる？」</span>
            <span class="dialogue-next"><ruby>次<rt aria-hidden="true">つぎ</rt></ruby>へ <span aria-hidden="true">›</span></span>
          </button>
          <div class="dialogue-footer"><button type="button" data-action="dialogue-skip" aria-label="会話を スキップ">&gt;&gt;</button></div>
        </div>
      ---
      <div class="mugi-dialogue">
          <button type="button" class="dialogue-page" data-action="dialogue-next" data-speaker="mugi">
            <span class="dialogue-name">むぎ</span>
            <span class="dialogue-line">「<ruby>花<rt aria-hidden="true">はな</rt></ruby>が いい？　それとも、<ruby>小松菜<rt aria-hidden="true">こまつな</rt></ruby>？」</span>
            <span class="dialogue-next"><ruby>戻<rt aria-hidden="true">もど</rt></ruby>る <span aria-hidden="true">›</span></span>
          </button>
          <div class="dialogue-footer"><button type="button" data-action="dialogue-skip" aria-label="会話を スキップ">&gt;&gt;</button></div>
        </div>"
    `);
  });

  it("with a ruby-HTML pup label", () => {
    expect(all(named("花子", "はなこ"))).toMatchInlineSnapshot(`
      "<div class="mugi-dialogue">
          <button type="button" class="dialogue-page" data-action="dialogue-next" data-speaker="mugi">
            <span class="dialogue-name">むぎ</span>
            <span class="dialogue-line">「<ruby>引<rt aria-hidden="true">ひ</rt></ruby>っ<ruby>越<rt aria-hidden="true">こ</rt></ruby>して きた <ruby>子<rt aria-hidden="true">こ</rt></ruby>？　<ruby>何<rt aria-hidden="true">なに</rt></ruby>しに <ruby>来<rt aria-hidden="true">き</rt></ruby>たの？」</span>
            <span class="dialogue-next"><ruby>次<rt aria-hidden="true">つぎ</rt></ruby>へ <span aria-hidden="true">›</span></span>
          </button>
          <div class="dialogue-footer"><button type="button" data-action="dialogue-skip" aria-label="会話を スキップ">&gt;&gt;</button></div>
        </div>
      ---
      <div class="mugi-dialogue">
          <button type="button" class="dialogue-page" data-action="dialogue-next" data-speaker="pup">
            <span class="dialogue-name"><ruby>花子<rt aria-hidden="true">はなこ</rt></ruby></span>
            <span class="dialogue-line">「<ruby>修行<rt aria-hidden="true">しゅぎょう</rt></ruby>です！」</span>
            <span class="dialogue-next"><ruby>次<rt aria-hidden="true">つぎ</rt></ruby>へ <span aria-hidden="true">›</span></span>
          </button>
          <div class="dialogue-footer"><button type="button" data-action="dialogue-skip" aria-label="会話を スキップ">&gt;&gt;</button></div>
        </div>
      ---
      <div class="mugi-dialogue">
          <button type="button" class="dialogue-page" data-action="dialogue-next" data-speaker="mugi">
            <span class="dialogue-name">むぎ</span>
            <span class="dialogue-line">「そう。じゃ、この <ruby>袋<rt aria-hidden="true">ふくろ</rt></ruby>、<ruby>何<rt aria-hidden="true">なん</rt></ruby>の <ruby>種<rt aria-hidden="true">たね</rt></ruby>か わかる？」</span>
            <span class="dialogue-next"><ruby>次<rt aria-hidden="true">つぎ</rt></ruby>へ <span aria-hidden="true">›</span></span>
          </button>
          <div class="dialogue-footer"><button type="button" data-action="dialogue-skip" aria-label="会話を スキップ">&gt;&gt;</button></div>
        </div>
      ---
      <div class="mugi-dialogue">
          <button type="button" class="dialogue-page" data-action="dialogue-next" data-speaker="mugi">
            <span class="dialogue-name">むぎ</span>
            <span class="dialogue-line">「<ruby>花<rt aria-hidden="true">はな</rt></ruby>が いい？　それとも、<ruby>小松菜<rt aria-hidden="true">こまつな</rt></ruby>？」</span>
            <span class="dialogue-next"><ruby>種<rt aria-hidden="true">たね</rt></ruby>を <ruby>選<rt aria-hidden="true">えら</rt></ruby>ぶ <span aria-hidden="true">›</span></span>
          </button>
          <div class="dialogue-footer"><button type="button" data-action="dialogue-skip" aria-label="会話を スキップ">&gt;&gt;</button></div>
        </div>
      ---
      <div class="mugi-dialogue">
          <button type="button" class="dialogue-page" data-action="dialogue-next" data-speaker="mugi">
            <span class="dialogue-name">むぎ</span>
            <span class="dialogue-line">「<ruby>引<rt aria-hidden="true">ひ</rt></ruby>っ<ruby>越<rt aria-hidden="true">こ</rt></ruby>して きた <ruby>子<rt aria-hidden="true">こ</rt></ruby>？　<ruby>何<rt aria-hidden="true">なに</rt></ruby>しに <ruby>来<rt aria-hidden="true">き</rt></ruby>たの？」</span>
            <span class="dialogue-next"><ruby>次<rt aria-hidden="true">つぎ</rt></ruby>へ <span aria-hidden="true">›</span></span>
          </button>
          <div class="dialogue-footer"><button type="button" data-action="dialogue-skip" aria-label="会話を スキップ">&gt;&gt;</button></div>
        </div>
      ---
      <div class="mugi-dialogue">
          <button type="button" class="dialogue-page" data-action="dialogue-next" data-speaker="pup">
            <span class="dialogue-name"><ruby>花子<rt aria-hidden="true">はなこ</rt></ruby></span>
            <span class="dialogue-line">「<ruby>修行<rt aria-hidden="true">しゅぎょう</rt></ruby>です！」</span>
            <span class="dialogue-next"><ruby>次<rt aria-hidden="true">つぎ</rt></ruby>へ <span aria-hidden="true">›</span></span>
          </button>
          <div class="dialogue-footer"><button type="button" data-action="dialogue-skip" aria-label="会話を スキップ">&gt;&gt;</button></div>
        </div>
      ---
      <div class="mugi-dialogue">
          <button type="button" class="dialogue-page" data-action="dialogue-next" data-speaker="mugi">
            <span class="dialogue-name">むぎ</span>
            <span class="dialogue-line">「そう。じゃ、この <ruby>袋<rt aria-hidden="true">ふくろ</rt></ruby>、<ruby>何<rt aria-hidden="true">なん</rt></ruby>の <ruby>種<rt aria-hidden="true">たね</rt></ruby>か わかる？」</span>
            <span class="dialogue-next"><ruby>次<rt aria-hidden="true">つぎ</rt></ruby>へ <span aria-hidden="true">›</span></span>
          </button>
          <div class="dialogue-footer"><button type="button" data-action="dialogue-skip" aria-label="会話を スキップ">&gt;&gt;</button></div>
        </div>
      ---
      <div class="mugi-dialogue">
          <button type="button" class="dialogue-page" data-action="dialogue-next" data-speaker="mugi">
            <span class="dialogue-name">むぎ</span>
            <span class="dialogue-line">「<ruby>花<rt aria-hidden="true">はな</rt></ruby>が いい？　それとも、<ruby>小松菜<rt aria-hidden="true">こまつな</rt></ruby>？」</span>
            <span class="dialogue-next"><ruby>戻<rt aria-hidden="true">もど</rt></ruby>る <span aria-hidden="true">›</span></span>
          </button>
          <div class="dialogue-footer"><button type="button" data-action="dialogue-skip" aria-label="会話を スキップ">&gt;&gt;</button></div>
        </div>"
    `);
  });
});

const bare = (html: string): string => html.replace(/<rt[^>]*>.*?<\/rt>/g, "").replace(/<[^>]+>/g, "");
const noRuby = (html: string): string => html.replace(/<ruby>.*?<\/ruby>/g, "");
const teacher = (index: number, last: string = teacherCopy.start) => dialogueCard(teacherIntro, index, { last, pupLabel: "こいぬ" });
const nextLabel = (html: string) => html.match(/<span class="dialogue-next">([\s\S]*?) <span aria-hidden/)?.[1];

describe("dialogueCard with the 先生 script", () => {
  it("shows the 先生 nameplate and speaker", () => {
    for (let index = 0; index < teacherIntro.length; index += 1) {
      expect(plate(teacher(index))).toBe(teacherCopy.name);
      expect(bare(plate(teacher(index)) ?? "")).toBe("先生");
      expect(teacher(index)).toContain('data-speaker="teacher"');
    }
  });

  it("says 次へ on pages 1-5 and the last label on page 6", () => {
    for (let index = 0; index < 5; index += 1) expect(nextLabel(teacher(index))).toBe(ruby("次", "つぎ") + "へ");
    expect(nextLabel(teacher(5))).toBe("はじめる");
    expect(nextLabel(teacher(5, teacherCopy.back))).toBe(teacherCopy.back);
    expect(bare(teacherCopy.back)).toBe("戻る");
  });

  it("uses custom actions and drops the greeting's", () => {
    const html = dialogueCard(teacherIntro, 0, { last: "x", pupLabel: "p", actions: { next: "shuji-intro-next", skip: "shuji-intro-skip" } });
    expect(html).toContain('class="dialogue-page" data-action="shuji-intro-next"');
    expect(html).toMatch(/<button type="button" data-action="shuji-intro-skip" aria-label="会話を スキップ">&gt;&gt;<\/button>/);
    expect(html).not.toContain('data-action="dialogue-next"');
    expect(html).not.toContain('data-action="dialogue-skip"');
  });

  it("puts an illustration in an aria-hidden element before the line, and nothing without one", () => {
    const html = dialogueCard(teacherIntro, 2, { last: "x", pupLabel: "p", illustration: "<b>D C B</b>" });
    expect(html).toMatch(/<span class="dialogue-illustration" aria-hidden="true"><b>D C B<\/b><\/span>\s*<span class="dialogue-line"/);
    expect(teacher(2)).not.toContain("illustration");
  });
});

describe("teacherIntro and teacherCopy (S0-S7)", () => {
  const expected = [
    "ようこそ、習字の 教室へ。毎日 少しずつ、字を 書いて 覚えようね。",
    "新しい 字は 1日 5つ。前に 書いた 字も、また 出てくるよ。",
    "上手に 書けると、字の ランクが 上がるよ。D から 始まって、一番 上は S！",
    "はじめは お手本を なぞろう。上手に なったら、自分の 力で 書いてね。",
    "どんぐりも、書くと 増えるよ。書いた 字は 「字の 壁」で 見られるよ。",
    "さあ、書いてみよう！",
  ];

  it("has six teacher lines with the exact copy", () => {
    expect(teacherIntro.map((entry) => entry.speaker)).toEqual(Array(6).fill("teacher"));
    expect(teacherIntro.map((entry) => bare(entry.line))).toEqual(expected);
  });

  it("puts ruby on every kanji", () => {
    for (const html of [...teacherIntro.map((entry) => entry.line), teacherCopy.name, teacherCopy.back]) expect(noRuby(html)).not.toMatch(/[一-鿿]/);
    expect(teacherCopy.name).toBe(ruby("先生", "せんせい"));
    expect(teacherCopy.start).toBe("はじめる");
  });
});
