export interface ThemeColorPalette {
  bgHex: string;
  cardHex: string;
  headingHex: string;
  textHex: string;
  accentHex: string;
  borderHex: string;
}

export const DEFAULT_LIGHT_THEME_COLORS: ThemeColorPalette = {
  bgHex: '#FAF9F6',
  cardHex: '#FFFFFF',
  headingHex: '#0B132B',
  textHex: '#334155',
  accentHex: '#14285A',
  borderHex: '#E6D9C3',
};

export const DEFAULT_DARK_THEME_COLORS: ThemeColorPalette = {
  bgHex: '#090D16',
  cardHex: '#131A29',
  headingHex: '#F8FAFC',
  textHex: '#CBD5E1',
  accentHex: '#FBBF24',
  borderHex: '#1E293B',
};

export const SAND_SAPPHIRE_TOKENS = {
  pageBg: '#F3EBDD',
  cardBg: '#FBF7EF',
  border: '#E6D9C3',
  primary: '#14285A',
  ink: '#0E1B3D',
  accent: '#E8833A',
  success: '#2F8F5B',
} as const;

function normalizeHex(hex: string | undefined, fallback = '#0F172A'): [number, number, number] {
  const raw = (hex || '').trim();
  const match = raw.match(/^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/);
  const clean = match ? match[1] : fallback.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = normalizeHex(hex);
  const toLinear = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const brightest = Math.max(lumA, lumB);
  const darkest = Math.min(lumA, lumB);
  return (brightest + 0.05) / (darkest + 0.05);
}

export function ensureWcagAaContrast(
  fgHex: string,
  bgHex: string,
  minRatio = 4.5,
): string {
  if (getContrastRatio(fgHex, bgHex) >= minRatio) {
    return rgbToHex(...normalizeHex(fgHex));
  }
  const bgLum = relativeLuminance(bgHex);
  const target: [number, number, number] = bgLum < 0.36 ? [248, 250, 252] : [11, 19, 43];
  const src = normalizeHex(fgHex);
  for (let step = 1; step <= 12; step++) {
    const t = step / 12;
    const candidate = rgbToHex(
      src[0] + (target[0] - src[0]) * t,
      src[1] + (target[1] - src[1]) * t,
      src[2] + (target[2] - src[2]) * t,
    );
    if (getContrastRatio(candidate, bgHex) >= minRatio) {
      return candidate;
    }
  }
  return rgbToHex(...target);
}

export function resolvePolaritySafeThemeColors(
  isDark: boolean,
  lightOverrides?: Partial<ThemeColorPalette>,
  darkOverrides?: Partial<ThemeColorPalette>,
): ThemeColorPalette {
  const defaults = isDark ? DEFAULT_DARK_THEME_COLORS : DEFAULT_LIGHT_THEME_COLORS;
  const raw = isDark ? darkOverrides : lightOverrides;

  let bgHex = raw?.bgHex || defaults.bgHex;
  let cardHex = raw?.cardHex || defaults.cardHex;

  // Polarity lock: prevent dark surfaces leaking into light mode or light surfaces leaking into dark mode
  if (isDark && relativeLuminance(bgHex) > 0.32) {
    bgHex = defaults.bgHex;
  }
  if (!isDark && relativeLuminance(bgHex) < 0.38) {
    bgHex = defaults.bgHex;
  }
  if (isDark && relativeLuminance(cardHex) > 0.36) {
    cardHex = defaults.cardHex;
  }
  if (!isDark && relativeLuminance(cardHex) < 0.42) {
    cardHex = defaults.cardHex;
  }

  const headingHex = ensureWcagAaContrast(raw?.headingHex || defaults.headingHex, cardHex, 4.5);
  const textHex = ensureWcagAaContrast(raw?.textHex || defaults.textHex, cardHex, 4.5);
  const accentHex = ensureWcagAaContrast(raw?.accentHex || defaults.accentHex, cardHex, 3.6);
  const borderHex = raw?.borderHex || defaults.borderHex;

  return {
    bgHex,
    cardHex,
    headingHex,
    textHex,
    accentHex,
    borderHex,
  };
}
