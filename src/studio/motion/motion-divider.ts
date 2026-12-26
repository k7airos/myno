/** 动态分割线：平时低速循环，点击后短暂切换到高亮状态。 */
import {
  LOOP, animate, clickLayer, firstColor, hitArea, line, phaseLights, readableOn, round, star, svgFrame, transform, visibleAccent,
  type MotionPalette,
} from "./core";
import { MOTION_SPEC, measureTextUnits, resolveMotionConfig, type DIVIDER_VARIANTS, type MotionDividerConfig } from "./spec";

const WIDTH = 360;
const LABEL_SIZE = 11.5;

interface DividerColors {
  background: string;
  text: string;
  accent: string;
  line: string;
}

interface DividerInput {
  label: string;
  boostLabel: string;
  colors: DividerColors;
  height: number;
  /** 中间文字两侧的让位边界；无文字时两者都是 180。 */
  gap: [number, number];
}

/** 六片对称叶片合成一条路径，转 60° 即与起点重合，慢转无需转满一圈。 */
const BLADES = 6;
const ROTOR = Array.from({ length: BLADES }, (_, index) => {
  const point = (radius: number, degrees: number) => {
    const angle = (index * 360 / BLADES + degrees) * Math.PI / 180;
    return `${round(radius * Math.cos(angle))} ${round(radius * Math.sin(angle))}`;
  };
  return `M${point(4, 0)}Q${point(11, -8)} ${point(15, 14)}L${point(13.5, 34)}Q${point(8, 24)} ${point(4, 36)}Z`;
}).join("");

function rotor(x: number, y: number, fill: string, spin: string): string {
  return `<g transform="translate(${x} ${y})"><g><path d="${ROTOR}" fill="${fill}"></path>${spin}</g><circle r="3.5" fill="${fill}"></circle></g>`;
}

const centered = (value: string, y: number, fill: string, extra = "") => value
  ? line(value, { x: 180, y, size: LABEL_SIZE, width: 150, fill, extra: `text-anchor="middle" font-weight="600"${extra}` }) : "";

/**
 * 无底色的分割线没有东西能盖住原文字，改用 visibility 继承切换：
 * 点击冒泡到两层祖先，外层让点击后的文字现身，内层让原文字隐去，
 * 最内层显式声明 visible，不受两者影响。
 */
function withLabels({ label, boostLabel, colors }: DividerInput, y: number, drawing: string): string {
  const base = centered(label, y, colors.text, ' opacity=".72"');
  if (!boostLabel) return base + drawing;
  const flip = (value: string) => animate("visibility", `${value};${value}`, 'calcMode="discrete" begin="click" dur="1.6s"');
  return `<g visibility="hidden">${centered(boostLabel, y, colors.accent)}<g visibility="visible">${base}<g visibility="visible">${drawing}</g>${flip("hidden")}</g>${flip("visible")}</g>`;
}

function boostBar(input: DividerInput): string {
  const { label, boostLabel, colors: { background, text, accent }, height } = input;
  const middle = height / 2;
  const base = `<rect width="${WIDTH}" height="${height}" rx="${middle}" fill="${background}"></rect>`;
  const wells = [24, 336].map((x) => `<circle cx="${x}" cy="${middle}" r="18" fill="none" stroke="${text}" stroke-opacity=".22"></circle>`).join("");
  const rail = (opacity: string) => `<path d="M52 ${middle}H86M274 ${middle}H308" stroke="${text}" stroke-opacity="${opacity}" stroke-width="1.5" stroke-dasharray="2 4"></path>`;
  const labelY = middle - 2;
  const lightsY = label || boostLabel ? middle + 9.5 : middle;
  const fast = boostLabel || label;
  return base + wells + rail(".35")
    + rotor(24, middle, text, transform("rotate", "0;60", `dur="4s" ${LOOP}`))
    + rotor(336, middle, text, transform("rotate", "0;-60", `dur="4s" ${LOOP}`))
    + centered(label, labelY, text)
    + phaseLights({ count: 6, x: 134, y: lightsY - 1.5, step: 16, width: 12, height: 3, fill: text, seconds: 2.4 })
    + clickLayer(1.8, base + wells + rail(".9")
      + rotor(24, middle, accent, transform("rotate", "0;360", `dur=".42s" ${LOOP}`))
      + rotor(336, middle, accent, transform("rotate", "0;-360", `dur=".42s" ${LOOP}`))
      + centered(fast, labelY, accent)
      + `<path d="M134 ${lightsY}H226" stroke="${accent}" stroke-width="3" stroke-dasharray="12 4"></path>`, hitArea(WIDTH, height));
}

