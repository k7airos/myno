/** 页首动态名片横幅：四种风格共用轮播短句与点击弹出层。 */
import {
  FONT, LOOP, SERIF_FONT, animate, clickLayer, firstColor, hitArea, line, phaseLights, readableOn, round, star, svgFrame, transform, visibleAccent,
  type MotionPalette,
} from "./core";
import { MOTION_SPEC, measureTextUnits, resolveMotionConfig, type BANNER_ICONS, type HeaderBannerConfig } from "./spec";

const WIDTH = 360;
const REVEAL_FIELDS = (MOTION_SPEC.headerBanner.fields.clickReveal as { fields: typeof MOTION_SPEC.headerBanner.fields }).fields;

interface Colors {
  background: string;
  color: string;
  accent: string;
}

interface SloganRow {
  x: number;
  y: number;
  size: number;
  width: number;
  anchor?: "middle";
}

/** 轮播：每条短句占一个时段，先淡出再淡入，避免两条文字叠在一起。 */
function fadeSlogans(slogans: string[], row: SloganRow, fill: string): string {
  const count = slogans.length;
  const fade = 0.045;
  const at = (value: number) => round(value, 4);
  return slogans.map((slogan, index) => {
    const start = index / count;
    const end = (index + 1) / count;
    const attributes = `dur="${round(count * 3.4)}s" ${LOOP}`;
    const motion = index === 0
      ? animate("opacity", "1;1;0;0;1", `keyTimes="0;${at(end - 2 * fade)};${at(end - fade)};${at(1 - fade)};1" ${attributes}`)
      : animate("opacity", "0;0;1;1;0;0", `keyTimes="0;${at(start - fade)};${at(start)};${at(end - 2 * fade)};${at(end - fade)};1" ${attributes}`);
    return line(slogan, { ...row, fill, extra: `${row.anchor ? `text-anchor="${row.anchor}" ` : ""}opacity="${index === 0 ? 1 : 0}"`, motion });
  }).join("");
}

/** 单字宽度略微放宽：遮罩宁可多露一点空白，也不能切掉最后一个字。 */
function glyphAdvance(char: string): number {
  if (measureTextUnits(char) >= 1) return 1;
  return /\s/.test(char) ? 0.3 : /[A-Z0-9@%&]/.test(char) ? 0.7 : /[mw]/.test(char) ? 0.86 : 0.58;
}

/** 打字机：与底色同色的遮罩和光标按字离散右移，逐字露出文字。 */
function typeSlogans(slogans: string[], row: SloganRow, colors: Colors): string {
  const typing = 0.12;
  const hold = 2.4;
  const blank = 0.35;
  const schedule = slogans.map((slogan) => {
    const units = [...slogan].reduce((sum, char) => sum + glyphAdvance(char), 0);
    const size = Math.min(row.size, row.width / units);
    let edge = row.x;
    return { slogan, edges: [...slogan].map((char) => round(edge += glyphAdvance(char) * size)), seconds: blank + slogan.length * typing + hold };
  });
  const total = schedule.reduce((sum, { seconds }) => sum + seconds, 0);
  const attributes = `calcMode="discrete" dur="${round(total, 2)}s" ${LOOP}`;
  const at = (seconds: number) => round(seconds / total, 4);

  const stops: Array<[time: number, x: number]> = [];
  let clock = 0;
  const texts = schedule.map(({ slogan, edges, seconds }, index) => {
    const from = at(clock);
    const to = at(clock + seconds);
    stops.push([from, row.x], ...edges.map((edge, char): [number, number] => [at(clock + blank + char * typing), edge]));
    clock += seconds;
    const motion = index === 0
      ? animate("opacity", "1;0;0", `keyTimes="0;${to};1" ${attributes}`)
      : animate("opacity", "0;1;0;0", `keyTimes="0;${from};${to};1" ${attributes}`);
    return line(slogan, { ...row, fill: colors.color, extra: `opacity="${index === 0 ? 1 : 0}"`, motion });
  }).join("");

  const times = `keyTimes="${stops.map(([time]) => time).join(";")};1" ${attributes}`;
  const track = (offset: number) => animate("x", [...stops, stops.at(-1)!].map(([, x]) => round(x + offset)).join(";"), times);
  const rest = schedule[0]!.edges.at(-1)!;
  return texts
    + `<rect x="${rest + 1}" y="${row.y - 15}" width="${WIDTH}" height="20" fill="${colors.background}">${track(1)}</rect>`
    + `<rect x="${rest + 3}" y="${row.y - 11.5}" width="6.5" height="14" fill="${colors.accent}">${track(3)}${animate("opacity", "1;.15;1", `calcMode="discrete" dur=".9s" ${LOOP}`)}</rect>`;
}

