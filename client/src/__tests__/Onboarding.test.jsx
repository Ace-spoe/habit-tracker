import { describe, expect, test } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { Toaster } from "sonner";
import { http, HttpResponse } from "msw";
import { AuthProvider } from "../context/AuthContext";
import { server } from "../test/mocks/server";
import { createQueryClient } from "../lib/queryClient";
import Dashboard from "../pages/Dashboard";

const mockUser = {
  _id: "user-1",
  username: "alice",
  email: "alice@example.com",
  role: "user",
  timezone: "UTC",
};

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

describe("T-10 Onboarding flow and minVersion", () => {
  test("shows starter templates with minVersion when user has 0 habits and allows immediate first check-in", async () => {
    let habitsList = [];
    let createdPayload = null;
    let checkInCalled = false;

    server.use(
      http.get("*/api/v1/auth/me", () => {
        return HttpResponse.json({ success: true, userData: mockUser });
      }),
      http.get("*/api/v1/habits", () => {
        return HttpResponse.json({
          data: habitsList,
          pagination: { currentPage: 1, totalPages: 1, totalItems: habitsList.length, limit: 20 },
        });
      }),
      http.post("*/api/v1/habits", async ({ request }) => {
        createdPayload = await request.json();
        const newHabit = {
          _id: "habit-onboard-1",
          name: createdPayload.name,
          schedule: createdPayload.schedule,
          minVersion: createdPayload.minVersion,
          frequency: "daily",
          currentStreak: 0,
          bestStreak: 0,
          doneToday: false,
          dueToday: true,
          skippedToday: false,
          periodProgress: null,
        };
        habitsList = [newHabit];
        return HttpResponse.json({ message: "Created", data: newHabit }, { status: 201 });
      }),
      http.put("*/api/v1/habits/habit-onboard-1/completions/:dateKey", async () => {
        checkInCalled = true;
        habitsList = habitsList.map((h) =>
          h._id === "habit-onboard-1" ? { ...h, doneToday: true, currentStreak: 1 } : h
        );
        return HttpResponse.json({
          message: "Completion saved",
          data: { habitId: "habit-onboard-1", status: "done" },
        });
      })
    );

    const user = userEvent.setup();
    renderDashboard();

    // Starter templates appear when user has 0 habits
    expect(await screen.findByText(/start your first habit/i)).toBeInTheDocument();
    const waterBtn = screen.getByRole("button", { name: /drink water/i });
    expect(screen.getByRole("button", { name: /walk/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /read/i })).toBeInTheDocument();

    // Select starter template
    await user.click(waterBtn);

    // Customize minVersion (2-minute version) and submit
    const minInput = screen.getByLabelText(/minimum version/i);
    expect(minInput).toHaveValue("Drink 1 glass of water");
    await user.clear(minInput);
    await user.type(minInput, "Take 3 sips of water");

    await user.click(screen.getByRole("button", { name: /start this habit/i }));

    await waitFor(() => {
      expect(createdPayload).toMatchObject({
        name: "Drink Water",
        schedule: { type: "daily" },
        minVersion: "Take 3 sips of water",
      });
    });

    // Habit is now on Dashboard with its minVersion and immediate check-in button
    expect(await screen.findByText(/min:\s*take 3 sips of water/i)).toBeInTheDocument();
    const completeBtn = await screen.findByRole("button", { name: /mark done: drink water/i });
    await user.click(completeBtn);

    await waitFor(() => {
      expect(checkInCalled).toBe(true);
    });
  });
});