function pulseRail({ colors: { accent, line: rule }, height, gap: [left, right] }: DividerInput): string {
  const y = height / 2;
  const runner = (from: number, to: number, begin: string) =>
    `<rect x="${from}" y="${y - 1.5}" width="30" height="3" rx="1.5" fill="${accent}">${transform("translate", `0 0;${round(to - from - 30)} 0`, `dur="3.4s" begin="${begin}" ${LOOP}`)}${animate("opacity", "0;1;1;0", `dur="3.4s" begin="${begin}" ${LOOP}`)}</rect>`;
  const pulse = (x: number) => `<rect x="${round(x)}" y="${y - 2.5}" width="36" height="5" rx="2.5" fill="${accent}"></rect>`;
  const [startLeft, startRight] = left === right ? [162, 162] : [left - 36, right];
  const shot = 'begin="click" dur=".9s"';
  return `<path d="M8 ${y}H${left}M${right} ${y}H352" stroke="${rule}" stroke-width="1.5"></path>`
    + `<circle cx="5" cy="${y}" r="3" fill="${accent}"></circle><circle cx="355" cy="${y}" r="3" fill="${accent}"></circle>`
    + (left === right ? runner(10, 350, "0s") : runner(10, left, "0s") + runner(right, 350, "-1.7s"))
    // 两束脉冲从中间反向射出：内层位移是相对外层的，因此写成两倍。
    + `<g opacity="0"><g>${pulse(startLeft)}<g>${pulse(startRight)}${hitArea(WIDTH * 3, height, -WIDTH)}${transform("translate", "0 0;330 0", shot)}</g>${transform("translate", "0 0;-165 0", shot)}</g>`
    + `${animate("opacity", "0;1;1;0", `keyTimes="0;.08;.7;1" ${shot}`)}</g>`;
}

function waveDots({ colors: { accent }, height, gap: [left, right] }: DividerInput): string {
  const y = height / 2;
  const step = 18;
  const xs = left === right ? Array.from({ length: 9 }, (_, index) => 180 + (index - 4) * step)
    : [4, 3, 2, 1].map((index) => left - index * step + 6).concat([1, 2, 3, 4].map((index) => right + index * step - 6));
  const dot = (x: number, index: number) => {
    const timing = `dur="2.2s" begin="-${round(2.2 - index * 0.22, 2)}s" ${LOOP}`;
    return `<circle cx="${round(x)}" cy="${y}" r="3.2" fill="${accent}" opacity="${index % 2 ? ".5" : ".85"}">${transform("translate", "0 0;0 -6;0 0;0 5;0 0", timing)}</circle>`;
  };
  const ring = (begin: string) => `<g><ellipse rx="168" ry="${y - 2}" fill="none" stroke="${accent}" stroke-width="1.6"></ellipse>`
    + `${transform("scale", ".08;1", `dur="1.2s" begin="${begin}" ${LOOP}`)}${animate("opacity", "1;0", `dur="1.2s" begin="${begin}" ${LOOP}`)}</g>`;
  return xs.map(dot).join("")
    + clickLayer(1.8, `<g transform="translate(180 ${y})">${ring("0s")}${ring("-.6s")}</g>`, hitArea(WIDTH, height));
}

