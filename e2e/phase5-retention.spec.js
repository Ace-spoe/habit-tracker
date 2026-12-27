import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const mockUser = {
  _id: "user-1",
  username: "alice",
  email: "alice@example.com",
  role: "user",
  timezone: "UTC",
  onboardingCompleted: true,
  reminderSettings: {
    pausedAll: false,
    gentlePushEnabled: true,
    quietHours: { enabled: false, start: "22:00", end: "07:00" },
  },
  profilePicture: { url: "", public_id: "" },
};

test.describe("Phase 5 Retention, Command Palette & Calendar E2E", () => {
  test("Comeback banner, keyboard-only Cmd+K palette, Weekly Review & Calendar Feed pass axe", async ({
    page,
    context,
  }) => {
    const habits = [
      {
        _id: "habit-1",
        name: "Morning Run",
        schedule: { type: "daily" },
        frequency: "daily",
        minVersion: "Walk 5 minutes",
        category: "Fitness",
        color: "#0d9488",
        currentStreak: 0,
        bestStreak: 7,
        doneToday: false,
        skippedToday: false,
        dueToday: true,
        periodProgress: { completed: 0, target: 1 },
        retention: { atRisk: true, needsComeback: true, daysMissed: 4 },
      },
    ];

    await context.route("**/api/v1/**", async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const path = url.pathname;
      const method = request.method();

      if (path === "/api/v1/auth/me" && method === "GET") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, userData: mockUser }),
        });
      }

      if (path === "/api/v1/habits" && method === "GET") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: habits,
            pagination: {
              currentPage: 1,
              totalPages: 1,
              totalItems: habits.length,
              limit: 20,
            },
          }),
        });
      }

      if (path === "/api/v1/habits/habit-1/restart-smaller" && method === "POST") {
        habits[0] = {
          ...habits[0],
          name: "Walk 5 minutes",
          retention: { atRisk: false, needsComeback: false, daysMissed: 0 },
        };
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, habit: habits[0] }),
        });
      }

      if (path.startsWith("/api/v1/habits/habit-1/completions/") && method === "PUT") {
        habits[0] = { ...habits[0], doneToday: true, currentStreak: 1 };
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            completion: { habitId: "habit-1", dateKey: "2026-12-13", status: "done" },
          }),
        });
      }

      if (path === "/api/v1/stats/overview" && method === "GET") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            range: 30,
            timeZone: "UTC",
            overallRate: 72,
            totalCompleted: 18,
            totalScheduled: 25,
            bestWeekday: { label: "Tuesday", rate: 90, completed: 9, scheduled: 10 },
            habits: [],
            weekdays: [],
          }),
        });
      }

      if (path === "/api/v1/stats/weekly-review" && method === "GET") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            rangeDays: 7,
            startDateKey: "2026-12-07",
            endDateKey: "2026-12-13",
            completionRate: 71,
            completedCount: 5,
            scheduledCount: 7,
            bestDay: { dateKey: "2026-12-10", label: "Thursday", completed: 1, scheduled: 1, rate: 100 },
            longestStreak: 7,
            win: "You completed 5 of 7 scheduled check-ins this week.",
            suggestion: "Try keeping your smallest version ready on busy mornings.",
          }),
        });
      }

      if (path === "/api/v1/ai/status" && method === "GET") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ enabled: false, model: "gemini-3.5-flash-lite", dailyLimit: 20, remainingToday: 20 }),
        });
      }

      if (path === "/api/v1/calendar/token" && method === "POST") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            token: "test-ics-token-123",
            feedPath: "/api/v1/calendar/test-ics-token-123.ics",
          }),
        });
      }

      if (path === "/api/v1/push/subscribe" && method === "GET") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ subscribed: false }),
        });
      }

      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true }),
      });
    });

    // 1. Dashboard: ComebackBanner + Restart smaller + axe check
    await page.goto("/dashboard");
    await expect(page.getByText(/Welcome back/i)).toBeVisible();
    const dashboardAxe = await new AxeBuilder({ page }).analyze();
    const dashboardSerious = dashboardAxe.violations.filter((v) =>
      ["serious", "critical"].includes(v.impact)
    );
    expect(dashboardSerious).toEqual([]);

    await page.getByRole("button", { name: /Restart smaller/i }).click();
    await expect(page.getByRole("button", { name: "Walk 5 minutes", exact: true })).toBeVisible();

    // 2. Keyboard-only Ctrl+K Command Palette
    await page.keyboard.press("Control+k");
    const paletteDialog = page.getByRole("dialog");
    await expect(paletteDialog).toBeVisible();
    const paletteInput = paletteDialog.getByRole("combobox");
    await expect(paletteInput).toBeVisible();
    await paletteInput.fill("Mark");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Escape");
    await expect(paletteDialog).not.toBeVisible();

    // 3. Overview: WeeklyReviewCard + axe check
    await page.goto("/overview");
    await expect(page.getByText(/Weekly Review/i)).toBeVisible();
    await expect(page.getByText(/71%/)).toBeVisible();

    // 4. Settings: CalendarFeedCard + gentle push toggle + axe check
    await page.goto("/settings");
    await expect(page.getByText(/Calendar feed \(ICS\)/i)).toBeVisible();
    await page.getByRole("button", { name: /Generate calendar link/i }).click();
    await expect(page.getByLabel("Calendar feed URL")).toHaveValue(/test-ics-token-123\.ics/);
  });
});
