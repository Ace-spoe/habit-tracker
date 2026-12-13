import { useId, useState } from "react";

const STARTER_TEMPLATES = [
  {
    id: "water",
    name: "Drink Water",
    schedule: { type: "daily" },
    defaultMinVersion: "Drink 1 glass of water",
    description: "Start hydrated every morning",
  },
  {
    id: "walk",
    name: "Walk",
    schedule: { type: "daily" },
    defaultMinVersion: "2-minute walk outside",
    description: "Build momentum with daily movement",
  },
  {
    id: "read",
    name: "Read",
    schedule: { type: "daily" },
    defaultMinVersion: "Read 1 page",
    description: "Learn a little every day",
  },
];

export default function OnboardingFlow({
  onCreateHabit,
  onOpenCustomDialog,
  isSubmitting = false,
  error = "",
}) {
  const [selectedId, setSelectedId] = useState(STARTER_TEMPLATES[0].id);
  const [minVersion, setMinVersion] = useState(STARTER_TEMPLATES[0].defaultMinVersion);
  const [localError, setLocalError] = useState("");
  const minInputId = useId();
  const minErrorId = useId();

  const selectedTemplate =
    STARTER_TEMPLATES.find((t) => t.id === selectedId) || STARTER_TEMPLATES[0];

  function handleSelectTemplate(template) {
    setSelectedId(template.id);
    setMinVersion(template.defaultMinVersion);
    setLocalError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmedMin = minVersion.trim();
    if (trimmedMin.length > 120) {
      setLocalError("Minimum version must be 120 characters or less");
      return;
    }
    setLocalError("");
    await onCreateHabit({
      name: selectedTemplate.name,
      schedule: selectedTemplate.schedule,
      minVersion: trimmedMin || undefined,
    });
  }

  const displayError = localError || error;

  return (
    <section
      aria-labelledby="onboarding-heading"
      className="bg-surface rounded-3xl p-6 sm:p-10 border border-line shadow-xl shadow-teal-900/5 max-w-2xl mx-auto my-6 space-y-6"
    >
      <div className="space-y-1.5 text-center sm:text-left">
        <span className="inline-block px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider text-accent-text bg-accent-soft border border-accent-line">
          Quick Start
        </span>
        <h2
          id="onboarding-heading"
          className="text-xl sm:text-2xl font-extrabold text-ink"
        >
          Start your first habit in under 60 seconds
        </h2>
        <p className="text-xs sm:text-sm text-ink-subtle">
          Pick a starter habit below and set a tiny 2-minute minimum version so busy days still count.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" role="group" aria-label="Starter habit templates">
        {STARTER_TEMPLATES.map((template) => {
          const isSelected = template.id === selectedId;
          return (
            <button
              key={template.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => handleSelectTemplate(template)}
              className={`min-h-[44px] p-4 rounded-2xl border text-left transition-colors cursor-pointer ${
                isSelected
                  ? "bg-accent-soft border-accent-line ring-2 ring-accent/30"
                  : "bg-surface-muted/60 border-line hover:bg-surface-muted"
              }`}
            >
              <p className="text-sm font-extrabold text-ink">{template.name}</p>
              <p className="text-xs text-ink-subtle mt-1">{template.description}</p>
            </button>
          );
        })}
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label
            htmlFor={minInputId}
            className="block text-xs font-semibold text-ink-muted mb-1.5"
          >
            Minimum version (2-minute fallback, optional)
          </label>
          <input
            id={minInputId}
            type="text"
            maxLength={120}
            value={minVersion}
            aria-invalid={Boolean(displayError)}
            aria-describedby={displayError ? minErrorId : undefined}
            onChange={(e) => {
              setMinVersion(e.target.value);
              if (localError) setLocalError("");
            }}
            placeholder="e.g. 2-minute version on low-energy days"
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-line text-sm text-ink placeholder:text-ink-subtle bg-surface-muted/60 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent"
          />
          {displayError && (
            <p id={minErrorId} role="alert" className="mt-1.5 text-xs font-medium text-danger">
              {displayError}
            </p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3">
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full sm:w-auto min-h-[44px] px-6 py-3 bg-accent hover:bg-accent-hover disabled:opacity-60 text-accent-ink font-extrabold text-xs rounded-xl transition-colors shadow-md shadow-teal-500/20 cursor-pointer"
          >
            {isSubmitting ? "Creating..." : "Start This Habit"}
          </button>

          <button
            type="button"
            onClick={onOpenCustomDialog}
            className="w-full sm:w-auto min-h-[44px] px-5 py-3 bg-surface-muted hover:bg-surface-muted/80 text-ink font-bold text-xs rounded-xl transition-colors cursor-pointer"
          >
            Or create a custom habit
          </button>
        </div>
      </form>
    </section>
  );
}
