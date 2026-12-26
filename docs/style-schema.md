# myno 排版配置 Schema 与安全规范

本文档定义 `@akairos/myno` 的排版配置数据结构、内置风格套系、调色板、语法预设、篇章结构选项，以及微信导出与预览阶段的 CSS / URL 安全规则。

---

## 1. 配置结构

### `MynoStyleConfig`（运行时 / 编辑器配置）

由 `@akairos/myno/style-config` 导出，宿主传入排版数据，账号、网络与正文由宿主保管：

```ts
export interface MynoStyleConfig {
  editorVars: Record<string, string>;
  exportTheme: Partial<WechatExportTheme> | Record<string, string | undefined>;
  syntaxPresets: Record<string, string>;
  structure: ArticleStructure;
  css: string;
}
```

### `StandaloneStyleConfig`（独立 `wechat-style.json` 导入导出格式）

由 `@akairos/myno/style-config` 的 `parseStyleConfig()` / `exportStyleConfigBlob()` 读写：

```ts
export interface StandaloneStyleConfig {
  schemaVersion: number; // 当前固定为 1
  engineVersion: number; // 当前固定为 1
  id: string;
  name: string;
  version: string;
  description?: string;
  editorVars: Record<string, string>;
  exportTheme: Partial<WechatExportTheme> | Record<string, string | undefined>;
  syntaxPresets?: Record<string, string>;
  structure?: ArticleStructure;
  css?: string;
}
```

#### `WechatExportTheme` 字段

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `containerStyle` | `string` | 根容器内联样式声明块 |
| `footerText` | `string` | 文末署名文字（为空则不渲染页脚） |
| `footerStyle` | `string` | 文末署名样式声明块 |
| `fontFamily` | `string` | 正文字体栈 |
| `bodyColor` | `string` | 正文字色 |
| `mutedColor` | `string` | 次要说明文字色 |
| `h2Color` | `string` | 二级标题字色 |
| `h3Color` | `string` | 三级标题字色 |
| `primaryColor` | `string` | 品牌强调文字色 (`--wx-brand-ink`) |
| `dividerColor` | `string` | 分割线色 |
| `blockquoteBorderColor` | `string` | 引用块左边框色 |
| `bodyLineHeight` | `string` | 正文行高（如 `1.84`） |
| `bodyLetterSpacing` | `string` | 正文字间距（如 `0.012em`） |
| `bodyFontSize` | `string?` | 正文字号（如 `16px`） |
| `bodyParagraphSpacing` | `string?` | 段落间距（如 `1.18em`） |

#### `ArticleStructure` 字段

模板仅声明有限的结构变化，不注入脚本或任意 HTML：

```ts
export interface ArticleStructure {
  numberedHeadings?: boolean;
  headingLabel?: string;
  quoteLabel?: string;
  headerImageUrl?: string | null;
  calloutPresets?: Record<string, { title?: string; icon?: string }>;
  headerBanner?: HeaderBannerConfig;
  headingBadge?: HeadingBadgeConfig;
  motionDivider?: MotionDividerConfig;
  quoteMotion?: QuoteMotionConfig;
  easterEgg?: EasterEggConfig;
}
```

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `numberedHeadings` | `boolean?` | 为每个 H2 自动前置两位序号（`01`、`02` …） |
| `headingLabel` | `string?` | 为每个 H2 前置章节标签文字 |
| `quoteLabel` | `string?` | 为每个引用块前置标签行 |
| `headerImageUrl` | `string \| null?` | 在文章顶部插入头图；导出时必须通过安全图片 URL 校验 |
| `calloutPresets` | `Record<string, { title?: string; icon?: string }>?` | 按类型（`note` / `tip` / `important` / `warning` / `caution`）覆写提示卡片默认图标与标题 |
| `headerBanner` | `HeaderBannerConfig?` | 页首名片横幅，`brand` 必填 |
| `headingBadge` | `HeadingBadgeConfig?` | 将 H2 编号画成动态徽章，需 `numberedHeadings: true` |
| `motionDivider` | `MotionDividerConfig?` | 将 `---` 画成动效分割线 |
| `quoteMotion` | `QuoteMotionConfig?` | 引用标签与提示卡标题旁的小图标 |
| `easterEgg` | `EasterEggConfig?` | 文末彩蛋条，`cards` 必填 2–6 张 |

