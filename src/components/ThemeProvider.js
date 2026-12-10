"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";

const ThemeContext = createContext(null);

export const APP_THEMES = [
  { id: "light", label: "Light", description: "Clean white", swatches: ["#f8fafc", "#2563eb"] },
  { id: "dark", label: "Dark", description: "Midnight", swatches: ["#0b1220", "#64748b"] },
  { id: "ocean", label: "Ocean", description: "Deep blue", swatches: ["#071a2d", "#06b6d4"] },
  { id: "violet", label: "Violet", description: "Purple neon", swatches: ["#171126", "#a78bfa"] },
  { id: "hacker", label: "Hacker", description: "Matrix green", swatches: ["#050b08", "#22c55e"] },
];

export default function ThemeProvider({ children }) {
  const [theme, setTheme] = useState("light");

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem("gifthub-theme");
      if (APP_THEMES.some((item) => item.id === stored)) setTheme(stored);
    } catch {
      // Local storage may be unavailable in private browsing contexts.
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem("gifthub-theme", theme);
    } catch {
      // Theme remains active for the current page session.
    }
  }, [theme]);

  const value = useMemo(() => ({ theme, setTheme, themes: APP_THEMES }), [theme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used inside ThemeProvider");
  return context;
}
