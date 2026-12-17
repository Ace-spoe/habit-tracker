import { describe, expect, test } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { Toaster } from "sonner";
import { http, HttpResponse } from "msw";
import { AuthProvider } from "../context/AuthContext";
import { server } from "../test/mocks/server";
import { createQueryClient } from "../lib/queryClient";
import Dashboard from "../pages/Dashboard";

function renderDashboard() {
  const queryClient = createQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <AuthProvider>
          <Dashboard />
          <Toaster />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const mockUser = {
  _id: "user-1",
  username: "alice",
  email: "alice@example.com",
  role: "user",
  timezone: "UTC",
  profilePicture: { url: "", public_id: "" },
};

function getTodayIsoWeekday() {
  const day = new Date().getUTCDay();
  return day === 0 ? 7 : day;
}

describe("T-08 Schedules and Today view", () => {
  test("groups habits into Due today, Done, and Not today, and supports quick add", async () => {
    const todayWeekday = getTodayIsoWeekday();
    const offWeekday = todayWeekday === 7 ? 1 : todayWeekday + 1;

    const habits = [
      {
        _id: "h-due",
        name: "Drink Water",
        schedule: { type: "daily" },
        currentStreak: 4,
        bestStreak: 7,
        doneToday: false,
        skippedToday: false,
        dueToday: true,
        periodProgress: null,
      },
      {
        _id: "h-done",
        name: "Read 20 Pages",
        schedule: { type: "daily" },
        currentStreak: 2,
        bestStreak: 5,
        doneToday: true,
        skippedToday: false,
        dueToday: true,
        periodProgress: null,
      },
      {
        _id: "h-not-today",
        name: "Guitar Practice",
        schedule: { type: "weekdays", days: [offWeekday] },
        currentStreak: 1,
        bestStreak: 3,
        doneToday: false,
        skippedToday: false,
        dueToday: false,
        periodProgress: null,
      },
      {
        _id: "h-target-met",
        name: "Gym Sessions",
        schedule: { type: "timesPerWeek", target: 3 },
        currentStreak: 2,
        bestStreak: 2,
        doneToday: false,
        skippedToday: false,
        dueToday: false,
        periodProgress: { completed: 3, target: 3 },
      },
    ];

    let createdPayload = null;
    server.use(
      http.get("*/api/v1/auth/me", () =>
        HttpResponse.json({ success: true, userData: mockUser })
      ),
      http.get("*/api/v1/habits", () =>
        HttpResponse.json({
          data: habits,
          pagination: { currentPage: 1, totalPages: 1, totalItems: habits.length, limit: 10 },
        })
      ),
      http.post("*/api/v1/habits", async ({ request }) => {
        createdPayload = await request.json();
        const newHabit = {
          _id: "h-quick",
          name: createdPayload.name,
          schedule: createdPayload.schedule,
          currentStreak: 0,
          bestStreak: 0,
          doneToday: false,
          skippedToday: false,
          dueToday: true,
          periodProgress: null,
        };
        habits.push(newHabit);
        return HttpResponse.json({ message: "Created", data: newHabit }, { status: 201 });
      })
    );

    const user = userEvent.setup();
    renderDashboard();

    const dueSection = await screen.findByRole("region", { name: /due today/i });
    const doneSection = screen.getByRole("region", { name: /^done/i });
    const notTodaySection = screen.getByRole("region", { name: /not today/i });

    expect(within(dueSection).getByText("Drink Water")).toBeInTheDocument();
    expect(within(doneSection).getByText("Read 20 Pages")).toBeInTheDocument();
    expect(within(notTodaySection).getByText("Guitar Practice")).toBeInTheDocument();
    expect(within(notTodaySection).getByText("Gym Sessions")).toBeInTheDocument();

    // Quick add
    const quickInput = screen.getByLabelText(/quick add habit/i);
    await user.type(quickInput, "Stretch");
    await user.click(screen.getByRole("button", { name: /quick add/i }));

    await waitFor(() => {
      expect(createdPayload).toEqual({
        name: "Stretch",
        schedule: { type: "daily" },
      });
    });

    await waitFor(() => {
      expect(within(screen.getByRole("region", { name: /due today/i })).getByText("Stretch")).toBeInTheDocument();
    });
  });

  test("skip action is rendered and works for daily and weekdays only, not timesPerWeek or timesPerMonth", async () => {
    const todayWeekday = getTodayIsoWeekday();
    let habits = [
      {
        _id: "h-daily",
        name: "Daily Meditate",
        schedule: { type: "daily" },
        currentStreak: 3,
        bestStreak: 3,
        doneToday: false,
        skippedToday: false,
        dueToday: true,
        periodProgress: null,
      },
      {
        _id: "h-weekdays",
        name: "Weekday Run",
        schedule: { type: "weekdays", days: [todayWeekday] },
        currentStreak: 2,
        bestStreak: 4,
        doneToday: false,
        skippedToday: false,
        dueToday: true,
        periodProgress: null,
      },
      {
        _id: "h-weekly",
        name: "Weekly Swim",
        schedule: { type: "timesPerWeek", target: 2 },
        currentStreak: 1,
        bestStreak: 1,
        doneToday: false,
        skippedToday: false,
        dueToday: true,
        periodProgress: { completed: 0, target: 2 },
      },
      {
        _id: "h-monthly",
        name: "Monthly Review",
        schedule: { type: "timesPerMonth", target: 2 },
        currentStreak: 1,
        bestStreak: 1,
        doneToday: false,
        skippedToday: false,
        dueToday: true,
        periodProgress: { completed: 0, target: 2 },
      },
    ];

    let skipRequest = null;
    server.use(
      http.get("*/api/v1/auth/me", () =>
        HttpResponse.json({ success: true, userData: mockUser })
      ),
      http.get("*/api/v1/habits", () =>
        HttpResponse.json({
          data: habits,
          pagination: { currentPage: 1, totalPages: 1, totalItems: habits.length, limit: 10 },
        })
      ),
      http.put("*/api/v1/habits/:id/completions/:dateKey", async ({ params, request }) => {
        const body = await request.json();
        skipRequest = { id: params.id, dateKey: params.dateKey, body };
        habits = habits.map((h) =>
          h._id === params.id ? { ...h, skippedToday: body.status === "skipped" } : h
        );
        return HttpResponse.json({
          message: "Completion saved",
          data: { habitId: params.id, status: body.status },
        });
      })
    );

    const user = userEvent.setup();
    renderDashboard();

    await screen.findByText("Daily Meditate");

    // Skip buttons exist for daily and weekdays
    const skipDailyBtn = screen.getByRole("button", { name: /skip daily meditate/i });
    const skipWeekdaysBtn = screen.getByRole("button", { name: /skip weekday run/i });
    expect(skipDailyBtn).toBeInTheDocument();
    expect(skipWeekdaysBtn).toBeInTheDocument();

    // Skip buttons do NOT exist for timesPerWeek or timesPerMonth
    expect(screen.queryByRole("button", { name: /skip weekly swim/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /skip monthly review/i })).not.toBeInTheDocument();

    // Click Skip on Daily Meditate
    await user.click(skipDailyBtn);

    await waitFor(() => {
      expect(skipRequest).not.toBeNull();
      expect(skipRequest.id).toBe("h-daily");
      expect(skipRequest.body).toEqual({ status: "skipped" });
    });

    await waitFor(() => {
      const doneSection = screen.getByRole("region", { name: /^done/i });
      expect(within(doneSection).getByText("Daily Meditate")).toBeInTheDocument();
      expect(within(doneSection).getByText(/skipped today/i)).toBeInTheDocument();
    });
  });

  test("creates and edits habits with all 4 schedule types and validates inline errors", async () => {
    const createdPayloads = [];
    let updatedPayload = null;
    let habits = [];

    server.use(
      http.get("*/api/v1/auth/me", () =>
        HttpResponse.json({ success: true, userData: mockUser })
      ),
      http.get("*/api/v1/habits", () =>
        HttpResponse.json({
          data: habits,
          pagination: { currentPage: 1, totalPages: 1, totalItems: habits.length, limit: 10 },
        })
      ),
      http.post("*/api/v1/habits", async ({ request }) => {
        const body = await request.json();
        createdPayloads.push(body);
        const created = {
          _id: `h-${createdPayloads.length}`,
          name: body.name,
          schedule: body.schedule,
          currentStreak: 0,
          bestStreak: 0,
          doneToday: false,
          skippedToday: false,
          dueToday: true,
          periodProgress:
            body.schedule.type === "timesPerWeek" || body.schedule.type === "timesPerMonth"
              ? { completed: 0, target: body.schedule.target }
              : null,
        };
        habits = [...habits, created];
        return HttpResponse.json({ message: "Created", data: created }, { status: 201 });
      }),
      http.put("*/api/v1/habits/:id", async ({ params, request }) => {
        const body = await request.json();
        updatedPayload = { id: params.id, body };
        habits = habits.map((h) =>
          h._id === params.id ? { ...h, name: body.name, schedule: body.schedule } : h
        );
        return HttpResponse.json({
          message: "Updated",
          data: habits.find((h) => h._id === params.id),
        });
      })
    );

    const user = userEvent.setup();
    renderDashboard();

    // Open Add New Habit Radix Dialog
    const addButton = await screen.findByRole("button", { name: /add new habit/i });
    await user.click(addButton);

    const dialog = await screen.findByRole("dialog", { name: /add new habit/i });
    expect(dialog).toBeInTheDocument();

    // Submit empty -> inline validation error for habit name
    await user.click(within(dialog).getByRole("button", { name: /create habit/i }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      /habit name must be at least 2 characters/i
    );

    // 1. Create daily habit
    await user.type(within(dialog).getByLabelText(/habit name/i), "Morning Tea");
    await user.click(within(dialog).getByRole("radio", { name: /daily/i }));
    await user.click(within(dialog).getByRole("button", { name: /create habit/i }));

    await waitFor(() => {
      expect(createdPayloads[0]).toEqual({
        name: "Morning Tea",
        schedule: { type: "daily" },
      });
    });

    // 2. Create weekdays habit (with inline error when 0 days selected)
    await user.click(screen.getByRole("button", { name: /add new habit/i }));
    const dialog2 = await screen.findByRole("dialog", { name: /add new habit/i });
    await user.type(within(dialog2).getByLabelText(/habit name/i), "Strength Training");
    await user.click(within(dialog2).getByRole("radio", { name: /specific weekdays/i }));
    await user.click(within(dialog2).getByRole("button", { name: /create habit/i }));

    expect(await within(dialog2).findByRole("alert")).toHaveTextContent(
      /select at least one weekday/i
    );

    await user.click(within(dialog2).getByRole("checkbox", { name: /monday/i }));
    await user.click(within(dialog2).getByRole("checkbox", { name: /wednesday/i }));
    await user.click(within(dialog2).getByRole("checkbox", { name: /friday/i }));
    await user.click(within(dialog2).getByRole("button", { name: /create habit/i }));

    await waitFor(() => {
      expect(createdPayloads[1]).toEqual({
        name: "Strength Training",
        schedule: { type: "weekdays", days: [1, 3, 5] },
      });
    });

    // 3. Create timesPerWeek habit
    await user.click(screen.getByRole("button", { name: /add new habit/i }));
    const dialog3 = await screen.findByRole("dialog", { name: /add new habit/i });
    await user.type(within(dialog3).getByLabelText(/habit name/i), "Cardio");
    await user.click(within(dialog3).getByRole("radio", { name: /times per week/i }));
    const weekTargetInput = within(dialog3).getByRole("spinbutton", { name: /times per week/i });
    await user.clear(weekTargetInput);
    await user.type(weekTargetInput, "4");
    await user.click(within(dialog3).getByRole("button", { name: /create habit/i }));

    await waitFor(() => {
      expect(createdPayloads[2]).toEqual({
        name: "Cardio",
        schedule: { type: "timesPerWeek", target: 4 },
      });
    });

    // 4. Create timesPerMonth habit
    await user.click(screen.getByRole("button", { name: /add new habit/i }));
    const dialog4 = await screen.findByRole("dialog", { name: /add new habit/i });
    await user.type(within(dialog4).getByLabelText(/habit name/i), "Deep Clean");
    await user.click(within(dialog4).getByRole("radio", { name: /times per month/i }));
    const monthTargetInput = within(dialog4).getByRole("spinbutton", { name: /times per month/i });
    await user.clear(monthTargetInput);
    await user.type(monthTargetInput, "6");
    await user.click(within(dialog4).getByRole("button", { name: /create habit/i }));

    await waitFor(() => {
      expect(createdPayloads[3]).toEqual({
        name: "Deep Clean",
        schedule: { type: "timesPerMonth", target: 6 },
      });
    });

    // Edit "Morning Tea" to timesPerWeek 5
    const editBtn = await screen.findByRole("button", { name: /edit morning tea/i });
    await user.click(editBtn);

    const editDialog = await screen.findByRole("dialog", { name: /edit habit/i });
    const editNameInput = within(editDialog).getByLabelText(/habit name/i);
    await user.clear(editNameInput);
    await user.type(editNameInput, "Evening Tea");
    await user.click(within(editDialog).getByRole("radio", { name: /times per week/i }));
    const editTargetInput = within(editDialog).getByRole("spinbutton", { name: /times per week/i });
    await user.clear(editTargetInput);
    await user.type(editTargetInput, "5");
    await user.click(within(editDialog).getByRole("button", { name: /save changes/i }));

    await waitFor(() => {
      expect(updatedPayload).toEqual({
        id: "h-1",
        body: {
          name: "Evening Tea",
          schedule: { type: "timesPerWeek", target: 5 },
        },
      });
    });
  }, 30000);

  test("supports List/Cards toggle, 7-day rolling strip with interactive Today dot, optional icon picker, and habitflow:new-habit event", async () => {
    let habits = [
      {
        _id: "h-strip",
        name: "Morning Walk",
        category: "Health",
        schedule: { type: "daily" },
        currentStreak: 2,
        bestStreak: 5,
        doneToday: false,
        skippedToday: false,
        dueToday: true,
        periodProgress: null,
      },
    ];
    let createdPayload = null;
    let putCalled = false;

    server.use(
      http.get("*/api/v1/auth/me", () =>
        HttpResponse.json({ success: true, userData: mockUser })
      ),
      http.get("*/api/v1/habits", () =>
        HttpResponse.json({
          data: habits,
          pagination: { currentPage: 1, totalPages: 1, totalItems: habits.length, limit: 20 },
        })
      ),
      http.put("*/api/v1/habits/:id/completions/:dateKey", async () => {
        putCalled = true;
        habits = habits.map((h) =>
          h._id === "h-strip" ? { ...h, doneToday: true, currentStreak: 3 } : h
        );
        return HttpResponse.json({ message: "Saved", data: { status: "done" } });
      }),
      http.post("*/api/v1/habits", async ({ request }) => {
        createdPayload = await request.json();
        const created = {
          _id: "h-icon-1",
          name: createdPayload.name,
          icon: createdPayload.icon,
          schedule: createdPayload.schedule,
          currentStreak: 0,
          bestStreak: 0,
          doneToday: false,
          skippedToday: false,
          dueToday: true,
          periodProgress: null,
        };
        habits = [...habits, created];
        return HttpResponse.json({ message: "Created", data: created }, { status: 201 });
      })
    );

    const user = userEvent.setup();
    renderDashboard();

    await screen.findByRole("button", { name: "Morning Walk", exact: true });

    // List / Cards view mode toggle
    const listBtn = screen.getByRole("button", { name: /^list$/i });
    const cardsBtn = screen.getByRole("button", { name: /^cards$/i });
    expect(listBtn).toHaveAttribute("aria-pressed", "true");
    await user.click(cardsBtn);
    expect(cardsBtn).toHaveAttribute("aria-pressed", "true");

    // 7-day rolling strip: interactive Today dot checks in Today
    const todayDotBtn = screen.getByRole("button", {
      name: /today status for morning walk/i,
    });
    await user.click(todayDotBtn);
    await waitFor(() => {
      expect(putCalled).toBe(true);
    });

    // Global habitflow:new-habit event opens HabitFormDialog with optional icon picker
    const newHabitEvent = new CustomEvent("habitflow:new-habit", { cancelable: true });
    window.dispatchEvent(newHabitEvent);
    expect(newHabitEvent.defaultPrevented).toBe(true);

    const dialog = await screen.findByRole("dialog", { name: /add new habit/i });
    await user.type(within(dialog).getByLabelText(/habit name/i), "Hydration");
    await user.click(within(dialog).getByRole("button", { name: /hydration icon/i }));
    await user.click(within(dialog).getByRole("button", { name: /create habit/i }));

    await waitFor(() => {
      expect(createdPayload).toEqual({
        name: "Hydration",
        schedule: { type: "daily" },
        icon: "droplet",
      });
    });
  });
});
