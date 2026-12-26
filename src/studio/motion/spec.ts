/**
 * 动效组件的字段规格：类型、默认值、上下限与中文名称只在这里声明一次。
 * 渲染取默认值，config-manager 做导入校验，Studio 据此生成控件。
 */

export const BANNER_VARIANTS = { terminal: "终端打字机", editorial: "杂志题头", "pulse-card": "脉冲名片", "minimal-ticker": "极简状态栏" } as const;
export const BANNER_ICONS = { terminal: "终端窗口", spark: "星芒", pulse: "脉冲点", none: "不显示" } as const;
export const SLOGAN_MOTIONS = { auto: "跟随风格", typewriter: "逐字打出", fade: "柔和切换" } as const;
export const BADGE_SHAPES = { circle: "圆形", pill: "胶囊", square: "圆角方块", diamond: "菱形", tag: "标签" } as const;
export const BADGE_MOTIONS = { roll: "数字翻滚", breathe: "数字呼吸", pulse: "整体心跳", float: "数字浮动", flip: "硬币翻面", none: "静止" } as const;
export const CLICK_MOTIONS = { shake: "阻尼晃动", spin: "旋转一圈", bounce: "压缩回弹", pop: "缩放弹出", none: "无反馈" } as const;
export const BADGE_DECORATIONS = { none: "无", equalizer: "声波竖条", spark: "闪烁星芒", "pulse-dot": "脉冲圆点", "scan-bar": "扫描条", chevron: "流动箭头" } as const;
export const DIVIDER_VARIANTS = { "boost-bar": "双叶轮加速条", "pulse-rail": "流光轨道", "wave-dots": "波浪圆点", "scan-line": "扫描细线", "spark-split": "中心星芒" } as const;
export const QUOTE_VARIANTS = { none: "无", "pulse-dot": "脉冲圆点", "scan-bar": "扫描条", spark: "闪烁星芒", equalizer: "声波竖条" } as const;
export const EGG_TRIGGERS = { "double-click": "双击打开", "single-click": "单击打开" } as const;
export const EGG_ICONS = { egg: "彩蛋", cat: "小猫", terminal: "终端窗口", spark: "星芒", gift: "礼物", ticket: "票券", none: "不显示" } as const;
export const EGG_TRANSITIONS = { wipe: "横向擦除", "glitch-slice": "故障切片", "split-door": "双门拉开", "pixel-rain": "像素坠落", curtain: "幕布升起", fade: "淡出", none: "直接切换" } as const;

export interface MotionColorOverrides {
  /** #RGB 或 #RRGGBB；省略时继承主题。 */
  background?: string;
  color?: string;
  accentColor?: string;
}

interface MotionToggle {
  /** 默认 true；保留其他配置但暂时关闭时设为 false。 */
  enabled?: boolean;
}

export interface HeaderBannerReveal {
  header?: string;
  text: string;
  durationSeconds?: number;
}

export interface HeaderBannerConfig extends MotionToggle, MotionColorOverrides {
  variant?: keyof typeof BANNER_VARIANTS;
  brand: string;
  subtitle?: string;
  slogans?: string[];
  sloganMotion?: keyof typeof SLOGAN_MOTIONS;
  icon?: keyof typeof BANNER_ICONS;
  /** 点击横幅弹出的临时层，到时自动收回。 */
  clickReveal?: HeaderBannerReveal;
}

export interface HeadingBadgeConfig extends MotionToggle, MotionColorOverrides {
  shape?: keyof typeof BADGE_SHAPES;
  motion?: keyof typeof BADGE_MOTIONS;
  clickMotion?: keyof typeof CLICK_MOTIONS;
  /** 早期字段，仅在没有 clickMotion 时生效：false 等于 clickMotion: "none"。 */
  clickShake?: boolean;
  decoration?: keyof typeof BADGE_DECORATIONS;
}

export interface MotionDividerConfig extends MotionToggle, MotionColorOverrides {
  variant?: keyof typeof DIVIDER_VARIANTS;
  label?: string;
  /** 点击后短暂替换 label 的文字。 */
  boostLabel?: string;
}

export interface QuoteMotionConfig extends MotionToggle {
  variant?: keyof typeof QUOTE_VARIANTS;
  accentColor?: string;
}

export interface EasterEggCard {
  label?: string;
  text: string;
}

export interface EasterEggConfig extends MotionToggle, MotionColorOverrides {
  trigger?: keyof typeof EGG_TRIGGERS;
  icon?: keyof typeof EGG_ICONS;
  prompt?: string;
  /** 待机条右侧的署名或标签。 */
  label?: string;
  cards: EasterEggCard[];
  resetSeconds?: number;
  /** 两次点击的最长间隔，仅 double-click 使用。 */
  doubleClickSeconds?: number;
  transition?: keyof typeof EGG_TRANSITIONS;
}

