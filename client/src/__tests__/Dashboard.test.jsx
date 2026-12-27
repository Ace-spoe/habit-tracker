import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { Toaster } from "sonner";
import { http, HttpResponse, delay } from "msw";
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

const baseHabit = {
  _id: "habit-1",
  name: "Morning Run",
  schedule: { type: "daily" },
  frequency: "daily",
  currentStreak: 2,
  bestStreak: 5,
  doneToday: false,
  periodProgress: { completed: 0, target: 1 },
};

describe("Dashboard optimistic check-in", () => {
  test("optimistically checks in via PUT /api/v1/habits/:id/completions/:dateKey and unchecks via DELETE", async () => {
    let putCalled = false;
    let deleteCalled = false;
    let currentHabit = { ...baseHabit };

    server.use(
      http.get("*/api/v1/auth/me", () => {
        return HttpResponse.json({ success: true, userData: mockUser });
      }),
      http.get("*/api/v1/habits", () => {
        return HttpResponse.json({
          data: [currentHabit],
          pagination: { currentPage: 1, totalPages: 1, totalItems: 1, limit: 10 },
        });
      }),
      http.put("*/api/v1/habits/habit-1/completions/:dateKey", async ({ request }) => {
        const body = await request.json();
        expect(body).toEqual({ status: "done" });
        await delay(80);
        putCalled = true;
        currentHabit = { ...currentHabit, doneToday: true, currentStreak: 3 };
        return HttpResponse.json({
          message: "Completion saved",
          data: { habitId: "habit-1", status: "done" },
        });
      }),
      http.delete("*/api/v1/habits/habit-1/completions/:dateKey", async () => {
        await delay(80);
        deleteCalled = true;
        currentHabit = { ...currentHabit, doneToday: false, currentStreak: 2 };
        return new HttpResponse(null, { status: 204 });
      })
    );

    const user = userEvent.setup();
    renderDashboard();

    const completeBtn = await screen.findByRole("button", { name: /mark done: morning run/i });
    expect(screen.getByText(/streak:\s*2\s*days/i)).toBeInTheDocument();

    // Click to check in: UI should update immediately before PUT resolves
    await user.click(completeBtn);

    expect(screen.getByRole("button", { name: /done for morning run/i })).toBeInTheDocument();
    expect(screen.getByText(/streak:\s*3\s*days/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(putCalled).toBe(true);
    });

    // Click to uncheck: UI should update immediately before DELETE resolves
    await user.click(screen.getByRole("button", { name: /done for morning run/i }));

    expect(screen.getByRole("button", { name: /mark done: morning run/i })).toBeInTheDocument();
    expect(screen.getByText(/streak:\s*2\s*days/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(deleteCalled).toBe(true);
    });
  });

  test("rolls back optimistic check-in and shows sonner toast when server returns 500", async () => {
    server.use(
      http.get("*/api/v1/auth/me", () => {
        return HttpResponse.json({ success: true, userData: mockUser });
      }),
      http.get("*/api/v1/habits", () => {
        return HttpResponse.json({
          data: [{ ...baseHabit }],
          pagination: { currentPage: 1, totalPages: 1, totalItems: 1, limit: 10 },
        });
      }),
      http.put("*/api/v1/habits/habit-1/completions/:dateKey", async () => {
        await delay(50);
        return HttpResponse.json(
          { error: { code: "SERVER_ERROR", message: "Database write failed" } },
          { status: 500 }
        );
      })
    );

    const user = userEvent.setup();
    renderDashboard();

    const completeBtn = await screen.findByRole("button", { name: /mark done: morning run/i });
    await user.click(completeBtn);

    // Immediately optimistic
    expect(screen.getByRole("button", { name: /done for morning run/i })).toBeInTheDocument();

    // Rolls back and displays sonner toast
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /mark done: morning run/i })).toBeInTheDocument();
      expect(screen.getByText(/streak:\s*2\s*days/i)).toBeInTheDocument();
      expect(screen.getByText("Database write failed")).toBeInTheDocument();
    });
  });

  test("clears auth state when /api/v1/habits returns 401", async () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(
      http.get("*/api/v1/auth/me", () => {
        return HttpResponse.json({ success: true, userData: mockUser });
      }),
      http.get("*/api/v1/habits", () => {
        return HttpResponse.json(
          { error: { code: "UNAUTHORIZED", message: "Session expired" } },
          { status: 401 }
        );
      })
    );

    renderDashboard();

    await waitFor(() => {
      expect(screen.getByText("Session expired")).toBeInTheDocument();
    });
    consoleErrorSpy.mockRestore();
  });

  test("opens compact HabitStreakOverlay when clicking a habit and omits removed dashboard controls", async () => {
    const habitWithDetails = {
      ...baseHabit,
      category: "Health",
      minVersion: "5 min jog",
      currentStreak: 4,
      bestStreak: 9,
    };

    server.use(
      http.get("*/api/v1/auth/me", () => {
        return HttpResponse.json({ success: true, userData: mockUser });
      }),
      http.get("*/api/v1/habits", () => {
        return HttpResponse.json({
          data: [habitWithDetails],
          pagination: { currentPage: 1, totalPages: 1, totalItems: 1, limit: 20 },
        });
      }),
      http.get("*/api/v1/habits/habit-1/completions", () => {
        return HttpResponse.json({ data: [] });
      })
    );

    const user = userEvent.setup();
    renderDashboard();

    const habitBtn = await screen.findByRole("button", { name: "Morning Run" });

    // Removed controls are not present
    expect(screen.queryByPlaceholderText(/quick add a daily habit/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/sort by/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/sort order/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^archived$/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/habit inspector/i)).not.toBeInTheDocument();

    // Preserved controls are present
    expect(screen.getByLabelText(/search habits/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/filter by category/i)).toBeInTheDocument();

    // Completed Today accordion toggles
    const completedToggle = screen.getByRole("button", { name: /completed today/i });
    expect(completedToggle).toHaveAttribute("aria-expanded", "true");
    await user.click(completedToggle);
    expect(completedToggle).toHaveAttribute("aria-expanded", "false");

    // Clicking habit opens compact HabitStreakOverlay
    await user.click(habitBtn);
    const dialog = await screen.findByRole("dialog", { name: /morning run/i });
    expect(within(dialog).getByText("Daily · Health")).toBeInTheDocument();
    expect(within(dialog).getByText("Current")).toBeInTheDocument();
    expect(within(dialog).getByText("Best")).toBeInTheDocument();
    expect(within(dialog).getByText("Rate")).toBeInTheDocument();
    expect(within(dialog).getByRole("region", { name: /streak board \(12 weeks\)/i })).toBeInTheDocument();
    expect(within(dialog).getByText(/minimum version:/i)).toBeInTheDocument();
    expect(within(dialog).getByText("5 min jog")).toBeInTheDocument();

    // Close overlay via X button
    await user.click(within(dialog).getByRole("button", { name: /^close$/i }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });
});
