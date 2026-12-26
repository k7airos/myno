import { hasExternalStyleResource, type WechatExportTheme } from "./themes";
import { MOTION_KEYS, checkMotionConfig, type MotionStructure } from "./motion/index";

export const MAX_STYLE_CONFIG_CSS_BYTES = 256 * 1024;

export interface StandaloneStyleConfig {
  schemaVersion: number;
  engineVersion: number;
  id: string;
  name: string;
  version: string;
  description?: string;
  editorVars: Record<string, string>;
  exportTheme: Partial<WechatExportTheme> | Record<string, string | undefined>;
  syntaxPresets?: Record<string, string>;
  structure?: {
    numberedHeadings?: boolean;
    headingLabel?: string;
    quoteLabel?: string;
    headerImageUrl?: string | null;
    /** 目录模板的本地头图路径，由 CLI 处理；Studio 只原样保留。 */
    headerImage?: string | null;
    calloutPresets?: Record<string, { icon?: string; title?: string }>;
  } & MotionStructure;
  css?: string;
}

const FORBIDDEN_OBJECT_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function containsForbiddenKey(value: unknown): boolean {
  if (Array.isArray(value)) {
    return value.some((item) => containsForbiddenKey(item));
  }
  if (!isPlainObject(value)) return false;
  for (const key of Object.keys(value)) {
    if (FORBIDDEN_OBJECT_KEYS.has(key)) return true;
    if (containsForbiddenKey(value[key])) return true;
  }
  return false;
}

function validateStringRecord(
  input: unknown,
  fieldName: string,
  options: { rejectExternalResource?: boolean } = {},
): { ok: true; value: Record<string, string> } | { ok: false; error: string } {
  if (input === undefined) return { ok: true, value: {} };
  if (!isPlainObject(input)) {
    return { ok: false, error: `${fieldName} 必须为对象` };
  }
  const result: Record<string, string> = {};
  for (const key of Object.keys(input)) {
    if (FORBIDDEN_OBJECT_KEYS.has(key)) {
      return { ok: false, error: `${fieldName} 包含非法键名: ${key}` };
    }
    const raw = input[key];
    if (raw === undefined) continue;
    if (typeof raw !== "string") {
      return { ok: false, error: `${fieldName}.${key} 必须为字符串` };
    }
    if (options.rejectExternalResource && hasExternalStyleResource(raw)) {
      return { ok: false, error: `${fieldName}.${key} 包含不允许的外部 CSS 资源语法` };
    }
    result[key] = raw;
  }
  return { ok: true, value: result };
}

function validateStructure(
  input: unknown,
): { ok: true; value: NonNullable<StandaloneStyleConfig["structure"]> } | { ok: false; error: string } {
  if (input === undefined) return { ok: true, value: {} };
  if (!isPlainObject(input)) {
    return { ok: false, error: "structure 必须为对象" };
  }
  const result: NonNullable<StandaloneStyleConfig["structure"]> = {};
  if (input.numberedHeadings !== undefined) {
    if (typeof input.numberedHeadings !== "boolean") {
      return { ok: false, error: "structure.numberedHeadings 必须为布尔值" };
    }
    result.numberedHeadings = input.numberedHeadings;
  }
  if (input.headingLabel !== undefined) {
    if (typeof input.headingLabel !== "string") {
      return { ok: false, error: "structure.headingLabel 必须为字符串" };
    }
    result.headingLabel = input.headingLabel;
  }
  if (input.quoteLabel !== undefined) {
    if (typeof input.quoteLabel !== "string") {
      return { ok: false, error: "structure.quoteLabel 必须为字符串" };
    }
    result.quoteLabel = input.quoteLabel;
  }
  for (const field of ["headerImageUrl", "headerImage"] as const) {
    const value = input[field];
    if (value === undefined) continue;
    if (value !== null && typeof value !== "string") {
      return { ok: false, error: `structure.${field} 必须为字符串或 null` };
    }
    result[field] = value;
  }
  if (input.calloutPresets !== undefined) {
    if (!isPlainObject(input.calloutPresets)) {
      return { ok: false, error: "structure.calloutPresets 必须为对象" };
    }
    const presets: Record<string, { icon?: string; title?: string }> = {};
    for (const kind of Object.keys(input.calloutPresets)) {
      if (FORBIDDEN_OBJECT_KEYS.has(kind)) {
        return { ok: false, error: `structure.calloutPresets 包含非法键名: ${kind}` };
      }
      const entry = input.calloutPresets[kind];
      if (!isPlainObject(entry)) {
        return { ok: false, error: `structure.calloutPresets.${kind} 必须为对象` };
      }
      const cleanEntry: { icon?: string; title?: string } = {};
      if (entry.icon !== undefined) {
        if (typeof entry.icon !== "string") {
          return { ok: false, error: `structure.calloutPresets.${kind}.icon 必须为字符串` };
        }
        cleanEntry.icon = entry.icon;
      }
      if (entry.title !== undefined) {
        if (typeof entry.title !== "string") {
          return { ok: false, error: `structure.calloutPresets.${kind}.title 必须为字符串` };
        }
        cleanEntry.title = entry.title;
      }
      presets[kind] = cleanEntry;
    }
    result.calloutPresets = presets;
  }
  for (const key of MOTION_KEYS) {
    if (input[key] === undefined) continue;
    const problem = checkMotionConfig(key, input[key]);
    if (problem) return { ok: false, error: problem };
    Object.assign(result, { [key]: input[key] });
  }
  return { ok: true, value: result };
}

