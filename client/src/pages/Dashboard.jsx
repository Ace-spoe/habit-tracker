import { Suspense, lazy, useEffect, useMemo, useState } from "react";
import { m, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBorderAll,
  faList,
  faPlus,
} from "@fortawesome/free-solid-svg-icons";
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

const SearchIcon = () => (
  <svg className="w-4 h-4 text-ink-subtle" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
  </svg>
);

const ChevronLeftIcon = () => (
  <svg className="w-4 h-4" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
  </svg>
);

const ChevronRightIcon = () => (
  <svg className="w-4 h-4" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
  </svg>
);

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
      transition={{ duration: 0.25 }}
      className="w-full font-sans text-ink"
    >
      <div className="max-w-5xl mx-auto w-full space-y-5 min-w-0">
        {/* Top Hero & Filter Controls */}
        <div className="hf-glass-card rounded-3xl p-4 sm:p-6 space-y-5">
          <PageHero
            eyebrow={`Daily Focus · ${formatDateKeyLabel(todayDateKey)}`}
            title="Today's Habits"
            subtitle={`${done.length} of ${scheduledTodayTotal} completed (${progressPct}%) · Past days locked`}
            rightSlot={
              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="View mode"
                  className="inline-flex rounded-xl p-1 hf-nested-card"
                >
                  <button
                    type="button"
                    aria-pressed={viewMode === "list"}
                    onClick={() => setViewMode("list")}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      viewMode === "list"
                        ? "bg-accent text-accent-ink"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    <FontAwesomeIcon icon={faList} className="w-3 h-3" aria-hidden="true" />
                    <span>List</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={viewMode === "card"}
                    onClick={() => setViewMode("card")}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      viewMode === "card"
                        ? "bg-accent text-accent-ink"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    <FontAwesomeIcon icon={faBorderAll} className="w-3 h-3" aria-hidden="true" />
                    <span>Cards</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={openCreateDialog}
                  className="hf-btn-lively min-h-[44px] px-4 sm:px-5 py-2.5 bg-accent hover:bg-accent-hover text-accent-ink font-bold text-xs sm:text-sm rounded-xl transition-colors shadow-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <FontAwesomeIcon icon={faPlus} className="w-4 h-4" aria-hidden="true" />
                  <span>Add New Habit</span>
                </button>
              </div>
            }
          />

          {/* Daily Progress Bar */}
          {scheduledTodayTotal > 0 && (
            <div
              role="progressbar"
              aria-label="Daily completion progress"
              aria-valuenow={progressPct}
              aria-valuemin={0}
              aria-valuemax={100}
              className="w-full h-2.5 rounded-full overflow-hidden hf-nested-card"
            >
              <div
                className="h-full rounded-full transition-all duration-300 bg-accent"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}

          {/* Controls Bar: Search & Category Filter */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-border-subtle">
            <div className="relative flex items-center">
              <div className="absolute left-3.5 pointer-events-none">
                <SearchIcon />
              </div>
              <input
                type="text"
                aria-label="Search habits"
                placeholder="Search habits..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-line text-xs text-ink placeholder:text-ink-subtle hf-nested-card focus:bg-surface focus:outline-none focus:ring-2 focus:ring-focus-ring focus:border-transparent transition-colors"
              />
            </div>

            <div>
              <select
                aria-label="Filter by category"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setPage(1);
                }}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-line text-xs hf-nested-card focus:bg-surface focus:outline-none focus:ring-2 focus:ring-focus-ring focus:border-transparent transition-colors text-ink"
              >
                <option value="">All Categories</option>
                {HABIT_CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Global Error Alert */}
        <AnimatePresence>
          {displayErr && (
            <m.div
              role="alert"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="p-4 rounded-2xl bg-danger-soft border border-danger-line text-danger text-xs font-medium text-center shadow-sm"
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
            icon={
              <FontAwesomeIcon icon={faPlus} className="w-5 h-5" aria-hidden="true" />
            }
            title="No habits found"
            description="You don't have any habits registered matching your criteria. Click below to add one!"
            actionLabel="Add Your First Habit"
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
          <div className="hf-glass-card rounded-3xl p-4 sm:p-6">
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
          <div className="hf-glass-card rounded-2xl p-4 flex items-center justify-between text-xs text-ink-muted">
            <button
              type="button"
              onClick={handlePrev}
              disabled={pagination.currentPage <= 1}
              className="hf-btn-lively min-h-[36px] px-3 py-2 rounded-xl border border-line hover:bg-surface-muted disabled:opacity-40 transition-colors flex items-center gap-1 font-semibold cursor-pointer"
            >
              <ChevronLeftIcon />
              <span>Previous</span>
            </button>

            <span className="font-semibold text-ink">
              Page {pagination.currentPage} of {pagination.totalPages}
            </span>

            <button
              type="button"
              onClick={handleNext}
              disabled={pagination.currentPage >= pagination.totalPages}
              className="hf-btn-lively min-h-[36px] px-3 py-2 rounded-xl border border-line hover:bg-surface-muted disabled:opacity-40 transition-colors flex items-center gap-1 font-semibold cursor-pointer"
            >
              <span>Next</span>
              <ChevronRightIcon />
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
