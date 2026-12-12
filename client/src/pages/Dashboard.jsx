import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import HabitDetail from "./HabitDetail";
import HabitFormDialog from "../features/habits/HabitFormDialog";
import NoteDialog from "../features/habits/NoteDialog";
import TodayView from "../features/habits/TodayView";
import OnboardingFlow from "../features/onboarding/OnboardingFlow";
import PushPermissionPrompt from "../features/reminders/PushPermissionPrompt";
import CategoryIcon from "../features/habits/CategoryIcon";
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
  <svg className="w-4 h-4 text-slate-400" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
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
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="min-h-screen w-full bg-[#f0fdfa] py-8 px-4 sm:px-8 font-sans text-slate-800"
    >
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Top Header & Search/Filter Section */}
        <div className="bg-white rounded-3xl p-6 shadow-xl shadow-teal-900/5 border border-teal-100/60 flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Today
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Track your consistency and maintain your daily streaks
              </p>
            </div>

            <button
              type="button"
              onClick={openCreateDialog}
              className="min-h-[44px] px-5 py-3 bg-teal-400 hover:bg-teal-500 text-slate-950 font-bold text-sm rounded-xl transition-colors shadow-md shadow-teal-400/20 flex items-center justify-center gap-2 self-start sm:self-auto cursor-pointer"
            >
              <PlusIcon />
              <span>Add New Habit</span>
            </button>
          </div>

          {/* Controls Bar: Search, Category, Sort, Archived Toggle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2 border-t border-slate-100">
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
                className="w-full min-h-[40px] pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors"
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
                className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors text-slate-700"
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
              <select
                aria-label="Sort by"
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setPage(1);
                }}
                className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors text-slate-700"
              >
                <option value="createdAt">Sort by Creation Date</option>
                <option value="name">Sort by Name</option>
                <option value="streak">Sort by Streak</option>
              </select>
            </div>

            <div>
              <select
                aria-label="Sort order"
                value={sortOrder}
                onChange={(e) => {
                  setSortOrder(e.target.value);
                  setPage(1);
                }}
                className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors text-slate-700"
              >
                <option value="asc">Ascending Order</option>
                <option value="desc">Descending Order</option>
              </select>
            </div>

            <div className="flex rounded-xl border border-slate-200 bg-slate-50/70 p-1 gap-1">
              <button
                type="button"
                aria-pressed={!showArchived}
                onClick={() => {
                  setShowArchived(false);
                  setPage(1);
                }}
                className={`flex-1 min-h-[32px] px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  !showArchived
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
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
                className={`flex-1 min-h-[32px] px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  showArchived
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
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
            <motion.div
              role="alert"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium text-center shadow-sm"
            >
              {displayErr}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Loading Spinner */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-16 gap-3" role="status">
            <div className="w-8 h-8 border-3 border-teal-400 border-t-transparent rounded-full animate-spin" />
            <p className="text-xs text-slate-500 font-medium">Fetching your habits...</p>
          </div>
        )}

        {/* Onboarding or Filter/Archived Empty State */}
        {!loading && habits.length === 0 && !debouncedSearch && !category && !showArchived && (
          <OnboardingFlow
            onCreateHabit={handleOnboardingCreate}
            onOpenCustomDialog={openCreateDialog}
            isSubmitting={createHabitMutation.isPending}
          />
        )}

        {!loading && habits.length === 0 && showArchived && (
          <div className="bg-white rounded-3xl p-12 text-center border border-teal-100/60 shadow-sm max-w-lg mx-auto my-8">
            <h2 className="text-lg font-bold text-slate-900 mb-1">No archived habits</h2>
            <p className="text-xs text-slate-500 mb-6">
              Habits you archive will appear here with their full streak and completion history.
            </p>
            <button
              type="button"
              onClick={() => setShowArchived(false)}
              className="min-h-[44px] px-5 py-3 bg-teal-400 hover:bg-teal-500 text-slate-950 font-bold text-xs rounded-xl transition-colors shadow-md shadow-teal-400/20 cursor-pointer"
            >
              Back to Active Habits
            </button>
          </div>
        )}

        {!loading && habits.length === 0 && !showArchived && (debouncedSearch || category) && (
          <div className="bg-white rounded-3xl p-12 text-center border border-teal-100/60 shadow-sm max-w-lg mx-auto my-8">
            <div className="w-16 h-16 bg-teal-50 text-teal-600 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-teal-100">
              <PlusIcon />
            </div>
            <h2 className="text-lg font-bold text-slate-900 mb-1">No habits found</h2>
            <p className="text-xs text-slate-500 mb-6">
              You don&apos;t have any habits registered matching your criteria. Click below to add one!
            </p>
            <button
              type="button"
              onClick={openCreateDialog}
              className="min-h-[44px] px-5 py-3 bg-teal-400 hover:bg-teal-500 text-slate-950 font-bold text-xs rounded-xl transition-colors shadow-md shadow-teal-400/20 cursor-pointer"
            >
              Add Your First Habit
            </button>
          </div>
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
                className="text-sm font-extrabold uppercase tracking-wider text-slate-700"
              >
                Archived habits
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-white text-slate-700 border border-slate-200">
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
                    className="bg-white rounded-2xl p-5 shadow-lg shadow-teal-900/5 border border-slate-200/80 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide text-slate-700 bg-slate-100 border border-slate-200">
                          {formatScheduleLabel(item.schedule)}
                        </span>
                        {(item.category || colorLabel) && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-slate-700 bg-slate-50 border border-slate-200">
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
                      <h3 className="text-base font-bold text-slate-900 line-clamp-1">
                        {item.name}
                      </h3>
                      <p className="text-xs font-semibold text-slate-600">
                        {formatStreakText(item)} (Best: {item.bestStreak ?? 0})
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleRestoreHabit(item)}
                        aria-label={`Restore ${item.name}`}
                        className="flex-1 min-h-[44px] py-2.5 px-4 rounded-xl bg-teal-400 hover:bg-teal-500 text-slate-950 font-bold text-xs transition-colors cursor-pointer"
                      >
                        Restore
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item._id)}
                        aria-label={`Delete ${item.name}`}
                        className="min-h-[44px] py-2.5 px-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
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
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <button
              type="button"
              onClick={handlePrev}
              disabled={pagination.currentPage <= 1}
              className="min-h-[36px] px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:hover:bg-white transition-colors flex items-center gap-1 font-semibold"
            >
              <ChevronLeftIcon />
              <span>Previous</span>
            </button>

            <span className="font-semibold text-slate-700">
              Page {pagination.currentPage} of {pagination.totalPages}
            </span>

            <button
              type="button"
              onClick={handleNext}
              disabled={pagination.currentPage >= pagination.totalPages}
              className="min-h-[36px] px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:hover:bg-white transition-colors flex items-center gap-1 font-semibold"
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
          <HabitDetail
            habit={selectedHabit}
            onClose={() => setSelectedHabitId(null)}
          />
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
    </motion.div>
  );
};

export default Dashboard;
