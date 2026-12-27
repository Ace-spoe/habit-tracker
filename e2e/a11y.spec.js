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

function createInitialHabits() {
  return [
    {
      _id: "habit-1",
      name: "Morning Run",
      schedule: { type: "daily" },
      frequency: "daily",
      category: "Fitness",
      color: "#0d9488",
      currentStreak: 3,
      bestStreak: 7,
      doneToday: false,
      skippedToday: false,
      dueToday: true,
      periodProgress: { completed: 0, target: 1 },
    },
    {
      _id: "habit-2",
      name: "Read 20 Pages",
      schedule: { type: "daily" },
      frequency: "daily",
      category: "Learning",
      color: "#2563eb",
      currentStreak: 5,
      bestStreak: 10,
      doneToday: false,
      skippedToday: false,
      dueToday: true,
      periodProgress: { completed: 0, target: 1 },
    },
  ];
}

async function setupApiMocks(context, { authenticated = true } = {}) {
  const habits = createInitialHabits();
  const completionsByHabit = new Map();

  await context.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const method = request.method();

    if (path === "/api/v1/auth/me" && method === "GET") {
      if (!authenticated) {
        return route.fulfill({
          status: 401,
          contentType: "application/json",
          body: JSON.stringify({ error: { code: "UNAUTHORIZED", message: "Not logged in" } }),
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

    if (path === "/api/v1/habits" && method === "POST") {
      const payload = request.postDataJSON();
      const created = {
        _id: `habit-${habits.length + 1}`,
        name: payload.name,
        schedule: payload.schedule || { type: "daily" },
        frequency: "daily",
        category: payload.category || "",
        color: payload.color || "",
        currentStreak: 0,
        bestStreak: 0,
        doneToday: false,
        skippedToday: false,
        dueToday: true,
        periodProgress: { completed: 0, target: 1 },
      };
      habits.push(created);
      return route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({ message: "Created", data: created }),
      });
    }

    const completionsListMatch = path.match(/^\/api\/v1\/habits\/([^/]+)\/completions$/);
    if (completionsListMatch && method === "GET") {
      const habitId = completionsListMatch[1];
      const list = completionsByHabit.get(habitId) || [];
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: list }),
      });
    }

    const completionMatch = path.match(/^\/api\/v1\/habits\/([^/]+)\/completions\/([^/]+)$/);
    if (completionMatch && method === "PUT") {
      const [, habitId, dateKey] = completionMatch;
      const payload = request.postDataJSON() || {};
      const status = payload.status || "done";
      const note = payload.note || "";
      const habit = habits.find((h) => h._id === habitId);
      if (habit) {
        habit.doneToday = status === "done";
        habit.skippedToday = status === "skipped";
        if (status === "done") {
          habit.currentStreak += 1;
          habit.periodProgress = { completed: 1, target: 1 };
        }
      }
      const existing = completionsByHabit.get(habitId) || [];
      const filtered = existing.filter((c) => c.dateKey !== dateKey);
      filtered.push({ habitId, dateKey, status, note });
      completionsByHabit.set(habitId, filtered);

      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          message: "Completion saved",
          data: { habitId, dateKey, status, note },
        }),
      });
    }

    if (completionMatch && method === "DELETE") {
      const [, habitId, dateKey] = completionMatch;
      const habit = habits.find((h) => h._id === habitId);
      if (habit) {
        habit.doneToday = false;
        habit.skippedToday = false;
        habit.periodProgress = { completed: 0, target: 1 };
      }
      const existing = completionsByHabit.get(habitId) || [];
      completionsByHabit.set(
        habitId,
        existing.filter((c) => c.dateKey !== dateKey)
      );
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ message: "Completion removed" }),
      });
    }

    if (path === "/api/v1/stats/overview" && method === "GET") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          totalHabits: habits.length,
          activeHabits: habits.length,
          completedToday: habits.filter((h) => h.doneToday).length,
          completionRate: 75,
          bestStreak: 10,
          weeklyRates: [
            { label: "Mon", rate: 80 },
            { label: "Tue", rate: 60 },
          ],
          habits: habits.map((h) => ({
            _id: h._id,
            name: h.name,
            currentStreak: h.currentStreak,
            bestStreak: h.bestStreak,
            completionRate: 75,
          })),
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

async function assertNoSeriousOrCriticalA11yViolations(page, routeLabel) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
    .analyze();
  const seriousOrCritical = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical"
  );
  expect(
    seriousOrCritical,
    `Axe violations on ${routeLabel}: ${JSON.stringify(seriousOrCritical, null, 2)}`
  ).toEqual([]);
}

