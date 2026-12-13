import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Command } from "cmdk";
import * as Dialog from "@radix-ui/react-dialog";
import { toast } from "sonner";
import { useAuth } from "../context/AuthContext";
import { useCheckInHabit, useCreateHabit, useHabits } from "../hooks/useHabits";
import { useAiCommand, useAiStatus } from "../hooks/useAi";
import { getTodayDateKey } from "../lib/dateKey";
import { canSkipHabit } from "../features/habits/scheduleUtils";
import AiConfirmationCard from "../features/ai/AiConfirmationCard";

export default function CommandPalette({ open: controlledOpen, onOpenChange, onCreateHabit }) {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = typeof controlledOpen === "boolean";
  const open = isControlled ? controlledOpen : internalOpen;

  const setOpen = (next) => {
    const resolved = typeof next === "function" ? next(open) : next;
    if (!isControlled) {
      setInternalOpen(resolved);
    }
    onOpenChange?.(resolved);
  };

  const [search, setSearch] = useState("");
  const [mode, setMode] = useState("command"); // "command" | "create"
  const [newHabitName, setNewHabitName] = useState("");
  const [newHabitScheduleType, setNewHabitScheduleType] = useState("daily");
  const [aiResult, setAiResult] = useState(null);

  const { data: habitsResponse } = useHabits({}, { enabled: Boolean(user) });
  const { data: aiStatus } = useAiStatus({ enabled: Boolean(user) });
  const checkInHabit = useCheckInHabit();
  const createHabit = useCreateHabit();
  const aiCommand = useAiCommand();

  const habits = Array.isArray(habitsResponse?.data) ? habitsResponse.data : [];
  const todayDateKey = getTodayDateKey(user?.timezone || "UTC");
  const aiEnabled = Boolean(aiStatus?.enabled);

  useEffect(() => {
    if (!user) return undefined;

    function handleKeyDown(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((prev) => !prev);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  function resetState() {
    setSearch("");
    setMode("command");
    setNewHabitName("");
    setNewHabitScheduleType("daily");
    setAiResult(null);
  }

  function handleOpenChange(nextOpen) {
    setOpen(nextOpen);
    if (!nextOpen) {
      resetState();
    }
  }

  function handleNavigate(path) {
    navigate(path);
    handleOpenChange(false);
  }

  async function handleMarkHabit(habit, status) {
    try {
      await checkInHabit.mutateAsync({
        habitId: habit._id,
        dateKey: todayDateKey,
        completed: true,
        status,
      });
      toast.success(
        status === "skipped"
          ? `Skipped "${habit.name}" for today`
          : `Marked "${habit.name}" done`
      );
      handleOpenChange(false);
    } catch {
      // Handled by useCheckInHabit toast
    }
  }

  async function handleAskAi(promptText) {
    const trimmed = (promptText ?? search).trim();
    if (!trimmed) return;
    setAiResult(null);
    try {
      const result = await aiCommand.mutateAsync({ prompt: trimmed });
      setAiResult(result);
    } catch (error) {
      setAiResult({
        type: "fallback",
        message: error?.message || "AI command is unavailable right now.",
      });
    }
  }

  async function handleCreateSubmit(event) {
    event.preventDefault();
    const trimmed = newHabitName.trim();
    if (trimmed.length < 2) return;

    const schedule =
      newHabitScheduleType === "weekdays"
        ? { type: "weekdays", days: [1, 2, 3, 4, 5] }
        : newHabitScheduleType === "timesPerWeek"
          ? { type: "timesPerWeek", target: 3 }
          : { type: "daily" };

    try {
      await createHabit.mutateAsync({ name: trimmed, schedule });
      toast.success(`Created habit "${trimmed}"`);
      handleOpenChange(false);
    } catch {
      // Handled by useCreateHabit toast
    }
  }

  if (!user) {
    return null;
  }

  return (
    <Command.Dialog
      open={open}
      onOpenChange={handleOpenChange}
      label="Command palette"
      overlayClassName="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs"
      contentClassName="fixed left-1/2 top-[15%] z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-2xl border border-line bg-surface text-ink shadow-xl"
    >
      <Dialog.Title className="sr-only">Command palette</Dialog.Title>
      <Dialog.Description className="sr-only">
        Navigate pages, create habits, mark today&apos;s habits done or skipped, or run an AI command.
      </Dialog.Description>

      {mode === "create" ? (
        <form onSubmit={handleCreateSubmit} className="space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink">Create habit</h2>
            <button
              type="button"
              onClick={() => setMode("command")}
              className="inline-flex min-h-[36px] items-center rounded-lg border border-line px-3 text-xs font-medium text-ink-muted hover:bg-surface-muted"
            >
              Back
            </button>
          </div>

          <div>
            <label htmlFor="cmd-new-habit-name" className="block text-xs font-medium text-ink-muted">
              Habit name
            </label>
            <input
              id="cmd-new-habit-name"
              type="text"
              autoFocus
              required
              minLength={2}
              maxLength={100}
              value={newHabitName}
              onChange={(e) => setNewHabitName(e.target.value)}
              placeholder="e.g., Read 10 pages"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-line bg-surface-muted px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-focus-ring"
            />
          </div>

          <div>
            <label htmlFor="cmd-new-habit-schedule" className="block text-xs font-medium text-ink-muted">
              Schedule
            </label>
            <select
              id="cmd-new-habit-schedule"
              value={newHabitScheduleType}
              onChange={(e) => setNewHabitScheduleType(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-line bg-surface-muted px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-focus-ring"
            >
              <option value="daily">Daily</option>
              <option value="weekdays">Weekdays (Mon–Fri)</option>
              <option value="timesPerWeek">3x per week</option>
            </select>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => handleOpenChange(false)}
              className="inline-flex min-h-[44px] items-center rounded-xl border border-line-strong px-4 py-2 text-sm font-medium text-ink hover:bg-surface-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createHabit.isPending || newHabitName.trim().length < 2}
              className="inline-flex min-h-[44px] items-center rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-50"
            >
              {createHabit.isPending ? "Creating…" : "Create habit"}
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="border-b border-line px-4 py-2">
            <Command.Input
              value={search}
              onValueChange={(val) => {
                setSearch(val);
                if (aiResult) setAiResult(null);
              }}
              placeholder={
                aiEnabled
                  ? "Type a command, habit name, or ask AI…"
                  : "Type a command or search habits…"
              }
              aria-label="Command palette search"
              className="h-11 w-full bg-transparent text-sm text-ink placeholder:text-ink-subtle focus:outline-none"
            />
          </div>

          <Command.List className="max-h-80 overflow-y-auto p-2">
            <Command.Empty className="px-3 py-6 text-center text-sm text-ink-muted">
              No matching commands.
            </Command.Empty>

            <Command.Group
              heading="Navigate"
              className="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-ink-muted"
            >
              <Command.Item
                value="Go to Dashboard"
                onSelect={() => handleNavigate("/dashboard")}
                className="mt-1 flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-ink data-[selected=true]:bg-accent-soft data-[selected=true]:text-accent-text"
              >
                <span>Go to Dashboard</span>
                <span className="text-xs text-ink-subtle">/dashboard</span>
              </Command.Item>
              <Command.Item
                value="Go to Overview"
                onSelect={() => handleNavigate("/overview")}
                className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-ink data-[selected=true]:bg-accent-soft data-[selected=true]:text-accent-text"
              >
                <span>Go to Overview</span>
                <span className="text-xs text-ink-subtle">/overview</span>
              </Command.Item>
              <Command.Item
                value="Go to Profile"
                onSelect={() => handleNavigate("/profile")}
                className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-ink data-[selected=true]:bg-accent-soft data-[selected=true]:text-accent-text"
              >
                <span>Go to Profile</span>
                <span className="text-xs text-ink-subtle">/profile</span>
              </Command.Item>
            </Command.Group>

            <Command.Group
              heading="Actions"
              className="mt-2 px-2 py-1 text-xs font-semibold uppercase tracking-wide text-ink-muted"
            >
              <Command.Item
                value="Create habit"
                onSelect={() => {
                  if (typeof onCreateHabit === "function") {
                    handleOpenChange(false);
                    onCreateHabit();
                  } else {
                    setMode("create");
                  }
                }}
                className="mt-1 flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-ink data-[selected=true]:bg-accent-soft data-[selected=true]:text-accent-text"
              >
                <span>Create new habit</span>
                <span className="text-xs text-ink-subtle">New</span>
              </Command.Item>
            </Command.Group>

            {habits.length > 0 && (
              <Command.Group
                heading="Today's habits"
                className="mt-2 px-2 py-1 text-xs font-semibold uppercase tracking-wide text-ink-muted"
              >
                {habits.map((habit) => {
                  const skippable = canSkipHabit(habit);
                  return (
                    <div key={habit._id}>
                      {!habit.doneToday && (
                        <Command.Item
                          value={`Mark done ${habit.name}`}
                          keywords={["complete", "done", "check", habit.name]}
                          onSelect={() => handleMarkHabit(habit, "done")}
                          className="mt-1 flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-ink data-[selected=true]:bg-accent-soft data-[selected=true]:text-accent-text"
                        >
                          <span>Mark done: {habit.name}</span>
                          <span className="text-xs text-ink-subtle">Done</span>
                        </Command.Item>
                      )}
                      {skippable && !habit.skippedToday && (
                        <Command.Item
                          value={`Skip today ${habit.name}`}
                          keywords={["skip", habit.name]}
                          onSelect={() => handleMarkHabit(habit, "skipped")}
                          className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-ink data-[selected=true]:bg-accent-soft data-[selected=true]:text-accent-text"
                        >
                          <span>Skip today: {habit.name}</span>
                          <span className="text-xs text-ink-subtle">Skip</span>
                        </Command.Item>
                      )}
                    </div>
                  );
                })}
              </Command.Group>
            )}

            {aiEnabled && search.trim().length > 0 && (
              <Command.Group
                heading="Assistant"
                forceMount
                className="mt-2 px-2 py-1 text-xs font-semibold uppercase tracking-wide text-ink-muted"
              >
                <Command.Item
                  value={`Ask AI ${search}`}
                  forceMount
                  onSelect={() => handleAskAi(search)}
                  className="mt-1 flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-accent-text data-[selected=true]:bg-accent-soft"
                >
                  <span>Ask AI: &ldquo;{search.trim()}&rdquo;</span>
                  <span className="text-xs text-ink-subtle">
                    {aiCommand.isPending ? "Thinking…" : "Enter"}
                  </span>
                </Command.Item>
              </Command.Group>
            )}
          </Command.List>

          {aiEnabled && aiResult && (
            <div className="border-t border-line p-3">
              {aiResult.type === "proposal" && (
                <AiConfirmationCard
                  proposal={aiResult}
                  onConfirmed={() => handleOpenChange(false)}
                  onCancel={() => setAiResult(null)}
                />
              )}

              {aiResult.type === "clarification" && (
                <div className="space-y-2 rounded-xl border border-line bg-surface-elevated p-3">
                  <p className="text-sm font-medium text-ink">{aiResult.message}</p>
                  {Array.isArray(aiResult.candidates) && aiResult.candidates.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {aiResult.candidates.map((candidate) => (
                        <button
                          key={candidate._id}
                          type="button"
                          onClick={() => handleAskAi(`${search.trim()} (${candidate.name})`)}
                          className="inline-flex min-h-[44px] items-center rounded-xl border border-line-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted"
                        >
                          {candidate.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {(aiResult.type === "answer" || aiResult.type === "fallback") && (
                <div className="rounded-xl border border-line bg-surface-elevated p-3">
                  <p className="text-sm text-ink">
                    {aiResult.summary || aiResult.message}
                  </p>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </Command.Dialog>
  );
}
