/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export const THEME_STORAGE_KEY = "habitflow-theme";
export const PALETTE_STORAGE_KEY = "habitflow-palette";

export const PALETTES = [
  {
    id: "cobalt",
    name: "Obsidian Cobalt",
    swatch: "#3366E6",
    description: "Deep obsidian glass & crisp cobalt",
  },
  {
    id: "mono",
    name: "Monochrome Ink",
    swatch: "#18181B",
    description: "Pure B&W Swiss editorial focus",
  },
  {
    id: "amber",
    name: "Warm Sunlit",
    swatch: "#D97706",
    description: "Warm espresso, amber & emerald",
  },
  {
    id: "teal",
    name: "Teal & Coral",
    swatch: "#0D9488",
    description: "HabitFlow signature teal + coral",
  },
  {
    id: "forest",
    name: "Forest & Sage",
    swatch: "#166534",
    description: "Forest-obsidian & crisp sage",
  },
  {
    id: "berry",
    name: "Midnight Berry",
    swatch: "#7C3AED",
    description: "Expressive violet, mint & gold",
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
    return VALID_PALETTES.has(raw) ? raw : "cobalt";
  } catch {
    return "cobalt";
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
  palette: "cobalt",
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
    const normalized = VALID_PALETTES.has(nextPalette) ? nextPalette : "cobalt";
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
