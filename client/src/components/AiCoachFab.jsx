import { MessageSquare } from "lucide-react";

export default function AiCoachFab({ collapsed = false, compact = false, className = "" }) {
  const handleOpenAi = () => {
    window.dispatchEvent(
      new CustomEvent("habitflow:open-command-palette", {
        detail: { mode: "ai" },
      })
    );
  };

  if (compact) {
    return (
      <button
        type="button"
        onClick={handleOpenAi}
        aria-label="Open AI Coach"
        title="Open HabitFlow AI Coach"
        className={`hf-control min-w-[36px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-surface-muted cursor-pointer ${className}`}
      >
        <MessageSquare className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleOpenAi}
      aria-label={collapsed ? "Open AI Coach" : undefined}
      title="Open HabitFlow AI Coach (Ctrl+K)"
      className={`hf-control w-full min-h-[36px] px-2.5 rounded-lg text-xs font-medium flex items-center gap-2 border border-line bg-surface hover:bg-surface-elevated text-ink cursor-pointer ${
        collapsed ? "justify-center" : "justify-between"
      } ${className}`}
    >
      <span className="flex items-center gap-2 min-w-0">
        <MessageSquare className="w-4 h-4 shrink-0 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
        {!collapsed && (
          <span className="truncate">
            <span className="sr-only">Open</span>{" "}
            <span>AI Coach</span>
          </span>
        )}
      </span>
      {!collapsed && (
        <kbd
          aria-hidden="true"
          className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium text-ink-muted bg-surface-muted border border-line tabular-nums"
        >
          Ctrl+K
        </kbd>
      )}
    </button>
  );
}