/** 图标统一画在 40×40 的方框内。 */
function icon(kind: Exclude<keyof typeof BANNER_ICONS, "none">, x: number, y: number, accent: string, color: string, scale = 1): string {
  const frame = (content: string) => `<g transform="translate(${x} ${y})${scale === 1 ? "" : ` scale(${scale})`}">${content}</g>`;
  if (kind === "terminal") {
    return frame(`<rect x="1" y="4" width="38" height="32" rx="6" fill="none" stroke="${color}" stroke-opacity=".5" stroke-width="2"></rect>`
      + `<path d="M9 14l7 6-7 6" fill="none" stroke="${accent}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"></path>`
      + `<rect x="20" y="24" width="10" height="3" fill="${accent}">${animate("opacity", "1;1;.1;.1", `dur="1.2s" ${LOOP}`)}</rect>`);
  }
  if (kind === "spark") {
    return frame(`<g transform="translate(20 20)"><g>${star(18, accent)}${transform("scale", "1;.72;1", `dur="3.6s" ${LOOP}`)}</g></g>`);
  }
  return frame(`<g transform="translate(20 20)"><circle r="7" fill="${accent}"></circle><g><circle r="7" fill="none" stroke="${accent}" stroke-width="2"></circle>`
    + `${transform("scale", "1;2.5;2.5", `keyTimes="0;.7;1" dur="2.4s" ${LOOP}`)}${animate("opacity", ".8;0;0", `keyTimes="0;.7;1" dur="2.4s" ${LOOP}`)}</g></g>`);
}

interface Layout {
  height: number;
  radius: number;
  /** 省略底板时，弹出层仍需要不透明底色。 */
  plate: boolean;
  body: string;
}

type Banner = HeaderBannerConfig & { subtitle: string; slogans: string[] };

const plate = (height: number, radius: number, fill: string, extra = "") =>
  `<rect width="${WIDTH}" height="${height}" rx="${radius}" fill="${fill}"${extra}></rect>`;

function sloganRow(config: Banner, row: SloganRow, colors: Colors, solid: boolean): string {
  const mode = config.sloganMotion === "auto" ? (config.variant === "terminal" ? "typewriter" : "fade") : config.sloganMotion;
  // 打字机遮罩需要纯色底，且只能从左往右；居中或无底色时改用切换。
  return mode === "typewriter" && solid && !row.anchor ? typeSlogans(config.slogans, row, colors) : fadeSlogans(config.slogans, row, colors.color);
}

function terminal(config: Banner, colors: Colors): Layout {
  const { color, accent, background } = colors;
  const left = config.icon === "none" ? 20 : 78;
  const lineStart = config.subtitle ? Math.min(250, left + Math.ceil(measureTextUnits(config.subtitle) * 10.5) + 12) : left;
  const travel = 322 - lineStart - 16;
  const height = 100;
  return {
    height, radius: 12, plate: true,
    body: plate(height, 12, background)
      + (config.icon === "none" ? "" : icon(config.icon!, 20, 30, accent, color))
      + (config.subtitle ? line(config.subtitle, { x: left, y: 26, size: 10.5, width: 250 - left, fill: color, extra: 'opacity=".66"' }) : "")
      + `<rect x="${lineStart}" y="21.5" width="${322 - lineStart}" height="1.5" fill="${color}" opacity=".22"></rect>`
      + `<rect x="${lineStart}" y="20.5" width="16" height="3.5" fill="${accent}">${transform("translate", `0 0;${travel} 0`, `dur="2.8s" ${LOOP}`)}${animate("opacity", "0;1;1;0", `dur="2.8s" ${LOOP}`)}</rect>`
      + `<rect x="329" y="18" width="11" height="8" fill="${accent}">${animate("opacity", "1;.25;1", `dur="2s" ${LOOP}`)}</rect>`
      + line(config.brand, { x: left, y: 54, size: 21, width: 340 - left, fill: color, extra: 'font-weight="700"' })
      + `<path d="M${left + 1} 73l5 4.5-5 4.5" fill="none" stroke="${accent}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>`
      + (config.slogans.length ? sloganRow(config, { x: left + 15, y: 82, size: 13.5, width: 318 - left }, colors, true)
        : `<rect x="${left + 15}" y="70.5" width="7" height="14" fill="${accent}">${animate("opacity", "1;1;.1;.1", `dur="1.1s" ${LOOP}`)}</rect>`),
  };
}

