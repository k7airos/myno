import { expect, test } from "bun:test";
import { calloutTitleOverrides, hasExternalStyleResource, scopeStyleCss } from "./style-config-css";

test("callout configured title and icon follow renderer's independent override branches", () => {
  expect(calloutTitleOverrides("")).toEqual({ title: false, icon: false });
  expect(calloutTitleOverrides("  ")).toEqual({ title: false, icon: false });
  expect(calloutTitleOverrides("自定义标题")).toEqual({ title: true, icon: false });
  expect(calloutTitleOverrides("✨ 自定义标题")).toEqual({ title: true, icon: true });
  expect(calloutTitleOverrides("✨")).toEqual({ title: false, icon: true });
  expect(calloutTitleOverrides("⚠️  ")).toEqual({ title: false, icon: true });
});

test("live style rejects resource-loading CSS functions including quoted image-set sources", () => {
  for (const value of [
    'image-set("https://invalid.example/leak" 1x)',
    '-webkit-image-set("https://invalid.example/leak" 1x)',
    'image/**/-set("https://invalid.example/leak" 1x)',
    'image("https://invalid.example/leak")',
    'cross-fade(50% #fff, #000)',
    'src("https://invalid.example/leak")',
    'url("https://invalid.example/leak")',
    'u\\72l("https://invalid.example/leak")',
    'javascript:alert(1)',
    '@import "https://invalid.example/leak.css";',
  ]) expect(hasExternalStyleResource(value)).toBe(true);
  expect(hasExternalStyleResource("linear-gradient(90deg, #fff, #eee)")).toBe(false);
});

test("scopeStyleCss skips malformed selectors without crashing", () => {
  const prevSheet = globalThis.CSSStyleSheet;
  const prevStyleRule = globalThis.CSSStyleRule;
  const prevMediaRule = globalThis.CSSMediaRule;
  const prevSupportsRule = globalThis.CSSSupportsRule;

  class MockStyleRule {
    constructor(public selectorText: string, public style: { cssText: string }) {}
  }
  class MockMediaRule {}
  class MockSupportsRule {}
  class MockStyleSheet {
    cssRules: any[] = [];
    replaceSync() {
      this.cssRules = [
        new MockStyleRule("p", { cssText: "color: red;" }),
        new MockStyleRule("p[unclosed", { cssText: "color: blue;" }),
        new MockStyleRule("h2", { cssText: "font-weight: 700;" }),
      ];
    }
  }

  (globalThis as any).CSSStyleSheet = MockStyleSheet;
  (globalThis as any).CSSStyleRule = MockStyleRule;
  (globalThis as any).CSSMediaRule = MockMediaRule;
  (globalThis as any).CSSSupportsRule = MockSupportsRule;
  try {
    const out = scopeStyleCss("ignored", ".scope");
    expect(out).toContain(".scope p { color: red; }");
    expect(out).toContain(".scope h2 { font-weight: 700; }");
    expect(out).not.toContain("unclosed");
  } finally {
    (globalThis as any).CSSStyleSheet = prevSheet;
    (globalThis as any).CSSStyleRule = prevStyleRule;
    (globalThis as any).CSSMediaRule = prevMediaRule;
    (globalThis as any).CSSSupportsRule = prevSupportsRule;
  }
});
