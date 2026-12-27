import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { m, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import {
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  Plus,
  Search,
} from "lucide-react";
const HabitDetail = lazy(() => import("./HabitDetail"));
import HabitFormDialog from "../features/habits/HabitFormDialog";
import HabitStreakOverlay from "../features/habits/HabitStreakOverlay";
import NoteDialog from "../features/habits/NoteDialog";
import TodayView from "../features/habits/TodayView";
import OnboardingFlow from "../features/onboarding/OnboardingFlow";
import PushPermissionPrompt from "../features/reminders/PushPermissionPrompt";
import ComebackBanner from "../features/retention/ComebackBanner";
import PageHero from "../components/PageHero";
import { SkeletonCard } from "../components/ui/Skeleton";
import EmptyState from "../components/ui/EmptyState";
import { DailyProgressBar, HF_EASE } from "../components/ui/MotionPrimitives";
import { HABIT_CATEGORIES } from "../features/habits/categoryConstants";
import {
  canSkipHabit,
  groupHabitsForToday,
} from "../features/habits/scheduleUtils";
import { useAuth } from "../context/AuthContext";
import {
  addDaysToDateKey,
  formatDateKeyLabel,
  getTodayDateKey,
} from "../lib/dateKey";
import {
  useCheckInHabit,
  useCreateHabit,
  useDeleteHabit,
  useHabits,
  useUpdateHabit,
} from "../hooks/useHabits";
import { useCompletionsRange } from "../hooks/useActivity";

const Dashboard = () => {
  const { user } = useAuth();
  const [selectedHabitId, setSelectedHabitId] = useState(null);
  const [overlayHabitId, setOverlayHabitId] = useState(null);
  const [viewMode, setViewMode] = useState("list");
  const [err, setErr] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState(null);
  const [dialogError, setDialogError] = useState("");
  const [noteHabit, setNoteHabit] = useState(null);
  const [noteError, setNoteError] = useState("");
  const [showPushPrompt, setShowPushPrompt] = useState(false);
  const [pushPromptDismissed, setPushPromptDismissed] = useState(false);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const [limit] = useState(20);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    function handleNewHabitEvent(event) {
      event.preventDefault();
      setErr("");
      setDialogError("");
      setEditingHabit(null);
      setDialogOpen(true);
    }
    window.addEventListener("habitflow:new-habit", handleNewHabitEvent);
    return () => window.removeEventListener("habitflow:new-habit", handleNewHabitEvent);
  }, []);

  const {
    data: habitsResponse,
    isLoading: loading,
    error: queryError,
  } = useHabits({
    search: debouncedSearch,
    category: category || undefined,
    archived: "false",
    page,
    limit,
  });

  const createHabitMutation = useCreateHabit();
  const updateHabitMutation = useUpdateHabit();
  const deleteHabitMutation = useDeleteHabit();
  const checkInMutation = useCheckInHabit();

  const habits = useMemo(() => habitsResponse?.data || [], [habitsResponse]);
  const pagination = habitsResponse?.pagination || {
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
  };
  const displayErr = err || queryError?.message || "";
  const todayDateKey = getTodayDateKey(user?.timezone);
  const sevenDaysFrom = addDaysToDateKey(todayDateKey, -6);

  const { data: rangeResponse } = useCompletionsRange(sevenDaysFrom, todayDateKey, {
    enabled: habits.length > 0,
  });

  const completionsByHabitDate = useMemo(() => {
    const map = new Map();
    for (const item of rangeResponse?.data || []) {
      if (item?.habitId && item?.dateKey) {
        map.set(`${item.habitId}:${item.dateKey}`, item);
      }
    }
    return map;
  }, [rangeResponse]);

  const { dueToday, done } = useMemo(
    () => groupHabitsForToday(habits, todayDateKey),
    [habits, todayDateKey]
  );
  const scheduledTodayTotal = dueToday.length + done.length;
  const progressPct = scheduledTodayTotal
    ? Math.round((done.length / scheduledTodayTotal) * 100)
    : 0;

  // Calm celebration toast when user completes 100% of scheduled habits today
  const prevProgressRef = useRef(progressPct);
  useEffect(() => {
    if (
      scheduledTodayTotal > 0 &&
      prevProgressRef.current < 100 &&
      progressPct === 100
    ) {
      toast.success("All scheduled habits done for today");
    }
    prevProgressRef.current = progressPct;
  }, [progressPct, scheduledTodayTotal]);

  function openCreateDialog() {
    setErr("");
    setDialogError("");
    setEditingHabit(null);
    setDialogOpen(true);
  }

  function openEditDialog(habit) {
    setErr("");
    setDialogError("");
    setEditingHabit(habit);
    setDialogOpen(true);
  }

  async function handleDialogSubmit({
    name,
    schedule,
    minVersion,
    category: nextCategory,
    color: nextColor,
    icon: nextIcon,
    reminder,
  }) {
    setDialogError("");
    try {
      if (editingHabit) {
        await updateHabitMutation.mutateAsync({
          id: editingHabit._id,
          name,
          schedule,
          minVersion,
          category: nextCategory,
          color: nextColor,
          icon: nextIcon,
          reminder,
        });
      } else {
        await createHabitMutation.mutateAsync({
          name,
          schedule,
          minVersion,
          category: nextCategory,
          color: nextColor,
          icon: nextIcon,
          reminder,
        });
        if (!pushPromptDismissed) {
          setShowPushPrompt(true);
        }
      }
      setDialogOpen(false);
      setEditingHabit(null);
    } catch (error) {
      setDialogError(error?.message || "Something went wrong");
    }
  }

  async function handleOnboardingCreate({ name, schedule, minVersion }) {
    setErr("");
    try {
      await createHabitMutation.mutateAsync({ name, schedule, minVersion });
      if (!pushPromptDismissed) {
        setShowPushPrompt(true);
      }
    } catch (error) {
      setErr(error?.message || "Something went wrong");
    }
  }

  async function handleArchiveHabit(habit) {
    setErr("");
    try {
      await updateHabitMutation.mutateAsync({
        id: habit._id,
        archived: true,
      });
      toast.success(`Archived "${habit.name}"`);
    } catch (error) {
      setErr(error?.message || "Failed to archive habit");
    }
  }

  async function handleDelete(id) {
    setErr("");
    try {
      await deleteHabitMutation.mutateAsync(id);
    } catch (error) {
      setErr(error?.message || "Something went wrong");
    }
  }

  function handleToggleComplete(item) {
    setErr("");
    const isCheckedOrSkipped = Boolean(item.doneToday || item.skippedToday);
    checkInMutation.mutate({
      habitId: item._id,
      dateKey: todayDateKey,
      completed: !isCheckedOrSkipped,
      status: "done",
    });
  }

  function handleSkipHabit(item) {
    setErr("");
    checkInMutation.mutate({
      habitId: item._id,
      dateKey: todayDateKey,
      completed: true,
      status: "skipped",
    });
  }

  function handleOpenNote(item) {
    setNoteError("");
    setNoteHabit(item);
  }

  async function handleNoteSubmit({ status, note }) {
    if (!noteHabit) return;
    setNoteError("");
    try {
      await checkInMutation.mutateAsync({
        habitId: noteHabit._id,
        dateKey: todayDateKey,
        completed: true,
        status,
        note,
      });
      setNoteHabit(null);
    } catch (error) {
      setNoteError(error?.message || "Failed to save note");
    }
  }

  function handleNext() {
    if (pagination.currentPage < pagination.totalPages) {
      setPage((prev) => prev + 1);
    }
  }

  function handlePrev() {
    if (pagination.currentPage > 1) {
      setPage((prev) => prev - 1);
    }
  }

  const selectedHabit = habits.find((h) => h._id === selectedHabitId);
  const overlayHabit = habits.find((h) => h._id === overlayHabitId) || null;

  return (
    <m.div
      initial={false}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2, ease: HF_EASE }}
      className="w-full font-sans text-ink"
    >
      <div className="w-full space-y-5 min-w-0">
        {/* Top Hero & Filter Controls */}
        <div className="bg-surface border border-line rounded-2xl p-5 sm:p-6 space-y-4">
          <PageHero
            eyebrow={formatDateKeyLabel(todayDateKey)}
            title="Today"
            subtitle={`${done.length} of ${scheduledTodayTotal} completed · Past days read-only`}
            rightSlot={
              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="View mode"
                  className="inline-flex rounded-lg p-1 bg-surface-elevated border border-border-subtle"
                >
                  {[
                    { id: "list", label: "List", Icon: List },
                    { id: "card", label: "Cards", Icon: LayoutGrid },
                  ].map(({ id, label, Icon }) => {
                    const selected = viewMode === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setViewMode(id)}
                        className={`relative min-h-[32px] px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                          selected ? "text-ink" : "text-ink-muted hover:text-ink"
                        }`}
                      >
                        {selected && (
                          <m.span
                            layoutId="dashboard-view-pill"
                            transition={{ duration: 0.18, ease: HF_EASE }}
                            className="absolute inset-0 rounded-md bg-surface border border-line"
                          />
                        )}
                        <Icon className="relative z-10 w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                        <span className="relative z-10">{label}</span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={openCreateDialog}
                  className="hf-control min-h-[44px] px-4 py-2 bg-accent hover:bg-accent-hover text-accent-ink font-medium text-sm rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                  <span>Add new habit</span>
                </button>
              </div>
            }
          />

          {/* GPU Daily Progress Bar */}
          {scheduledTodayTotal > 0 && (
            <DailyProgressBar
              progressPct={progressPct}
              label="Daily completion progress"
            />
          )}

          {/* Controls Bar: Search & Category Filter */}
          <div className="flex flex-col sm:flex-row gap-2.5 pt-3 border-t border-line">
            <div className="relative flex items-center flex-1">
              <Search
                className="w-4 h-4 text-ink-subtle absolute left-3 pointer-events-none"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <input
                type="text"
                aria-label="Search habits"
                placeholder="Search habits"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-lg border border-line text-sm text-ink placeholder:text-ink-subtle bg-surface-elevated focus:bg-surface focus:outline-none focus:ring-2 focus:ring-focus-ring transition-colors"
              />
            </div>

            <select
              aria-label="Filter by category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              className="sm:w-48 min-h-[40px] px-3 py-2 rounded-lg border border-line text-sm bg-surface-elevated focus:bg-surface focus:outline-none focus:ring-2 focus:ring-focus-ring transition-colors text-ink"
            >
              <option value="">All categories</option>
              {HABIT_CATEGORIES.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Global Error Alert */}
        <AnimatePresence>
          {displayErr && (
            <m.div
              role="alert"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="p-3.5 rounded-xl bg-danger-soft border border-danger-line text-danger text-sm font-medium text-center"
            >
              {displayErr}
            </m.div>
          )}
        </AnimatePresence>

        {/* Loading Skeleton */}
        {loading && (
          <div
            className="grid grid-cols-1 md:grid-cols-2 gap-4"
            role="status"
            aria-label="Fetching your habits"
          >
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        )}

        {/* Comeback Banner */}
        {!loading && habits.length > 0 && <ComebackBanner habits={habits} />}

        {/* Onboarding */}
        {!loading && habits.length === 0 && !debouncedSearch && !category && (
          <OnboardingFlow
            onCreateHabit={handleOnboardingCreate}
            onOpenCustomDialog={openCreateDialog}
            isSubmitting={createHabitMutation.isPending}
          />
        )}

        {/* Empty Filter State */}
        {!loading && habits.length === 0 && (debouncedSearch || category) && (
          <EmptyState
            icon={<Plus className="w-5 h-5" strokeWidth={1.5} aria-hidden="true" />}
            title="No habits found"
            description="No habits match your current search or category filter."
            actionLabel="Add your first habit"
            onAction={openCreateDialog}
            className="max-w-lg mx-auto my-8"
          />
        )}

        {/* Contextual Push Permission Prompt */}
        <PushPermissionPrompt
          open={showPushPrompt}
          onDismiss={() => {
            setShowPushPrompt(false);
            setPushPromptDismissed(true);
          }}
          onSubscribed={() => {
            setShowPushPrompt(false);
            setPushPromptDismissed(true);
          }}
        />

        {/* Today View */}
        {!loading && habits.length > 0 && (
          <div className="bg-surface border border-line rounded-2xl p-5 sm:p-6">
            <TodayView
              habits={habits}
              todayDateKey={todayDateKey}
              selectedHabitId={overlayHabit?._id || null}
              viewMode={viewMode}
              completionsByHabitDate={completionsByHabitDate}
              onSelectHabit={(id) => setOverlayHabitId(id)}
              onEditHabit={openEditDialog}
              onArchiveHabit={handleArchiveHabit}
              onDeleteHabit={handleDelete}
              onToggleComplete={handleToggleComplete}
              onSkipHabit={handleSkipHabit}
              onOpenNote={handleOpenNote}
            />
          </div>
        )}

        {/* Pagination Bar */}
        {!loading && habits.length > 0 && pagination.totalPages > 1 && (
          <div className="bg-surface border border-line rounded-xl p-4 flex items-center justify-between text-xs text-ink-muted">
            <button
              type="button"
              onClick={handlePrev}
              disabled={pagination.currentPage <= 1}
              className="hf-control min-h-[36px] px-3 py-1.5 rounded-lg border border-line hover:bg-surface-elevated disabled:opacity-40 inline-flex items-center gap-1 font-medium cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              <span>Previous</span>
            </button>

            <span className="font-medium text-ink tabular-nums">
              Page {pagination.currentPage} of {pagination.totalPages}
            </span>

            <button
              type="button"
              onClick={handleNext}
              disabled={pagination.currentPage >= pagination.totalPages}
              className="hf-control min-h-[36px] px-3 py-1.5 rounded-lg border border-line hover:bg-surface-elevated disabled:opacity-40 inline-flex items-center gap-1 font-medium cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* Create / Edit Habit Radix Dialog */}
      <HabitFormDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) {
            setEditingHabit(null);
            setDialogError("");
          }
        }}
        habit={editingHabit}
        onSubmit={handleDialogSubmit}
        isSubmitting={
          createHabitMutation.isPending || updateHabitMutation.isPending
        }
        serverError={dialogError}
      />

      {/* Compact Git-like Streak Board Overlay */}
      <HabitStreakOverlay
        habit={overlayHabit}
        onClose={() => setOverlayHabitId(null)}
        onOpenFullDetail={(id) => {
          setOverlayHabitId(null);
          setSelectedHabitId(id);
        }}
      />

      {/* Selected Habit Full Calendar Detail Radix Dialog */}
      {selectedHabit && (
        <Suspense fallback={<SkeletonCard />}>
          <HabitDetail
            habit={selectedHabit}
            onClose={() => setSelectedHabitId(null)}
          />
        </Suspense>
      )}

      {/* Today Check-in Note Radix Dialog */}
      <NoteDialog
        open={Boolean(noteHabit)}
        onOpenChange={(open) => {
          if (!open) {
            setNoteHabit(null);
            setNoteError("");
          }
        }}
        habitName={noteHabit?.name || ""}
        dateKey={todayDateKey}
        initialStatus={noteHabit?.skippedToday ? "skipped" : "done"}
        initialNote={noteHabit?.todayNote || ""}
        canSkip={noteHabit ? canSkipHabit(noteHabit) : false}
        onSubmit={handleNoteSubmit}
        isSubmitting={checkInMutation.isPending}
        serverError={noteError}
      />
    </m.div>
  );
};

export default Dashboard;