export function parseStyleConfig(jsonString: string): { ok: true; config: StandaloneStyleConfig } | { ok: false; error: string } {
  try {
    const data: unknown = JSON.parse(jsonString);
    if (!isPlainObject(data)) {
      return { ok: false, error: "JSON 格式必须为对象" };
    }
    if (containsForbiddenKey(data)) {
      return { ok: false, error: "配置包含非法键名" };
    }

    for (const field of ["id", "name", "version", "description"] as const) {
      if (data[field] !== undefined && typeof data[field] !== "string") {
        return { ok: false, error: `${field} 必须为字符串` };
      }
    }

    const editorVars = validateStringRecord(data.editorVars, "editorVars", { rejectExternalResource: true });
    if (!editorVars.ok) return editorVars;

    const exportTheme = validateStringRecord(data.exportTheme, "exportTheme", { rejectExternalResource: true });
    if (!exportTheme.ok) return exportTheme;

    const syntaxPresets = validateStringRecord(data.syntaxPresets, "syntaxPresets");
    if (!syntaxPresets.ok) return syntaxPresets;

    const structure = validateStructure(data.structure);
    if (!structure.ok) return structure;

    if (data.css !== undefined && typeof data.css !== "string") {
      return { ok: false, error: "css 必须为字符串" };
    }
    const css = typeof data.css === "string" ? data.css : "";
    if (new TextEncoder().encode(css).byteLength > MAX_STYLE_CONFIG_CSS_BYTES) {
      return { ok: false, error: "自定义 CSS 超过 256 KiB 限制" };
    }
    if (css && hasExternalStyleResource(css)) {
      return { ok: false, error: "自定义 CSS 包含不允许的外部资源语法" };
    }

    const config: StandaloneStyleConfig = {
      schemaVersion: data.schemaVersion === 1 && data.engineVersion === 1 ? 1 : 1,
      engineVersion: data.schemaVersion === 1 && data.engineVersion === 1 ? 1 : 1,
      id: typeof data.id === "string" ? data.id : "",
      name: typeof data.name === "string" ? data.name : "",
      version: typeof data.version === "string" ? data.version : "",
      ...(typeof data.description === "string" ? { description: data.description } : {}),
      editorVars: editorVars.value,
      exportTheme: exportTheme.value,
      ...(data.syntaxPresets === undefined ? {} : { syntaxPresets: syntaxPresets.value }),
      structure: structure.value,
      css,
    };

    return { ok: true, config };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export function exportStyleConfigBlob(config: StandaloneStyleConfig): { url: string; filename: string } {
  const content = JSON.stringify(config, null, 2) + "\n";
  const blob = new Blob([content], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const filename = `${config.id || "wechat-style"}.json`;
  return { url, filename };
}
