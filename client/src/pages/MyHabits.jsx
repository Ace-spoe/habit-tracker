import { useEffect, useMemo, useState } from "react";
import { m, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import {
  Archive,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Flame,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import PageHero from "../components/PageHero";
import EmptyState from "../components/ui/EmptyState";
import { SkeletonCard } from "../components/ui/Skeleton";
import { HF_EASE } from "../components/ui/MotionPrimitives";
import CategoryIcon from "../features/habits/CategoryIcon";
import HabitFormDialog from "../features/habits/HabitFormDialog";
import HabitStreakOverlay from "../features/habits/HabitStreakOverlay";
import { HABIT_CATEGORIES, getColorLabel } from "../features/habits/categoryConstants";
import {
  formatScheduleLabel,
  formatStreakText,
  isHabitDueToday,
} from "../features/habits/scheduleUtils";
import { useAuth } from "../context/AuthContext";
import { getTodayDateKey } from "../lib/dateKey";
import {
  useCheckInHabit,
  useCreateHabit,
  useDeleteHabit,
  useHabits,
  useUpdateHabit,
} from "../hooks/useHabits";

export default function MyHabits() {
  const { user } = useAuth();
  const todayDateKey = getTodayDateKey(user?.timezone);

  const [err, setErr] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState(null);
  const [dialogError, setDialogError] = useState("");
  const [overlayHabitId, setOverlayHabitId] = useState(null);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [category, setCategory] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [page, setPage] = useState(1);
  const [limit] = useState(12);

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
    archived: showArchived ? "true" : "false",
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
  const overlayHabit = habits.find((h) => h._id === overlayHabitId) || null;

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
      }
      setDialogOpen(false);
      setEditingHabit(null);
    } catch (error) {
      setDialogError(error?.message || "Something went wrong");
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

  async function handleDeleteHabit(id) {
    setErr("");
    try {
      await deleteHabitMutation.mutateAsync(id);
    } catch (error) {
      setErr(error?.message || "Failed to delete habit");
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

  return (
    <m.div
      initial={false}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2, ease: HF_EASE }}
      className="w-full space-y-5 font-sans text-ink"
    >
      {/* Hero + Filter Bar */}
      <div className="bg-surface border border-line rounded-2xl p-5 sm:p-6 space-y-4">
        <PageHero
          eyebrow="Habit library"
          title="My Habits"
          subtitle="Search, organize, and select any habit to open its 12-week streak board"
          rightSlot={
            <button
              type="button"
              onClick={openCreateDialog}
              className="hf-control min-h-[44px] px-4 py-2 bg-accent hover:bg-accent-hover text-accent-ink font-medium text-sm rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              <span>Add new habit</span>
            </button>
          }
        />

        {/* Controls Bar */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 pt-3 border-t border-line">
          <div className="relative flex items-center flex-1 min-w-[200px]">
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
            className="shrink-0 sm:w-44 min-h-[40px] px-3 py-2 rounded-lg border border-line text-sm bg-surface-elevated focus:bg-surface focus:outline-none focus:ring-2 focus:ring-focus-ring transition-colors text-ink"
          >
            <option value="">All categories</option>
            {HABIT_CATEGORIES.map((cat) => (
              <option key={cat.value} value={cat.value}>
                {cat.label}
              </option>
            ))}
          </select>

          <div
            role="group"
            aria-label="Habit status filter"
            className="inline-flex items-center rounded-lg p-1 bg-surface-elevated border border-border-subtle text-xs font-medium shrink-0 whitespace-nowrap"
          >
            {[
              { id: "active", label: "Active", value: false },
              { id: "archived", label: "Archived", value: true },
            ].map((tab) => {
              const selected = showArchived === tab.value;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setShowArchived(tab.value);
                    setOverlayHabitId(null);
                    setPage(1);
                  }}
                  className={`relative min-h-[32px] px-3 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    selected ? "text-ink" : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {selected && (
                    <m.span
                      layoutId="habits-status-pill"
                      transition={{ duration: 0.18, ease: HF_EASE }}
                      className="absolute inset-0 rounded-md bg-surface border border-line"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Error Alert */}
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

      {/* Loading */}
      {loading && (
        <div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
          role="status"
          aria-label="Fetching your habits"
        >
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      )}

      {/* Empty States */}
      {!loading && habits.length === 0 && showArchived && (
        <EmptyState
          title="No archived habits"
          description="Habits you archive will appear here with their full streak and completion history."
          actionLabel="Back to active habits"
          onAction={() => setShowArchived(false)}
          className="max-w-lg mx-auto my-8"
        />
      )}

      {!loading && habits.length === 0 && !showArchived && (
        <EmptyState
          icon={<Plus className="w-5 h-5" strokeWidth={1.5} aria-hidden="true" />}
          title={debouncedSearch || category ? "No matching habits" : "No habits yet"}
          description={
            debouncedSearch || category
              ? "Try adjusting your search or category filter."
              : "Create your first habit to start building momentum."
          }
          actionLabel="Add new habit"
          onAction={openCreateDialog}
          className="max-w-lg mx-auto my-8"
        />
      )}

      {/* Habit Cards Grid — flat matte cards, no curved top-border horns */}
      {!loading && habits.length > 0 && (
        <section aria-label={showArchived ? "Archived habits list" : "Active habits list"}>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
            {habits.map((habit) => {
              const colorLabel = getColorLabel(habit.color);
              const scheduleLabel = formatScheduleLabel(habit.schedule);
              const hasExplicitIcon = Boolean(
                habit.icon || (habit.category && habit.category !== "Other")
              );
              const isNotToday =
                !showArchived &&
                !habit.doneToday &&
                !habit.skippedToday &&
                !isHabitDueToday(habit, todayDateKey);

              return (
                <article
                  key={habit._id}
                  onClick={(e) => {
                    if (e.target.closest("button, a")) return;
                    setOverlayHabitId(habit._id);
                  }}
                  className="bg-surface border border-line hover:border-line-strong rounded-2xl p-5 flex flex-col justify-between gap-4 h-full cursor-pointer transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        {hasExplicitIcon ? (
                          <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-surface-elevated border border-border-subtle text-ink-muted mt-0.5">
                            <CategoryIcon
                              icon={habit.icon}
                              category={habit.category}
                              className="w-4 h-4"
                            />
                          </div>
                        ) : habit.color ? (
                          <span
                            aria-hidden="true"
                            className="w-2.5 h-2.5 rounded-full shrink-0 mt-2"
                            style={{ backgroundColor: habit.color }}
                          />
                        ) : null}

                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => setOverlayHabitId(habit._id)}
                            className="text-left text-base font-medium text-ink hover:text-accent-text transition-colors line-clamp-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer"
                          >
                            {habit.name}
                          </button>
                          <p className="text-xs text-ink-muted truncate mt-0.5">
                            {scheduleLabel}
                            {habit.category || colorLabel
                              ? ` · ${habit.category || colorLabel}`
                              : ""}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Consistent quiet meta area so card heights align */}
                    <div className="min-h-[24px] flex flex-wrap items-center gap-1.5">
                      {habit.doneToday && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-accent-soft text-accent-text border border-accent-line">
                          <span aria-hidden="true">✓</span>
                          <span>Done today</span>
                        </span>
                      )}
                      {habit.skippedToday && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-surface-elevated text-ink-muted border border-line">
                          <span aria-hidden="true">»</span>
                          <span>Skipped today</span>
                        </span>
                      )}
                      {isNotToday && (
                        <span className="inline-block px-2 py-0.5 rounded-md text-xs font-medium text-ink-muted bg-surface-elevated border border-border-subtle">
                          Not today
                        </span>
                      )}
                      {habit.minVersion && (
                        <span className="inline-block px-2 py-0.5 rounded-md text-xs text-ink-muted bg-surface-elevated border border-border-subtle truncate max-w-full">
                          Min: {habit.minVersion}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Streak & Actions Footer */}
                  <div className="space-y-3 pt-3 border-t border-line">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-ink-muted inline-flex items-center gap-1.5 tabular-nums">
                        <Flame className="w-3.5 h-3.5 text-ink-subtle" strokeWidth={1.5} aria-hidden="true" />
                        <span>
                          {formatStreakText(habit)} · Best {habit.bestStreak ?? 0}
                        </span>
                      </span>

                      <button
                        type="button"
                        onClick={() => setOverlayHabitId(habit._id)}
                        aria-label={`View streak for ${habit.name}`}
                        className="hf-control min-h-[28px] px-2 py-1 rounded-md text-xs font-medium text-accent-text hover:bg-accent-soft inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <span>Streak</span>
                        <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditDialog(habit)}
                        aria-label={`Edit ${habit.name}`}
                        className="hf-control flex-1 min-h-[36px] px-3 rounded-lg bg-surface-elevated border border-line text-xs font-medium text-ink hover:border-line-strong inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                        <span>Edit</span>
                      </button>

                      {!showArchived ? (
                        <button
                          type="button"
                          onClick={() => handleArchiveHabit(habit)}
                          aria-label={`Archive ${habit.name}`}
                          className="hf-control flex-1 min-h-[36px] px-3 rounded-lg bg-surface-elevated border border-line text-xs font-medium text-ink-muted hover:text-ink hover:border-line-strong inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Archive className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                          <span>Archive</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleRestoreHabit(habit)}
                          aria-label={`Restore ${habit.name}`}
                          className="hf-control flex-1 min-h-[36px] px-3 rounded-lg bg-accent hover:bg-accent-hover text-accent-ink text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                          <span>Restore</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDeleteHabit(habit._id)}
                        aria-label={`Delete ${habit.name}`}
                        className="hf-control min-w-[36px] min-h-[36px] rounded-lg bg-surface-elevated border border-line text-ink-muted hover:text-danger hover:bg-danger-soft hover:border-danger-line inline-flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Pagination */}
      {!loading && habits.length > 0 && pagination.totalPages > 1 && (
        <div className="bg-surface border border-line rounded-xl p-4 flex items-center justify-between text-xs text-ink-muted">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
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
            onClick={() =>
              setPage((p) => Math.min(pagination.totalPages, p + 1))
            }
            disabled={pagination.currentPage >= pagination.totalPages}
            className="hf-control min-h-[36px] px-3 py-1.5 rounded-lg border border-line hover:bg-surface-elevated disabled:opacity-40 inline-flex items-center gap-1 font-medium cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Create / Edit Habit Dialog */}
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

      {/* Per-Habit 12-Week Streak Overlay */}
      <HabitStreakOverlay
        habit={overlayHabit}
        onClose={() => setOverlayHabitId(null)}
        onEdit={openEditDialog}
        onArchive={handleArchiveHabit}
        onRestore={handleRestoreHabit}
        onDelete={handleDeleteHabit}
        onToggleComplete={handleToggleComplete}
      />
    </m.div>
  );
}
