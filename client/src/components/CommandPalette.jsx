import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Command } from "cmdk";
import * as Dialog from "@radix-ui/react-dialog";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  BarChart3,
  CalendarDays,
  Check,
  CheckCircle2,
  ListChecks,
  MessageSquare,
  Plus,
  Search,
  Settings,
  SkipForward,
  User,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useCheckInHabit, useCreateHabit, useHabits } from "../hooks/useHabits";
import { useAiCommand, useAiStatus } from "../hooks/useAi";
import { getTodayDateKey } from "../lib/dateKey";
import { canSkipHabit } from "../features/habits/scheduleUtils";
import AiConfirmationCard from "../features/ai/AiConfirmationCard";
import { HF_EASE } from "./ui/MotionPrimitives";

const STARTER_PROMPTS = [
  "How was my week?",
  "Log a habit for today",
  "Suggest a smaller version",
];

const MAX_USER_TURNS = 3;
const MAX_HISTORY_MESSAGES = 4;
const THREAD_LIMIT_NOTICE =
  "Thread limit reached (1 question + 2 follow-ups) to keep coaching focused and protect your daily AI quota.";

const GROUP_CLASS =
  "mt-2 first:mt-0 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-ink-subtle";

const ITEM_CLASS =
  "flex min-h-[40px] cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-sm font-medium text-ink normal-case data-[selected=true]:bg-accent-soft data-[selected=true]:text-accent-text";

function buildAiHistory(messages) {
  return messages
    .filter((m) => typeof m.text === "string" && m.text.trim().length > 0)
    .map((m) => ({ role: m.role, text: m.text }))
    .slice(-MAX_HISTORY_MESSAGES);
}

function createModelMessage(id, result) {
  if (result?.type === "proposal") {
    return {
      id,
      role: "model",
      text:
        result.summary ||
        result.message ||
        (result.args?.habitName
          ? `Proposed action for "${result.args.habitName}"`
          : "Proposed an action for your confirmation."),
      proposal: result,
      ...(result.stats ? { stats: result.stats } : {}),
    };
  }

  if (result?.type === "clarification") {
    return {
      id,
      role: "model",
      text: result.message || "Could you clarify which habit you meant?",
      clarification: result,
      ...(result.stats ? { stats: result.stats } : {}),
    };
  }

  return {
    id,
    role: "model",
    text: result?.summary || result?.message || "Done.",
    ...(result?.stats ? { stats: result.stats } : {}),
  };
}

