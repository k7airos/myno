import {
  FONT, LOOP, NUMBER_FONT, animate, firstColor, hitArea, line, readableOn, star, svgFrame, transform, visibleAccent, type MotionPalette,
} from "./core";
import { MOTION_SPEC, resolveMotionConfig, type EGG_ICONS, type EGG_TRANSITIONS, type EasterEggCard, type EasterEggConfig } from "./spec";

const WIDTH = 360;
const HEIGHT = 56;
/** 卡片逐层下藏的距离，大于条高即完全处在可视区外。 */
const STEP = 64;
/** 转场遮罩停放在左侧可视区外。 */
const PARK = WIDTH + 20;
const PROMPTS = { "double-click": "双击这里，有彩蛋", "single-click": "点一下，有彩蛋" } as const;
const CARD_LIMITS = MOTION_SPEC.easterEgg.fields.cards as { min: number; max: number };

const pad = hitArea(WIDTH, HEIGHT);

/** 待机图标，画在以 (27, 29) 为中心的 24×28 区域。 */
const ICONS: Record<Exclude<keyof typeof EGG_ICONS, "none">, (accent: string, background: string) => string> = {
  egg: (accent, background) => `<path d="M27 13c6 0 10.5 9 10.5 16a10.5 10.5 0 0 1-21 0c0-7 4.5-16 10.5-16z" fill="${accent}"></path>`
    + `<path d="M17 29l4-3.5 3.5 4 4-4.5 3.5 4 5-3.5" fill="none" stroke="${background}" stroke-width="1.8" stroke-linejoin="round"></path>`,
  cat: (accent, background) => `<path d="M16 17l6 4.5h10l6-4.5v14a10 9.5 0 0 1-10 9.5h-2a10 9.5 0 0 1-10-9.5z" fill="${accent}"></path>`
    + `<circle cx="23" cy="29" r="1.8" fill="${background}"></circle><circle cx="31" cy="29" r="1.8" fill="${background}"></circle>`
    + `<path d="M24.5 34l2.5 1.8 2.5-1.8" fill="none" stroke="${background}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"></path>`,
  terminal: (accent, background) => `<rect x="15" y="18" width="24" height="20" rx="4" fill="${accent}"></rect>`
    + `<path d="M20 24l4.5 4-4.5 4" fill="none" stroke="${background}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"></path>`
    + `<rect x="27" y="31" width="7" height="2.2" fill="${background}">${animate("opacity", "1;1;.1;.1", `dur="1.1s" ${LOOP}`)}</rect>`,
  spark: (accent) => `<g transform="translate(27 29)">${star(13, accent)}</g>`,
  gift: (accent, background) => `<path d="M16 23h22v5H16zM18 30h18v10H18z" fill="${accent}"></path><path d="M27 23v17" stroke="${background}" stroke-width="2"></path>`
    + `<path d="M27 22c-3-6-9-6-8-2 .5 2 4 2 8 2zM27 22c3-6 9-6 8-2-.5 2-4 2-8 2z" fill="none" stroke="${accent}" stroke-width="2"></path>`,
  ticket: (accent, background) => `<path d="M14 20h26v5.5a3.5 3.5 0 0 0 0 7V38H14v-5.5a3.5 3.5 0 0 0 0-7z" fill="${accent}"></path>`
    + `<path d="M32 22v14" stroke="${background}" stroke-width="1.6" stroke-dasharray="2.4 2.4"></path>`,
};

interface VeilPart {
  /** 以 (0, 0) 为卡片左上角绘制。 */
  shape: string;
  /** 各关键帧相对卡片的位移；首尾之外的时间停放在画面外。 */
  path: Array<[x: number, y: number]>;
}

/**
 * 多块遮罩由同一次点击驱动：把它们依次套娃，点击冒泡触发每一层。
 * 位移会逐层累加，所以每层只写与外层的差值。
 */
function veilChain(parts: VeilPart[], seconds: number, keyTimes: string): string {
  return parts.reduceRight((content, part, index) => {
    const outer = parts[index - 1]?.path;
    const values = part.path.map(([x, y], frame) => `${x + (outer ? -outer[frame]![0] : PARK)} ${y - (outer?.[frame]![1] ?? 0)}`).join(";");
    return `<g><g transform="translate(${-PARK} ${STEP})" pointer-events="none">${part.shape}</g>${content}${transform("translate", values, `begin="click" keyTimes="${keyTimes}" dur="${seconds}s"`)}</g>`;
  }, pad);
}