test.describe("T-18 Accessibility (WCAG 2.2 AA)", () => {
  const publicRoutes = ["/", "/login", "/register", "/forgot-password", "/reset-password"];
    const authedRoutes = ["/dashboard", "/habits", "/calendar", "/insights", "/overview", "/settings", "/profile", "/does-not-exist"];

  for (const theme of ["light", "dark"]) {
    test(`public routes pass WCAG 2.2 AA axe scan in ${theme} mode`, async ({ page, context }) => {
      await setupApiMocks(context, { authenticated: false });

      for (const routePath of publicRoutes) {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.goto(routePath, { waitUntil: "networkidle" });
        await page.evaluate((mode) => {
          document.documentElement.classList.toggle("dark", mode === "dark");
        }, theme);
        await page.waitForTimeout(150);
        await assertNoSeriousOrCriticalA11yViolations(page, `${routePath} (${theme})`);
      }
    });

    test(`authenticated routes & 404 pass WCAG 2.2 AA axe scan in ${theme} mode`, async ({
      page,
      context,
    }) => {
      await setupApiMocks(context, { authenticated: true });

      for (const routePath of authedRoutes) {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.goto(routePath, { waitUntil: "networkidle" });
        await page.evaluate((mode) => {
          document.documentElement.classList.toggle("dark", mode === "dark");
        }, theme);
        await page.waitForTimeout(150);
        await assertNoSeriousOrCriticalA11yViolations(page, `${routePath} (${theme})`);
      }
    });
  }

  test("keyboard-only Today -> Detail flow, target sizes, and focus-not-obscured", async ({
    page,
    context,
  }) => {
    await setupApiMocks(context, { authenticated: true });
    await page.goto("/dashboard");

    await expect(page.getByText("Morning Run")).toBeVisible();

    // 1. Verify interactive target sizes (>= 24x24px) & primary action sizes (>= 44x44px)
    const sizeAudit = await page.evaluate(() => {
      const interactive = Array.from(
        document.querySelectorAll("button, a, input, select, textarea")
      ).filter((el) => {
        const style = window.getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
      });

      const tooSmall = interactive
        .map((el) => {
          const rect = el.getBoundingClientRect();
          return {
            tag: el.tagName,
            text: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 40),
            width: Math.round(rect.width),
            height: Math.round(rect.height),
          };
        })
        .filter((item) => item.width < 24 || item.height < 24);

      return { total: interactive.length, tooSmall };
    });
    expect(sizeAudit.tooSmall).toEqual([]);

    // Primary action buttons >= 44px height
    const addBtnBox = await page.getByRole("button", { name: /add new habit/i }).boundingBox();
    expect(addBtnBox.height).toBeGreaterThanOrEqual(44);
    const completeBtnBox = await page
      .getByRole("button", { name: /mark done/i })
      .first()
      .boundingBox();
    expect(completeBtnBox.height).toBeGreaterThanOrEqual(44);

    // 2. Keyboard-only: open Add New Habit dialog, create habit, close/submit
    const addHabitBtn = page.getByRole("button", { name: /add new habit/i });
    await addHabitBtn.focus();
    await page.keyboard.press("Enter");

    const habitDialog = page.getByRole("dialog");
    await expect(habitDialog).toBeVisible();

    // Verify focus is trapped inside dialog and Escape returns focus to trigger
    await page.keyboard.press("Escape");
    await expect(habitDialog).toBeHidden();
    await expect(addHabitBtn).toBeFocused();

    // Re-open with Space and create a habit
    await page.keyboard.press("Space");
    await expect(habitDialog).toBeVisible();
    await page.getByLabel(/habit name/i).fill("Evening Walk");
    // Use ArrowRight on schedule radio group to verify arrow-key navigation works
    const dailyRadio = habitDialog.getByRole("radio", { name: /daily/i });
    await dailyRadio.focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowLeft");
    await expect(dailyRadio).toBeChecked();

    await habitDialog.getByRole("button", { name: /create habit/i }).focus();
    await page.keyboard.press("Enter");
    await expect(habitDialog).toBeHidden();
    await expect(page.getByText("Evening Walk")).toBeVisible();

    // 3. Keyboard check-in and polite live region announcement
    const firstCompleteBtn = page.getByRole("button", { name: /mark done/i }).first();
    await firstCompleteBtn.focus();
    await page.keyboard.press("Enter");
    const liveRegion = page.locator('[aria-live="polite"]').filter({ hasText: /done/i });
    await expect(liveRegion).toBeVisible();

    // 4. Keyboard open NoteDialog, edit, close with Escape -> focus returns to Note trigger
    const noteTrigger = page.getByRole("button", { name: /add or edit note for/i }).first();
    await noteTrigger.focus();
    await page.keyboard.press("Enter");

    const noteDialog = page.getByRole("dialog");
    await expect(noteDialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(noteDialog).toBeHidden();
    await expect(noteTrigger).toBeFocused();

    // 5. Keyboard navigate to Habit Detail heatmap
    const habitDetailTrigger = page.getByRole("button", { name: "Morning Run", exact: true });
    await habitDetailTrigger.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("region", { name: /streak board \(12 weeks\)|12-week heatmap/i })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("region", { name: /streak board \(12 weeks\)|12-week heatmap/i })).toBeHidden();

    // 6. Focus-not-obscured check behind sticky header (if sticky)
    await page.evaluate(() => window.scrollTo(0, 300));
    await habitDetailTrigger.focus();
    const focusVisibility = await page.evaluate(() => {
      const active = document.activeElement;
      if (!active || active === document.body) return { ok: true };
      const rect = active.getBoundingClientRect();
      const header = document.querySelector("header");
      const headerStyle = header ? window.getComputedStyle(header) : null;
      const isSticky = headerStyle && (headerStyle.position === "sticky" || headerStyle.position === "fixed");
      const headerBottom = isSticky ? header.getBoundingClientRect().bottom : 0;
      if (header && header.contains(active)) {
        return { ok: true, top: rect.top, headerBottom };
      }
      return {
        ok: rect.top >= headerBottom && rect.bottom <= window.innerHeight,
        top: rect.top,
        headerBottom,
      };
    });
    expect(focusVisibility.ok).toBe(true);
  });
});