function editorial(config: Banner, colors: Colors, solid: boolean): Layout {
  const { color, accent, background } = colors;
  const height = config.slogans.length ? 104 : 84;
  const spacing = 1.5;
  const kickerWidth = config.subtitle ? measureTextUnits(config.subtitle) * 10.5 + [...config.subtitle].length * spacing : 0;
  const iconX = round(180 - kickerWidth / 2 - (kickerWidth ? 20 : 8));
  return {
    height, radius: 0, plate: solid,
    body: (solid ? plate(height, 0, background) : "")
      + `<rect y="1" width="${WIDTH}" height="2" fill="${color}"></rect>`
      + `<rect y="0" width="48" height="4" fill="${accent}">${transform("translate", "0 0;312 0;0 0", `dur="9s" ${LOOP}`)}</rect>`
      + (config.icon === "none" ? "" : icon(config.icon!, iconX, 15, accent, color, 0.36))
      + (config.subtitle ? line(config.subtitle, { x: 180 + (config.icon === "none" ? 0 : 3), y: 26, size: 10.5, width: 260, fill: color, extra: `text-anchor="middle" letter-spacing="${spacing}" opacity=".7"` }) : "")
      + line(config.brand, { x: 180, y: 59, size: 27, width: 320, fill: color, font: SERIF_FONT, extra: 'font-weight="700" text-anchor="middle"', motion: animate("opacity", "1;.62;1", `dur="5.6s" ${LOOP}`) })
      + (config.slogans.length ? sloganRow(config, { x: 180, y: 83, size: 12.5, width: 300, anchor: "middle" }, colors, solid) : "")
      + `<path d="M0 ${height - 4.5}H168M192 ${height - 4.5}H360" stroke="${color}" stroke-opacity=".45"></path>`
      + `<g transform="translate(180 ${height - 5})"><g>${star(5, accent)}${transform("scale", "1;.5;1", `dur="4.2s" ${LOOP}`)}</g></g>`,
  };
}

function pulseCard(config: Banner, colors: Colors): Layout {
  const { color, accent, background } = colors;
  const left = config.icon === "none" ? 20 : 74;
  const height = 88;
  const width = 270 - left;
  // 副标题、名称、短句按实际出现的行数垂直居中。
  const rows = [config.subtitle ? 16 : 0, 25, config.slogans.length ? 20 : 0];
  const top = (height - rows.reduce((sum, row) => sum + row, 0)) / 2;
  const brandY = round(top + rows[0]! + 19);
  return {
    height, radius: 14, plate: true,
    body: plate(height, 14, background)
      + (config.icon === "none" ? "" : icon(config.icon!, 20, 24, accent, color))
      + (config.subtitle ? line(config.subtitle, { x: left, y: round(top + 11), size: 10.5, width, fill: color, extra: 'opacity=".78"' }) : "")
      + line(config.brand, { x: left, y: brandY, size: 19, width, fill: color, extra: 'font-weight="700"' })
      + (config.slogans.length ? sloganRow(config, { x: left, y: brandY + 20, size: 12.5, width }, colors, true) : "")
      + phaseLights({ count: 8, x: 284, y: 31, step: 7.5, width: 3.5, height: 26, fill: accent, seconds: 1.8, radius: 1.75 }),
  };
}

