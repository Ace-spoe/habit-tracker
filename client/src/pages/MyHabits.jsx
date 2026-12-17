import { useEffect, useMemo, useState } from "react";
import { m, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowRight,
  faBoxArchive,
  faChevronLeft,
  faChevronRight,
  faFire,
  faPenToSquare,
  faPlus,
  faRotateLeft,
  faTrash,
} from "@fortawesome/free-solid-svg-icons";
import PageHero from "../components/PageHero";
import EmptyState from "../components/ui/EmptyState";
import { SkeletonCard } from "../components/ui/Skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/Select";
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

const SearchIcon = () => (
  <svg className="w-4 h-4 text-ink-subtle" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
  </svg>
);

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
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState("asc");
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
    sortBy,
    sortOrder,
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
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25 }}
      className="max-w-6xl mx-auto w-full space-y-5 font-sans text-ink"
    >
      {/* Hero + Filter Bar */}
      <div className="hf-glass-card rounded-3xl p-5 sm:p-6 space-y-5">
        <PageHero
          eyebrow="Habit Library"
          title="My Habits"
          subtitle="Search, organize, and tap any habit to open its 12-week streak board"
          rightSlot={
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Habit status filter"
                className="inline-flex rounded-xl p-1 hf-nested-card text-xs font-semibold"
              >
                <button
                  type="button"
                  aria-pressed={!showArchived}
                  onClick={() => {
                    setShowArchived(false);
                    setOverlayHabitId(null);
                    setPage(1);
                  }}
                  className={`min-h-[36px] px-3 rounded-lg transition-colors cursor-pointer ${
                    !showArchived
                      ? "bg-accent text-accent-ink"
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
                    setOverlayHabitId(null);
                    setPage(1);
                  }}
                  className={`min-h-[36px] px-3 rounded-lg transition-colors cursor-pointer ${
                    showArchived
                      ? "bg-accent text-accent-ink"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  Archived
                </button>
              </div>

              <button
                type="button"
                onClick={openCreateDialog}
                className="hf-btn-lively min-h-[44px] px-4 sm:px-5 py-2.5 bg-accent hover:bg-accent-hover text-accent-ink font-bold text-xs sm:text-sm rounded-xl transition-colors shadow-sm inline-flex items-center gap-2 cursor-pointer"
              >
                <FontAwesomeIcon icon={faPlus} className="w-4 h-4" aria-hidden="true" />
                <span>Add New Habit</span>
              </button>
            </div>
          }
        />

        {/* Controls Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-border-subtle">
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
        </div>
      </div>

      {/* Error Alert */}
      <AnimatePresence>
        {displayErr && (
          <m.div
            role="alert"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="p-4 rounded-2xl bg-danger-soft border border-danger-line text-danger text-xs font-medium text-center"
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
          actionLabel="Back to Active Habits"
          onAction={() => setShowArchived(false)}
          className="max-w-lg mx-auto my-8"
        />
      )}

      {!loading && habits.length === 0 && !showArchived && (
        <EmptyState
          icon={<FontAwesomeIcon icon={faPlus} className="w-5 h-5" aria-hidden="true" />}
          title={debouncedSearch || category ? "No matching habits" : "No habits yet"}
          description={
            debouncedSearch || category
              ? "Try adjusting your search or category filter."
              : "Create your first habit to start building momentum."
          }
          actionLabel="Add New Habit"
          onAction={openCreateDialog}
          className="max-w-lg mx-auto my-8"
        />
      )}

      {/* Habit Cards Grid */}
      {!loading && habits.length > 0 && (
        <section aria-label={showArchived ? "Archived habits list" : "Active habits list"}>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {habits.map((habit) => {
              const colorLabel = getColorLabel(habit.color);
              const scheduleLabel = formatScheduleLabel(habit.schedule);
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
                  style={{
                    borderTopWidth: "3px",
                    borderTopColor: habit.color || "var(--hf-accent)",
                  }}
                  className="hf-btn-lively hf-glass-card rounded-3xl p-5 flex flex-col justify-between gap-4 cursor-pointer"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          aria-hidden="true"
                          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-accent-soft text-accent-soft-ink border border-accent-line/60"
                          style={
                            habit.color
                              ? { backgroundColor: `${habit.color}22`, color: habit.color }
                              : undefined
                          }
                        >
                          <CategoryIcon
                            icon={habit.icon}
                            category={habit.category || "Other"}
                            className="w-4 h-4"
                          />
                        </div>

                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => setOverlayHabitId(habit._id)}
                            className="text-left min-h-[24px] text-base font-semibold text-ink hover:text-accent-text transition-colors line-clamp-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer"
                          >
                            {habit.name}
                          </button>
                          <p className="text-xs text-ink-muted truncate">
                            {scheduleLabel}
                            {habit.category || colorLabel
                              ? ` · ${habit.category || colorLabel}`
                              : ""}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Badges */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {isNotToday && (
                        <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-ink-muted hf-nested-card">
                          Not today
                        </span>
                      )}
                      {habit.doneToday && (
                        <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-accent-soft text-accent-soft-ink border border-accent-line">
                          Done today
                        </span>
                      )}
                      {habit.skippedToday && (
                        <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-warning-soft text-warning border border-warning-line">
                          Skipped today
                        </span>
                      )}
                      {habit.minVersion && (
                        <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] text-ink-muted hf-nested-card truncate max-w-full">
                          Min: {habit.minVersion}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Streak & View Streak Footer */}
                  <div className="space-y-3 pt-3 border-t border-border-subtle">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-warning inline-flex items-center gap-1.5">
                        <FontAwesomeIcon icon={faFire} className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {formatStreakText(habit)} · Best {habit.bestStreak ?? 0}
                        </span>
                      </span>

                      <button
                        type="button"
                        onClick={() => setOverlayHabitId(habit._id)}
                        aria-label={`View streak for ${habit.name}`}
                        className="min-h-[32px] px-2 py-1 rounded-lg text-xs font-semibold text-accent-text hover:bg-accent-soft inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>View Streak</span>
                        <FontAwesomeIcon icon={faArrowRight} className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditDialog(habit)}
                        aria-label={`Edit ${habit.name}`}
                        className="hf-btn-lively flex-1 min-h-[38px] px-3 py-1.5 rounded-xl hf-nested-card text-xs font-semibold text-ink hover:text-accent-text inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <FontAwesomeIcon icon={faPenToSquare} className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>

                      {!showArchived ? (
                        <button
                          type="button"
                          onClick={() => handleArchiveHabit(habit)}
                          aria-label={`Archive ${habit.name}`}
                          className="hf-btn-lively flex-1 min-h-[38px] px-3 py-1.5 rounded-xl hf-nested-card text-xs font-semibold text-ink-muted hover:text-warning inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <FontAwesomeIcon icon={faBoxArchive} className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Archive</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleRestoreHabit(habit)}
                          aria-label={`Restore ${habit.name}`}
                          className="hf-btn-lively flex-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-accent hover:bg-accent-hover text-accent-ink text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <FontAwesomeIcon icon={faRotateLeft} className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Restore</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDeleteHabit(habit._id)}
                        aria-label={`Delete ${habit.name}`}
                        className="hf-btn-lively min-w-[38px] min-h-[38px] px-3 py-1.5 rounded-xl hf-nested-card text-xs font-semibold text-ink-muted hover:text-danger hover:bg-danger-soft inline-flex items-center justify-center cursor-pointer"
                      >
                        <FontAwesomeIcon icon={faTrash} className="w-3.5 h-3.5" aria-hidden="true" />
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
        <div className="hf-glass-card rounded-2xl p-4 flex items-center justify-between text-xs text-ink-muted">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={pagination.currentPage <= 1}
            className="hf-btn-lively min-h-[36px] px-3 py-2 rounded-xl border border-line hover:bg-surface-muted disabled:opacity-40 inline-flex items-center gap-1.5 font-semibold cursor-pointer"
          >
            <FontAwesomeIcon icon={faChevronLeft} className="w-3 h-3" aria-hidden="true" />
            <span>Previous</span>
          </button>

          <span className="font-semibold text-ink">
            Page {pagination.currentPage} of {pagination.totalPages}
          </span>

          <button
            type="button"
            onClick={() =>
              setPage((p) => Math.min(pagination.totalPages, p + 1))
            }
            disabled={pagination.currentPage >= pagination.totalPages}
            className="hf-btn-lively min-h-[36px] px-3 py-2 rounded-xl border border-line hover:bg-surface-muted disabled:opacity-40 inline-flex items-center gap-1.5 font-semibold cursor-pointer"
          >
            <span>Next</span>
            <FontAwesomeIcon icon={faChevronRight} className="w-3 h-3" aria-hidden="true" />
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
