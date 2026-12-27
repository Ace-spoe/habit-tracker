import { Moon, Sun } from "lucide-react";
import { useTheme } from "../../context/ThemeContext";

export default function ThemeToggle({ className = "" }) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const label = isDark ? "Switch to light mode" : "Switch to dark mode";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      aria-pressed={isDark}
      title={label}
      className={`hf-control min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border border-line bg-surface text-ink-muted hover:text-ink hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer ${className}`}
    >
      {isDark ? (
        <Sun className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
      ) : (
        <Moon className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
      )}
    </button>
  );
}
