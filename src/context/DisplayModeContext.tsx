import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type DisplayModePreference = 'auto' | 'car' | 'phone';

interface DisplayModeContextValue {
  modePreference: DisplayModePreference;
  setModePreference: (pref: DisplayModePreference) => void;
  isCarMode: boolean;
  isDesktop: boolean;
  isEmbedded: boolean;
}

const STORAGE_KEY = 'mototrack-display-mode';

const DisplayModeContext = createContext<DisplayModeContextValue>({
  modePreference: 'auto',
  setModePreference: () => {},
  isCarMode: false,
  isDesktop: false,
  isEmbedded: false,
});

function checkEmbedded(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function checkModeQueryParam(): DisplayModePreference | null {
  try {
    const searchParams = new URLSearchParams(window.location.search);
    const searchMode = searchParams.get('mode');
    if (searchMode === 'car' || searchMode === 'phone') return searchMode;
    const hash = window.location.hash;
    const qIdx = hash.indexOf('?');
    if (qIdx >= 0) {
      const hashParams = new URLSearchParams(hash.slice(qIdx + 1));
      const hashMode = hashParams.get('mode');
      if (hashMode === 'car' || hashMode === 'phone') return hashMode;
    }
  } catch {
    // noop
  }
  return null;
}

export function DisplayModeProvider({ children }: { children: React.ReactNode }) {
  const [modePreference, setModePreferenceState] = useState<DisplayModePreference>(() => {
    const fromQuery = checkModeQueryParam();
    if (fromQuery) return fromQuery;
    try {
      const stored = localStorage.getItem(STORAGE_KEY) as DisplayModePreference | null;
      if (stored === 'auto' || stored === 'car' || stored === 'phone') return stored;
    } catch {
      // noop
    }
    return 'auto';
  });

  const [vp, setVp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  const [isEmbedded] = useState(() => checkEmbedded());

  useEffect(() => {
    const onResize = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const isCarViewport = vp.w >= 640 && vp.h <= 540;
  const isCarMode =
    modePreference === 'car' || (modePreference === 'auto' && (isEmbedded || isCarViewport));
  const isDesktop = !isCarMode && vp.w >= 768;

  useEffect(() => {
    const el = document.documentElement;
    el.classList.toggle('car-mode', isCarMode);
    if (isCarMode) {
      el.classList.add('dark');
      el.classList.add('theme-s2k');
    }
  }, [isCarMode]);

  const setModePreference = useCallback((pref: DisplayModePreference) => {
    try {
      localStorage.setItem(STORAGE_KEY, pref);
    } catch {
      // noop
    }
    setModePreferenceState(pref);
  }, []);

  const value = useMemo(
    () => ({ modePreference, setModePreference, isCarMode, isDesktop, isEmbedded }),
    [modePreference, setModePreference, isCarMode, isDesktop, isEmbedded],
  );

  return (
    <DisplayModeContext.Provider value={value}>{children}</DisplayModeContext.Provider>
  );
}

export const useDisplayMode = () => useContext(DisplayModeContext);
