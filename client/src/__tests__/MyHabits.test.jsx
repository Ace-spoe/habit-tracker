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
import { getTodayDateKey } from "../lib/dateKey";
import MyHabits from "../pages/MyHabits";

const mockUser = {
  _id: "user-1",
  username: "alice",
  email: "alice@example.com",
  role: "user",
  timezone: "UTC",
  profilePicture: { url: "", public_id: "" },
};

function renderMyHabits() {
  const queryClient = createQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <AuthProvider>
          <MyHabits />
          <Toaster />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("MyHabits page and HabitStreakOverlay", () => {
  test("renders habit cards, Not today badge, filters, and opens dismissible HabitStreakOverlay", async () => {
    const todayKey = getTodayDateKey("UTC");
    let habits = [
      {
        _id: "h-1",
        name: "Morning Walk",
        category: "Health",
        icon: "heart",
        minVersion: "10 min outside",
        schedule: { type: "daily" },
        currentStreak: 5,
        bestStreak: 12,
        doneToday: false,
        skippedToday: false,
        dueToday: true,
        archivedAt: null,
      },
      {
        _id: "h-2",
        name: "Weekend Guitar",
        category: "Creative",
        schedule: { type: "timesPerWeek", target: 2 },
        currentStreak: 3,
        bestStreak: 6,
        doneToday: false,
        skippedToday: false,
        dueToday: false,
        periodProgress: { completed: 2, target: 2 },
        archivedAt: null,
      },
    ];

    server.use(
      http.get("*/api/v1/auth/me", () =>
        HttpResponse.json({ success: true, userData: mockUser })
      ),
      http.get("*/api/v1/habits", ({ request }) => {
        const url = new URL(request.url);
        const archived = url.searchParams.get("archived") || "false";
        const category = url.searchParams.get("category") || "";
        const search = (url.searchParams.get("search") || "").toLowerCase();

        const filtered = habits.filter((h) => {
          const isArchived = Boolean(h.archivedAt);
          if (archived === "false" && isArchived) return false;
          if (archived === "true" && !isArchived) return false;
          if (category && h.category !== category) return false;
          if (search && !h.name.toLowerCase().includes(search)) return false;
          return true;
        });

        return HttpResponse.json({
          data: filtered,
          pagination: {
            currentPage: 1,
            totalPages: 1,
            totalItems: filtered.length,
            limit: 12,
          },
        });
      }),
      http.get("*/api/v1/habits/:id/completions", ({ params }) => {
        return HttpResponse.json({
          data: [
            {
              _id: "c-1",
              habitId: params.id,
              dateKey: todayKey,
              status: "done",
              note: "Felt focused today",
            },
          ],
          range: { from: null, to: null },
        });
      }),
      http.put("*/api/v1/habits/:id", async ({ params, request }) => {
        const body = await request.json();
        habits = habits.map((h) =>
          h._id === params.id
            ? {
                ...h,
                ...body,
                archivedAt:
                  body.archived === true
                    ? "2026-12-17T10:00:00.000Z"
                    : body.archived === false
                    ? null
                    : h.archivedAt,
              }
            : h
        );
        return HttpResponse.json({
          message: "Updated",
          data: habits.find((h) => h._id === params.id),
        });
      })
    );

    const user = userEvent.setup();
    renderMyHabits();

    expect(await screen.findByRole("heading", { level: 1, name: /my habits/i })).toBeInTheDocument();
    expect(await screen.findByText("Morning Walk")).toBeInTheDocument();
    expect(screen.getByText("Weekend Guitar")).toBeInTheDocument();
    expect(screen.getByText("Not today")).toBeInTheDocument();

    // Sort controls removed; clean 3-control bar present
    expect(screen.queryByLabelText(/sort by/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/sort order/i)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/search habits/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/filter by category/i)).toBeInTheDocument();
    const statusFilter = screen.getByRole("group", { name: /habit status filter/i });
    expect(within(statusFilter).getByRole("button", { name: /^active$/i })).toBeInTheDocument();
    expect(within(statusFilter).getByRole("button", { name: /^archived$/i })).toBeInTheDocument();

    // Open HabitStreakOverlay by clicking the habit card
    const morningWalkCard = screen.getByText("Morning Walk").closest("article");
    await user.click(morningWalkCard);
    const overlay = await screen.findByRole("dialog", { name: /morning walk/i });
    expect(within(overlay).getByRole("region", { name: /streak board \(12 weeks\)/i })).toBeInTheDocument();
    expect(within(overlay).getByText(/^current$/i)).toBeInTheDocument();
    expect(within(overlay).getByText(/^best$/i)).toBeInTheDocument();
    expect(within(overlay).getByText(/^rate$/i)).toBeInTheDocument();
    expect(within(overlay).getByText("10 min outside")).toBeInTheDocument();
    expect(
      await within(overlay).findByRole("button", { name: /: completed$/i })
    ).toBeInTheDocument();

    // Dismiss overlay via Close button
    await user.click(within(overlay).getByRole("button", { name: /^close$/i }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    // Category filter
    await user.selectOptions(screen.getByLabelText(/filter by category/i), "Creative");
    await waitFor(() => {
      expect(screen.queryByText("Morning Walk")).not.toBeInTheDocument();
      expect(screen.getByText("Weekend Guitar")).toBeInTheDocument();
    });

    await user.selectOptions(screen.getByLabelText(/filter by category/i), "");
    expect(await screen.findByText("Morning Walk")).toBeInTheDocument();

    // Archive and restore flow
    await user.click(screen.getByRole("button", { name: /archive morning walk/i }));
    await waitFor(() => {
      expect(screen.queryByText("Morning Walk")).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /^archived$/i }));
    expect(await screen.findByText("Morning Walk")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /restore morning walk/i }));
    await waitFor(() => {
      expect(screen.queryByText("Morning Walk")).not.toBeInTheDocument();
    });
  });

  test("opens HabitFormDialog when habitflow:new-habit window event is dispatched", async () => {
    server.use(
      http.get("*/api/v1/auth/me", () =>
        HttpResponse.json({ success: true, userData: mockUser })
      ),
      http.get("*/api/v1/habits", () =>
        HttpResponse.json({
          data: [],
          pagination: { currentPage: 1, totalPages: 1, totalItems: 0, limit: 12 },
        })
      )
    );

    renderMyHabits();
    await screen.findByRole("heading", { level: 1, name: /my habits/i });

    const event = new CustomEvent("habitflow:new-habit", { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);

    expect(await screen.findByRole("dialog", { name: /add new habit/i })).toBeInTheDocument();
  });
});