五个动效组件由 `src/studio/motion/` 生成内联 SVG + SMIL。`spec.ts` 的 `MOTION_SPEC` 是字段、默认值和上下限的唯一来源，渲染、导入校验和 Studio 控件都从它读取；套装在 `presets.ts`。两者经 `@akairos/myno/style-config` 导出。

- 公众号会剥掉脚本、样式表和所有 `id`，因此状态切换只用事件冒泡、`visibility` 继承和 `begin="click"`；新增动效时不要引入 `id`、`url(#…)` 或 `begin="other.click"`。
- 动效标记在正文清理之后写入，正文中的 SVG 仍全部丢弃。配置文字一律转义，颜色只接受 `#RGB` / `#RRGGBB`。
- Studio 编辑器内仍显示普通编号和分割线，动效只出现在右侧预览与导出结果里。

---

## 2. 内置风格套系（8 个 `STYLE_PACKS`）

来源：`src/studio/style-packs.ts`

| ID | 名称 | 定位 | 主色 (`brandColor`) | H2 预设 | H3 预设 | 自动编号 |
| --- | --- | --- | --- | --- | --- | --- |
| `rouge` | 典雅胭脂 | 人文 · 专栏 | `#ca6093` | `pillar` | `left-bar` | 否 |
| `paper` | 极简纸墨 | 随笔 · 深度阅读 | `#18181b` | `plain` | `plain` | 否 |
| `slate` | 冷灰高雅 | 科技 · 商业研报 | `#2563eb` | `bottom-line` | `left-bar` | 是 |
| `mint` | 薄荷清晨 | 清新 · 工具指南 | `#059669` | `contrast-green` | `left-bar` | 否 |
| `violet` | 极光深紫 | 前沿 · 创意设计 | `#7c3aed` | `gradient-pill` | `badge` | 否 |
| `corporate` | 商业经典 | 企业 · 权威快讯 | `#0284c7` | `pillar` | `left-bar` | 是 |
| `amber` | 暖柿陶土 | 温暖 · 人文深度 | `#c25e2e` | `pillar` | `left-bar` | 否 |
| `iris` | 鸢尾极光 | 科技 · 现代界面 | `#6366f1` | `gradient-pill` | `badge` | 否 |

---

## 3. 内置配色方案（9 个 `COLOR_PALETTES`）

来源：`src/studio/color-palettes.ts`

| ID | 名称 | 分类 | `brand` | `text` | `h2` | `h3` | `quote` | `divider` |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `forest-sage` | 🌿 森林墨绿 | 生活方式与编辑部 | `#1f6f4a` | `#1f2320` | `#154c33` | `#2e7d58` | `#3d8e64` | `#e1ebe5` |
| `oatmeal-earth` | ☕ 燕麦大地 | 时尚与书籍出版 | `#945938` | `#2b2623` | `#1f1b18` | `#6b3f27` | `#b37954` | `#eae4dd` |
| `slate-indigo` | 🏛️ 石板深蓝 | 深度专栏与智识 | `#2563eb` | `#1e293b` | `#0f172a` | `#334155` | `#3b82f6` | `#e2e8f0` |
| `burgundy-velvet` | 🍷 勃艮第红 | 高级时尚与设计 | `#881337` | `#231f20` | `#1a1617` | `#4c1d2e` | `#9f1239` | `#f2e5ea` |
| `matcha-bamboo` | 🍵 极简煎茶 | 极简器物与禅意 | `#556b2f` | `#262923` | `#1c211a` | `#435528` | `#708846` | `#e7eae1` |
| `titanium-cyan` | 🌌 极客钛灰 | 现代数字与 App | `#0284c7` | `#18181b` | `#09090b` | `#27272a` | `#0ea5e9` | `#e4e4e7` |
| `rose-ledger` | 🌸 晚樱柔粉 | 人文与故事叙述 | `#ca6093` | `#292526` | `#1f1b1c` | `#5c5658` | `#ca6093` | `#dadce0` |
| `amber-terracotta` | 🍂 暖柿陶土 | 温暖人文与生活 | `#c25e2e` | `#2b2623` | `#1f1b18` | `#573d2d` | `#d9825b` | `#ece2d8` |
| `iris-indigo` | 🔮 鸢尾极光 | 现代数字与前沿设计 | `#6366f1` | `#1e1b4b` | `#0f0e26` | `#4338ca` | `#a5b4fc` | `#e0e7ff` |

