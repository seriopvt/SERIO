"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

type Theme = "light" | "dark";

interface ThemeContextValue {
  theme: Theme;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "light",
  toggleTheme: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Keep server/client initial render consistent to avoid hydration mismatches.
  const [theme, setTheme] = useState<Theme>("light");

  function applyTheme(t: Theme) {
    const root = document.documentElement;
    if (t === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  // After mount, sync from localStorage (client-only).
  useEffect(() => {
    try {
      const stored = localStorage.getItem("serio-theme") as Theme | null;
      const next: Theme = stored === "dark" ? "dark" : "light";
      if (next !== theme) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setTheme(next);
      }
    } catch {
      // ignore
    }
  }, [theme]);

  function toggleTheme() {
    const next: Theme = theme === "light" ? "dark" : "light";
    setTheme(next);
    applyTheme(next);
    localStorage.setItem("serio-theme", next);
  }

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
