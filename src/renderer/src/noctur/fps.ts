// Noctur: the moving background's frame rate (background.tsx). It is set in Settings, Appearance:
// 24 by default, 30, 60 or another whole number. A rate outside 1 to 120, or not a number, would make
// the timer fire as fast as it can, so it is clamped.

export const DEFAULT_FPS = 24
export const FPS_PRESETS = [24, 30, 60]
export const MIN_FPS = 1
export const MAX_FPS = 120
export const clampFps = (n: number): number =>
  Number.isFinite(n) ? Math.min(MAX_FPS, Math.max(MIN_FPS, Math.round(n))) : DEFAULT_FPS
