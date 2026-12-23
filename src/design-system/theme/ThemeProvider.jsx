import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { DEFAULT_THEME, themeRegistry } from "../themes/themeRegistry.js";
import { readThemePreference, THEME_STORAGE_KEYS, writeThemePreference } from "./themeStorage.js";
import { DEFAULT_DENSITY, normalizeDensity, normalizeTheme } from "./themeValidation.js";

const ThemeContext = createContext(null);

export function ThemeProvider({ children, themeOverride, densityOverride }) {
  const [preference, setThemeState] = useState(() => normalizeTheme(readThemePreference(THEME_STORAGE_KEYS.theme) || DEFAULT_THEME));
  const theme=normalizeTheme(themeOverride||preference);
  const [densityPreference, setDensityState] = useState(() => normalizeDensity(readThemePreference(THEME_STORAGE_KEYS.density) || DEFAULT_DENSITY));
  // Densidade controlada (ex.: barra do Storybook) não vira preferência pessoal.
  const density=normalizeDensity(densityOverride||densityPreference);
  const setTheme = value => setThemeState(normalizeTheme(value));
  const setDensity = value => setDensityState(normalizeDensity(value));

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    const tokens = themeRegistry[theme].tokens;
    for (const [token,value] of Object.entries(tokens)) document.documentElement.style.setProperty(token,value);
    if(!themeOverride)writeThemePreference(THEME_STORAGE_KEYS.theme, theme);
    return () => { for (const token of Object.keys(tokens)) document.documentElement.style.removeProperty(token); };
  }, [theme,themeOverride]);
  useEffect(() => {
    document.documentElement.dataset.density = density;
    if(!densityOverride)writeThemePreference(THEME_STORAGE_KEYS.density, density);
  }, [density,densityOverride]);

  const value = useMemo(() => ({ theme, density, setTheme, setDensity }), [theme, density]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useTheme deve ser usado dentro do ThemeProvider.");
  return value;
}
