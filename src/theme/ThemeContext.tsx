import React, {createContext, useCallback, useContext, useMemo, useState} from 'react';

import {settingsStorage} from '../api/storage';
import type {LayerKey} from '../config/layers';
import {type Palette, PALETTES, THEME_ACCENT, type ThemeName} from './palettes';

const STORAGE_KEY = 'theme';

export type Theme = {
  name: ThemeName;
  colors: Palette;
  accent: Record<LayerKey, string>;
  toggle: () => void;
};

const themeFor = (name: ThemeName, toggle: () => void): Theme => ({
  name,
  colors: PALETTES[name],
  accent: THEME_ACCENT[name],
  toggle,
});

// Day without a provider, so a component can be tested on its own.
const ThemeContext = createContext<Theme>(themeFor('day', () => {}));

export function ThemeProvider({children}: {children: React.ReactNode}) {
  // Read synchronously, so a night user never sees a flash of the day map.
  const [name, setName] = useState<ThemeName>(() =>
    settingsStorage.getString(STORAGE_KEY) === 'neon' ? 'neon' : 'day',
  );
  const toggle = useCallback(() => {
    const next = name === 'neon' ? 'day' : 'neon';
    settingsStorage.set(STORAGE_KEY, next);
    setName(next);
  }, [name]);
  const theme = useMemo(() => themeFor(name, toggle), [name, toggle]);
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);

/** A stylesheet per theme, built once; the hook returns the current one. */
export function themed<T>(make: (colors: Palette) => T): () => T {
  const sheets: Record<ThemeName, T> = {day: make(PALETTES.day), neon: make(PALETTES.neon)};
  return function useStyles() {
    return sheets[useTheme().name];
  };
}
