import { describe, expect, test } from "bun:test";
import { parseStyleConfig } from "../config-manager";
import { getWechatPreviewTheme } from "../themes";
import {
  MOTION_KEYS, MOTION_PRESETS, MOTION_SPEC, applyMotionPreset, checkMotionConfig, matchMotionPreset, measureTextUnits, renderEasterEgg, renderHeaderBanner,
  renderHeadingBadge, renderMotionDivider, renderQuoteMotion, resolveMotionPalette, toHexColor,
  type EasterEggConfig, type HeaderBannerConfig, type MotionField, type MotionKey, type MotionStructure,
} from "./index";

const palette = { brand: "#1f6f4a", ink: "#154c33", line: "#e1ebe5" };
const cards = [{ label: "冷知识", text: "第一张" }, { text: "第二张" }, { text: "第三张" }];
const banner = { brand: "测试号", subtitle: "副标题", slogans: ["第一句话", "第二句 two"], clickReveal: { header: "小标题", text: "弹出内容" } };
const clicks = (svg: string) => svg.match(/begin="click"/g)?.length ?? 0;

/** 公众号会剥掉的内容一旦被依赖，动效就会失效。 */
function expectWechatSafe(svg: string) {
  expect(svg).not.toMatch(/<(?:script|style|foreignObject|use|image|defs|a)\b/i);
  expect(svg).not.toMatch(/\s(?:id|class|on\w+|(?:xlink:)?href)=/i);
  expect(svg).not.toMatch(/url\(|@keyframes|begin="[^"]*\.[a-z]/i);
  expect(svg).not.toMatch(/NaN|undefined|null|Infinity/);
  for (const rule of ["touch-action:manipulation", "user-select:none", "overflow:hidden"]) expect(svg).toContain(rule);
  if (clicks(svg)) expect(svg).toContain('fill-opacity="0.001"');
  // 标签成对闭合，经 HTML 解析器往返不会错位。
  const stack: string[] = [];
  for (const [, close, name] of svg.matchAll(/<(\/?)([a-zA-Z]+)\b[^>]*>/g)) {
    if (close) expect(stack.pop()).toBe(name!);
    else stack.push(name!);
  }
  expect(stack).toEqual([]);
  // keyTimes 必须从 0 到 1 不递减，且数量与 values 一致，否则整段动画失效。
  for (const [, values, times] of svg.matchAll(/ values="([^"]*)"[^>]*? keyTimes="([^"]*)"/g)) {
    const points = times!.split(";").map(Number);
    expect(points.length).toBe(values!.split(";").length);
    expect(points[0]).toBe(0);
    expect(points.at(-1)).toBe(1);
    expect(points).toEqual([...points].sort((a, b) => a - b));
  }
}

const options = (key: MotionKey, field: string) => Object.keys((MOTION_SPEC[key].fields[field] as MotionField & { type: "enum" }).options);
const render: { [K in MotionKey]: (config: NonNullable<MotionStructure[K]>) => string } = {
  headerBanner: (config) => renderHeaderBanner(config, palette),
  headingBadge: (config) => renderHeadingBadge("01", config, palette).svg,
  motionDivider: (config) => renderMotionDivider(config, palette),
  quoteMotion: (config) => renderQuoteMotion(config, palette)?.svg ?? "",
  easterEgg: (config) => renderEasterEgg(config, palette),
};
const required: Record<MotionKey, object> = { headerBanner: banner, headingBadge: {}, motionDivider: { label: "继续", boostLabel: "加速" }, quoteMotion: {}, easterEgg: { cards } };

describe("every component option", () => {
  for (const key of MOTION_KEYS) {
    for (const [field, spec] of Object.entries(MOTION_SPEC[key].fields)) {
      if (spec.type !== "enum") continue;
      test.each(options(key, field))(`${key}.${field} = %s survives WeChat sanitization`, (option) => {
        const config = { ...required[key], [field]: option };
        expect(checkMotionConfig(key, config)).toBeNull();
        const svg = (render[key] as (config: object) => string)(config);
        if (key === "quoteMotion" && option === "none") { expect(svg).toBe(""); return; }
        expectWechatSafe(svg);
        expect(svg).toContain(`data-motion="${key}"`);
        expect(svg.length).toBeLessThan({ headerBanner: 8000, headingBadge: 2600, motionDivider: 5500, quoteMotion: 1500, easterEgg: 11000 }[key]);
      });
    }
  }

  test("text is escaped and unsafe colors fall back to the theme", () => {
    const evil = `<b x="1">&`;
    for (const svg of [
      renderHeaderBanner({ ...banner, brand: evil, background: `red" onload="alert(1)` }, palette),
      renderMotionDivider({ variant: "boost-bar", label: evil, boostLabel: evil, background: "url(#a)" }, palette),
      renderEasterEgg({ prompt: evil, cards: [{ text: evil }, { text: "b" }], background: "var(--x)" }, palette),
    ]) {
      expectWechatSafe(svg);
      expect(svg).toContain("&lt;b x=&quot;1&quot;&gt;&amp;");
      expect(svg).toContain(`fill="${palette.ink}"`);
    }
  });
});

