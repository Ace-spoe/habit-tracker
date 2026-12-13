import { useState } from "react";
import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import TodayView from "../features/habits/TodayView";
import HabitFormDialog from "../features/habits/HabitFormDialog";
import NoteDialog from "../features/habits/NoteDialog";

const sampleHabits = [
  {
    _id: "h-1",
    name: "Drink Water",
    schedule: { type: "daily" },
    currentStreak: 3,
    bestStreak: 5,
    doneToday: false,
    skippedToday: false,
    dueToday: true,
    periodProgress: null,
  },
  {
    _id: "h-2",
    name: "Morning Run",
    schedule: { type: "daily" },
    currentStreak: 2,
    bestStreak: 4,
    doneToday: false,
    skippedToday: false,
    dueToday: true,
    periodProgress: null,
  },
  {
    _id: "h-3",
    name: "Read 20 Pages",
    schedule: { type: "daily" },
    currentStreak: 5,
    bestStreak: 8,
    doneToday: true,
    skippedToday: false,
    dueToday: true,
    periodProgress: null,
  },
  {
    _id: "h-4",
    name: "Stretch",
    schedule: { type: "daily" },
    currentStreak: 1,
    bestStreak: 2,
    doneToday: false,
    skippedToday: true,
    dueToday: true,
    periodProgress: null,
  },
];

describe("T-18 Accessibility", () => {
  test("TodayView updates an aria-live='polite' region when checking in or skipping a habit", async () => {
    const user = userEvent.setup();
    const onToggleComplete = vi.fn();
    const onSkipHabit = vi.fn();

    render(
      <TodayView
        habits={sampleHabits}
        todayDateKey="2026-04-14"
        onQuickAdd={vi.fn()}
        onSelectHabit={vi.fn()}
        onEditHabit={vi.fn()}
        onDeleteHabit={vi.fn()}
        onToggleComplete={onToggleComplete}
        onSkipHabit={onSkipHabit}
        onOpenNote={vi.fn()}
      />
    );

    const liveRegion = document.querySelector('[aria-live="polite"]');
    expect(liveRegion).not.toBeNull();

    const completeButtons = screen.getAllByRole("button", { name: /complete today/i });
    await user.click(completeButtons[0]);

    expect(onToggleComplete).toHaveBeenCalledTimes(1);
    expect(liveRegion.textContent).toMatch(/Drink Water/i);
    expect(liveRegion.textContent).toMatch(/done/i);

    const skipButton = screen.getByRole("button", { name: /skip morning run today/i });
    await user.click(skipButton);

    expect(onSkipHabit).toHaveBeenCalledTimes(1);
    expect(liveRegion.textContent).toMatch(/Morning Run/i);
    expect(liveRegion.textContent).toMatch(/skip/i);
  });

  test("status indicators (done, skipped, streak) include text or icons, never color alone", () => {
    render(
      <TodayView
        habits={sampleHabits}
        todayDateKey="2026-04-14"
        onQuickAdd={vi.fn()}
        onSelectHabit={vi.fn()}
        onEditHabit={vi.fn()}
        onDeleteHabit={vi.fn()}
        onToggleComplete={vi.fn()}
        onSkipHabit={vi.fn()}
        onOpenNote={vi.fn()}
      />
    );

    // Done status has explicit text and SVG icon
    const doneButton = screen.getByRole("button", { name: /done today \(click to undo\)/i });
    expect(doneButton).toBeInTheDocument();
    expect(doneButton.querySelector("svg")).not.toBeNull();

    // Skipped status has explicit text badge and SVG icon
    expect(screen.getByText(/skipped today/i)).toBeInTheDocument();
    const undoSkipButton = screen.getByRole("button", { name: /undo skip/i });
    expect(undoSkipButton.querySelector("svg")).not.toBeNull();

    // Streak indicators include text (e.g. "Streak: 3 days") alongside flame icon
    expect(screen.getByText(/Streak: 3 days/i)).toBeInTheDocument();
    expect(screen.getByText(/Streak: 5 days/i)).toBeInTheDocument();
  });

  test("HabitFormDialog traps focus and returns focus to trigger on Escape", async () => {
    const user = userEvent.setup();

    function Wrapper() {
      const [open, setOpen] = useState(false);
      return (
        <div>
          <button type="button" onClick={() => setOpen(true)}>
            Open Habit Dialog
          </button>
          <HabitFormDialog
            open={open}
            onOpenChange={setOpen}
            onSubmit={vi.fn()}
          />
        </div>
      );
    }

    render(<Wrapper />);
    const trigger = screen.getByRole("button", { name: /open habit dialog/i });
    trigger.focus();
    await user.click(trigger);

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toBeInTheDocument();
    expect(dialog.contains(document.activeElement)).toBe(true);

    // Tabbing stays inside the dialog
    for (let i = 0; i < 15; i += 1) {
      await user.tab();
      expect(dialog.contains(document.activeElement)).toBe(true);
    }

    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(document.activeElement).toBe(trigger);
    });
  });

  test("NoteDialog traps focus and returns focus to trigger on Escape", async () => {
    const user = userEvent.setup();

    function Wrapper() {
      const [open, setOpen] = useState(false);
      return (
        <div>
          <button type="button" onClick={() => setOpen(true)}>
            Open Note Dialog
          </button>
          <NoteDialog
            open={open}
            onOpenChange={setOpen}
            habitName="Drink Water"
            dateKey="2026-04-14"
            onSubmit={vi.fn()}
          />
        </div>
      );
    }

    render(<Wrapper />);
    const trigger = screen.getByRole("button", { name: /open note dialog/i });
    trigger.focus();
    await user.click(trigger);

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toBeInTheDocument();
    expect(dialog.contains(document.activeElement)).toBe(true);

    for (let i = 0; i < 8; i += 1) {
      await user.tab();
      expect(dialog.contains(document.activeElement)).toBe(true);
    }

    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(document.activeElement).toBe(trigger);
    });
  });
});
