import { firstColor, round, svgFrame, type MotionPalette } from "./core";
import { compactGlyph } from "./glyphs";
import type { RenderedMotion } from "./heading-badge";
import { MOTION_SPEC, resolveMotionConfig, type QuoteMotionConfig } from "./spec";

const LABELS = { "pulse-dot": "脉冲圆点", "scan-bar": "扫描条", spark: "星芒", equalizer: "声波" } as const;

/** inherited 为所在标签的文字色，提示卡各类型颜色不同，优先跟随。 */
export function renderQuoteMotion(input: QuoteMotionConfig, palette: MotionPalette, inherited?: string | null): RenderedMotion | null {
  const { variant, accentColor } = resolveMotionConfig(MOTION_SPEC.quoteMotion.fields, input);
  if (!variant || variant === "none") return null;
  const { width, content } = compactGlyph(variant, firstColor(accentColor, inherited, palette.brand));
  return {
    widthEm: round(width / 48 * 1.3, 3),
    svg: svgFrame({ motion: "quoteMotion", width, height: 48, y: 8, label: `${LABELS[variant]}装饰`, interactive: false, intrinsic: true }, content),
  };
}
