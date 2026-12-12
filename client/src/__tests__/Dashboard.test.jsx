import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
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

    const completeBtn = await screen.findByRole("button", { name: /complete today/i });
    expect(screen.getByText(/streak:\s*2\s*days/i)).toBeInTheDocument();

    // Click to check in: UI should update immediately before PUT resolves
    await user.click(completeBtn);

    expect(screen.getByRole("button", { name: /done today/i })).toBeInTheDocument();
    expect(screen.getByText(/streak:\s*3\s*days/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(putCalled).toBe(true);
    });

    // Click to uncheck: UI should update immediately before DELETE resolves
    await user.click(screen.getByRole("button", { name: /done today/i }));

    expect(screen.getByRole("button", { name: /complete today/i })).toBeInTheDocument();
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

    const completeBtn = await screen.findByRole("button", { name: /complete today/i });
    await user.click(completeBtn);

    // Immediately optimistic
    expect(screen.getByRole("button", { name: /done today/i })).toBeInTheDocument();

    // Rolls back and displays sonner toast
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /complete today/i })).toBeInTheDocument();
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
});