function minimalTicker(config: Banner, colors: Colors, solid: boolean): Layout {
  const { color, accent, background } = colors;
  const height = 38;
  const useIcon = config.icon === "none" || config.icon === "pulse" ? "pulse" : config.icon!;
  const brandWidth = Math.min(126, Math.ceil(measureTextUnits(config.brand) * 12.5));
  const rest = 34 + brandWidth + 22;
  return {
    height, radius: 19, plate: solid,
    body: `<rect x=".75" y=".75" width="${WIDTH - 1.5}" height="${height - 1.5}" rx="18.25" fill="${solid ? background : "none"}" stroke="${accent}" stroke-opacity=".38" stroke-width="1.5"></rect>`
      + icon(useIcon, useIcon === "pulse" ? 10 : 11, useIcon === "pulse" ? 9 : 11, accent, color, useIcon === "pulse" ? 0.5 : 0.4)
      + line(config.brand, { x: 34, y: 23.5, size: 12.5, width: 126, fill: color, extra: 'font-weight="700"' })
      + `<path d="M${34 + brandWidth + 11} 13v12" stroke="${color}" stroke-opacity=".25"></path>`
      + (config.slogans.length ? sloganRow(config, { x: rest, y: 23.5, size: 12, width: 316 - rest }, colors, solid)
        : config.subtitle ? line(config.subtitle, { x: rest, y: 23.5, size: 12, width: 316 - rest, fill: color, extra: 'opacity=".75"' }) : "")
      + phaseLights({ count: 3, x: 324, y: 17, step: 7, width: 4, height: 4, fill: accent, seconds: 1.5, radius: 2 }),
  };
}

function reveal(config: NonNullable<HeaderBannerConfig["clickReveal"]>, layout: Layout, colors: Colors): string {
  const { header, text, durationSeconds } = resolveMotionConfig(REVEAL_FIELDS, config);
  if (!text) return "";
  const { height, radius } = layout;
  const compact = height < 60;
  const { background, color, accent } = colors;
  const middle = height / 2;
  const content = plate(height, radius, background, ` stroke="${accent}" stroke-opacity=".5"`)
    + (compact
      ? line(text, { x: 20, y: round(middle + 4.5), size: 13.5, width: 280, fill: color, extra: 'font-weight="600"' })
        + phaseLights({ count: 4, x: 312, y: middle - 2.5, step: 8, width: 5, height: 5, fill: accent, seconds: 1.2 })
      : (header ? line(header, { x: 20, y: 25, size: 10.5, width: 240, fill: accent, extra: 'font-weight="600"' }) : "")
        + phaseLights({ count: 4, x: 310, y: 17, step: 8, width: 5, height: 7, fill: color, seconds: 1.4 })
        + line(text, { x: 180, y: round(middle + 7), size: 18, width: 316, fill: color, font: FONT, extra: 'font-weight="700" text-anchor="middle"' })
        + phaseLights({ count: 8, x: 20, y: height - 19, step: 41, width: 33, height: 3.5, fill: accent, seconds: 2.4 }));
  return clickLayer(durationSeconds!, content, hitArea(WIDTH, height), "0;.045;.91;1");
}

export function renderHeaderBanner(input: HeaderBannerConfig, palette: MotionPalette): string {
  const resolved = resolveMotionConfig(MOTION_SPEC.headerBanner.fields, input);
  if (!resolved.brand) return "";
  const slogans = (Array.isArray(input.slogans) ? input.slogans : []).filter((slogan) => typeof slogan === "string" && slogan.trim()).slice(0, 4).map((slogan) => slogan.trim());
  const config = { ...resolved, slogans } as Banner;

  const solid = config.variant === "terminal" || config.variant === "pulse-card" || !!input.background;
  const background = firstColor(input.background, config.variant === "pulse-card" ? palette.brand : palette.ink);
  const onPlate: Colors = (() => {
    const color = firstColor(solid ? input.color : undefined, readableOn(background));
    return { background, color, accent: firstColor(input.accentColor, visibleAccent(palette.brand, background, color)) };
  })();
  // 没有底板时文字直接落在白色正文上，用主题标题色与品牌色。
  const colors = solid ? onPlate : { background, color: firstColor(input.color, palette.ink), accent: firstColor(input.accentColor, palette.brand) };

  const layout = config.variant === "editorial" ? editorial(config, colors, solid)
    : config.variant === "pulse-card" ? pulseCard(config, colors)
      : config.variant === "minimal-ticker" ? minimalTicker(config, colors, solid)
        : terminal(config, colors);
  const layer = input.clickReveal ? reveal(input.clickReveal, layout, onPlate) : "";
  const label = [config.brand, config.subtitle, ...slogans].filter(Boolean).join("，");
  return svgFrame({ motion: "headerBanner", width: WIDTH, height: layout.height, label, interactive: !!layer }, layout.body + layer);
}
