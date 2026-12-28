import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export const COLOR_THEMES = [
  {
    id: 's2k' as const,
    name: 'S2K Amber',
    accentHex: '#ff9d1c',
    previewGradient: 'linear-gradient(135deg, #ff9d1c, #ff5d14)',
  },
  {
    id: 'ocean' as const,
    name: 'Ocean',
    accentHex: '#5085E0',
    previewGradient: 'linear-gradient(135deg, #5085E0, rgba(80,133,224,0.45))',
  },
  {
    id: 'emerald' as const,
    name: 'Emerald',
    accentHex: '#10B981',
    previewGradient: 'linear-gradient(135deg, #10B981, rgba(16,185,129,0.45))',
  },
  {
    id: 'electric' as const,
    name: 'Electric',
    accentHex: '#22D3EE',
    previewGradient: 'linear-gradient(135deg, #22D3EE, rgba(34,211,238,0.45))',
  },
  {
    id: 'sunset' as const,
    name: 'Sunset',
    accentHex: '#FB923C',
    previewGradient: 'linear-gradient(135deg, #FB923C, rgba(239,68,68,0.55))',
  },
] as const;

export type ColorThemeId = (typeof COLOR_THEMES)[number]['id'];

interface ColorThemeContextValue {
  colorTheme: ColorThemeId;
  accentHex: string;
  setColorTheme: (id: ColorThemeId) => void;
}

const STORAGE_KEY = 'color-theme';
const DEFAULT: ColorThemeId = 's2k';

const ColorThemeContext = createContext<ColorThemeContextValue>({
  colorTheme: DEFAULT,
  accentHex: '#ff9d1c',
  setColorTheme: () => {},
});

export function ColorThemeProvider({ children }: { children: React.ReactNode }) {
  const [colorTheme, setColorThemeState] = useState<ColorThemeId>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY) as ColorThemeId | null;
      return COLOR_THEMES.some((t) => t.id === stored) ? stored! : DEFAULT;
    } catch {
      return DEFAULT;
    }
  });

  useEffect(() => {
    const el = document.documentElement;
    if (el.classList.contains('car-mode')) {
      el.classList.remove(...COLOR_THEMES.map((t) => `theme-${t.id}`));
      el.classList.add('theme-s2k');
      return;
    }
    el.classList.remove(...COLOR_THEMES.map((t) => `theme-${t.id}`));
    el.classList.add(`theme-${colorTheme}`);
  }, [colorTheme]);

  const setColorTheme = useCallback((id: ColorThemeId) => {
    if (!COLOR_THEMES.some((t) => t.id === id)) return;
    try { localStorage.setItem(STORAGE_KEY, id); } catch { /* best-effort */ }
    setColorThemeState(id);
  }, []);

  const accentHex =
    COLOR_THEMES.find((t) => t.id === colorTheme)?.accentHex ?? '#ff9d1c';

  const value = useMemo(
    () => ({ colorTheme, accentHex, setColorTheme }),
    [colorTheme, accentHex, setColorTheme],
  );

  return <ColorThemeContext.Provider value={value}>{children}</ColorThemeContext.Provider>;
}

export const useColorTheme = () => useContext(ColorThemeContext);
