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
import Dashboard from "../pages/Dashboard";
import HabitDetail from "../pages/HabitDetail";

const mockUser = {
  _id: "user-1",
  username: "alice",
  email: "alice@example.com",
  role: "user",
  timezone: "UTC",
  profilePicture: { url: "", public_id: "" },
};

function renderWithProviders(ui) {
  const queryClient = createQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <AuthProvider>
          {ui}
          <Toaster />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

function shiftUtcDateKey(dateKey, delta) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta, 12, 0, 0));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

describe("T-09 Notes and the history view", () => {
  test("opens note dialog from TodayView and submits PUT /api/v1/habits/:id/completions/:dateKey with status and note", async () => {
    const todayKey = getTodayDateKey("UTC");
    let putRequest = null;

    const habits = [
      {
        _id: "h-1",
        name: "Morning Walk",
        schedule: { type: "daily" },
        currentStreak: 3,
        bestStreak: 5,
        doneToday: false,
        skippedToday: false,
        dueToday: true,
        periodProgress: null,
      },
    ];

    server.use(
      http.get("*/api/v1/auth/me", () =>
        HttpResponse.json({ success: true, userData: mockUser })
      ),
      http.get("*/api/v1/habits", () =>
        HttpResponse.json({
          data: habits,
          pagination: { currentPage: 1, totalPages: 1, totalItems: 1, limit: 20 },
        })
      ),
      http.put("*/api/v1/habits/:id/completions/:dateKey", async ({ params, request }) => {
        const body = await request.json();
        putRequest = { id: params.id, dateKey: params.dateKey, body };
        habits[0] = {
          ...habits[0],
          doneToday: body.status === "done",
          skippedToday: body.status === "skipped",
        };
        return HttpResponse.json({
          message: "Completion saved",
          data: { habitId: params.id, dateKey: params.dateKey, ...body },
        });
      })
    );

    const user = userEvent.setup();
    renderWithProviders(<Dashboard />);

    await screen.findByText("Morning Walk");

    const noteBtn = screen.getByRole("button", { name: /note.*morning walk|add.*note/i });
    await user.click(noteBtn);

    const dialog = await screen.findByRole("dialog", { name: /check-in note|note/i });
    expect(dialog).toBeInTheDocument();

    const textarea = within(dialog).getByLabelText(/note/i);
    await user.type(textarea, "Felt energized after 30 minutes");

    await user.click(within(dialog).getByRole("button", { name: /save/i }));

    await waitFor(() => {
      expect(putRequest).toEqual({
        id: "h-1",
        dateKey: todayKey,
        body: {
          status: "done",
          note: "Felt energized after 30 minutes",
        },
      });
    });
  });

  test("HabitDetail renders 12-week keyboard-accessible heatmap from GET /completions?from&to with non-color cues", async () => {
    const todayKey = getTodayDateKey("UTC");
    const yesterdayKey = shiftUtcDateKey(todayKey, -1);
    const twoDaysAgoKey = shiftUtcDateKey(todayKey, -2);
    let requestedUrl = "";

    const habit = {
      _id: "h-heat",
      name: "Read 20 Pages",
      schedule: { type: "daily" },
      currentStreak: 2,
      bestStreak: 6,
      doneToday: true,
      skippedToday: false,
    };

    const completions = [
      { _id: "c-1", habitId: "h-heat", dateKey: todayKey, status: "done", note: "Finished chapter 4" },
      { _id: "c-2", habitId: "h-heat", dateKey: yesterdayKey, status: "skipped", note: "Traveling" },
      { _id: "c-3", habitId: "h-heat", dateKey: twoDaysAgoKey, status: "done" },
    ];

    server.use(
      http.get("*/api/v1/auth/me", () =>
        HttpResponse.json({ success: true, userData: mockUser })
      ),
      http.get("*/api/v1/habits/:id/completions", ({ request }) => {
        requestedUrl = request.url;
        return HttpResponse.json({
          data: completions,
          range: { from: null, to: null },
        });
      })
    );

    renderWithProviders(<HabitDetail habit={habit} onClose={() => {}} />);

    await waitFor(() => {
      expect(requestedUrl).toContain("/api/v1/habits/h-heat/completions");
      expect(requestedUrl).toContain("from=");
      expect(requestedUrl).toContain("to=");
    });

    const heatmap = await screen.findByRole("region", { name: /12-week heatmap/i });
    const cells = within(heatmap).getAllByRole("button");
    expect(cells).toHaveLength(84);

    // Every cell is keyboard-focusable and has an accessible label
    for (const cell of cells) {
      expect(cell).toHaveAttribute("aria-label");
      expect(cell.getAttribute("aria-label").trim().length).toBeGreaterThan(5);
    }

    // Check specific status + note labels
    const doneWithNoteCell = cells.find((c) =>
      c.getAttribute("aria-label").includes("Finished chapter 4")
    );
    expect(doneWithNoteCell).toBeTruthy();
    expect(doneWithNoteCell.getAttribute("aria-label")).toMatch(/completed/i);

    const skippedWithNoteCell = cells.find((c) =>
      c.getAttribute("aria-label").includes("Traveling")
    );
    expect(skippedWithNoteCell).toBeTruthy();
    expect(skippedWithNoteCell.getAttribute("aria-label")).toMatch(/skipped/i);

    // Non-color-only legend & stats
    expect(screen.getByText(/current streak/i)).toBeInTheDocument();
    expect(screen.getByText(/best streak/i)).toBeInTheDocument();
    expect(screen.getByText(/completion rate/i)).toBeInTheDocument();
  });

  test("HabitDetail month calendar enforces strict Today-only editing (done/skipped/clear) and disables past and future days", async () => {
    const todayKey = getTodayDateKey("UTC");
    const yesterdayKey = shiftUtcDateKey(todayKey, -1);
    const threeDaysAgoKey = shiftUtcDateKey(todayKey, -3);
    const tomorrowKey = shiftUtcDateKey(todayKey, 1);

    const habit = {
      _id: "h-cal",
      name: "Meditate",
      schedule: { type: "daily" },
      currentStreak: 1,
      bestStreak: 4,
      doneToday: false,
      skippedToday: false,
    };

    let completions = [];
    const requests = [];

    server.use(
      http.get("*/api/v1/auth/me", () =>
        HttpResponse.json({ success: true, userData: mockUser })
      ),
      http.get("*/api/v1/habits/:id/completions", () =>
        HttpResponse.json({ data: completions, range: { from: null, to: null } })
      ),
      http.put("*/api/v1/habits/:id/completions/:dateKey", async ({ params, request }) => {
        const body = await request.json();
        requests.push({ method: "PUT", dateKey: params.dateKey, body });
        completions = [
          ...completions.filter((c) => c.dateKey !== params.dateKey),
          { _id: `c-${params.dateKey}`, habitId: params.id, dateKey: params.dateKey, ...body },
        ];
        return HttpResponse.json({ message: "Saved", data: body });
      }),
      http.delete("*/api/v1/habits/:id/completions/:dateKey", ({ params }) => {
        requests.push({ method: "DELETE", dateKey: params.dateKey });
        completions = completions.filter((c) => c.dateKey !== params.dateKey);
        return new HttpResponse(null, { status: 204 });
      })
    );

    const user = userEvent.setup();
    renderWithProviders(<HabitDetail habit={habit} onClose={() => {}} />);

    const calendar = await screen.findByRole("region", { name: /month calendar/i });

    // Today is enabled
    const todayBtn = within(calendar).getByRole("button", {
      name: new RegExp(todayKey),
    });
    expect(todayBtn).not.toBeDisabled();

    // Past days (yesterday, 3 days ago) in current month are disabled
    if (yesterdayKey.slice(0, 7) === todayKey.slice(0, 7)) {
      const yesterdayBtn = within(calendar).getByRole("button", {
        name: new RegExp(yesterdayKey),
      });
      expect(yesterdayBtn).toBeDisabled();
    }

    if (threeDaysAgoKey.slice(0, 7) === todayKey.slice(0, 7)) {
      const threeDaysAgoBtn = within(calendar).getByRole("button", {
        name: new RegExp(threeDaysAgoKey),
      });
      expect(threeDaysAgoBtn).toBeDisabled();
    }

    // Future day (if in current month) is disabled
    if (tomorrowKey.slice(0, 7) === todayKey.slice(0, 7)) {
      const futureBtn = within(calendar).getByRole("button", {
        name: new RegExp(tomorrowKey),
      });
      expect(futureBtn).toBeDisabled();
    }

    // Select Today and mark skipped
    await user.click(todayBtn);
    await user.click(within(calendar).getByRole("button", { name: /^skip$/i }));

    await waitFor(() => {
      expect(requests).toContainEqual({
        method: "PUT",
        dateKey: todayKey,
        body: { status: "skipped" },
      });
    });

    // Clear Today
    await user.click(within(calendar).getByRole("button", { name: /^clear$/i }));

    await waitFor(() => {
      expect(requests).toContainEqual({
        method: "DELETE",
        dateKey: todayKey,
      });
    });
  });

  test("HabitDetail displays a helpful empty state for new habits with no completions", async () => {
    const habit = {
      _id: "h-new",
      name: "Journal",
      schedule: { type: "daily" },
      currentStreak: 0,
      bestStreak: 0,
      doneToday: false,
      skippedToday: false,
    };

    server.use(
      http.get("*/api/v1/auth/me", () =>
        HttpResponse.json({ success: true, userData: mockUser })
      ),
      http.get("*/api/v1/habits/:id/completions", () =>
        HttpResponse.json({ data: [], range: { from: null, to: null } })
      )
    );

    renderWithProviders(<HabitDetail habit={habit} onClose={() => {}} />);

    expect(await screen.findByText(/no check-ins recorded yet/i)).toBeInTheDocument();
  });
});
