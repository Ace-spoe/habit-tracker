import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const baseURL = process.env.PLAYWRIGHT_BASE_URL || "";
const apiURL = process.env.PLAYWRIGHT_API_URL || "";

function targetUrl(routePath) {
  return baseURL ? new URL(routePath, baseURL).toString() : routePath;
}

const mockUser = {
  _id: "smoke-user-1",
  username: "smokeuser",
  email: "smoke@example.com",
  role: "user",
  timezone: "UTC",
  onboardingCompleted: true,
  profilePicture: { url: "", public_id: "" },
};

async function setupSmokeApiMocks(context) {
  let loggedIn = false;
  const habits = [
    {
      _id: "smoke-habit-1",
      name: "Hydrate",
      schedule: { type: "daily" },
      frequency: "daily",
      category: "Health",
      color: "#0d9488",
      currentStreak: 2,
      bestStreak: 5,
      doneToday: false,
      skippedToday: false,
      dueToday: true,
      periodProgress: { completed: 0, target: 1 },
    },
  ];

  await context.route("**/healthz", async (route) => {
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ status: "ok", uptime: 123, db: "connected" }),
    });
  });

  await context.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const method = request.method();

    if (path === "/api/v1/auth/login" && method === "POST") {
      loggedIn = true;
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, userData: mockUser }),
      });
    }

    if (path === "/api/v1/auth/me" && method === "GET") {
      if (!loggedIn) {
        return route.fulfill({
          status: 401,
          contentType: "application/json",
          body: JSON.stringify({
            error: { code: "UNAUTHORIZED", message: "Not logged in" },
          }),
        });
      }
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
          pagination: { currentPage: 1, totalPages: 1, totalItems: habits.length, limit: 20 },
        }),
      });
    }

    const completionMatch = path.match(/^\/api\/v1\/habits\/([^/]+)\/completions\/([^/]+)$/);
    if (completionMatch && method === "PUT") {
      const [, habitId, dateKey] = completionMatch;
      const habit = habits.find((h) => h._id === habitId);
      if (habit) {
        habit.doneToday = true;
        habit.currentStreak += 1;
        habit.periodProgress = { completed: 1, target: 1 };
      }
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          message: "Completion saved",
          data: { habitId, dateKey, status: "done", note: "" },
        }),
      });
    }

    if (path === "/api/v1/reminders/vapid-public-key" && method === "GET") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ publicKey: "" }),
      });
    }

    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({}),
    });
  });
}

async function assertNoSeriousOrCriticalAxe(page, label) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
    .analyze();
  const seriousOrCritical = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical"
  );
  expect(
    seriousOrCritical,
    `Axe violations on ${label}: ${JSON.stringify(seriousOrCritical, null, 2)}`
  ).toEqual([]);
}

test.describe("T-24 Release smoke suite", () => {
  test("public /privacy and /terms pages render and pass axe WCAG 2.2 AA checks", async ({
    page,
    context,
  }) => {
    if (!baseURL) {
      await setupSmokeApiMocks(context);
    }

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(targetUrl("/privacy"), { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { level: 1, name: /privacy policy/i })).toBeVisible();
    await expect(page.getByText("GET /api/v1/me/export")).toBeVisible();
    await expect(page.getByText("DELETE /api/v1/me")).toBeVisible();
    await assertNoSeriousOrCriticalAxe(page, "/privacy");

    await page.goto(targetUrl("/terms"), { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { level: 1, name: /terms of service/i })).toBeVisible();
    await assertNoSeriousOrCriticalAxe(page, "/terms");
  });

  test("API /healthz endpoint responds with ok status", async ({ page, context, request }) => {
    if (apiURL) {
      const res = await request.get(new URL("/healthz", apiURL).toString());
      expect(res.status()).toBe(200);
      const body = await res.json();
      expect(body.status).toBe("ok");
      return;
    }

    await setupSmokeApiMocks(context);
    await page.goto(targetUrl("/"), { waitUntil: "networkidle" });
    const health = await page.evaluate(async () => {
      const res = await fetch("/healthz");
      return { status: res.status, body: await res.json() };
    });
    expect(health.status).toBe(200);
    expect(health.body.status).toBe("ok");
  });

  test("core login and daily check-in flow passes smoke and axe checks", async ({
    page,
    context,
  }) => {
    test.skip(
      Boolean(baseURL) && (!process.env.SMOKE_EMAIL || !process.env.SMOKE_PASSWORD),
      "Set SMOKE_EMAIL and SMOKE_PASSWORD to run authenticated smoke flow against a live deployment"
    );

    if (!baseURL) {
      await setupSmokeApiMocks(context);
    }

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(targetUrl("/login"), { waitUntil: "networkidle" });
    await assertNoSeriousOrCriticalAxe(page, "/login");

    await page.locator('input[type="email"]').fill(process.env.SMOKE_EMAIL || "smoke@example.com");
    await page.locator('input[type="password"]').fill(process.env.SMOKE_PASSWORD || "Password123!");
    await page.getByRole("button", { name: /sign in|log in/i }).click();

    await page.waitForURL(/\/dashboard/);
    if (!baseURL) {
      await expect(page.getByText("Hydrate")).toBeVisible();
      const completeBtn = page.getByRole("button", { name: /complete today/i }).first();
      await completeBtn.click();
      await expect(page.getByRole("button", { name: /undo/i }).first()).toBeVisible();
    }
    await assertNoSeriousOrCriticalAxe(page, "/dashboard");
  });
});
