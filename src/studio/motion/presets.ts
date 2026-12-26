/** 动效套装：Studio 一键套用，zzp article-theme --presets 与 --motion 共用同一份。 */
import { MOTION_KEYS, isMotionEnabled, type MotionStructure } from "./spec";

export interface MotionPreset {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  /** 可直接合并进 wechat-style.json 的 structure。 */
  structure: MotionStructure & { numberedHeadings?: boolean };
}

/** 套装不知道公众号叫什么，发布前必须换成真实名称。 */
export const BRAND_PLACEHOLDER = "你的公众号";

export const MOTION_PRESETS: MotionPreset[] = [
  {
    id: "geek-terminal",
    name: "极客终端",
    subtitle: "全套 · 强互动",
    description: "终端打字机横幅、方块编号加声波、点击加速分割条与故障切片彩蛋，适合技术实测与工具教程。",
    structure: {
      numberedHeadings: true,
      headerBanner: {
        variant: "terminal", brand: BRAND_PLACEHOLDER, subtitle: "实测笔记", slogans: ["把工具用到底", "踩过的坑都写下来", "代码和结论一起给"], icon: "terminal",
        clickReveal: { header: "收到一次点击", text: "继续往下读，有干货", durationSeconds: 2.75 },
      },
      headingBadge: { shape: "square", motion: "roll", clickMotion: "shake", decoration: "equalizer" },
      motionDivider: { variant: "boost-bar", label: "点我加速", boostLabel: "全速前进" },
      quoteMotion: { variant: "scan-bar" },
      easterEgg: {
        trigger: "double-click", icon: "terminal", transition: "glitch-slice", prompt: "双击运行彩蛋",
        cards: [{ label: "运行结果", text: "你读完了全文，退出码为 0" }, { label: "冷知识", text: "这条彩蛋没有用到一行脚本" }, { text: "下一篇见" }],
        resetSeconds: 5, doubleClickSeconds: 0.5,
      },
    },
  },
  {
    id: "editorial-calm",
    name: "杂志呼吸",
    subtitle: "克制 · 长文",
    description: "衬线题头缓慢呼吸，编号与星芒分割线几乎静止，不打断阅读，适合深度长文与人文随笔。",
    structure: {
      numberedHeadings: true,
      headerBanner: { variant: "editorial", brand: BRAND_PLACEHOLDER, subtitle: "慢读一篇", slogans: ["写给愿意多想一步的人", "每一篇都认真写完"], icon: "none" },
      headingBadge: { shape: "circle", motion: "breathe", clickMotion: "none", decoration: "none" },
      motionDivider: { variant: "spark-split" },
      quoteMotion: { variant: "spark" },
    },
  },
  {
    id: "playful-egg",
    name: "轻松彩蛋",
    subtitle: "互动 · 生活",
    description: "胶囊编号会回弹，波浪圆点能点出涟漪，文末小猫单击开门，适合生活分享与轻松话题。",
    structure: {
      numberedHeadings: true,
      headingBadge: { shape: "pill", motion: "float", clickMotion: "bounce", decoration: "spark" },
      motionDivider: { variant: "wave-dots" },
      easterEgg: {
        trigger: "single-click", icon: "cat", transition: "split-door", prompt: "点一下，看看小猫",
        cards: [{ label: "小猫说", text: "谢谢你一路读到这里" }, { label: "今日小事", text: "记得喝水，也记得早点休息" }, { text: "喜欢的话，下次再来玩" }],
        resetSeconds: 6,
      },
    },
  },
  {
    id: "minimal-pulse",
    name: "极简脉冲",
    subtitle: "低体积 · 日常",
    description: "一条细状态栏、圆形编号与流光细线，体积小，适合快讯、周报和高频更新。",
    structure: {
      numberedHeadings: true,
      headerBanner: { variant: "minimal-ticker", brand: BRAND_PLACEHOLDER, slogans: ["今天的更新", "几分钟读完"], icon: "pulse" },
      headingBadge: { shape: "circle", motion: "none", clickMotion: "pop", decoration: "none" },
      motionDivider: { variant: "pulse-rail" },
      quoteMotion: { variant: "pulse-dot" },
    },
  },
  {
    id: "off",
    name: "全部关闭",
    subtitle: "纯静态",
    description: "不使用任何动效，与没有动效配置时的导出结果一致。",
    structure: {},
  },
];

/** 读者看到的文案；切换套装时保留用户写过的内容，只替换样式。 */
const COPY_FIELDS = new Set(["brand", "subtitle", "slogans", "clickReveal", "label", "boostLabel", "prompt", "cards"]);

const same = (a: unknown, b: unknown) => canonical(a) === canonical(b);

/** 键序与 undefined 不影响比较。 */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, item) => item && typeof item === "object" && !Array.isArray(item)
    ? Object.fromEntries(Object.entries(item).filter(([, entry]) => entry !== undefined).sort(([a], [b]) => a < b ? -1 : 1)) : item) ?? "";
}

function isPresetCopy(key: string, field: string, value: unknown): boolean {
  return MOTION_PRESETS.some(({ structure }) => {
    const config = structure[key as keyof MotionStructure] as Record<string, unknown> | undefined;
    return config?.[field] !== undefined && same(config[field], value);
  });
}

/**
 * 套用套装，返回新的 structure。套装没有的组件：用户已有配置时设为 enabled: false，
 * 保留内容以便再次打开。
 */
export function applyMotionPreset<T extends MotionStructure & { numberedHeadings?: boolean }>(structure: T, preset: MotionPreset): T {
  const next = structuredClone(structure);
  for (const key of MOTION_KEYS) {
    const current = next[key] as Record<string, unknown> | undefined;
    const target = preset.structure[key] as Record<string, unknown> | undefined;
    if (!target) {
      if (current) (next as Record<string, unknown>)[key] = { ...current, enabled: false };
      continue;
    }
    const written = Object.entries(current ?? {}).filter(([field, value]) => COPY_FIELDS.has(field) && value !== undefined && !isPresetCopy(key, field, value));
    (next as Record<string, unknown>)[key] = { ...structuredClone(target), ...Object.fromEntries(written) };
  }
  if (preset.structure.numberedHeadings) next.numberedHeadings = true;
  return next;
}

/** 当前动效配置正好等于某个套装时返回其 id，否则为 null（自定义）。关闭的组件等同于不存在。 */
export function matchMotionPreset(structure: MotionStructure | undefined): string | null {
  const active = (source: MotionStructure | undefined) => Object.fromEntries(MOTION_KEYS.flatMap((key) => {
    const config = source?.[key];
    if (!isMotionEnabled(config)) return [];
    const { enabled: _enabled, ...rest } = config as Record<string, unknown>;
    return [[key, rest]];
  }));
  return MOTION_PRESETS.find((preset) => same(active(preset.structure), active(structure)))?.id ?? null;
}
