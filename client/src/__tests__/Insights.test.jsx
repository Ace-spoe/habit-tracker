import { describe, expect, test } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { http, HttpResponse } from "msw";
import { AuthProvider } from "../context/AuthContext";
import { server } from "../test/mocks/server";
import { createQueryClient } from "../lib/queryClient";
import Insights from "../pages/Insights";

const mockUser = {
  _id: "user-1",
  username: "alice",
  email: "alice@example.com",
  role: "user",
  timezone: "UTC",
};

function renderInsights() {
  const queryClient = createQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <AuthProvider>
          <Insights />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("Insights page", () => {
  test("renders KPIs, Completion Pie, Weekly Rings, Completion Curve, WeeklyReviewCard, switches 1/7/30/90 granularities and Overview/Habits tabs", async () => {
    const requestedRanges = [];

    server.use(
      http.get("*/api/v1/auth/me", () => {
        return HttpResponse.json({ success: true, userData: mockUser });
      }),
      http.get("*/api/v1/ai/status", () => {
        return HttpResponse.json({ enabled: false, model: null });
      }),
      http.get("*/api/v1/stats/weekly-review", () => {
        return HttpResponse.json({
          startDateKey: "2026-12-11",
          endDateKey: "2026-12-17",
          completionRate: 82,
          completedCount: 14,
          scheduledCount: 17,
          longestStreak: 12,
          bestDay: { label: "Tuesday", completed: 3, rate: 100 },
          win: "You kept a 12-day streak on Morning Walk.",
          suggestion: "Keep Deep Work Sprint anchored to 9:00 AM.",
        });
      }),
      http.get("*/api/v1/stats/overview", ({ request }) => {
        const url = new URL(request.url);
        const range = Number(url.searchParams.get("range") || "30");
        requestedRanges.push(range);

        const byRange = {
          1: {
            overallRate: 100,
            totalCompleted: 2,
            totalScheduled: 2,
            pieBreakdown: { completed: 2, skipped: 0, remaining: 0, total: 2 },
          },
          7: {
            overallRate: 85,
            totalCompleted: 11,
            totalScheduled: 13,
            pieBreakdown: { completed: 11, skipped: 1, remaining: 2, total: 14 },
          },
          30: {
            overallRate: 78,
            totalCompleted: 21,
            totalScheduled: 27,
            pieBreakdown: { completed: 21, skipped: 2, remaining: 6, total: 29 },
          },
          90: {
            overallRate: 64,
            totalCompleted: 58,
            totalScheduled: 90,
            pieBreakdown: { completed: 58, skipped: 4, remaining: 32, total: 94 },
          },
        };

        const active = byRange[range] || byRange[30];

        return HttpResponse.json({
          range,
          startDate: "2026-11-18",
          endDate: "2026-12-17",
          timeZone: "UTC",
          overallRate: active.overallRate,
          totalCompleted: active.totalCompleted,
          totalScheduled: active.totalScheduled,
          bestWeekday: {
            weekday: 2,
            label: "Tuesday",
            shortLabel: "Tue",
            rate: 95,
            completed: 4,
            scheduled: 4,
          },
          weekdays: [
            { weekday: 1, label: "Monday", shortLabel: "Mon", rate: 80, completed: 4, scheduled: 5 },
            { weekday: 2, label: "Tuesday", shortLabel: "Tue", rate: 95, completed: 4, scheduled: 4 },
            { weekday: 3, label: "Wednesday", shortLabel: "Wed", rate: 75, completed: 3, scheduled: 4 },
            { weekday: 4, label: "Thursday", shortLabel: "Thu", rate: 80, completed: 4, scheduled: 5 },
            { weekday: 5, label: "Friday", shortLabel: "Fri", rate: 67, completed: 2, scheduled: 3 },
            { weekday: 6, label: "Saturday", shortLabel: "Sat", rate: 67, completed: 2, scheduled: 3 },
            { weekday: 7, label: "Sunday", shortLabel: "Sun", rate: 67, completed: 2, scheduled: 3 },
          ],
          habits: [
            {
              habitId: "h1",
              name: "Morning Walk",
              category: "Health",
              minVersion: "10 min walk",
              schedule: { type: "daily" },
              adherenceRate: 88,
              completedCount: 22,
              scheduledCount: 25,
              skippedCount: 1,
            },
            {
              habitId: "h2",
              name: "Read 15 Pages",
              category: "Learning",
              minVersion: "2 pages",
              schedule: { type: "daily" },
              adherenceRate: 70,
              completedCount: 14,
              scheduledCount: 20,
              skippedCount: 0,
            },
          ],
          pieBreakdown: active.pieBreakdown,
          streakSummary: {
            todayCompleted: 1,
            todayScheduled: 2,
            currentBestStreak: 7,
            allTimeBestStreak: 14,
          },
          dailySeries: [
            { dateKey: "2026-12-15", completed: 2, skipped: 0, scheduled: 2, rate: 100 },
            { dateKey: "2026-12-16", completed: 1, skipped: 0, scheduled: 2, rate: 50 },
            { dateKey: "2026-12-17", completed: 1, skipped: 0, scheduled: 2, rate: 50 },
          ],
          weeklyRings: [
            { weekday: 7, shortLabel: "Sun", dateKey: "2026-12-11", completed: 1, scheduled: 2, rate: 50 },
            { weekday: 1, shortLabel: "Mon", dateKey: "2026-12-12", completed: 2, scheduled: 2, rate: 100 },
            { weekday: 2, shortLabel: "Tue", dateKey: "2026-12-13", completed: 2, scheduled: 2, rate: 100 },
            { weekday: 3, shortLabel: "Wed", dateKey: "2026-12-14", completed: 1, scheduled: 2, rate: 50 },
            { weekday: 4, shortLabel: "Thu", dateKey: "2026-12-15", completed: 2, scheduled: 2, rate: 100 },
            { weekday: 5, shortLabel: "Fri", dateKey: "2026-12-16", completed: 1, scheduled: 2, rate: 50 },
            { weekday: 6, shortLabel: "Sat", dateKey: "2026-12-17", completed: 1, scheduled: 2, rate: 50 },
          ],
        });
      })
    );

    const user = userEvent.setup();
    renderInsights();

    // Hero & 4 KPIs
    expect(await screen.findByRole("heading", { level: 1, name: "Insights" })).toBeInTheDocument();
    expect(await screen.findByText("1 / 2")).toBeInTheDocument();
    expect(screen.getByText("78%")).toBeInTheDocument();
    expect(screen.getByText("14 Days")).toBeInTheDocument();

    // Completion Pie SVG + legend
    const pieSection = screen.getByRole("region", { name: /period completion pie/i });
    expect(within(pieSection).getByText("Completed")).toBeInTheDocument();
    expect(within(pieSection).getByText("Skipped")).toBeInTheDocument();
    expect(within(pieSection).getByText("Remaining")).toBeInTheDocument();

    // Weekly Habit Status 7-day rings
    const ringsSection = screen.getByRole("region", { name: /weekly habit status/i });
    expect(within(ringsSection).getByText(/best:\s*tuesday \(95%\)/i)).toBeInTheDocument();
    expect(within(ringsSection).getByLabelText("Mon: 2 of 2 (100%)")).toBeInTheDocument();

    // Completion Curve & WeeklyReviewCard
    expect(
      screen.getByRole("img", { name: /completion curve from 2026-12-15 to 2026-12-17/i })
    ).toBeInTheDocument();
    expect(await screen.findByText(/you kept a 12-day streak/i)).toBeInTheDocument();

    // Switch to Daily (range=1)
    await user.click(screen.getByRole("button", { name: /^daily$/i }));
    expect(await screen.findByRole("region", { name: /daily completion pie/i })).toBeInTheDocument();
    expect(
      within(screen.getByRole("region", { name: /core performance metrics/i })).getByText("100%")
    ).toBeInTheDocument();

    // Switch to 7 days
    await user.click(screen.getByRole("button", { name: /7 days/i }));
    expect(await screen.findByText("85%")).toBeInTheDocument();

    // Switch to 90 days
    await user.click(screen.getByRole("button", { name: /90 days/i }));
    expect(await screen.findByText("64%")).toBeInTheDocument();

    await waitFor(() => {
      expect(requestedRanges).toEqual([30, 1, 7, 90]);
    });

    // Switch to Habits tab and search
    await user.click(screen.getByRole("tab", { name: "Habits" }));
    expect(await screen.findByText("Morning Walk")).toBeInTheDocument();
    expect(screen.getByText("Read 15 Pages")).toBeInTheDocument();
    expect(screen.getByText(/min:\s*10 min walk/i)).toBeInTheDocument();
    expect(screen.getByText("1 skipped")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Morning Walk adherence" })).toHaveAttribute(
      "aria-valuenow",
      "88"
    );

    const searchInput = screen.getByLabelText(/search habits/i);
    await user.type(searchInput, "Walk");
    expect(screen.getByText("Morning Walk")).toBeInTheDocument();
    expect(screen.queryByText("Read 15 Pages")).not.toBeInTheDocument();

    await user.clear(searchInput);
    await user.type(searchInput, "Nonexistent");
    expect(screen.getByText(/no matching habits/i)).toBeInTheDocument();
  });

  test("renders empty state on Habits tab when user has no habits", async () => {
    server.use(
      http.get("*/api/v1/auth/me", () => {
        return HttpResponse.json({ success: true, userData: mockUser });
      }),
      http.get("*/api/v1/ai/status", () => {
        return HttpResponse.json({ enabled: false });
      }),
      http.get("*/api/v1/stats/weekly-review", () => {
        return HttpResponse.json({
          completionRate: 0,
          completedCount: 0,
          scheduledCount: 0,
          longestStreak: 0,
          bestDay: null,
          win: "Start small.",
          suggestion: "Add one habit.",
        });
      }),
      http.get("*/api/v1/stats/overview", () => {
        return HttpResponse.json({
          range: 30,
          startDate: "2026-11-18",
          endDate: "2026-12-17",
          timeZone: "UTC",
          overallRate: 0,
          totalCompleted: 0,
          totalScheduled: 0,
          bestWeekday: null,
          weekdays: [],
          habits: [],
          pieBreakdown: { completed: 0, skipped: 0, remaining: 0, total: 0 },
          streakSummary: {
            todayCompleted: 0,
            todayScheduled: 0,
            currentBestStreak: 0,
            allTimeBestStreak: 0,
          },
          dailySeries: [],
          weeklyRings: [],
        });
      })
    );

    const user = userEvent.setup();
    renderInsights();

    expect(await screen.findByText(/no habits to analyze yet/i)).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Habits" }));
    expect(await screen.findByText(/no habits to analyze yet/i)).toBeInTheDocument();
  });
});
