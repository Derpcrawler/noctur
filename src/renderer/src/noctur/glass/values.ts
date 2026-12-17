// The liquid glass's values, shared by the controls (glass.tsx), the cards' glass drawn with the
// gradient (worker-gradient.ts) and the lenses that take a card's look (liquid-glass/engine.ts).

// The glass switch's knob width, in liquidglass's design units (its own knob is 81).
export const KNOB_WIDTH = 66

// The glass switches' colour when on, and their track when off. The Connected switch is green, as the
// app's Connected state.
export const SWITCH_ON = { connected: '#4cc38a', dark: '#5b76f7', light: '#5a78e0' }
export const SWITCH_TRACK = { dark: 'rgba(6, 8, 16, 0.38)', light: 'rgba(35, 45, 78, 0.07)' }

// How the cards bend the gradient behind them: the strength as a share of the window's shorter side,
// and how far from the rim the bend reaches, in points.
export const CARD_BEND = { bend: 0.04, fall: 14 }

// The cards' tint (rgb 0 to 1, and its amount) and saturation.
export const cardTint = (dark: boolean): number[] => (dark ? [48 / 255, 51 / 255, 62 / 255, 0.34] : [1, 1, 1, 0.3])
export const cardSaturation = (dark: boolean): number => (dark ? 1.8 : 1.6)