const block = (x: number, y: number, width: number, height: number, fill: string) => `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}"></rect>`;

/** 当前卡片的热区与转场遮罩：点击后遮罩先完整盖住刚露出的卡片，再离场。 */
function touchableVeil(kind: keyof typeof EGG_TRANSITIONS, background: string, accent: string): string {
  const cover = `<rect width="${WIDTH}" height="${HEIGHT}" rx="10" fill="${background}"></rect>`;
  const parked = (content: string, motion: string) => `<g>${pad}<g transform="translate(${-PARK} ${STEP})" pointer-events="none">${content}</g>${motion}</g>`;
  switch (kind) {
    case "wipe":
      return parked(cover + `<rect width="3" height="${HEIGHT}" fill="${accent}"></rect>`,
        transform("translate", [0, 40, 210, 340, 380].map((x) => `${PARK + x} 0`).join(";"), 'begin="click" dur=".4s" fill="remove"'));
    case "fade":
      return parked(cover, transform("translate", `${PARK} 0;${PARK} 0`, 'begin="click" dur=".35s" fill="remove"')
        + animate("opacity", "1;0", 'begin="click" dur=".35s" fill="remove"'));
    case "curtain":
      return parked(cover + block(0, HEIGHT - 3, WIDTH, 3, accent),
        transform("translate", `${PARK} 0;${PARK} 0;${PARK} -62`, 'begin="click" keyTimes="0;.15;1" dur=".5s"'));
    case "split-door":
      return veilChain([
        { shape: block(0, 0, 180, HEIGHT, background) + block(178, 0, 2, HEIGHT, accent), path: [[0, 0], [0, 0], [-184, 0]] },
        { shape: block(180, 0, 180, HEIGHT, background) + block(180, 0, 2, HEIGHT, accent), path: [[0, 0], [0, 0], [184, 0]] },
      ], 0.55, "0;.2;1");
    case "glitch-slice":
      // 关键帧成对重复，线性插值也呈现跳变，不依赖 calcMode。
      return veilChain(([[0, 20, [0, -26, 18, 380]], [20, 16, [0, 34, -22, -380]], [36, 20, [0, -14, 30, 380]]] as Array<[number, number, number[]]>).map(([y, height, xs], index) => ({
        shape: block(0, y, WIDTH, height, background) + block(40 + index * 96, y + 3, 72, 2.5, accent),
        path: xs.flatMap((x): Array<[number, number]> => [[x, 0], [x, 0]]),
      })), 0.45, "0;.22;.22;.46;.46;.7;.7;1");
    case "pixel-rain":
      return veilChain([0, 2, 1, 3].map((lane, order) => ({
        shape: `<path d="${[0, 1, 2].map((group) => `M${(group * 4 + lane) * 30} 0h30v${HEIGHT}h-30z`).join("")}" fill="${background}"></path>`
          + [0, 1, 2].map((group) => block((group * 4 + lane) * 30 + 8, 6 + ((lane + group) * 13) % 36, 8, 8, accent)).join(""),
        path: [[0, 0], [0, order > 0 ? 0 : 20], [0, order > 1 ? 4 : 62], [0, 66]] as Array<[number, number]>,
      })), 0.6, "0;.25;.6;1");
    case "none":
      return `<g>${pad}</g>`;
  }
}

/**
 * 状态机（无 id、无脚本）：
 *
 * - 双击：外层初始 hidden，内含显式 visible 的热区，第 1 次点击命中热区并冒泡到外层，
 *   外层在双击窗口内 visible，主层随继承浮出、盖住热区；窗口内第 2 次点击命中主层，
 *   主层把自身锁为 visible，并上推露出卡片 1。
 * - 单击：没有外层，主层一直在最上面，第 1 次点击就上推。
 * - 第 k 层的热区只覆盖当前卡片，点击后上推露出下一张；同一次点击冒泡到所有祖先层，
 *   重新开始各层的计时，因此停手 resetSeconds 后各层同时复位。
 */
