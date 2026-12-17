import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faWandMagicSparkles } from "@fortawesome/free-solid-svg-icons";

export default function AiCoachFab({ className = "" }) {
  const handleOpenAi = () => {
    window.dispatchEvent(
      new CustomEvent("habitflow:open-command-palette", {
        detail: { mode: "ai" },
      })
    );
  };

  return (
    <button
      type="button"
      onClick={handleOpenAi}
      aria-label="Open AI Coach"
      title="Open HabitFlow AI Coach"
      className={`hf-btn-lively fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-30 min-h-[44px] min-w-[44px] px-3.5 lg:px-4 rounded-full flex items-center justify-center gap-2 text-xs font-semibold bg-accent hover:bg-accent-hover text-accent-ink shadow-lg cursor-pointer ${className}`}
    >
      <FontAwesomeIcon
        icon={faWandMagicSparkles}
        className="w-4 h-4 shrink-0"
        aria-hidden="true"
      />
      <span className="hidden sm:inline">AI Coach</span>
    </button>
  );
}
