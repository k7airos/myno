/**
 * 公众号安全动效的公共部件：只生成内联 SVG + SMIL。
 *
 * 公众号会剥掉脚本、<style> 和所有 id，因此状态切换只依赖事件冒泡、
 * visibility / opacity 继承和 begin="click"，不出现 id、url(#…) 或跨元素引用。
 * 标记只由本目录拼接，配置中的文字一律转义，颜色只接受十六进制。
 */
import type { WechatExportTheme } from "../themes";
import { isMotionColor, measureTextUnits, type MotionKey } from "./spec";

export const FONT = "-apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei',sans-serif";
export const NUMBER_FONT = "'Helvetica Neue',Helvetica,Arial,sans-serif";
export const SERIF_FONT = "'Songti SC','STSong','Noto Serif CJK SC',serif";
export const LOOP = 'repeatCount="indefinite"';

export interface MotionPalette {
  brand: string;
  ink: string;
  line: string;
}

/** rgb(1, 2, 3) 转十六进制；Chrome 与 happy-dom 序列化颜色的写法不同。 */
export function toHexColor(value: string): string | null {
  const color: string = value.trim();
  if (isMotionColor(color)) return color;
  const match = /^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i.exec(color);
  return match ? toHex(match.slice(1).map(Number)) : null;
}

function toHex(channels: number[]): string {
  return `#${channels.map((value) => Math.min(255, Math.round(value)).toString(16).padStart(2, "0")).join("")}`;
}

export function firstColor(...candidates: unknown[]): string {
  return (candidates.find(isMotionColor) as string).trim();
}

/** 主题变量可以是任意 CSS 颜色；非十六进制时依次回落，保证 SVG 填充有效。 */
export function resolveMotionPalette(editorVars: Record<string, string>, theme: WechatExportTheme): MotionPalette {
  return {
    brand: firstColor(editorVars["--brand"], theme.primaryColor, "#ca6093"),
    ink: firstColor(theme.h2Color, theme.bodyColor, editorVars["--text"], "#1f1b1c"),
    line: firstColor(theme.dividerColor, editorVars["--divider"], "#e2dcdf"),
  };
}

function rgb(hex: string): [number, number, number] {
  const raw = hex.slice(1);
  const full = raw.length === 3 ? raw.replace(/./g, "$&$&") : raw;
  return [0, 2, 4].map((at) => Number.parseInt(full.slice(at, at + 2), 16)) as [number, number, number];
}

function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((value) => {
    const channel = value / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

export function readableOn(background: string): string {
  return contrast("#ffffff", background) >= 3 ? "#ffffff" : "#1f1b1c";
}

/** 自动继承的强调色在底色上看不清时，逐步混入文字色。 */
export function visibleAccent(accent: string, background: string, text: string): string {
  const from = rgb(accent);
  const to = rgb(text);
  for (let step = 0; step <= 10; step += 1) {
    const mixed = toHex(from.map((value, index) => value + (to[index]! - value) * step / 10));
    // 强调色也用于 10.5px 小标题，按正文文字的 4.5:1 要求。
    if (contrast(mixed, background) >= 4.5) return mixed;
  }
  return text;
}

export function escapeXml(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function round(value: number, digits = 1): number {
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
}

function fitFontSize(value: string, width: number, size: number): number {
  const units = measureTextUnits(value);
  return units * size <= width ? size : Math.floor(width / units * 10) / 10;
}

export interface LineOptions {
  x: number;
  y: number;
  size: number;
  /** 可用宽度；放不下时缩小字号，不换行、不溢出。 */
  width: number;
  fill: string;
  extra?: string;
  font?: string;
  /** 附在 <text> 内的动画。 */
  motion?: string;
}

/** 单行文字；SVG 不会自动换行，宽度由调用方给足。 */
export function line(value: string, { x, y, size, width, fill, extra = "", font = FONT, motion = "" }: LineOptions): string {
  return `<text x="${x}" y="${y}" fill="${fill}" font-size="${fitFontSize(value, width, size)}" font-family="${font}"${extra && ` ${extra}`}>${escapeXml(value)}${motion}</text>`;
}

export function animate(attribute: string, values: string, attributes: string): string {
  return `<animate attributeName="${attribute}" values="${values}" ${attributes}></animate>`;
}

export function transform(type: "translate" | "rotate" | "scale", values: string, attributes: string): string {
  return `<animateTransform attributeName="transform" type="${type}" values="${values}" ${attributes}></animateTransform>`;
}

/** 透明热区。完全透明会丢失点击，0.001 肉眼不可见但仍可命中。 */
export function hitArea(width: number, height: number, x = 0, y = 0): string {
  return `<rect${x ? ` x="${x}"` : ""}${y ? ` y="${y}"` : ""} width="${width}" height="${height}" fill="#000" fill-opacity="0.001"></rect>`;
}

/**
 * 点击后短暂浮现的一层：平时 opacity 为 0，但其中的热区仍能接收点击。
 * 层内动画一直在循环，浮现时无需任何跨元素触发。
 */
export function clickLayer(seconds: number, content: string, hit: string, keyTimes = "0;.06;.88;1"): string {
  return `<g opacity="0">${content}${hit}${animate("opacity", "0;1;1;0", `keyTimes="${keyTimes}" dur="${seconds}s" begin="click"`)}</g>`;
}

/** 一排灯：同一段动画用负延迟错开相位，首帧就已铺开，不会从头逐个亮起。 */
export function phaseLights(options: { count: number; x: number; y: number; step: number; width: number; height: number; fill: string; seconds: number; radius?: number }): string {
  const { count, x, y, step, width, height, fill, seconds, radius = 0 } = options;
  return Array.from({ length: count }, (_, index) =>
    `<rect x="${round(x + index * step)}" y="${y}" width="${width}" height="${height}"${radius ? ` rx="${radius}"` : ""} fill="${fill}">`
    + `${animate("opacity", ".2;1;.2;.2", `dur="${seconds}s" begin="-${round(seconds * (count - index) / count, 2)}s" ${LOOP}`)}</rect>`).join("");
}

/** 四角星芒，中心在原点。 */
export function star(radius: number, fill: string): string {
  const waist = round(radius * 0.2, 2);
  return `<path d="M0 ${-radius}Q${waist} ${-waist} ${radius} 0Q${waist} ${waist} 0 ${radius}Q${-waist} ${waist} ${-radius} 0Q${-waist} ${-waist} 0 ${-radius}Z" fill="${fill}"></path>`;
}

/**
 * 外框。data-motion 只供本地诊断统计组件，公众号剥掉它不影响显示。
 * touch-action 与 user-select 避免连点时页面缩放、选中文字。
 */
export function svgFrame(options: { motion: MotionKey; width: number; height: number; label: string; interactive: boolean; intrinsic?: boolean; y?: number }, body: string): string {
  const { motion, width, height, label, interactive, intrinsic, y = 0 } = options;
  return `<svg xmlns="http://www.w3.org/2000/svg" data-motion="${motion}" viewBox="0 ${y} ${width} ${height}" ${intrinsic ? `width="${width}" height="${height}"` : 'width="100%"'} role="img" aria-label="${escapeXml(label)}"`
    + ` style="display:block;width:100%;max-width:100%;height:auto;overflow:hidden;${interactive ? "cursor:pointer;" : ""}touch-action:manipulation;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;">${body}</svg>`;
}
