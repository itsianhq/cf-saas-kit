import { createContext, use, useEffect, useState } from "react"
import { ScriptOnce } from "@tanstack/react-router"

export type Theme = "light" | "dark" | "system"

const KEY = "theme"

// Runs before first paint, so a dark page never flashes white.
const script = `try{var t=localStorage.getItem("${KEY}")}catch(e){}
document.documentElement.classList.toggle("dark",t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches))`

const ThemeContext = createContext<{
  theme: Theme
  setTheme: (theme: Theme) => void
}>({ theme: "system", setTheme: () => {} })

export const useTheme = () => use(ThemeContext)

function readTheme(): Theme {
  try {
    const stored = localStorage.getItem(KEY)
    if (stored === "light" || stored === "dark") return stored
  } catch {
    // Storage can be blocked. The system setting still works.
  }
  return "system"
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("system")

  useEffect(() => setThemeState(readTheme()), [])

  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)")
    const apply = () => {
      const current = readTheme()
      document.documentElement.classList.toggle(
        "dark",
        current === "dark" || (current === "system" && media.matches)
      )
    }
    apply()
    media.addEventListener("change", apply)
    return () => media.removeEventListener("change", apply)
  }, [theme])

  const setTheme = (next: Theme) => {
    try {
      if (next === "system") localStorage.removeItem(KEY)
      else localStorage.setItem(KEY, next)
    } catch {
      // Nothing to persist to.
    }
    setThemeState(next)
  }

  return (
    <ThemeContext value={{ theme, setTheme }}>
      <ScriptOnce>{script}</ScriptOnce>
      {children}
    </ThemeContext>
  )
}
