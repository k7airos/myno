export { resolveMotionPalette, toHexColor, type MotionPalette } from "./core";
export { renderEasterEgg } from "./easter-egg";
export { renderHeaderBanner } from "./header-banner";
export { renderHeadingBadge, type RenderedMotion } from "./heading-badge";
export { renderMotionDivider } from "./motion-divider";
export { renderQuoteMotion } from "./quote-motion";
export { BRAND_PLACEHOLDER, MOTION_PRESETS, applyMotionPreset, matchMotionPreset, type MotionPreset } from "./presets";
export {
  MOTION_KEYS, MOTION_SPEC, checkMotionConfig, checkMotionField, isMotionColor, isMotionEnabled, measureTextUnits,
  type EasterEggCard, type EasterEggConfig, type HeaderBannerConfig, type HeadingBadgeConfig, type MotionComponentSpec,
  type MotionDividerConfig, type MotionField, type MotionKey, type MotionStructure, type QuoteMotionConfig,
} from "./spec";
