import { describe, expect, test } from "bun:test";
import { getCombinedWechatRenderers } from "@akairos/milkdown-article-plugins";
import {
  createWechatRendererRegistry,
  isSafeImageUrl,
  isUnsafeWechatStyleValue,
  type WechatElementRenderer,
} from "./wechat-renderer";

describe("wechat element renderer selectors", () => {
  test("uses only simple selectors that every DOM implementation matches alike", () => {
    const renderers = [
      ...createWechatRendererRegistry(),
      ...(getCombinedWechatRenderers() as unknown as WechatElementRenderer[]),
    ];
    for (const renderer of renderers) {
      for (const selector of [renderer.selector, renderer.finalizeSelector].filter(Boolean)) {
        expect(`${renderer.kind}: ${selector}`).not.toMatch(/:(not|has|is|where)\(/);
      }
    }
  });

  test("leaves code inside code blocks to the code-block renderer", async () => {
    const inlineCode = createWechatRendererRegistry().find((renderer) => renderer.kind === "inline-code")!;
    const element = (insidePre: boolean) => ({
      dataset: {} as Record<string, string>,
      closest: (selector: string) => (selector === "pre" && insidePre ? {} : null),
    }) as unknown as HTMLElement;
    const blockCode = element(true);
    const inlineNode = element(false);
    await inlineCode.prepare!(blockCode, {} as never);
    await inlineCode.prepare!(inlineNode, {} as never);
    expect(blockCode.dataset.wechatNode).toBeUndefined();
    expect(inlineNode.dataset.wechatNode).toBe("inline-code");
  });
});

describe("wechat style and image URL sanitization", () => {
  test("blocks external resource functions, scripts, and CSS backslash escapes", () => {
    for (const value of [
      "url(https://evil.example/a.png)",
      "u/**/rl(https://evil.example/a.png)",
      'image-set("https://evil.example/a.png" 1x)',
      '-webkit-image-set("https://evil.example/a.png" 1x)',
      'image("https://evil.example/a.png")',
      "cross-fade(50% #fff, #000)",
      "expression(alert(1))",
      "javascript:alert(1)",
      "u\\72l(https://evil.example/a.png)",
      "var(--wx-brand)",
    ]) {
      expect(isUnsafeWechatStyleValue(value)).toBe(true);
    }

    for (const safe of [
      "#ca6093",
      "16px",
      "linear-gradient(90deg, rgba(202, 96, 147, 0.09) 0%, rgba(202, 96, 147, 0.01) 100%)",
      "'PingFang SC', sans-serif",
    ]) {
      expect(isUnsafeWechatStyleValue(safe)).toBe(false);
    }
  });

  test("hardens image URLs to allow https/http, safe relative paths, and raster data URLs only", () => {
    for (const allowed of [
      "https://example.com/a.png",
      "http://example.com/a.jpg",
      "image.png",
      "./images/photo.webp",
      "../assets/pic.gif",
      "/local-file?path=%2Ftmp%2Fa.png",
      "data:image/png;base64,iVBORw0KGgo=",
      "data:image/jpeg;base64,/9j/4AAQ",
      "data:image/webp;base64,UklGR",
      "data:image/avif;base64,AAAA",
      "data:image/gif;base64,R0lGOD",
    ]) {
      expect(isSafeImageUrl(allowed)).toBe(true);
    }

    for (const blocked of [
      "",
      "   ",
      "file:///etc/passwd",
      "ftp://example.com/a.png",
      "javascript:alert(1)",
      "vbscript:msgbox(1)",
      "data:image/svg+xml;base64,PHN2Zz4=",
      "data:image/svg+xml,<svg onload=alert(1)>",
      "data:text/html,<script>alert(1)</script>",
      "//evil.example/a.png",
      "java\tscript:alert(1)",
    ]) {
      expect(isSafeImageUrl(blocked)).toBe(false);
    }
  });
});