function scanLine({ colors: { accent, line: rule }, height, gap: [left, right] }: DividerInput): string {
  const y = height / 2;
  const beam = [[64, ".25"], [36, ".5"], [14, "1"]].map(([width, opacity]) =>
    `<rect x="${-Number(width) / 2}" y="${y - 1}" width="${width}" height="2" rx="1" fill="${accent}" opacity="${opacity}"></rect>`).join("");
  const sweep = (from: number, to: number) => `<g>${beam}${transform("translate", `${from} 0;${to} 0;${from} 0`, `dur="5s" ${LOOP}`)}</g>`;
  const end = (x: number, begin: string) => `<circle cx="${x}" cy="${y}" r="3" fill="${accent}">${animate("opacity", ".3;1;.3", `dur="2.5s" begin="${begin}" ${LOOP}`)}</circle>`;
  return `<path d="M10 ${y}H${left}M${right} ${y}H350" stroke="${rule}"></path>`
    + (left === right ? sweep(46, 314) : sweep(44, left - 34) + sweep(right + 34, 316))
    + end(5, "0s") + end(355, "-1.25s")
    + `<g opacity="0"><g><rect x="-60" y="${y - 7}" width="60" height="14" rx="2" fill="${accent}" opacity=".28"></rect><rect x="-3" y="${y - 9}" width="3" height="18" fill="${accent}"></rect>`
    + `${hitArea(WIDTH * 3, height, -WIDTH)}${transform("translate", "0 0;420 0", 'begin="click" dur=".8s"')}</g>${animate("opacity", "0;1;1;0", 'keyTimes="0;.05;.9;1" begin="click" dur=".8s"')}</g>`;
}

function sparkSplit({ colors: { accent, line: rule }, height, gap: [left, right] }: DividerInput): string {
  const y = height / 2;
  const split = left !== right;
  const x = split ? round(left - 6) : 180;
  const reach = split ? round(left - 24) : 158;
  const resume = split ? right : 202;
  return `<path d="M0 ${y}H${reach}M${resume} ${y}H360" stroke="${rule}"></path>`
    + `<circle cx="${reach}" cy="${y}" r="1.8" fill="${accent}"></circle><circle cx="${resume}" cy="${y}" r="1.8" fill="${accent}"></circle>`
    // 热区用圆形，跟着星芒旋转时覆盖范围不变。
    + `<g transform="translate(${x} ${y})"><g><g>${star(12, accent)}${transform("scale", "1;.68;1", `dur="4.6s" ${LOOP}`)}${animate("opacity", "1;.6;1", `dur="4.6s" ${LOOP}`)}</g>`
    + `<circle r="${WIDTH}" fill="#000" fill-opacity="0.001"></circle>`
    + `${transform("rotate", "0;210;165;180", 'keyTimes="0;.55;.8;1" dur=".9s" begin="click"')}</g></g>`;
}

const DIVIDERS: Record<keyof typeof DIVIDER_VARIANTS, { height: number; draw: (input: DividerInput) => string }> = {
  "boost-bar": { height: 48, draw: boostBar },
  "pulse-rail": { height: 28, draw: pulseRail },
  "wave-dots": { height: 32, draw: waveDots },
  "scan-line": { height: 24, draw: scanLine },
  "spark-split": { height: 32, draw: sparkSplit },
};

export function renderMotionDivider(input: MotionDividerConfig, palette: MotionPalette): string {
  const config = resolveMotionConfig(MOTION_SPEC.motionDivider.fields, input);
  const { height, draw } = DIVIDERS[config.variant!];
  const boost = config.variant === "boost-bar";
  const label = config.label ?? "";
  const boostLabel = config.boostLabel ?? "";
  const solid = boost || !!input.background;
  const background = firstColor(input.background, palette.ink);
  const text = firstColor(input.color, solid ? readableOn(background) : palette.ink);
  const colors: DividerColors = {
    background, text,
    accent: firstColor(input.accentColor, solid ? visibleAccent(palette.brand, background, text) : palette.brand),
    line: firstColor(palette.line),
  };
  const labelWidth = Math.min(150, Math.max(measureTextUnits(label), measureTextUnits(boostLabel)) * LABEL_SIZE);
  const half = labelWidth ? labelWidth / 2 + 12 : 0;
  const shape: DividerInput = { label, boostLabel, colors, height, gap: [round(180 - half), round(180 + half)] };
  return svgFrame({ motion: "motionDivider", width: WIDTH, height, label: label || "分割线", interactive: true },
    (solid && !boost ? `<rect width="${WIDTH}" height="${height}" rx="${height / 2}" fill="${background}"></rect>` : "")
    + (boost ? draw(shape) : withLabels(shape, height / 2 + 4, draw(shape))));
}