export interface MotionStructure {
  headerBanner?: HeaderBannerConfig;
  headingBadge?: HeadingBadgeConfig;
  motionDivider?: MotionDividerConfig;
  quoteMotion?: QuoteMotionConfig;
  easterEgg?: EasterEggConfig;
}

export type MotionKey = keyof MotionStructure;

interface FieldBase {
  label: string;
  hint?: string;
  required?: boolean;
}

export type MotionField = FieldBase & (
  | { type: "enum"; options: Readonly<Record<string, string>>; default: string }
  | { type: "boolean"; default: boolean; hidden?: boolean }
  | { type: "color" }
  | { type: "number"; min: number; max: number; step: number; default: number; unit: string }
  /** units 为单行宽度上限：全角字符计 1，半角计 0.56。 */
  | { type: "text"; units: number; placeholder?: string }
  | { type: "texts"; units: number; min: number; max: number; sample: string[] }
  | { type: "cards"; min: number; max: number; fields: Record<string, MotionField>; sample: EasterEggCard[] }
  | { type: "group"; fields: Record<string, MotionField>; sample: Record<string, unknown> }
);

export interface MotionComponentSpec {
  name: string;
  description: string;
  fields: Record<string, MotionField>;
}

const COLOR_FIELDS: Record<string, MotionField> = {
  background: { type: "color", label: "底色" },
  color: { type: "color", label: "文字色" },
  accentColor: { type: "color", label: "强调色" },
};

export const MOTION_SPEC: Record<MotionKey, MotionComponentSpec> = {
  headerBanner: {
    name: "页首名片横幅",
    description: "放在全文最前面，轮播短句；可设置点击后弹出的一句话。",
    fields: {
      variant: { type: "enum", label: "风格", options: BANNER_VARIANTS, default: "terminal" },
      brand: { type: "text", label: "公众号或品牌名", units: 10, required: true },
      subtitle: { type: "text", label: "副标题", units: 16 },
      slogans: { type: "texts", label: "轮播短句", units: 16, min: 2, max: 4, sample: ["写点有用的", "记录真实过程"] },
      sloganMotion: { type: "enum", label: "短句切换方式", options: SLOGAN_MOTIONS, default: "auto" },
      icon: { type: "enum", label: "图标", options: BANNER_ICONS, default: "terminal" },
      clickReveal: {
        type: "group", label: "点击弹出彩蛋层", sample: { header: "谢谢点开", text: "今天也要好好阅读" },
        fields: {
          header: { type: "text", label: "小标题", units: 16 },
          text: { type: "text", label: "弹出文字", units: 18, required: true },
          durationSeconds: { type: "number", label: "停留时间", min: 1.5, max: 6, step: 0.25, default: 2.75, unit: "秒" },
        },
      },
      ...COLOR_FIELDS,
    },
  },
  headingBadge: {
    name: "二级标题编号徽章",
    description: "把 H2 的 01、02 画成动态徽章，需要开启标题自动编号。",
    fields: {
      shape: { type: "enum", label: "造型", options: BADGE_SHAPES, default: "circle" },
      motion: { type: "enum", label: "周期动效", options: BADGE_MOTIONS, default: "roll" },
      clickMotion: { type: "enum", label: "点击反馈", options: CLICK_MOTIONS, default: "shake" },
      clickShake: { type: "boolean", label: "点击晃动", default: true, hidden: true },
      decoration: { type: "enum", label: "旁侧装饰", options: BADGE_DECORATIONS, default: "none" },
      ...COLOR_FIELDS,
    },
  },
  motionDivider: {
    name: "动态分割线",
    description: "把正文里的 --- 画成动效分割线，点击有反馈。",
    fields: {
      variant: { type: "enum", label: "风格", options: DIVIDER_VARIANTS, default: "pulse-rail" },
      label: { type: "text", label: "中间文字", units: 10 },
      boostLabel: { type: "text", label: "点击后的文字", units: 10 },
      ...COLOR_FIELDS,
    },
  },
  quoteMotion: {
    name: "引用与提示卡微动效",
    description: "在引用标签和提示卡标题旁加一枚小图标，不影响阅读。",
    fields: {
      variant: { type: "enum", label: "图标", options: QUOTE_VARIANTS, default: "pulse-dot" },
      accentColor: { type: "color", label: "强调色" },
    },
  },
  easterEgg: {
    name: "文末互动彩蛋条",
    description: "读者点开后逐张翻看卡片，停手几秒自动合上。",
    fields: {
      trigger: { type: "enum", label: "打开方式", options: EGG_TRIGGERS, default: "double-click" },
      icon: { type: "enum", label: "待机图标", options: EGG_ICONS, default: "egg" },
      transition: { type: "enum", label: "卡片转场", options: EGG_TRANSITIONS, default: "wipe" },
      prompt: { type: "text", label: "待机文案", units: 12, placeholder: "双击这里，有彩蛋" },
      label: { type: "text", label: "右侧署名", units: 10 },
      cards: {
        type: "cards", label: "彩蛋卡片", min: 2, max: 6, required: true,
        fields: {
          label: { type: "text", label: "小标题", units: 16 },
          text: { type: "text", label: "卡片文字", units: 24, required: true },
        },
        sample: [{ label: "谢谢读完", text: "愿你今天也有一点新收获" }, { text: "下次更新再见" }],
      },
      resetSeconds: { type: "number", label: "停手后复位", min: 2, max: 15, step: 0.5, default: 5, unit: "秒" },
      doubleClickSeconds: { type: "number", label: "双击判定间隔", min: 0.3, max: 1, step: 0.05, default: 0.5, unit: "秒" },
      ...COLOR_FIELDS,
    },
  },
};

