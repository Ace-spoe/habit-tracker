import { describe, expect, test } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { http, HttpResponse } from "msw";
import { AuthProvider } from "../context/AuthContext";
import { server } from "../test/mocks/server";
import { createQueryClient } from "../lib/queryClient";
import Overview from "../pages/Overview";

const mockUser = {
  _id: "user-1",
  username: "alice",
  email: "alice@example.com",
  role: "user",
  timezone: "America/New_York",
};

function renderOverview() {
  const queryClient = createQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <AuthProvider>
          <Overview />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("Overview page", () => {
  test("renders completion rate, best weekday, per-habit adherence, and switches 7/30/90 ranges", async () => {
    const requestedRanges = [];

    server.use(
      http.get("*/api/v1/auth/me", () => {
        return HttpResponse.json({ success: true, userData: mockUser });
      }),
      http.get("*/api/v1/stats/overview", ({ request }) => {
        const url = new URL(request.url);
        const range = Number(url.searchParams.get("range") || "30");
        requestedRanges.push(range);

        if (range === 7) {
          return HttpResponse.json({
            range: 7,
            startDate: "2026-04-06",
            endDate: "2026-04-12",
            timeZone: "America/New_York",
            overallRate: 85,
            totalCompleted: 11,
            totalScheduled: 13,
            bestWeekday: {
              weekday: 3,
              label: "Wednesday",
              shortLabel: "Wed",
              rate: 100,
              completed: 2,
              scheduled: 2,
            },
            weekdays: [],
            habits: [
              {
                habitId: "h1",
                name: "Drink Water",
                minVersion: "1 glass",
                schedule: { type: "daily" },
                adherenceRate: 86,
                completedCount: 6,
                scheduledCount: 7,
                skippedCount: 0,
              },
            ],
          });
        }

        if (range === 90) {
          return HttpResponse.json({
            range: 90,
            startDate: "2026-01-13",
            endDate: "2026-04-12",
            timeZone: "America/New_York",
            overallRate: 62,
            totalCompleted: 55,
            totalScheduled: 88,
            bestWeekday: {
              weekday: 1,
              label: "Monday",
              shortLabel: "Mon",
              rate: 90,
              completed: 9,
              scheduled: 10,
            },
            weekdays: [],
            habits: [
              {
                habitId: "h1",
                name: "Drink Water",
                minVersion: "1 glass",
                schedule: { type: "daily" },
                adherenceRate: 62,
                completedCount: 55,
                scheduledCount: 88,
                skippedCount: 2,
              },
            ],
          });
        }

        return HttpResponse.json({
          range: 30,
          startDate: "2026-03-14",
          endDate: "2026-04-12",
          timeZone: "America/New_York",
          overallRate: 74,
          totalCompleted: 20,
          totalScheduled: 27,
          bestWeekday: {
            weekday: 2,
            label: "Tuesday",
            shortLabel: "Tue",
            rate: 95,
            completed: 4,
            scheduled: 4,
          },
          weekdays: [],
          habits: [
            {
              habitId: "h1",
              name: "Drink Water",
              minVersion: "1 glass",
              schedule: { type: "daily" },
              adherenceRate: 74,
              completedCount: 20,
              scheduledCount: 27,
              skippedCount: 1,
            },
          ],
        });
      })
    );

    const user = userEvent.setup();
    renderOverview();

    // Default 30 days
    expect((await screen.findAllByText("74%")).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/tuesday/i)).toBeInTheDocument();
    expect(screen.getByText("Drink Water")).toBeInTheDocument();
    expect(screen.getByText(/min:\s*1 glass/i)).toBeInTheDocument();

    // Switch to 7 days
    await user.click(screen.getByRole("button", { name: /7 days/i }));
    expect(await screen.findByText("85%")).toBeInTheDocument();
    expect(screen.getByText(/wednesday/i)).toBeInTheDocument();

    // Switch to 90 days
    await user.click(screen.getByRole("button", { name: /90 days/i }));
    expect((await screen.findAllByText("62%")).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/monday/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(requestedRanges).toEqual([30, 7, 90]);
    });
  });

  test("renders empty state when user has no habits", async () => {
    server.use(
      http.get("*/api/v1/auth/me", () => {
        return HttpResponse.json({ success: true, userData: mockUser });
      }),
      http.get("*/api/v1/stats/overview", () => {
        return HttpResponse.json({
          range: 30,
          startDate: "2026-03-14",
          endDate: "2026-04-12",
          timeZone: "UTC",
          overallRate: 0,
          totalCompleted: 0,
          totalScheduled: 0,
          bestWeekday: null,
          weekdays: [],
          habits: [],
        });
      })
    );

    renderOverview();

    expect(await screen.findByText(/no habits to analyze yet/i)).toBeInTheDocument();
  });
});
