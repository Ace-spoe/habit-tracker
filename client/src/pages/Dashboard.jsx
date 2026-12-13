import { Suspense, lazy, useState, useEffect } from "react";
import { m, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
const HabitDetail = lazy(() => import("./HabitDetail"));
import HabitFormDialog from "../features/habits/HabitFormDialog";
import NoteDialog from "../features/habits/NoteDialog";
import TodayView from "../features/habits/TodayView";
import OnboardingFlow from "../features/onboarding/OnboardingFlow";
import PushPermissionPrompt from "../features/reminders/PushPermissionPrompt";
import ComebackBanner from "../features/retention/ComebackBanner";
import CategoryIcon from "../features/habits/CategoryIcon";
import { SkeletonCard } from "../components/ui/Skeleton";
import EmptyState from "../components/ui/EmptyState";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/Select";
import { HABIT_CATEGORIES, getColorLabel } from "../features/habits/categoryConstants";
import { canSkipHabit, formatScheduleLabel, formatStreakText } from "../features/habits/scheduleUtils";
import { useAuth } from "../context/AuthContext";
import { getTodayDateKey } from "../lib/dateKey";
import {
  useCheckInHabit,
  useCreateHabit,
  useDeleteHabit,
  useHabits,
  useUpdateHabit,
} from "../hooks/useHabits";

const SearchIcon = () => (
  <svg className="w-4 h-4 text-ink-subtle" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
  </svg>
);

const PlusIcon = () => (
  <svg className="w-5 h-5" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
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
  const [showArchived, setShowArchived] = useState(false);
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState("asc");
  const [page, setPage] = useState(1);
  const [limit] = useState(20);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const {
    data: habitsResponse,
    isLoading: loading,
    error: queryError,
  } = useHabits({
    search: debouncedSearch,
    category: category || undefined,
    archived: showArchived ? "true" : "false",
    sortBy,
    sortOrder,
    page,
    limit,
  });

  const createHabitMutation = useCreateHabit();
  const updateHabitMutation = useUpdateHabit();
  const deleteHabitMutation = useDeleteHabit();
  const checkInMutation = useCheckInHabit();

  const habits = habitsResponse?.data || [];
  const pagination = habitsResponse?.pagination || {
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
  };
  const displayErr = err || queryError?.message || "";
  const todayDateKey = getTodayDateKey(user?.timezone);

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
          reminder,
        });
      } else {
        await createHabitMutation.mutateAsync({
          name,
          schedule,
          minVersion,
          category: nextCategory,
          color: nextColor,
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

  async function handleQuickAdd(name) {
    setErr("");
    await createHabitMutation.mutateAsync({
      name,
      schedule: { type: "daily" },
    });
    if (!pushPromptDismissed) {
      setShowPushPrompt(true);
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

  async function handleRestoreHabit(habit) {
    setErr("");
    try {
      await updateHabitMutation.mutateAsync({
        id: habit._id,
        archived: false,
      });
      toast.success(`Restored "${habit.name}"`);
    } catch (error) {
      setErr(error?.message || "Failed to restore habit");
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

  return (
    <m.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="min-h-screen w-full bg-canvas py-8 px-4 sm:px-8 font-sans text-ink"
    >
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Top Header & Search/Filter Section */}
        <div className="bg-surface rounded-3xl p-6 shadow-xl shadow-teal-900/5 border border-line flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
                Today
              </h1>
              <p className="text-xs sm:text-sm text-ink-subtle mt-0.5">
                Track your consistency and maintain your daily streaks
              </p>
            </div>

            <button
              type="button"
              onClick={openCreateDialog}
              className="min-h-[44px] px-5 py-3 bg-accent hover:bg-accent-hover text-accent-ink font-bold text-sm rounded-xl transition-colors shadow-md shadow-teal-500/20 flex items-center justify-center gap-2 self-start sm:self-auto cursor-pointer"
            >
              <PlusIcon />
              <span>Add New Habit</span>
            </button>
          </div>

          {/* Controls Bar: Search, Category, Sort, Archived Toggle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2 border-t border-line">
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
                className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-line text-xs text-ink placeholder:text-ink-subtle bg-surface-muted/60 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent transition-colors"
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
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-line text-xs bg-surface-muted/60 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent transition-colors text-ink"
              >
                <option value="">All Categories</option>
                {HABIT_CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <Select
                value={sortBy}
                onValueChange={(value) => {
                  setSortBy(value);
                  setPage(1);
                }}
              >
                <SelectTrigger aria-label="Sort by">
                  <SelectValue placeholder="Sort by" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="createdAt">Sort by Creation Date</SelectItem>
                  <SelectItem value="name">Sort by Name</SelectItem>
                  <SelectItem value="streak">Sort by Streak</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Select
                value={sortOrder}
                onValueChange={(value) => {
                  setSortOrder(value);
                  setPage(1);
                }}
              >
                <SelectTrigger aria-label="Sort order">
                  <SelectValue placeholder="Sort order" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="asc">Ascending Order</SelectItem>
                  <SelectItem value="desc">Descending Order</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex rounded-xl border border-line bg-surface-muted/70 p-1 gap-1 min-h-[44px]">
              <button
                type="button"
                aria-pressed={!showArchived}
                onClick={() => {
                  setShowArchived(false);
                  setPage(1);
                }}
                className={`flex-1 min-h-[34px] px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  !showArchived
                    ? "bg-surface text-ink shadow-sm"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                Active
              </button>
              <button
                type="button"
                aria-pressed={showArchived}
                onClick={() => {
                  setShowArchived(true);
                  setPage(1);
                }}
                className={`flex-1 min-h-[34px] px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  showArchived
                    ? "bg-surface text-ink shadow-sm"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                Archived
              </button>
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
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" role="status" aria-label="Fetching your habits">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        )}

        {/* Onboarding or Filter/Archived Empty State */}
        {!loading && !showArchived && habits.length > 0 && (
          <ComebackBanner habits={habits} />
        )}
        {!loading && habits.length === 0 && !debouncedSearch && !category && !showArchived && (
          <OnboardingFlow
            onCreateHabit={handleOnboardingCreate}
            onOpenCustomDialog={openCreateDialog}
            isSubmitting={createHabitMutation.isPending}
          />
        )}

        {!loading && habits.length === 0 && showArchived && (
          <EmptyState
            title="No archived habits"
            description="Habits you archive will appear here with their full streak and completion history."
            actionLabel="Back to Active Habits"
            onAction={() => setShowArchived(false)}
            className="max-w-lg mx-auto my-8"
          />
        )}

        {!loading && habits.length === 0 && !showArchived && (debouncedSearch || category) && (
          <EmptyState
            icon={<PlusIcon />}
            title="No habits found"
            description="You don't have any habits registered matching your criteria. Click below to add one!"
            actionLabel="Add Your First Habit"
            onAction={openCreateDialog}
            className="max-w-lg mx-auto my-8"
          />
        )}

        {/* Contextual Push Permission Prompt (only after creating a habit) */}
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

        {/* Today View (Active) or Archived View */}
        {!loading && habits.length > 0 && !showArchived && (
          <TodayView
            habits={habits}
            todayDateKey={todayDateKey}
            onQuickAdd={handleQuickAdd}
            isQuickAdding={createHabitMutation.isPending}
            onSelectHabit={(id) =>
              setSelectedHabitId(selectedHabitId === id ? null : id)
            }
            onEditHabit={openEditDialog}
            onArchiveHabit={handleArchiveHabit}
            onDeleteHabit={handleDelete}
            onToggleComplete={handleToggleComplete}
            onSkipHabit={handleSkipHabit}
            onOpenNote={handleOpenNote}
          />
        )}

        {!loading && habits.length > 0 && showArchived && (
          <section aria-labelledby="archived-habits-heading" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2
                id="archived-habits-heading"
                className="text-sm font-extrabold uppercase tracking-wider text-ink-muted"
              >
                Archived habits
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-surface text-ink-muted border border-line">
                {habits.length}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {habits.map((item) => {
                const colorLabel = getColorLabel(item.color);
                return (
                  <article
                    key={item._id}
                    style={item.color ? { borderTopColor: item.color, borderTopWidth: "3px" } : undefined}
                    className="bg-surface rounded-2xl p-5 shadow-lg shadow-teal-900/5 border border-line flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide text-ink-muted bg-surface-muted border border-line">
                          {formatScheduleLabel(item.schedule)}
                        </span>
                        {(item.category || colorLabel) && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-ink-muted bg-surface-muted border border-line">
                            {item.color && (
                              <span
                                aria-hidden="true"
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: item.color }}
                              />
                            )}
                            <CategoryIcon category={item.category || "Other"} className="w-3 h-3 shrink-0" />
                            <span>{item.category || colorLabel}</span>
                          </span>
                        )}
                      </div>
                      <h3 className="text-base font-bold text-ink line-clamp-1">
                        {item.name}
                      </h3>
                      <p className="text-xs font-semibold text-ink-subtle">
                        {formatStreakText(item)} (Best: {item.bestStreak ?? 0})
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleRestoreHabit(item)}
                        aria-label={`Restore ${item.name}`}
                        className="flex-1 min-h-[44px] py-2.5 px-4 rounded-xl bg-accent hover:bg-accent-hover text-accent-ink font-bold text-xs transition-colors cursor-pointer"
                      >
                        Restore
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item._id)}
                        aria-label={`Delete ${item.name}`}
                        className="min-h-[44px] py-2.5 px-4 rounded-xl border border-line bg-surface-muted hover:bg-danger-soft hover:text-danger hover:border-danger-line text-ink-muted font-semibold text-xs transition-colors cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* Pagination Bar */}
        {!loading && habits.length > 0 && pagination.totalPages > 1 && (
          <div className="bg-surface rounded-2xl p-4 shadow-sm border border-line flex items-center justify-between text-xs text-ink-muted">
            <button
              type="button"
              onClick={handlePrev}
              disabled={pagination.currentPage <= 1}
              className="min-h-[36px] px-3 py-2 rounded-xl border border-line hover:bg-surface-muted disabled:opacity-40 disabled:hover:bg-surface transition-colors flex items-center gap-1 font-semibold cursor-pointer"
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
              className="min-h-[36px] px-3 py-2 rounded-xl border border-line hover:bg-surface-muted disabled:opacity-40 disabled:hover:bg-surface transition-colors flex items-center gap-1 font-semibold cursor-pointer"
            >
              <span>Next</span>
              <ChevronRightIcon />
            </button>
          </div>
        )}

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

        {/* Selected Habit Detail Drawer/Modal */}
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
      </div>
    </m.div>
  );
};

export default Dashboard;
