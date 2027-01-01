/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export const THEME_STORAGE_KEY = "habitflow-theme";
export const PALETTE_STORAGE_KEY = "habitflow-palette";
export const DEFAULT_PALETTE = "cobalt";

export const PALETTES = [
  {
    id: "cobalt",
    name: "Cobalt Slate",
    swatch: "#2563eb",
    description: "Neutral slate & crisp cobalt accent",
  },
  {
    id: "mono",
    name: "Monochrome Ink",
    swatch: "#18181b",
    description: "Pure editorial black & white focus",
  },
  {
    id: "amber",
    name: "Warm Amber",
    swatch: "#b45309",
    description: "Warm paper, espresso & amber",
  },
  {
    id: "teal",
    name: "Teal Paper",
    swatch: "#0f766e",
    description: "HabitFlow signature calm teal ledger",
  },
  {
    id: "forest",
    name: "Forest & Sage",
    swatch: "#166534",
    description: "Quiet botanical green & graphite",
  },
  {
    id: "berry",
    name: "Quiet Berry",
    swatch: "#6d28d9",
    description: "Neutral paper & muted violet ink",
  },
];

const VALID_THEMES = new Set(["system", "light", "dark"]);
const VALID_PALETTES = new Set(PALETTES.map((p) => p.id));

function getStoredTheme() {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    return VALID_THEMES.has(raw) ? raw : "system";
  } catch {
    return "system";
  }
}

function getStoredPalette() {
  try {
    const raw = window.localStorage.getItem(PALETTE_STORAGE_KEY);
    return VALID_PALETTES.has(raw) ? raw : DEFAULT_PALETTE;
  } catch {
    return DEFAULT_PALETTE;
  }
}

function getSystemPrefersDark() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return Boolean(window.matchMedia("(prefers-color-scheme: dark)").matches);
}

const ThemeContext = createContext({
  theme: "system",
  resolvedTheme: "light",
  palette: DEFAULT_PALETTE,
  setTheme: () => {},
  setPalette: () => {},
  toggleTheme: () => {},
});

export function ThemeProvider({ children, defaultTheme, defaultPalette }) {
  const [theme, setThemeState] = useState(() => {
    if (defaultTheme && VALID_THEMES.has(defaultTheme)) return defaultTheme;
    return getStoredTheme();
  });

  const [palette, setPaletteState] = useState(() => {
    if (defaultPalette && VALID_PALETTES.has(defaultPalette)) return defaultPalette;
    return getStoredPalette();
  });

  const [systemDark, setSystemDark] = useState(() => getSystemPrefersDark());

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = (event) => {
      setSystemDark(Boolean(event.matches));
    };

    if (typeof mql.addEventListener === "function") {
      mql.addEventListener("change", handleChange);
      return () => mql.removeEventListener("change", handleChange);
    }
    if (typeof mql.addListener === "function") {
      mql.addListener(handleChange);
      return () => mql.removeListener(handleChange);
    }
  }, []);

  const resolvedTheme = theme === "system" ? (systemDark ? "dark" : "light") : theme;

  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    root.classList.toggle("dark", resolvedTheme === "dark");
    root.style.colorScheme = resolvedTheme;
  }, [resolvedTheme]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.setAttribute("data-palette", palette);
  }, [palette]);

  const setTheme = useCallback((nextTheme) => {
    const normalized = VALID_THEMES.has(nextTheme) ? nextTheme : "system";
    setThemeState(normalized);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, normalized);
    } catch {
      // Ignore storage quota / private mode errors
    }
  }, []);

  const setPalette = useCallback((nextPalette) => {
    const normalized = VALID_PALETTES.has(nextPalette) ? nextPalette : DEFAULT_PALETTE;
    setPaletteState(normalized);
    try {
      window.localStorage.setItem(PALETTE_STORAGE_KEY, normalized);
    } catch {
      // Ignore storage quota / private mode errors
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  }, [resolvedTheme, setTheme]);

  const value = useMemo(
    () => ({
      theme,
      resolvedTheme,
      palette,
      setTheme,
      setPalette,
      toggleTheme,
    }),
    [theme, resolvedTheme, palette, setTheme, setPalette, toggleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
