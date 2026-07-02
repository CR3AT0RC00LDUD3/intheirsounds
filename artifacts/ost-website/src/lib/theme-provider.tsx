import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { useGetSiteSettings } from "@workspace/api-client-react";

type Theme = "dark" | "light";

interface ThemeContextType {
  theme: Theme;
  setTheme: (t: Theme) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: "dark",
  setTheme: () => {},
  toggleTheme: () => {},
});

export const useTheme = () => useContext(ThemeContext);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { data: settings } = useGetSiteSettings();
  const [theme, setThemeState] = useState<Theme>(() => {
    const stored = localStorage.getItem("ost-theme") as Theme | null;
    return stored ?? "dark";
  });

  /* apply settings default on first load if no stored preference */
  useEffect(() => {
    if (settings && !localStorage.getItem("ost-theme")) {
      setThemeState(settings.darkModeDefault ? "dark" : "light");
    }
  }, [settings]);

  /* apply class to document */
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("dark", "light");
    root.classList.add(theme);
    localStorage.setItem("ost-theme", theme);
  }, [theme]);

  const setTheme = (t: Theme) => setThemeState(t);
  const toggleTheme = () => setThemeState(t => t === "dark" ? "light" : "dark");

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}
