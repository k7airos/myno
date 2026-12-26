import { describe, expect, test } from "bun:test";
import { STYLE_PACKS } from "./studio/style-packs";
import { SYNTAX_CATEGORIES, buildCombinedPresetsCss } from "./studio/syntax-presets";
import { buildWechatThemeCss, getWechatPreviewTheme } from "./studio/themes";
import { MAX_STYLE_CONFIG_CSS_BYTES, parseStyleConfig, exportStyleConfigBlob } from "./studio/config-manager";
import { inlineItems, articleBlockMenu, articleInlineToolbar } from "./editor/article-menu";

describe("myno syntax presets", () => {
  test("emits default preset css for every category", () => {
    const css = buildCombinedPresetsCss({});
    for (const cat of SYNTAX_CATEGORIES) {
      const fallback = cat.presets.find((p) => p.id === cat.defaultPresetId) ?? cat.presets[0];
      expect(css).toContain(fallback.css.trim());
    }
  });

  test("honors selection and falls back to first preset on unknown id", () => {
    expect(buildCombinedPresetsCss({ h2: "bottom-line" })).toContain("padding-bottom: 0.45em");
    expect(buildCombinedPresetsCss({ h2: "no-such-preset" })).toContain("padding-left: 9px");
  });

  test("merges partial export theme config onto default base", () => {
    const theme = getWechatPreviewTheme("default", { editorVars: { "--brand": "#123456" }, exportTheme: { bodyFontSize: "16px" } });
    const css = buildWechatThemeCss({ "--brand": "#123456" }, theme.exportTheme);
    expect(css).toContain("--wx-brand-accent: #123456");
    expect(css).toContain("font-size: 16px");
    // 未覆盖字段回落默认主题
    expect(theme.exportTheme.h2Color).toBeDefined();
  });

  test("sanitizes single-property theme tokens in buildWechatThemeCss against CSS rule breakout", () => {
    const theme = getWechatPreviewTheme("default", {
      editorVars: { "--brand": "#111; } body { color: red; } </style><script>" },
      exportTheme: {
        bodyColor: "#222}\n.evil{display:none",
        bodyFontSize: "16px; color: red;</STYLE>",
      },
    });
    const css = buildWechatThemeCss(theme.editorVars, theme.exportTheme);
    expect(css.toLowerCase()).not.toContain("</style");
    // Exact 3 rule blocks (.milkdown .editor, footer, p) -> 3 opening and 3 closing braces
    expect(css.match(/\{/g)?.length).toBe(3);
    expect(css.match(/\}/g)?.length).toBe(3);
    expect(css).not.toContain(".evil");
  });
});