describe("header banner", () => {
  test("typewriter reveals one character per discrete step", () => {
    const svg = renderHeaderBanner({ ...banner, variant: "terminal" }, palette);
    const track = svg.match(/attributeName="x" values="([^"]+)"[^>]*calcMode="discrete"/)!;
    // 每条短句 1 个起点 + 每字 1 步，末尾重复一次以满足 keyTimes 到 1。
    expect(track[1]!.split(";").length).toBe(banner.slogans.reduce((sum, slogan) => sum + 1 + slogan.length, 1));
    expect(renderHeaderBanner({ ...banner, variant: "terminal", sloganMotion: "fade" }, palette)).not.toContain('attributeName="x"');
  });

  test("reveal layer appears on click for the configured time and is optional", () => {
    const svg = renderHeaderBanner(banner, palette);
    expect(svg).toMatch(/dur="2.75s" begin="click"/);
    expect(clicks(svg)).toBe(1);
    const { clickReveal: _reveal, ...plain } = banner;
    const still = renderHeaderBanner(plain, palette);
    expect(clicks(still)).toBe(0);
    expect(still).not.toContain("cursor:pointer");
  });

  test("renders with only a brand and skips a missing one", () => {
    for (const variant of options("headerBanner", "variant")) expectWechatSafe(renderHeaderBanner({ brand: "测试号", variant } as HeaderBannerConfig, palette));
    expect(renderHeaderBanner({ brand: " " }, palette)).toBe("");
  });
});

describe("heading badge", () => {
  test("keeps the first release defaults and the clickShake switch", () => {
    const { svg, widthEm } = renderHeadingBadge("01", {}, palette);
    expect(svg).toContain(">01</text>");
    expect(svg).toMatch(/type="translate"[^>]*repeatCount="indefinite"/);
    expect(svg).toMatch(/type="rotate"[^>]*begin="click"/);
    expect(widthEm).toBeCloseTo(1.4);
    expect(clicks(renderHeadingBadge("01", { clickShake: false }, palette).svg)).toBe(0);
    // 新字段优先于旧开关。
    expect(clicks(renderHeadingBadge("01", { clickShake: false, clickMotion: "pop" }, palette).svg)).toBe(1);
  });

  test("light backgrounds switch to dark numbers", () => {
    expect(renderHeadingBadge("02", { background: "#ffffff" }, palette).svg).toMatch(/<text[^>]*fill="#1f1b1c"/);
  });
});

describe("motion divider", () => {
  test("wheels turn one blade pitch at rest and spin fully after a click", () => {
    const svg = renderMotionDivider({ variant: "boost-bar", label: "继续", boostLabel: "加速" }, palette);
    expect(svg).toContain('values="0;60" dur="4s"');
    expect(svg).toContain('values="0;360" dur=".42s"');
    expect(svg).toMatch(/dur="1.8s" begin="click"/);
  });

  test("swaps labels through inherited visibility", () => {
    const svg = renderMotionDivider({ variant: "pulse-rail", label: "继续", boostLabel: "加速" }, palette);
    expect(svg).toMatch(/^<svg[^>]*><g visibility="hidden"><text[^>]*>加速<\/text><g visibility="visible"><text[^>]*>继续<\/text><g visibility="visible">/);
    expect(svg.match(/attributeName="visibility"/g)?.length).toBe(2);
  });
});

test("quote motion follows the label color and can be overridden", () => {
  expect(renderQuoteMotion({}, palette, "#92400e")!.svg).toContain('fill="#92400e"');
  expect(renderQuoteMotion({ accentColor: "#123456" }, palette, "#92400e")!.svg).toContain('fill="#123456"');
  expect(toHexColor("rgb(146, 64, 14)")).toBe("#92400e");
  expect(toHexColor("var(--x)")).toBeNull();
});

describe("easter egg", () => {
  test("double-click nests one layer per card inside a hidden arming layer", () => {
    const svg = renderEasterEgg({ cards }, palette);
    expect(svg).toContain('<g visibility="hidden"><g visibility="visible"><rect width="360" height="56" fill="#000" fill-opacity="0.001"></rect></g>');
    expect(svg.match(/attributeName="visibility"/g)?.length).toBe(2);
    expect(svg).toMatch(/attributeName="visibility"[^>]*dur="0.5s" fill="remove"/);
    expect(svg.match(/values="0 -64;0 -64" begin="click" dur="5s" fill="remove"/g)?.length).toBe(cards.length);
  });

  test("single-click has no arming layer", () => {
    const svg = renderEasterEgg({ cards, trigger: "single-click" }, palette);
    expect(svg).not.toContain("visibility");
    expect(svg).toContain("点一下，有彩蛋");
    expect(svg.match(/values="0 -64;0 -64" begin="click"/g)?.length).toBe(cards.length);
  });

  test("clamps timing and skips an incomplete card list", () => {
    expect(renderEasterEgg({ cards, resetSeconds: 99 }, palette)).toContain('dur="15s"');
    expect(renderEasterEgg({ cards: [{ text: "只有一张" }] }, palette)).toBe("");
    expect(renderEasterEgg({} as EasterEggConfig, palette)).toBe("");
  });
});