export default function CommandPalette({ open: controlledOpen, onOpenChange, onCreateHabit }) {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = typeof controlledOpen === "boolean";
  const open = isControlled ? controlledOpen : internalOpen;

  const setOpen = useCallback(
    (next) => {
      const resolved = typeof next === "function" ? next(open) : next;
      if (!isControlled) {
        setInternalOpen(resolved);
      }
      onOpenChange?.(resolved);
    },
    [isControlled, open, onOpenChange]
  );

  const [search, setSearch] = useState("");
  const [aiPrompt, setAiPrompt] = useState("");
  const [mode, setMode] = useState("command"); // "command" | "ai" | "create"
  const [newHabitName, setNewHabitName] = useState("");
  const [newHabitScheduleType, setNewHabitScheduleType] = useState("daily");
  const [messages, setMessages] = useState([]);
  const messageIdRef = useRef(0);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  const { data: habitsResponse } = useHabits({}, { enabled: Boolean(user) });
  const { data: aiStatus } = useAiStatus({ enabled: Boolean(user) });
  const checkInHabit = useCheckInHabit();
  const createHabit = useCreateHabit();
  const aiCommand = useAiCommand();

  const habits = Array.isArray(habitsResponse?.data) ? habitsResponse.data : [];
  const todayDateKey = getTodayDateKey(user?.timezone || "UTC");
  const aiEnabled = Boolean(aiStatus?.enabled);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!user) return undefined;

    function handleKeyDown(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((prev) => !prev);
      }
    }

    function handleOpenEvent(event) {
      const requestedMode =
        event.detail?.mode === "ai"
          ? "ai"
          : event.detail?.mode === "create"
            ? "create"
            : "command";
      setMode(requestedMode);
      setMessages([]);
      setOpen(true);
    }

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("habitflow:open-command-palette", handleOpenEvent);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("habitflow:open-command-palette", handleOpenEvent);
    };
  }, [user, setOpen]);

  function nextMessageId() {
    messageIdRef.current += 1;
    return `ai-msg-${messageIdRef.current}`;
  }

  function resetState() {
    setSearch("");
    setAiPrompt("");
    setMode("command");
    setNewHabitName("");
    setNewHabitScheduleType("daily");
    setMessages([]);
  }

  function handleResetConversation() {
    setMessages([]);
    setAiPrompt("");
  }

  function handleDismissProposal(messageId) {
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, proposal: null } : m))
    );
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

  const userTurnCount = messages.filter((m) => m.role === "user").length;
  const isThreadLimitReached = userTurnCount >= MAX_USER_TURNS && !aiCommand.isPending;
  const isAiInputDisabled = aiCommand.isPending || userTurnCount >= MAX_USER_TURNS;

  async function handleAskAi(promptText) {
    if (!aiEnabled || !isOnline || aiCommand.isPending) return;
    if (userTurnCount >= MAX_USER_TURNS) return;

    const raw = promptText ?? (mode === "ai" ? aiPrompt : search);
    const trimmed = raw.trim();
    if (!trimmed) return;

    const history = buildAiHistory(messages);
    const userMessage = {
      id: nextMessageId(),
      role: "user",
      text: trimmed,
    };

    if (mode !== "ai") {
      setMode("ai");
      setSearch("");
    }
    setAiPrompt("");
    setMessages((prev) => [...prev, userMessage]);

    try {
      const result = await aiCommand.mutateAsync({ prompt: trimmed, history });
      const modelMessage = createModelMessage(nextMessageId(), result);
      setMessages((prev) => [...prev, modelMessage]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          id: nextMessageId(),
          role: "model",
          text: error?.message || "AI command is unavailable right now.",
        },
      ]);
    }
  }

  function handleAiFormSubmit(event) {
    event.preventDefault();
    handleAskAi(aiPrompt);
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
      contentClassName="fixed left-1/2 top-4 sm:top-[10%] z-50 w-[calc(100%-1.5rem)] sm:w-[calc(100%-2rem)] max-w-xl max-h-[85dvh] flex flex-col -translate-x-1/2 overflow-hidden rounded-2xl bg-surface border border-line text-ink"
    >
      <Dialog.Title className="sr-only">Command palette</Dialog.Title>
      <Dialog.Description className="sr-only">
        Navigate pages, create habits, mark today&apos;s habits done or skipped, or run an AI command.
      </Dialog.Description>

      {mode === "create" ? (
        <form onSubmit={handleCreateSubmit} className="space-y-4 overflow-y-auto p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink">Create habit</h2>
            <button
              type="button"
              onClick={() => setMode("command")}
              className="hf-control inline-flex min-h-[36px] items-center rounded-lg border border-line px-3 text-xs font-medium text-ink-muted hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer"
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
              placeholder="Read 10 pages"
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-line bg-surface-elevated px-3 py-2 text-sm text-ink focus:bg-surface focus:outline-none focus:ring-2 focus:ring-focus-ring"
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
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-line bg-surface-elevated px-3 py-2 text-sm text-ink focus:bg-surface focus:outline-none focus:ring-2 focus:ring-focus-ring"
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
              className="hf-control inline-flex min-h-[44px] items-center rounded-lg border border-line-strong px-4 py-2 text-sm font-medium text-ink hover:bg-surface-muted cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createHabit.isPending || newHabitName.trim().length < 2}
              className="hf-control inline-flex min-h-[44px] items-center rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-ink hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
            >
              {createHabit.isPending ? "Creating…" : "Create habit"}
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="flex items-center gap-1.5 border-b border-line px-3 py-2">
            {[
              { id: "command", label: "Commands" },
              ...(aiEnabled ? [{ id: "ai", label: "Ask AI" }] : []),
            ].map((tab) => {
              const selected = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setMode(tab.id)}
                  className={`relative inline-flex min-h-[36px] items-center rounded-lg px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer ${
                    selected ? "text-accent-text" : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {selected && (
                    <motion.span
                      layoutId="cmd-mode-pill"
                      transition={{ duration: 0.18, ease: HF_EASE }}
                      className="absolute inset-0 rounded-lg bg-accent-soft"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {mode === "ai" ? (
            <div className="flex flex-1 min-h-0 flex-col">
              {!aiEnabled ? (
                <div role="status" className="p-4 sm:p-5">
                  <p className="rounded-xl p-4 text-sm text-ink-muted bg-surface-elevated border border-border-subtle">
                    AI assistant is currently disabled or unavailable.
                  </p>
                </div>
              ) : !isOnline ? (
                <div role="status" className="p-4 sm:p-5">
                  <p className="rounded-xl p-4 text-sm text-ink-muted bg-surface-elevated border border-border-subtle">
                    You are offline. AI commands require an internet connection.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
                    {messages.length === 0 && (
                      <div className="flex flex-wrap gap-2">
                        {STARTER_PROMPTS.map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            disabled={isAiInputDisabled}
                            onClick={() => handleAskAi(chip)}
                            className="hf-control inline-flex min-h-[40px] items-center rounded-lg bg-surface-elevated border border-line px-3 py-2 text-xs sm:text-sm font-medium text-ink hover:bg-surface-muted disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer"
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                    )}

                    {messages.length > 0 && (
                      <div className="space-y-4" aria-label="AI Coach conversation">
                        {messages.map((msg) =>
                          msg.role === "user" ? (
                            <div key={msg.id} className="flex justify-end">
                              <div className="max-w-[85%] rounded-xl bg-accent px-3.5 py-2.5 text-sm text-accent-ink break-words">
                                {msg.text}
                              </div>
                            </div>
                          ) : (
                            <div key={msg.id} className="flex justify-start">
                              <div className="w-full max-w-[92%] sm:max-w-[88%] space-y-3 rounded-xl bg-surface-elevated border border-border-subtle px-3.5 py-2.5 text-sm text-ink break-words">
                                {msg.text && <p className="leading-relaxed">{msg.text}</p>}

                                {msg.proposal && (
                                  <AiConfirmationCard
                                    proposal={msg.proposal}
                                    onConfirmed={() => handleOpenChange(false)}
                                    onCancel={() => handleDismissProposal(msg.id)}
                                  />
                                )}

                                {msg.clarification &&
                                  Array.isArray(msg.clarification.candidates) &&
                                  msg.clarification.candidates.length > 0 && (
                                    <div className="flex flex-wrap gap-2">
                                      {msg.clarification.candidates.map((candidate) => (
                                        <button
                                          key={candidate._id}
                                          type="button"
                                          disabled={isAiInputDisabled}
                                          onClick={() => handleAskAi(candidate.name)}
                                          className="hf-control inline-flex min-h-[40px] items-center rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer"
                                        >
                                          {candidate.name}
                                        </button>
                                      ))}
                                    </div>
                                  )}
                              </div>
                            </div>
                          )
                        )}

                        {aiCommand.isPending && (
                          <div className="flex justify-start" role="status">
                            <div className="max-w-[85%] rounded-xl bg-surface-elevated border border-border-subtle px-3.5 py-2.5 text-sm text-ink-muted">
                              Thinking…
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {isThreadLimitReached && (
                      <div
                        role="status"
                        className="flex flex-col gap-3 rounded-xl border border-line bg-surface-elevated p-4 text-sm text-ink-muted"
                      >
                        <p>{THREAD_LIMIT_NOTICE}</p>
                        <div>
                          <button
                            type="button"
                            onClick={handleResetConversation}
                            className="hf-control inline-flex min-h-[44px] items-center rounded-lg border border-line-strong bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer"
                          >
                            Start new conversation
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <form
                    onSubmit={handleAiFormSubmit}
                    className="flex flex-col sm:flex-row gap-2 border-t border-line p-4"
                  >
                    <input
                      type="text"
                      value={aiPrompt}
                      disabled={isAiInputDisabled}
                      onChange={(e) => setAiPrompt(e.target.value)}
                      placeholder={
                        userTurnCount >= MAX_USER_TURNS
                          ? "Thread limit reached"
                          : messages.length > 0
                            ? "Ask a follow-up"
                            : "Ask AI to log a habit or check progress"
                      }
                      aria-label="Ask AI prompt"
                      className="min-h-[44px] flex-1 rounded-lg border border-line bg-surface-elevated px-3.5 py-2 text-sm text-ink placeholder:text-ink-subtle focus:bg-surface focus:outline-none focus:ring-2 focus:ring-focus-ring disabled:opacity-50"
                    />
                    <button
                      type="submit"
                      disabled={isAiInputDisabled || !aiPrompt.trim()}
                      className="hf-control inline-flex min-h-[44px] items-center justify-center rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-ink hover:bg-accent-hover disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer"
                    >
                      {aiCommand.isPending ? "Thinking…" : "Send"}
                    </button>
                  </form>
                </>
              )}
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2 border-b border-line px-3.5 py-2">
                <Search className="w-4 h-4 text-ink-subtle shrink-0" strokeWidth={1.5} aria-hidden="true" />
                <Command.Input
                  value={search}
                  onValueChange={(val) => setSearch(val)}
                  placeholder={aiEnabled ? "Search commands, habits, or ask AI" : "Search commands or habits"}
                  aria-label="Command palette search"
                  className="h-10 w-full bg-transparent text-sm text-ink placeholder:text-ink-subtle focus:outline-none"
                />
              </div>

              <Command.List className="flex-1 min-h-0 overflow-y-auto p-2">
                <Command.Empty className="px-3 py-6 text-center text-sm text-ink-muted">
                  No matching commands
                </Command.Empty>

                <Command.Group heading="Navigate" className={GROUP_CLASS}>
                  <Command.Item
                    value="Go to Today"
                    keywords={["dashboard", "home"]}
                    onSelect={() => handleNavigate("/dashboard")}
                    className={ITEM_CLASS}
                  >
                    <span className="flex items-center gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.5} aria-hidden="true" />
                      <span>Go to Today</span>
                    </span>
                    <span className="text-xs text-ink-subtle">/dashboard</span>
                  </Command.Item>
                  <Command.Item
                    value="Go to Calendar"
                    onSelect={() => handleNavigate("/calendar")}
                    className={ITEM_CLASS}
                  >
                    <span className="flex items-center gap-2.5">
                      <CalendarDays className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.5} aria-hidden="true" />
                      <span>Go to Calendar</span>
                    </span>
                    <span className="text-xs text-ink-subtle">/calendar</span>
                  </Command.Item>
                  <Command.Item
                    value="Go to My Habits"
                    onSelect={() => handleNavigate("/habits")}
                    className={ITEM_CLASS}
                  >
                    <span className="flex items-center gap-2.5">
                      <ListChecks className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.5} aria-hidden="true" />
                      <span>Go to My Habits</span>
                    </span>
                    <span className="text-xs text-ink-subtle">/habits</span>
                  </Command.Item>
                  <Command.Item
                    value="Go to Insights"
                    keywords={["overview", "analytics", "stats"]}
                    onSelect={() => handleNavigate("/insights")}
                    className={ITEM_CLASS}
                  >
                    <span className="flex items-center gap-2.5">
                      <BarChart3 className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.5} aria-hidden="true" />
                      <span>Go to Insights</span>
                    </span>
                    <span className="text-xs text-ink-subtle">/insights</span>
                  </Command.Item>
                  <Command.Item
                    value="Go to Settings"
                    onSelect={() => handleNavigate("/settings")}
                    className={ITEM_CLASS}
                  >
                    <span className="flex items-center gap-2.5">
                      <Settings className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.5} aria-hidden="true" />
                      <span>Go to Settings</span>
                    </span>
                    <span className="text-xs text-ink-subtle">/settings</span>
                  </Command.Item>
                  <Command.Item
                    value="Go to Profile"
                    onSelect={() => handleNavigate("/profile")}
                    className={ITEM_CLASS}
                  >
                    <span className="flex items-center gap-2.5">
                      <User className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.5} aria-hidden="true" />
                      <span>Go to Profile</span>
                    </span>
                    <span className="text-xs text-ink-subtle">/profile</span>
                  </Command.Item>
                </Command.Group>

                <Command.Group heading="Actions" className={GROUP_CLASS}>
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
                    className={ITEM_CLASS}
                  >
                    <span className="flex items-center gap-2.5">
                      <Plus className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.5} aria-hidden="true" />
                      <span>Create new habit</span>
                    </span>
                    <span className="text-xs text-ink-subtle">New</span>
                  </Command.Item>
                </Command.Group>

                {habits.length > 0 && (
                  <Command.Group heading="Today's habits" className={GROUP_CLASS}>
                    {habits.map((habit) => {
                      const skippable = canSkipHabit(habit);
                      return (
                        <div key={habit._id}>
                          {!habit.doneToday && (
                            <Command.Item
                              value={`Mark done ${habit.name}`}
                              keywords={["complete", "done", "check", habit.name]}
                              onSelect={() => handleMarkHabit(habit, "done")}
                              className={ITEM_CLASS}
                            >
                              <span className="flex items-center gap-2.5 min-w-0">
                                <Check className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.5} aria-hidden="true" />
                                <span className="truncate">Mark done: {habit.name}</span>
                              </span>
                              <span className="text-xs text-ink-subtle shrink-0">Done</span>
                            </Command.Item>
                          )}
                          {skippable && !habit.skippedToday && (
                            <Command.Item
                              value={`Skip today ${habit.name}`}
                              keywords={["skip", habit.name]}
                              onSelect={() => handleMarkHabit(habit, "skipped")}
                              className={ITEM_CLASS}
                            >
                              <span className="flex items-center gap-2.5 min-w-0">
                                <SkipForward className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.5} aria-hidden="true" />
                                <span className="truncate">Skip today: {habit.name}</span>
                              </span>
                              <span className="text-xs text-ink-subtle shrink-0">Skip</span>
                            </Command.Item>
                          )}
                        </div>
                      );
                    })}
                  </Command.Group>
                )}

                {aiEnabled && isOnline && search.trim().length > 0 && (
                  <Command.Group heading="Assistant" forceMount className={GROUP_CLASS}>
                    <Command.Item
                      value={`Ask AI ${search}`}
                      forceMount
                      onSelect={() => handleAskAi(search)}
                      className={ITEM_CLASS}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <MessageSquare className="w-4 h-4 text-accent-text shrink-0" strokeWidth={1.5} aria-hidden="true" />
                        <span className="truncate text-accent-text">
                          Ask AI: &ldquo;{search.trim()}&rdquo;
                        </span>
                      </span>
                      <kbd className="text-xs text-ink-subtle px-1.5 py-0.5 rounded bg-surface-muted border border-line shrink-0">
                        {aiCommand.isPending ? "…" : "Enter"}
                      </kbd>
                    </Command.Item>
                  </Command.Group>
                )}
              </Command.List>
            </>
          )}
        </>
      )}
    </Command.Dialog>
  );
}
