import { LOOP, NUMBER_FONT, animate, contrast, escapeXml, firstColor, hitArea, readableOn, round, svgFrame, transform, type MotionPalette } from "./core";
import { GLYPH_WIDTH, glyph } from "./glyphs";
import { MOTION_SPEC, resolveMotionConfig, type BADGE_SHAPES, type HeadingBadgeConfig } from "./spec";

const HEIGHT = 64;
const HEIGHT_EM = 1.4;

interface BadgeShape {
  width: number;
  /** 数字中心；标签右侧有尖角，视觉中心偏左。 */
  center: number;
  fontSize: number;
  face: (fill: string) => string;
}

const SHAPES: Record<keyof typeof BADGE_SHAPES, BadgeShape> = {
  circle: { width: 64, center: 32, fontSize: 29, face: (fill) => `<circle cx="32" cy="32" r="29" fill="${fill}"></circle>` },
  pill: { width: 88, center: 44, fontSize: 28, face: (fill) => `<rect x="4" y="10" width="80" height="44" rx="22" fill="${fill}"></rect>` },
  square: { width: 64, center: 32, fontSize: 29, face: (fill) => `<rect x="4" y="4" width="56" height="56" rx="13" fill="${fill}"></rect>` },
  diamond: { width: 64, center: 32, fontSize: 24, face: (fill) => `<path d="M32 5L59 32L32 59L5 32Z" fill="${fill}" stroke="${fill}" stroke-width="6" stroke-linejoin="round"></path>` },
  tag: { width: 86, center: 36, fontSize: 28, face: (fill) => `<path d="M8 13H62L81 32L62 51H8Z" fill="${fill}" stroke="${fill}" stroke-width="7" stroke-linejoin="round"></path>` },
};

/** 绕 (x, y) 缩放：静态平移到支点，内层缩放，再平移回来。 */
function scaleAround(x: number, y: number, content: string, values: string, attributes: string): string {
  return `<g transform="translate(${x} ${y})"><g><g transform="translate(${-x} ${-y})">${content}</g>${transform("scale", values, attributes)}</g></g>`;
}

export interface RenderedMotion {
  svg: string;
  /** 占位容器宽度，随所在行字号缩放。 */
  widthEm: number;
}

export function renderHeadingBadge(number: string, input: HeadingBadgeConfig, palette: MotionPalette, surface: string | null = null): RenderedMotion {
  const config = resolveMotionConfig(MOTION_SPEC.headingBadge.fields, input);
  const clickMotion = input.clickMotion === undefined && input.clickShake === false ? "none" : config.clickMotion!;
  // 标题自带品牌色底时，同色徽章会融进去，改用反色。
  const blends = !!surface && contrast(palette.brand, surface) < 1.6;
  const background = firstColor(config.background, blends ? readableOn(surface) : palette.brand);
  const color = firstColor(config.color, contrast(palette.brand, background) >= 3 && blends ? palette.brand : readableOn(background));
  const accent = firstColor(config.accentColor, background);
  const decoration = config.decoration!;
  const { width: badgeWidth, center, fontSize: baseSize, face } = SHAPES[config.shape!];
  const fontSize = number.length > 2 ? round(baseSize * 0.76, 0) : baseSize;
  const width = badgeWidth + (decoration === "none" ? 0 : GLYPH_WIDTH[decoration]);

  // 数字翻出徽章时已完全透明，不需要依赖 id 的 clipPath。
  const rolling = `keyTimes="0;.78;.83;.831;.89;.91;1" dur="6s" ${LOOP}`;
  const numberMotion = config.motion === "roll"
    ? transform("translate", "0 0;0 0;0 -30;0 30;0 -3;0 0;0 0", rolling) + animate("opacity", "1;1;0;0;1;1", `keyTimes="0;.78;.822;.84;.89;1" dur="6s" ${LOOP}`)
    : config.motion === "breathe" ? animate("opacity", "1;.45;1", `dur="3.2s" ${LOOP}`)
      : config.motion === "float" ? transform("translate", "0 0;0 -5;0 0;0 4;0 0", `dur="3.6s" ${LOOP}`)
        : "";
  let badge = `${face(background)}<g><text x="${center}" y="${32 + Math.round(fontSize * 0.36)}" fill="${color}" font-size="${fontSize}" font-family="${NUMBER_FONT}" font-weight="700" text-anchor="middle">${escapeXml(number)}</text>${numberMotion}</g>`;
  if (config.motion === "pulse") badge = scaleAround(center, 32, badge, "1;.88;1;.94;1;1", `keyTimes="0;.06;.12;.18;.24;1" dur="2.8s" ${LOOP}`);
  if (config.motion === "flip") badge = scaleAround(center, 32, badge, "1 1;1 1;.04 1;1 1;.04 1;1 1", `keyTimes="0;.8;.85;.9;.95;1" dur="5s" ${LOOP}`);

  // 点击动画作用于热区的祖先，点击冒泡即可触发，不引用其他元素。
  const touchable = badge + hitArea(badgeWidth, HEIGHT);
  const clickable = clickMotion === "shake"
    ? `<g>${touchable}${transform("rotate", [0, -15, 11, -7, 4, 0].map((angle) => `${angle} ${center} 32`).join(";"), 'dur=".55s" begin="click"')}</g>`
    : clickMotion === "spin"
      ? `<g>${touchable}${transform("rotate", [0, 250, 375, 360].map((angle) => `${angle} ${center} 32`).join(";"), 'keyTimes="0;.5;.8;1" dur=".8s" begin="click"')}</g>`
      : clickMotion === "bounce"
        // 以底边为支点压缩再拉伸，始终留在画布内。
        ? scaleAround(center, 61, touchable, "1 1;1.06 .72;.92 1.03;1.03 .9;.98 1.02;1 1", 'dur=".6s" begin="click"')
        : clickMotion === "pop"
          ? scaleAround(center, 32, touchable, "1;.68;1.08;.95;1", 'dur=".45s" begin="click"')
          : `<g>${badge}</g>`;

  return {
    widthEm: round(width / HEIGHT * HEIGHT_EM, 3),
    svg: svgFrame({ motion: "headingBadge", width, height: HEIGHT, label: number, interactive: clickMotion !== "none", intrinsic: true },
      clickable + (decoration === "none" ? "" : glyph(decoration, badgeWidth, accent))),
  };
}
