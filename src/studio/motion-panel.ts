/**
 * 「动效与交互」面板：控件由 MOTION_SPEC 生成，新增字段无需改这里。
 *
 * 面板持有的配置始终有效：输入超长或留空时只提示，不写入，
 * 预览和导出继续使用上一次有效的内容。
 */
import {
  MOTION_KEYS, MOTION_PRESETS, MOTION_SPEC, applyMotionPreset, checkMotionField, isMotionEnabled, matchMotionPreset, measureTextUnits,
  type MotionField, type MotionKey, type MotionPreset, type MotionStructure,
} from "./motion/index";

type Values = Record<string, unknown>;

export interface MotionPanelOptions {
  presetGrid: HTMLElement;
  presetState: HTMLElement;
  list: HTMLElement;
  /** 取消「跟随主题」时的初始颜色，应与预览里正在用的颜色一致。 */
  themeColor: (key: MotionKey, field: string) => string;
  /** 任意改动后调用；numbering 表示标题编号需要随徽章联动。 */
  onChange: (change: { numbering?: boolean }) => void;
  onLocate: (key: MotionKey) => void;
}

export interface MotionPanel {
  get: () => MotionStructure;
  set: (structure: MotionStructure | undefined) => void;
  setEnabled: (key: MotionKey, enabled: boolean) => void;
  /** 尚未生效的输入数量，导出和保存前提示用户。 */
  pendingCount: () => number;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function pickMotion(structure: MotionStructure | undefined): MotionStructure {
  return Object.fromEntries(MOTION_KEYS.flatMap((key) => structure?.[key] === undefined ? [] : [[key, structuredClone(structure[key])]]));
}

/** 首次打开组件时的初始内容：优先取套装里已有的写法，保证必填字段齐全。 */
function starterConfig(key: MotionKey): Values {
  return structuredClone(MOTION_PRESETS.find(({ structure }) => structure[key])!.structure[key]) as Values;
}

export function createMotionPanel(options: MotionPanelOptions): MotionPanel {
  let motion: MotionStructure = {};
  let activePreset: string | null = null;
  const configOf = (key: MotionKey) => motion[key] as Values | undefined;

  function syncPresetState() {
    const preset = MOTION_PRESETS.find(({ id }) => id === activePreset);
    options.presetState.textContent = preset ? preset.name : "自定义";
    options.presetState.className = `badge ${preset ? "badge-primary" : "badge-subtle"}`;
    options.presetGrid.querySelectorAll<HTMLElement>(".style-pack-card").forEach((card) => {
      const active = card.dataset.motionPreset === activePreset;
      card.classList.toggle("active", active);
      card.setAttribute("aria-pressed", String(active));
    });
  }

  function commit(change: { numbering?: boolean } = {}) {
    activePreset = matchMotionPreset(motion);
    syncPresetState();
    options.onChange(change);
  }

  // ── 字段控件 ──────────────────────────────────────────────

  function labelRow(title: string, side?: HTMLElement): HTMLElement {
    const row = el("div", "control-label");
    row.append(el("span", "", title));
    if (side) row.append(side);
    return row;
  }

  /** write 收到 undefined 时删除该字段，恢复默认或继承。 */
  function buildField(name: string, field: MotionField, value: unknown, write: (value: unknown) => void, redraw: () => void): HTMLElement {
    const group = el("div", "control-group motion-field");
    group.dataset.field = name;

    if (field.type === "enum") {
      const select = el("select", "select-control full-width");
      select.setAttribute("aria-label", field.label);
      for (const [id, title] of Object.entries(field.options)) select.append(new Option(title, id));
      select.value = String(value ?? field.default);
      select.addEventListener("change", () => write(select.value));
      group.append(labelRow(field.label), select);
    } else if (field.type === "number") {
      const current = el("span", "control-val", `${value ?? field.default}${field.unit}`);
      const input = el("input", "slider-input");
      Object.assign(input, { type: "range", min: String(field.min), max: String(field.max), step: String(field.step) });
      input.value = String(value ?? field.default);
      input.setAttribute("aria-label", field.label);
      input.addEventListener("input", () => {
        current.textContent = `${input.value}${field.unit}`;
        write(Number(input.value));
      });
      group.append(labelRow(field.label, current), input);
    } else if (field.type === "color") {
      group.append(...colorControl(name, field, value, write));
    } else if (field.type === "text") {
      group.append(...textControl(field, value, (next) => write(next || undefined)));
    } else if (field.type === "group" || field.type === "texts") {
      group.append(...optionalControl(field, value, write, redraw));
    } else if (field.type === "cards") {
      group.append(...cardList(field, value as Values[], write, redraw));
    }
    return group;
  }

  function colorControl(name: string, field: MotionField, value: unknown, write: (value: unknown) => void): HTMLElement[] {
    const follow = el("input");
    follow.type = "checkbox";
    follow.checked = value === undefined;
    const followLabel = el("label", "motion-follow");
    followLabel.append(follow, "跟随主题");

    const row = el("div", "color-picker-inline");
    const picker = el("input", "color-picker");
    picker.type = "color";
    picker.setAttribute("aria-label", `${field.label}取色器`);
    const hex = el("input", "color-hex");
    hex.setAttribute("aria-label", `${field.label}色值`);
    const show = (color: string) => {
      hex.value = color;
      picker.value = color.length === 4 ? color.replace(/[0-9a-f]/gi, "$&$&") : color;
    };
    if (typeof value === "string") show(value);
    row.append(picker, hex);
    row.hidden = follow.checked;

    follow.addEventListener("change", () => {
      row.hidden = follow.checked;
      if (!hex.value) show(options.themeColor(row.closest<HTMLElement>("[data-motion-key]")!.dataset.motionKey as MotionKey, name));
      write(follow.checked ? undefined : hex.value);
    });
    picker.addEventListener("input", () => { hex.value = picker.value; write(picker.value); });
    hex.addEventListener("input", () => {
      const problem = checkMotionField(field, hex.value.trim());
      hex.setAttribute("aria-invalid", String(!!problem));
      if (problem) return;
      show(hex.value.trim());
      write(hex.value.trim());
    });
    return [labelRow(field.label, followLabel), row];
  }

  function textControl(field: MotionField & { type: "text" }, value: unknown, write: (value: string) => void, title = field.label): HTMLElement[] {
    const count = el("span", "control-val motion-count");
    const input = el("input", "text-input");
    input.type = "text";
    input.value = typeof value === "string" ? value : "";
    input.setAttribute("aria-label", title);
    if (field.placeholder) input.placeholder = field.placeholder;
    const warning = el("div", "motion-warning");
    warning.setAttribute("role", "status");
    const inspect = () => {
      const text = input.value.trim();
      const units = Math.ceil(measureTextUnits(text) - 1e-9);
      const over = measureTextUnits(text) > field.units;
      count.textContent = `${units}/${field.units} 字`;
      count.classList.toggle("over", over);
      const problem = checkMotionField(field, text);
      warning.textContent = !problem ? "" : over
        ? `一行放不下，最多约 ${field.units} 个汉字。缩短后自动生效，预览暂用上一次的内容。`
        : "这里需要填写文字，预览暂用上一次的内容。";
      warning.hidden = !problem;
      input.setAttribute("aria-invalid", String(!!problem));
      return problem ? null : text;
    };
    inspect();
    input.addEventListener("input", () => {
      const text = inspect();
      if (text !== null) write(text);
    });
    return [labelRow(title, count), input, warning];
  }

  /** 可整体省略的字段：开关关闭即删除，重新打开时恢复刚才的内容。 */
  function optionalControl(field: MotionField & { type: "group" | "texts" }, value: unknown, write: (value: unknown) => void, redraw: () => void): HTMLElement[] {
    const row = el("label", "switch-row control-label");
    const toggle = el("input", "motion-switch");
    toggle.type = "checkbox";
    toggle.checked = value !== undefined;
    row.append(el("span", "", field.label), toggle);
    const body = el("div");
    let current = value;
    let remembered: unknown = value ?? field.sample;
    const record = (next: unknown) => { current = next; write(next); };
    const draw = () => {
      body.replaceChildren();
      if (current === undefined) return;
      if (field.type === "texts") body.append(...textList(field, current as string[], record, redraw));
      else body.append(groupFields(field.fields, current as Values, record, redraw));
    };
    draw();
    toggle.addEventListener("change", () => {
      if (!toggle.checked) remembered = current;
      record(toggle.checked ? structuredClone(remembered) : undefined);
      draw();
    });
    return [row, body];
  }

  function groupFields(fields: Record<string, MotionField>, value: Values, write: (value: unknown) => void, redraw: () => void): HTMLElement {
    const box = el("div", "motion-group");
    const draft = { ...value };
    for (const [name, field] of Object.entries(fields)) {
      box.append(buildField(name, field, draft[name], (next) => {
        if (next === undefined) delete draft[name]; else draft[name] = next;
        write({ ...draft });
      }, redraw));
    }
    return box;
  }

  function removeButton(label: string, disabled: boolean, min: number, onClick: () => void): HTMLButtonElement {
    const button = el("button", "btn btn-ghost btn-xs motion-remove", "删除");
    button.type = "button";
    button.disabled = disabled;
    button.title = disabled ? `至少保留 ${min} 条` : label;
    button.setAttribute("aria-label", label);
    button.addEventListener("click", onClick);
    return button;
  }

  function addButton(text: string, count: number, max: number, onClick: () => void): HTMLButtonElement {
    const button = el("button", "btn btn-xs motion-add", count >= max ? `已到上限 ${max} 条` : `+ ${text}（${count}/${max}）`);
    button.type = "button";
    button.disabled = count >= max;
    button.addEventListener("click", onClick);
    return button;
  }

  function textList(field: MotionField & { type: "texts" }, items: string[], write: (value: unknown) => void, redraw: () => void): HTMLElement[] {
    const draft = [...items];
    const rows = draft.map((item, index) => {
      const row = el("div", "motion-list-item");
      const cell = el("div", "motion-field");
      cell.append(...textControl({ type: "text", label: "", units: field.units, required: true }, item, (next) => {
        draft[index] = next;
        write([...draft]);
      }, `第 ${index + 1} 条`));
      row.append(cell, removeButton(`删除第 ${index + 1} 条短句`, draft.length <= field.min, field.min, () => {
        write(draft.filter((_, at) => at !== index));
        redraw();
      }));
      return row;
    });
    return [...rows, addButton("添加短句", draft.length, field.max, () => { write([...draft, "新的短句"]); redraw(); })];
  }

  function cardList(field: MotionField & { type: "cards" }, items: Values[], write: (value: unknown) => void, redraw: () => void): HTMLElement[] {
    const draft = [...items];
    const cards = draft.map((item, index) => {
      const box = groupFields(field.fields, item, (next) => {
        draft[index] = next as Values;
        write([...draft]);
      }, redraw);
      box.className = "motion-card";
      const remove = removeButton(`删除第 ${index + 1} 张卡片`, draft.length <= field.min, field.min, () => {
        write(draft.filter((_, at) => at !== index));
        redraw();
      });
      box.prepend(labelRow(`第 ${index + 1} 张`, remove));
      return box;
    });
    return [labelRow(field.label), ...cards, addButton("添加卡片", draft.length, field.max, () => { write([...draft, { text: "新的卡片" }]); redraw(); })];
  }

  // ── 组件区块 ──────────────────────────────────────────────

  function drawFields(key: MotionKey, body: HTMLElement) {
    const spec = MOTION_SPEC[key];
    body.replaceChildren(el("div", "form-hint", spec.description));
    const config = configOf(key) ?? starterConfig(key);
    const redraw = () => drawFields(key, body);
    for (const [name, field] of Object.entries(spec.fields)) {
      if (field.type === "boolean") continue;
      // 早期配置只有 clickShake，下拉框按它的实际效果显示。
      const value = name === "clickMotion" && config.clickMotion === undefined && config.clickShake === false ? "none" : config[name];
      body.append(buildField(name, field, value, (next) => {
        const current: Values = { ...(configOf(key) ?? { ...starterConfig(key), enabled: false }) };
        if (next === undefined) delete current[name]; else current[name] = next;
        if (name === "clickMotion") delete current.clickShake;
        (motion as Values)[key] = current;
        commit();
      }, redraw));
    }
  }

  function toggleComponent(key: MotionKey, enabled: boolean) {
    const { enabled: _enabled, ...rest } = configOf(key) ?? starterConfig(key);
    (motion as Values)[key] = enabled ? rest : { ...rest, enabled: false };
  }

  function drawComponents() {
    const opened = new Set([...options.list.querySelectorAll<HTMLDetailsElement>("details[open]")].map((item) => item.dataset.motionKey));
    options.list.replaceChildren(...MOTION_KEYS.map((key) => {
      const section = el("details", "accordion-section motion-component");
      section.dataset.motionKey = key;
      section.open = opened.has(key);
      const summary = el("summary", "accordion-summary");
      const side = el("span", "motion-summary-side");
      const toggle = el("input", "motion-switch");
      toggle.type = "checkbox";
      toggle.checked = isMotionEnabled(motion[key] as { enabled?: boolean } | undefined);
      toggle.setAttribute("aria-label", `启用${MOTION_SPEC[key].name}`);
      const locate = el("button", "btn btn-ghost btn-xs", "定位");
      locate.type = "button";
      locate.title = "滚动预览到这个组件";
      locate.hidden = !toggle.checked;
      const body = el("div", "accordion-body");

      // 开关和定位按钮在 summary 里，点击时不展开或收起区块。
      toggle.addEventListener("click", (event) => event.stopPropagation());
      toggle.addEventListener("change", () => {
        toggleComponent(key, toggle.checked);
        locate.hidden = !toggle.checked;
        section.open = toggle.checked || section.open;
        drawFields(key, body);
        commit({ numbering: key === "headingBadge" });
      });
      locate.addEventListener("click", (event) => { event.preventDefault(); options.onLocate(key); });

      side.append(locate, toggle, el("span", "accordion-arrow", "›"));
      summary.append(el("span", "motion-summary-name", MOTION_SPEC[key].name), side);
      drawFields(key, body);
      section.append(summary, body);
      return section;
    }));
  }

  function drawPresets() {
    options.presetGrid.replaceChildren(...MOTION_PRESETS.map((preset: MotionPreset) => {
      const card = el("button", "style-pack-card");
      card.type = "button";
      card.dataset.motionPreset = preset.id;
      const title = el("div");
      title.append(el("span", "style-pack-name", preset.name), el("span", "style-pack-subtitle", ` · ${preset.subtitle}`));
      const description = el("div", "style-pack-desc", preset.description);
      card.title = preset.description;
      card.append(title, description);
      card.addEventListener("click", () => {
        motion = pickMotion(applyMotionPreset(motion, preset));
        drawComponents();
        // 保留用户文案后可能与套装原文不同，仍以刚点选的套装为准，直到再次改动。
        activePreset = preset.id;
        syncPresetState();
        options.onChange({ numbering: true });
      });
      return card;
    }));
  }

  drawPresets();

  return {
    get: () => pickMotion(motion),
    set(structure) {
      motion = pickMotion(structure);
      activePreset = matchMotionPreset(motion);
      drawComponents();
      syncPresetState();
    },
    setEnabled(key, enabled) {
      toggleComponent(key, enabled);
      activePreset = matchMotionPreset(motion);
      drawComponents();
      syncPresetState();
    },
    pendingCount: () => options.list.querySelectorAll('[aria-invalid="true"]').length,
  };
}