export const MOTION_KEYS = Object.keys(MOTION_SPEC) as MotionKey[];

const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

export function isMotionColor(value: unknown): value is string {
  return typeof value === "string" && HEX_COLOR.test(value.trim());
}

/** 估算单行文字宽度，全角字符计 1，半角计 0.56。 */
export function measureTextUnits(value: string): number {
  let units = 0;
  for (const char of value.replace(/\s+/g, " ").trim()) {
    units += char.codePointAt(0)! < 0x2e80 && !/\p{Extended_Pictographic}/u.test(char) ? 0.56 : 1;
  }
  return units;
}

export function isMotionEnabled<T extends { enabled?: boolean }>(config: T | undefined): config is T {
  return !!config && config.enabled !== false;
}

/** 单个字段的问题描述，合法时返回 null；Studio 输入提示与导入校验共用。 */
export function checkMotionField(field: MotionField, value: unknown): string | null {
  switch (field.type) {
    case "enum":
      return typeof value === "string" && Object.hasOwn(field.options, value) ? null : `必须为 ${Object.keys(field.options).join(" / ")}`;
    case "boolean":
      return typeof value === "boolean" ? null : "必须为布尔值";
    case "color":
      return isMotionColor(value) ? null : "必须为 #RGB 或 #RRGGBB 颜色";
    case "number":
      return typeof value === "number" && value >= field.min && value <= field.max ? null : `必须为 ${field.min}–${field.max} 之间的数字`;
    case "text":
      if (typeof value !== "string") return "必须为字符串";
      if (field.required && !value.trim()) return "不能为空";
      return measureTextUnits(value) <= field.units ? null : `过长，最多约 ${field.units} 个汉字`;
    case "texts":
    case "cards": {
      const noun = field.type === "cards" ? "张卡片" : "条短句";
      if (!Array.isArray(value) || value.length < field.min || value.length > field.max) return `必须为 ${field.min}–${field.max} ${noun}`;
      for (const [index, item] of value.entries()) {
        const problem = field.type === "cards"
          ? checkMotionFields(item, `[${index}]`, field.fields)
          : checkMotionField({ type: "text", label: "", units: field.units, required: true }, item);
        if (problem) return field.type === "cards" ? problem : `[${index}] ${problem}`;
      }
      return null;
    }
    case "group":
      return checkMotionFields(value, "", field.fields);
  }
}

/** 按字段表校验对象；未知字段拒绝，避免拼写错误被静默忽略。 */
function checkMotionFields(input: unknown, path: string, fields: Record<string, MotionField>): string | null {
  if (typeof input !== "object" || input === null || Array.isArray(input)) return `${path} 必须为对象`.trim();
  for (const [key, value] of Object.entries(input)) {
    if (!Object.hasOwn(fields, key)) return `${path} 不支持字段: ${key}`.trim();
    const problem = checkMotionField(fields[key]!, value);
    if (problem) return `${path}.${key}${/^[.[]/.test(problem) ? "" : " "}${problem}`;
  }
  for (const [key, field] of Object.entries(fields)) {
    if (field.required && (input as Record<string, unknown>)[key] === undefined) return `${path}.${key} 不能为空`;
  }
  return null;
}

export function checkMotionConfig(key: MotionKey, input: unknown): string | null {
  return checkMotionFields(input, `structure.${key}`, { enabled: { type: "boolean", label: "启用", default: true }, ...MOTION_SPEC[key].fields });
}

/** 渲染前补齐默认值：未知枚举回落默认，数字收进范围，保证任何输入都能得到有效 SVG。 */
export function resolveMotionConfig<T extends object>(fields: Record<string, MotionField>, config: T): Record<string, unknown> & T {
  const resolved = { ...config } as Record<string, unknown>;
  for (const [key, field] of Object.entries(fields)) {
    const value = resolved[key];
    if (field.type === "enum" && !Object.hasOwn(field.options, String(value))) resolved[key] = field.default;
    if (field.type === "number") {
      resolved[key] = typeof value === "number" && Number.isFinite(value) ? Math.min(field.max, Math.max(field.min, value)) : field.default;
    }
    if (field.type === "text") resolved[key] = typeof value === "string" ? value.trim() : "";
  }
  return resolved as Record<string, unknown> & T;
}