---

## 4. 语法节点预设（5 类 `SYNTAX_CATEGORIES` / 共 18 个预设）

来源：`src/studio/syntax-presets.ts`。未指定或指定未知 ID 时，回退到对应分类的默认预设。

| 分类 `key` | 名称 | 默认 ID | 可选预设 ID 与说明 |
| --- | --- | --- | --- |
| `h2` | 二级标题 (H2) | `pillar` | `pillar`（左侧呼吸柱）、`bottom-line`（极浅底部分割）、`gradient-pill`（渐变微衬底）、`contrast-green`（反差色绿底）、`card-tag`（温润小卡片）、`plain`（经典纯文字） |
| `h3` | 三级标题 (H3) | `plain` | `plain`（经典纯文字）、`left-bar`（左侧微短线）、`badge`（胶囊小微标） |
| `blockquote` | 引用块 (Blockquote) | `left-border` | `left-border`（经典左单线）、`tint-card`（全包裹微卡片）、`minimal-indent`（极简纯缩进） |
| `divider` | 分割线 (Divider) | `hairline` | `hairline`（极细实线）、`dashed`（极简虚线）、`short-center`（居中短呼吸线） |
| `article-card` | 篇章结构卡片 (INTRO / CTA) | `magazine` | `magazine`（杂志编者按）、`top-line`（顶部色彩微线）、`minimal`（极简纯白框） |

---

## 5. 微信 CSS 与配置安全规则

为防止样式注入、外部资源探测与配置原型污染，myno 在配置解析、编辑器实时预览和微信导出三个阶段执行统一约束：

1. **配置解析校验 (`parseStyleConfig`)**
   - 顶层及嵌套对象（`editorVars`、`exportTheme`、`syntaxPresets`、`structure`、`structure.calloutPresets`）必须为普通对象，拒绝数组、非对象及非法类型值。
   - 递归拒绝 `__proto__`、`constructor`、`prototype` 键名，防止原型污染。
   - `editorVars`、`exportTheme`、`syntaxPresets` 的所有值必须为字符串。
   - 自定义 `css` 大小上限为 **256 KiB**（按 UTF-8 字节长度计算）。
   - `css`、`editorVars`、`exportTheme` 中禁止外部 CSS 资源语法（见下条）。

2. **主题 Token 清理 (`buildWechatThemeCss`)**
   - 所有单属性主题变量与排版 token 会剥离 `{`、`}`、`;`、`\r`、`\n` 及 `</style>` 标签闭合序列，防止值内容逃逸当前 CSS 规则块。
   - `containerStyle` 与 `footerStyle` 保留 `;` 声明分隔，但同样剥离 `{`、`}`、换行与 `</style>`。

3. **外部 CSS 资源与危险值拦截 (`hasExternalStyleResource` / `sanitizeStyle`)**
   - 先去除 CSS 注释 `/* ... */`，再拦截以下语法：
     - 外部资源函数：`url(...)`、`image-set(...)`、`-webkit-image-set(...)`、`image(...)`、`cross-fade(...)`、`src(...)`
     - 规则导入与脚本执行：`@import`、`expression(...)`、`javascript:`
     - CSS 反斜杠转义（如 `u\72l(...)`）
   - 微信导出最终内联阶段（`sanitizeStyle`）额外移除未解析的 `var(...)`、不在白名单内的 CSS 属性以及不在白名单内的 `display` 值。
   - 编辑器实时预览的 `scopeStyleCss()` 对异常选择器做 `try/catch` 隔离，跳过无效规则而不崩溃预览。

4. **图片 URL 白名单 (`isSafeImageUrl` / `sanitizeImageUrl` / `headerImageUrl`)**
   - 允许：`https://`、`http://`、安全相对路径（如 `image.png`、`./a.png`、`/assets/a.png`）以及光栅图 Base64 Data URL（`data:image/(avif|gif|jpe?g|png|webp);base64,`）。
   - 拒绝：`file://`、`ftp://`、`javascript:`、`vbscript:`、`data:image/svg+xml`、其他非光栅 `data:` URL、协议相对 URL（`//...`）以及包含 ASCII 控制字符的 URL。
   - `structure.headerImageUrl` 若未通过白名单校验，导出阶段直接忽略，不注入 `<img>` 节点。
