import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const mockUser = {
  _id: "user-1",
  username: "alice",
  email: "alice@example.com",
  role: "user",
  timezone: "UTC",
  onboardingCompleted: true,
  profilePicture: { url: "", public_id: "" },
};

const initialHabits = [
  {
    _id: "habit-1",
    name: "Morning Run",
    schedule: { type: "daily" },
    frequency: "daily",
    currentStreak: 2,
    bestStreak: 5,
    doneToday: false,
    skippedToday: false,
    periodProgress: { completed: 0, target: 1 },
  },
  {
    _id: "habit-2",
    name: "Read 20 Pages",
    schedule: { type: "daily" },
    frequency: "daily",
    currentStreak: 4,
    bestStreak: 10,
    doneToday: false,
    skippedToday: false,
    periodProgress: { completed: 0, target: 1 },
  },
  {
    _id: "habit-3",
    name: "Drink Water",
    schedule: { type: "daily" },
    frequency: "daily",
    currentStreak: 1,
    bestStreak: 3,
    doneToday: false,
    skippedToday: false,
    periodProgress: { completed: 0, target: 1 },
  },
];

test.describe("T-14 Offline check-in & Accessibility", () => {
  test("checks in 3 habits offline, survives reload, replays once online, and passes axe scan", async ({
    page,
    context,
  }) => {
    const completions = new Map();
    const putCounts = {
      "habit-1": 0,
      "habit-2": 0,
      "habit-3": 0,
    };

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
        const data = initialHabits.map((habit) => {
          const done = completions.has(habit._id);
          return {
            ...habit,
            doneToday: done,
            currentStreak: done ? habit.currentStreak + 1 : habit.currentStreak,
            periodProgress: {
              completed: done ? 1 : 0,
              target: 1,
            },
          };
        });
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data,
            pagination: { currentPage: 1, totalPages: 1, totalItems: 3, limit: 20 },
          }),
        });
      }

      if (path === "/api/v1/stats/overview" && method === "GET") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            totalHabits: 3,
            activeHabits: 3,
            completedToday: completions.size,
            completionRate: 0,
          }),
        });
      }

      const completionMatch = path.match(/^\/api\/v1\/habits\/([^/]+)\/completions\/([^/]+)$/);
      if (completionMatch && method === "PUT") {
        const [, habitId, dateKey] = completionMatch;
        putCounts[habitId] = (putCounts[habitId] || 0) + 1;
        completions.set(habitId, { habitId, dateKey, status: "done" });
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            message: "Completion saved",
            data: { habitId, dateKey, status: "done" },
          }),
        });
      }

      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({}),
      });
    });

    await page.goto("/dashboard");

    // Wait for all 3 habits and Synced status
    await expect(page.getByText("Morning Run")).toBeVisible();
    await expect(page.getByText("Read 20 Pages")).toBeVisible();
    await expect(page.getByText("Drink Water")).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: /synced/i })).toBeVisible();

    // Run axe accessibility scan on authenticated Dashboard
    const axeResults = await new AxeBuilder({ page }).analyze();
    const seriousOrCritical = axeResults.violations.filter(
      (v) => v.impact === "serious" || v.impact === "critical"
    );
    expect(seriousOrCritical).toEqual([]);

    // Go offline
    await context.setOffline(true);
    await expect(page.getByRole("status").filter({ hasText: /offline/i })).toBeVisible();

    // Check in all 3 habits while offline
    const completeButtons = page.getByRole("button", { name: /complete today/i });
    await expect(completeButtons).toHaveCount(3);
    for (let i = 0; i < 3; i += 1) {
      await completeButtons.first().click();
    }

    await expect(page.getByRole("button", { name: /done today/i })).toHaveCount(3);
    await expect(
      page.getByRole("status").filter({ hasText: /offline.*3 pending/i })
    ).toBeVisible();

    // Confirm nothing hit the server while offline
    expect(putCounts).toEqual({
      "habit-1": 0,
      "habit-2": 0,
      "habit-3": 0,
    });

    // Reload while offline (SW may serve offline.html or cached app shell)
    try {
      await page.reload({ waitUntil: "domcontentloaded" });
    } catch {
      // If SW is not yet controlling the page, offline reload throws net::ERR_INTERNET_DISCONNECTED
    }

    // Come back online
    await context.setOffline(false);

    const tryAgainBtn = page.getByRole("button", { name: /try again/i });
    if (await tryAgainBtn.isVisible().catch(() => false)) {
      await tryAgainBtn.click();
    } else if (!(await page.getByText("Morning Run").isVisible().catch(() => false))) {
      await page.goto("/dashboard");
    }

    // Wait for replay to complete and Synced status to return
    await expect(page.getByRole("status").filter({ hasText: /^synced$/i })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByRole("button", { name: /done today/i })).toHaveCount(3);

    // Assert each check-in arrived on the server exactly once
    expect(putCounts).toEqual({
      "habit-1": 1,
      "habit-2": 1,
      "habit-3": 1,
    });
  });
});