describe("myno style packs", () => {
  test("defines curated style packs with valid h2 and h3 syntax preset IDs", () => {
    const h2Ids = new Set(SYNTAX_CATEGORIES.find((c) => c.key === "h2")!.presets.map((p) => p.id));
    const h3Ids = new Set(SYNTAX_CATEGORIES.find((c) => c.key === "h3")!.presets.map((p) => p.id));
    expect(STYLE_PACKS.length).toBe(8);
    for (const pack of STYLE_PACKS) {
      expect(pack.id).toBeDefined();
      expect(pack.name).toBeDefined();
      expect(pack.swatch.length).toBeGreaterThanOrEqual(3);
      expect(pack.theme.fontSize).toBeDefined();
      expect(pack.theme.brandColor).toMatch(/^#[0-9a-f]{6}$/i);
      expect(h2Ids.has(pack.theme.h2Preset)).toBe(true);
      expect(h3Ids.has(pack.theme.h3Preset)).toBe(true);
    }
  });
});

describe("myno config manager", () => {
  test("parses valid standalone JSON", () => {
    const raw = JSON.stringify({
      schemaVersion: 1,
      engineVersion: 1,
      id: "my-style",
      name: "My Style",
      version: "1.0.0",
      exportTheme: { bodyFontSize: "17px" },
      editorVars: { "--brand": "#123456" },
      syntaxPresets: { h2: "contrast-green" },
    });
    const result = parseStyleConfig(raw);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("Expected ok");
    expect(result.config.id).toBe("my-style");
    expect(result.config.exportTheme.bodyFontSize).toBe("17px");
    expect(result.config.editorVars["--brand"]).toBe("#123456");
  });

  test("keeps every declared field when a style file is imported and exported again", () => {
    const base = { schemaVersion: 1, engineVersion: 1, id: "old", name: "旧主题", version: "2.3.1", editorVars: { "--brand": "#0F766E" }, exportTheme: { footerText: "署名" }, css: "" };
    const legacy = { ...base, structure: { numberedHeadings: true, headerImage: null, calloutPresets: { tip: { title: "建议" } } } };
    const animated = { ...base, syntaxPresets: {}, structure: { quoteMotion: { variant: "scan-bar", enabled: false }, easterEgg: { cards: [{ text: "一" }, { text: "二" }] } } };
    for (const source of [legacy, animated]) expect(parseStyleConfig(JSON.stringify(source))).toEqual({ ok: true, config: source } as never);
  });

  test("rejects non-plain-object shapes and prototype-pollution keys", () => {
    expect(parseStyleConfig("[]").ok).toBe(false);
    expect(parseStyleConfig("null").ok).toBe(false);
    expect(parseStyleConfig('"hello"').ok).toBe(false);
    expect(parseStyleConfig('{"editorVars": []}').ok).toBe(false);
    expect(parseStyleConfig('{"__proto__": {"polluted": true}}').ok).toBe(false);
    expect(parseStyleConfig('{"editorVars": {"constructor": "x"}}').ok).toBe(false);
    expect(parseStyleConfig('{"structure": {"calloutPresets": {"prototype": {"title": "x"}}}}').ok).toBe(false);
  });

  test("rejects non-string token values, oversized css, and external CSS resources", () => {
    expect(parseStyleConfig(JSON.stringify({ editorVars: { "--brand": 123 } })).ok).toBe(false);
    expect(parseStyleConfig(JSON.stringify({ exportTheme: { bodyFontSize: true } })).ok).toBe(false);
    expect(parseStyleConfig(JSON.stringify({ syntaxPresets: { h2: ["pillar"] } })).ok).toBe(false);
    expect(parseStyleConfig(JSON.stringify({ css: "a".repeat(MAX_STYLE_CONFIG_CSS_BYTES + 1) })).ok).toBe(false);
    expect(parseStyleConfig(JSON.stringify({ css: "a".repeat(MAX_STYLE_CONFIG_CSS_BYTES) })).ok).toBe(true);

    for (const badCss of [
      '@import "https://evil.example/a.css";',
      "body { background: url(https://evil.example/a.png); }",
      'body { background: image-set("https://evil.example/a.png" 1x); }',
      "body { background: cross-fade(50% #fff, #000); }",
      "body { background: u\\72l(https://evil.example/a.png); }",
    ]) {
      expect(parseStyleConfig(JSON.stringify({ css: badCss })).ok).toBe(false);
    }
    expect(parseStyleConfig(JSON.stringify({ editorVars: { "--bg": "url(https://evil.example/a.png)" } })).ok).toBe(false);
  });

  test("generates downloadable blob export", () => {
    const config = {
      schemaVersion: 1,
      engineVersion: 1,
      id: "custom-export",
      name: "Custom Export",
      version: "1.0.0",
      editorVars: { "--brand": "#ca6093" },
      exportTheme: { bodyFontSize: "16px" },
    };
    const { url, filename } = exportStyleConfigBlob(config);
    expect(url).toBeDefined();
    expect(filename).toBe("custom-export.json");
  });
});

describe("myno editor menu specifications", () => {
  test("inline items include highlight, kbd and badges", () => {
    expect(inlineItems.length).toBeGreaterThanOrEqual(7);
    const keys = inlineItems.map((i) => i.key);
    expect(keys).toContain("highlight");
    expect(keys).toContain("kbd");
    expect(keys).toContain("badge-brand");
    expect(keys).toContain("badge-success");
  });

  test("registers block menu with article cards and callouts", () => {
    const registered: any[] = [];
    articleBlockMenu({
      addGroup: (_key: string, label: string) => {
        expect(label).toBe("文章组件");
        return {
          addItem: (k: string, item: any) => {
            registered.push({ key: k, ...item });
          },
        };
      },
    } as any);

    const keys = registered.map((r) => r.key);
    expect(keys).toContain("intro");
    expect(keys).toContain("cta");
    expect(keys).toContain("note");
    expect(keys).toContain("tip");
    expect(keys).toContain("important");
    expect(keys).toContain("warning");
    expect(keys).toContain("caution");
    expect(keys).toContain("highlight");
  });

  test("registers inline toolbar", () => {
    const toolbarItems: any[] = [];
    articleInlineToolbar({
      addGroup: (_key: string, label: string) => {
        expect(label).toBe("行内组件");
        return {
          addItem: (k: string, item: any) => {
            toolbarItems.push({ key: k, ...item });
          },
        };
      },
    } as any);

    expect(toolbarItems.length).toBeGreaterThanOrEqual(7);
    const itemKeys = toolbarItems.map((i) => i.key);
    expect(itemKeys).toContain("highlight");
    expect(itemKeys).toContain("kbd");
    expect(itemKeys).toContain("badge-brand");
    expect(itemKeys).toContain("badge-success");
    expect(itemKeys).toContain("badge-warning");
    expect(itemKeys).toContain("badge-danger");
    expect(itemKeys).toContain("badge-info");
  });
});
