/** 徽章旁侧装饰与引用微动效共用的小图标，按 64 高的画布绘制，垂直居中于 y=32。 */
import { LOOP, animate, star, transform } from "./core";
import type { BADGE_DECORATIONS } from "./spec";

export type GlyphKind = Exclude<keyof typeof BADGE_DECORATIONS, "none">;

/** 五根竖条：高度、周期与缩放序列错开，避免整齐划一。 */
const EQUALIZER_BARS: ReadonlyArray<[height: number, seconds: number, scales: number[]]> = [
  [14, 1.3, [1, 1.7, 0.7, 1.3, 1]],
  [24, 1.7, [1, 0.5, 1.2, 0.7, 1]],
  [34, 1.5, [1, 0.45, 0.8, 0.35, 1]],
  [22, 1.9, [1, 1.4, 0.55, 1.1, 1]],
  [12, 1.4, [1, 0.7, 2.1, 1.2, 1]],
];

/** 含左侧 5 单位留白的总宽。 */
export const GLYPH_WIDTH: Record<GlyphKind, number> = { equalizer: 38, spark: 38, "pulse-dot": 34, "scan-bar": 48, chevron: 44 };

const GLYPHS: Record<GlyphKind, (x: number, accent: string, bars?: typeof EQUALIZER_BARS) => string> = {
  equalizer: (x, accent, bars = EQUALIZER_BARS) => bars.map(([height, seconds, scales], index) =>
    `<g transform="translate(${x + 7 + index * 7} 32)"><rect x="-1.75" y="${-height / 2}" width="3.5" height="${height}" rx="1.75" fill="${accent}">`
    + `${transform("scale", scales.map((scale) => `1 ${scale}`).join(";"), `dur="${seconds}s" ${LOOP}`)}</rect></g>`).join(""),
  spark: (x, accent) => [[16, 36, 11, "0"], [30, 20, 6, "1.2"]].map(([dx, y, radius, delay]) =>
    `<g transform="translate(${x + Number(dx)} ${y})"><g>${star(Number(radius), accent)}`
    + `${transform("scale", "1;.55;1", `dur="2.4s" begin="-${delay}s" ${LOOP}`)}</g></g>`).join(""),
  "pulse-dot": (x, accent) => `<g transform="translate(${x + 18} 32)"><circle r="5.5" fill="${accent}"></circle>`
    + `<g><circle r="5.5" fill="none" stroke="${accent}" stroke-width="1.6"></circle>${transform("scale", "1;2.4;2.4", `keyTimes="0;.7;1" dur="2.2s" ${LOOP}`)}`
    + `${animate("opacity", ".8;0;0", `keyTimes="0;.7;1" dur="2.2s" ${LOOP}`)}</g></g>`,
  "scan-bar": (x, accent) => `<rect x="${x + 7}" y="29" width="38" height="6" rx="3" fill="${accent}" opacity=".24"></rect>`
    + `<rect x="${x + 7}" y="29" width="13" height="6" rx="3" fill="${accent}">${transform("translate", "0 0;25 0;0 0", `dur="2.6s" ${LOOP}`)}</rect>`,
  chevron: (x, accent) => [0, 1, 2].map((index) =>
    `<path d="M${x + 9 + index * 11} 23l9 9-9 9" fill="none" stroke="${accent}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">`
    + `${animate("opacity", ".2;1;.2;.2", `dur="1.5s" begin="-${1.5 - index * 0.25}s" ${LOOP}`)}</path>`).join(""),
};

export function glyph(kind: GlyphKind, x: number, accent: string): string {
  return GLYPHS[kind](x, accent);
}

/** 行内小图标只保留中间三根竖条，文章里引用较多时控制体积。 */
export function compactGlyph(kind: GlyphKind, accent: string): { width: number; content: string } {
  return kind === "equalizer"
    ? { width: 26, content: GLYPHS.equalizer(0, accent, EQUALIZER_BARS.slice(1, 4)) }
    : { width: GLYPH_WIDTH[kind], content: glyph(kind, 0, accent) };
}