export function renderEasterEgg(input: EasterEggConfig, palette: MotionPalette): string {
  const cards = (input.cards ?? []).filter((card) => card?.text?.trim()).slice(0, CARD_LIMITS.max);
  if (cards.length < CARD_LIMITS.min) return "";

  const config = resolveMotionConfig(MOTION_SPEC.easterEgg.fields, input);
  const double = config.trigger !== "single-click";
  const background = firstColor(config.background, palette.ink);
  const color = firstColor(config.color, readableOn(background));
  const accent = firstColor(config.accentColor, visibleAccent(palette.brand, background, color));
  const prompt = config.prompt || PROMPTS[config.trigger!];
  const label = config.label!;

  const plate = `<rect width="${WIDTH}" height="${HEIGHT}" rx="10" fill="${background}"></rect>`;
  const promptX = config.icon === "none" ? 18 : 50;
  // 圆点数量提示要点几下；双击时第一次点击后左点常亮。
  const dots = (double ? [336, 345] : [342]).map((x, index) =>
    `<circle cx="${x}" cy="28" r="2.6" fill="${accent}" opacity=".35">${animate("opacity", ".35;.35;1;.35;.35", `keyTimes="0;${index ? ".16;.24;.4" : ".02;.1;.26"};1" dur="1.8s" ${LOOP}`)}</circle>`).join("");
  const idle = plate
    + (config.icon === "none" ? "" : `<g>${ICONS[config.icon!](accent, background)}`
      + `${transform("rotate", "0 27 39;0 27 39;-9 27 39;8 27 39;-5 27 39;0 27 39;0 27 39", `keyTimes="0;.7;.74;.79;.84;.88;1" dur="3.6s" ${LOOP}`)}</g>`)
    + line(prompt, { x: promptX, y: 33, size: 14, width: label ? 164 : 260, fill: color, extra: 'font-weight="500"' })
    + (label ? line(label, { x: 322, y: 32, size: 11, width: 104, fill: color, extra: 'text-anchor="end" opacity=".68"' }) : "")
    + dots;

  const cardFace = (card: EasterEggCard, index: number) => {
    const kicker = card.label?.trim();
    const last = index === cards.length - 1;
    return plate
      + (kicker ? line(kicker, { x: 18, y: 21, size: 10.5, width: 230, fill: accent, extra: 'font-weight="600" letter-spacing=".4"' }) : "")
      + line(card.text, { x: 18, y: kicker ? 41 : 33, size: 14, width: 278, fill: color, extra: 'font-weight="500"', font: FONT })
      + `<text x="${last ? 342 : 330}" y="32" fill="${color}" opacity=".6" font-size="11" font-family="${NUMBER_FONT}" text-anchor="end">${index + 1}/${cards.length}</text>`
      + (last ? "" : `<g><path d="M338 24l4 4-4 4" fill="none" stroke="${accent}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"></path>${transform("translate", "0 0;2.5 0;0 0", `dur="1.4s" ${LOOP}`)}</g>`);
  };

  const cover = touchableVeil(config.transition!, background, accent);
  const hold = `begin="click" dur="${config.resetSeconds}s" fill="remove"`;
  const push = transform("translate", `0 ${-STEP};0 ${-STEP}`, hold);
  const visible = (attributes: string) => animate("visibility", "visible;visible", `calcMode="discrete" ${attributes}`);
  const below = `<g transform="translate(0 ${STEP})">`;

  // 从最后一层向外包；最内层只有热区，点击它仅为祖先层续时。
  let layer = `<g>${pad}</g>`;
  for (let index = cards.length - 1; index >= 0; index -= 1) {
    const main = double && index === 0;
    layer = `<g>${main ? `<circle cx="336" cy="28" r="2.6" fill="${accent}"></circle>` : ""}`
      + `${below}${cardFace(cards[index]!, index)}</g>`
      + cover
      + `${below}${layer}</g>`
      + `${push}${main ? visible(hold) : ""}</g>`;
  }

  const description = `${prompt}：${double ? "双击" : "单击"}打开，单击换下一张，停留 ${config.resetSeconds} 秒复位`;
  return svgFrame({ motion: "easterEgg", width: WIDTH, height: HEIGHT, label: description, interactive: true },
    idle + (double
      ? `<g visibility="hidden"><g visibility="visible">${pad}</g>${layer}${visible(`begin="click" dur="${config.doubleClickSeconds}s" fill="remove"`)}</g>`
      : layer));
}
