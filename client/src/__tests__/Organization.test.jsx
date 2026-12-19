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
import MyHabits from "../pages/MyHabits";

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

const mockUser = {
  _id: "user-1",
  username: "alice",
  email: "alice@example.com",
  role: "user",
  timezone: "UTC",
  profilePicture: { url: "", public_id: "" },
};

describe("T-11 Organization (categories, colors with icons, filters, archive/unarchive)", () => {
  test("creates a habit with category and labeled color in HabitFormDialog and renders category badge with icon and label", async () => {
    let habits = [];
    let createdPayload = null;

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
      http.post("*/api/v1/habits", async ({ request }) => {
        createdPayload = await request.json();
        const created = {
          _id: "h-org-1",
          name: createdPayload.name,
          schedule: createdPayload.schedule,
          category: createdPayload.category,
          color: createdPayload.color,
          currentStreak: 0,
          bestStreak: 0,
          doneToday: false,
          skippedToday: false,
          dueToday: true,
          periodProgress: null,
          archivedAt: null,
        };
        habits = [created];
        return HttpResponse.json({ message: "Created", data: created }, { status: 201 });
      })
    );

    const user = userEvent.setup();
    renderDashboard();

    await user.click(await screen.findByRole("button", { name: /add new habit/i }));
    const dialog = await screen.findByRole("dialog", { name: /add new habit/i });

    await user.type(within(dialog).getByLabelText(/habit name/i), "Hydrate");
    await user.click(within(dialog).getByRole("radio", { name: /health/i }));
    await user.click(within(dialog).getByRole("radio", { name: /teal/i }));
    await user.click(within(dialog).getByRole("button", { name: /create habit/i }));

    await waitFor(() => {
      expect(createdPayload).toMatchObject({
        name: "Hydrate",
        category: "Health",
        color: expect.stringMatching(/^#/),
      });
    });

    const card = await screen.findByRole("article");
    expect(within(card).getByText("Hydrate")).toBeInTheDocument();
    expect(within(card).getByText("Health")).toBeInTheDocument();
  });

  test("filters habits by category and search, archives a habit out of Today view, and restores it from Archived view", async () => {
    let habits = [
      {
        _id: "h-1",
        name: "Morning Run",
        category: "Fitness",
        color: "#0D9488",
        schedule: { type: "daily" },
        currentStreak: 5,
        bestStreak: 8,
        doneToday: false,
        skippedToday: false,
        dueToday: true,
        periodProgress: null,
        archivedAt: null,
      },
      {
        _id: "h-2",
        name: "Read Book",
        category: "Learning",
        color: "#4F46E5",
        schedule: { type: "daily" },
        currentStreak: 3,
        bestStreak: 4,
        doneToday: false,
        skippedToday: false,
        dueToday: true,
        periodProgress: null,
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
            limit: 20,
          },
        });
      }),
      http.put("*/api/v1/habits/:id", async ({ params, request }) => {
        const body = await request.json();
        habits = habits.map((h) => {
          if (h._id !== params.id) return h;
          return {
            ...h,
            ...body,
            archivedAt:
              body.archived === true
                ? "2026-12-12T10:00:00.000Z"
                : body.archived === false
                ? null
                : h.archivedAt,
          };
        });
        return HttpResponse.json({
          message: "Updated",
          data: habits.find((h) => h._id === params.id),
        });
      })
    );

    const user = userEvent.setup();
    const { unmount } = renderDashboard();

    expect(await screen.findByText("Morning Run")).toBeInTheDocument();
    expect(screen.getByText("Read Book")).toBeInTheDocument();

    // Filter by category = Learning
    await user.selectOptions(screen.getByLabelText(/filter by category/i), "Learning");
    await waitFor(() => {
      expect(screen.queryByText("Morning Run")).not.toBeInTheDocument();
      expect(screen.getByText("Read Book")).toBeInTheDocument();
    });

    // Clear category filter
    await user.selectOptions(screen.getByLabelText(/filter by category/i), "");
    expect(await screen.findByText("Morning Run")).toBeInTheDocument();

    // Archive Morning Run -> disappears from Today view
    await user.click(screen.getByRole("button", { name: /archive morning run/i }));
    await waitFor(() => {
      expect(screen.queryByText("Morning Run")).not.toBeInTheDocument();
    });

    // Search filter narrows down active habits on Today view
    await user.type(screen.getByLabelText(/search habits/i), "Book");
    await waitFor(() => {
      expect(screen.queryByText("Morning Run")).not.toBeInTheDocument();
      expect(screen.getByText("Read Book")).toBeInTheDocument();
    });
    unmount();

    // Switch to MyHabits Archived view -> Morning Run is shown with preserved streak, and can be restored
    renderMyHabits();
    await user.click(await screen.findByRole("button", { name: /archived/i }));
    expect(await screen.findByText("Morning Run")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /restore morning run/i }));
    await waitFor(() => {
      expect(screen.queryByText("Morning Run")).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /^active$/i }));
    expect(await screen.findByText("Morning Run")).toBeInTheDocument();
  });
});