describe("presets", () => {
  test("are valid, distinct and recognised", () => {
    expect(MOTION_PRESETS.map(({ id }) => id)).toEqual(["geek-terminal", "editorial-calm", "playful-egg", "minimal-pulse", "off"]);
    for (const { id, structure } of MOTION_PRESETS) {
      const parsed = parseStyleConfig(JSON.stringify({ structure }));
      expect(parsed).toMatchObject({ ok: true, config: { structure } });
      expect(matchMotionPreset(structure)).toBe(id);
    }
    expect(matchMotionPreset(undefined)).toBe("off");
    expect(matchMotionPreset({ headingBadge: { shape: "tag" } })).toBeNull();
  });

  test("switching keeps written copy, replaces sample copy and only disables unused components", () => {
    const [geek, calm, playful, , off] = MOTION_PRESETS;
    const written = applyMotionPreset({ headerBanner: { brand: "我的号" }, easterEgg: { cards } }, geek!);
    expect(written.headerBanner).toMatchObject({ brand: "我的号", variant: "terminal", subtitle: "实测笔记" });
    expect(written.easterEgg!.cards).toEqual(cards);
    const next = applyMotionPreset(written, calm!);
    expect(next.headerBanner).toMatchObject({ brand: "我的号", variant: "editorial", subtitle: "慢读一篇" });
    expect(next.easterEgg).toMatchObject({ enabled: false, cards });
    expect(applyMotionPreset(applyMotionPreset({}, geek!), playful!).easterEgg).toEqual(playful!.structure.easterEgg!);
    expect(matchMotionPreset(applyMotionPreset(written, off!))).toBe("off");
  });
});

test("palette falls back when theme colors are not hexadecimal", () => {
  const theme = getWechatPreviewTheme("default", { exportTheme: { h2Color: "rgb(1, 2, 3)" } });
  expect(resolveMotionPalette({ "--brand": "var(--x)" }, theme.exportTheme)).toEqual({
    brand: theme.exportTheme.primaryColor, ink: theme.exportTheme.bodyColor, line: theme.exportTheme.dividerColor,
  });
});

test("measures full-width and half-width text", () => {
  expect(measureTextUnits("彩蛋")).toBe(2);
  expect(measureTextUnits("ab")).toBeCloseTo(1.12);
});

test("parseStyleConfig keeps valid motion settings and rejects mistakes", () => {
  const structure = { numberedHeadings: true, headingBadge: { shape: "pill", clickShake: true }, easterEgg: { enabled: false, cards }, headerBanner: banner };
  const parsed = parseStyleConfig(JSON.stringify({ structure }));
  expect(parsed.ok && parsed.config.structure).toEqual(structure as never);
  for (const [bad, message] of [
    [{ headingBadge: { shape: "star" } }, "structure.headingBadge.shape 必须为"],
    [{ headingBadge: { colour: "#fff" } }, "structure.headingBadge 不支持字段: colour"],
    [{ headingBadge: { color: "red" } }, "structure.headingBadge.color"],
    [{ headerBanner: { variant: "terminal" } }, "structure.headerBanner.brand 不能为空"],
    [{ headerBanner: { ...banner, slogans: ["只有一条"] } }, "structure.headerBanner.slogans 必须为 2–4 条短句"],
    [{ headerBanner: { ...banner, clickReveal: {} } }, "structure.headerBanner.clickReveal.text 不能为空"],
    [{ headerBanner: { ...banner, clickReveal: { text: "好", durationSeconds: 60 } } }, "clickReveal.durationSeconds"],
    [{ motionDivider: { label: "字".repeat(11) } }, "structure.motionDivider.label 过长"],
    [{ quoteMotion: { variant: "chevron" } }, "structure.quoteMotion.variant"],
    [{ easterEgg: {} }, "structure.easterEgg.cards 不能为空"],
    [{ easterEgg: { cards: cards.slice(0, 1) } }, "必须为 2–6 张卡片"],
    [{ easterEgg: { cards: [{ label: "x" }, { text: "y" }] } }, "structure.easterEgg.cards[0].text 不能为空"],
    [{ easterEgg: { cards: [{ text: "字".repeat(25) }, { text: "y" }] } }, "structure.easterEgg.cards[0].text 过长"],
  ] as const) {
    const result = parseStyleConfig(JSON.stringify({ structure: bad }));
    expect(result.ok ? "accepted" : result.error).toContain(message);
  }
});

test("heading badge inverts on a heading that already uses the brand color", () => {
  const plain = renderHeadingBadge("01", {}, palette).svg;
  expect(renderHeadingBadge("01", {}, palette, "#ffffff").svg).toBe(plain);
  const inverted = renderHeadingBadge("01", {}, palette, palette.brand).svg;
  expect(inverted).toContain('fill="#ffffff"');
  expect(inverted).toMatch(new RegExp(`<text[^>]*fill="${palette.brand}"`));
  expect(inverted).not.toBe(plain);
  expect(renderHeadingBadge("01", { background: "#123456" }, palette, palette.brand).svg).toContain("#123456");
});
