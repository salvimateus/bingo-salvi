import {
  DEFAULT_BALL_LABEL,
  DEFAULT_BALL_TEXT,
  DEFAULT_COLUMN_COLORS,
  DEFAULT_FONT_UI,
  DEFAULT_GOLD,
  DEFAULT_RING,
  DEFAULT_RING_ALT,
  DEFAULT_STAGE_BG,
} from './ball-colors';

export interface ThemeColors {
  colB: string;
  colI: string;
  colN: string;
  colG: string;
  colO: string;
  stageBg: string;
  ring: string;
  ringAlt: string;
  gold: string;
  ballLabel: string;
  ballText: string;
  fontUi: string;
}

export const DEFAULT_THEME_COLORS: ThemeColors = {
  colB: DEFAULT_COLUMN_COLORS[0],
  colI: DEFAULT_COLUMN_COLORS[1],
  colN: DEFAULT_COLUMN_COLORS[2],
  colG: DEFAULT_COLUMN_COLORS[3],
  colO: DEFAULT_COLUMN_COLORS[4],
  stageBg: DEFAULT_STAGE_BG,
  ring: DEFAULT_RING,
  ringAlt: DEFAULT_RING_ALT,
  gold: DEFAULT_GOLD,
  ballLabel: DEFAULT_BALL_LABEL,
  ballText: DEFAULT_BALL_TEXT,
  fontUi: DEFAULT_FONT_UI,
};

const TOKENS: Record<keyof ThemeColors, string> = {
  colB: '--col-b',
  colI: '--col-i',
  colN: '--col-n',
  colG: '--col-g',
  colO: '--col-o',
  stageBg: '--stage-bg',
  ring: '--ring',
  ringAlt: '--ring-alt',
  gold: '--gold',
  ballLabel: '--ball-label',
  ballText: '--ball-text',
  fontUi: '--font-ui',
};

/** Reads the canvas colors from the CSS custom properties, with fallbacks for missing tokens. */
export function readThemeColors(root?: HTMLElement): ThemeColors {
  const out = { ...DEFAULT_THEME_COLORS };
  if (typeof window === 'undefined' || typeof document === 'undefined') return out;
  const el = root ?? document.documentElement;
  let style: CSSStyleDeclaration;
  try {
    style = getComputedStyle(el);
  } catch {
    return out;
  }
  for (const key of Object.keys(TOKENS) as (keyof ThemeColors)[]) {
    const value = style.getPropertyValue(TOKENS[key]).trim();
    if (value) out[key] = value;
  }
  return out;
}

export const columnColors = (c: ThemeColors): readonly string[] => [c.colB, c.colI, c.colN, c.colG, c.colO];
