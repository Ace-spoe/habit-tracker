import { http, HttpResponse } from "msw";

export const handlers = [
  http.get("*/api/v1/auth/me", () => {
    return HttpResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Unauthorized user" } },
      { status: 401 }
    );
  }),

  http.post("*/api/v1/auth/login", async ({ request }) => {
    const body = await request.json();
    if (body.email === "alice@example.com" && body.password === "Password123!") {
      return HttpResponse.json({
        success: true,
        message: "logged in successfully",
        userData: {
          _id: "user-1",
          username: "alice",
          email: "alice@example.com",
          role: "user",
          timezone: "UTC",
          profilePicture: { url: "", public_id: "" },
        },
      });
    }
    return HttpResponse.json(
      { error: { code: "INVALID_CREDENTIALS", message: "Invalid Email or password" } },
      { status: 401 }
    );
  }),

  http.post("*/api/v1/auth/register", async () => {
    return HttpResponse.json(
      {
        success: true,
        message: "Registered Successfully!",
        userId: "user-1",
      },
      { status: 201 }
    );
  }),

  http.patch("*/api/v1/user/profile", async ({ request }) => {
    const body = await request.json();
    return HttpResponse.json({
      success: true,
      message: "Profile updated successfully",
      userData: {
        _id: "user-1",
        username: "alice",
        email: "alice@example.com",
        role: "user",
        timezone: body.timezone || "UTC",
        profilePicture: { url: "", public_id: "" },
      },
    });
  }),

  http.get("*/api/v1/completions", ({ request }) => {
    const url = new URL(request.url);
    const from = url.searchParams.get("from") || "2026-12-11";
    const to = url.searchParams.get("to") || "2026-12-17";
    return HttpResponse.json({
      from,
      to,
      timeZone: "UTC",
      data: [
        {
          _id: "comp-1",
          habitId: "habit-1",
          dateKey: to,
          status: "done",
          note: "Morning session",
        },
      ],
    });
  }),

  http.get("*/api/v1/stats/overview", ({ request }) => {
    const url = new URL(request.url);
    const range = Number(url.searchParams.get("range") || "30");
    return HttpResponse.json({
      range,
      startDate: "2026-11-18",
      endDate: "2026-12-17",
      timeZone: "UTC",
      overallRate: 78,
      totalCompleted: 21,
      totalScheduled: 27,
      bestWeekday: {
        weekday: 2,
        label: "Tuesday",
        shortLabel: "Tue",
        rate: 92,
        completed: 4,
        scheduled: 4,
      },
      weekdays: [
        { weekday: 1, label: "Monday", shortLabel: "Mon", rate: 80, completed: 4, scheduled: 5 },
        { weekday: 2, label: "Tuesday", shortLabel: "Tue", rate: 92, completed: 4, scheduled: 4 },
        { weekday: 3, label: "Wednesday", shortLabel: "Wed", rate: 75, completed: 3, scheduled: 4 },
        { weekday: 4, label: "Thursday", shortLabel: "Thu", rate: 80, completed: 4, scheduled: 5 },
        { weekday: 5, label: "Friday", shortLabel: "Fri", rate: 67, completed: 2, scheduled: 3 },
        { weekday: 6, label: "Saturday", shortLabel: "Sat", rate: 67, completed: 2, scheduled: 3 },
        { weekday: 7, label: "Sunday", shortLabel: "Sun", rate: 67, completed: 2, scheduled: 3 },
      ],
      habits: [
        {
          habitId: "habit-1",
          name: "Morning Walk",
          minVersion: "10 min walk",
          schedule: { type: "daily" },
          adherenceRate: 84,
          completedCount: 21,
          scheduledCount: 25,
          skippedCount: 1,
        },
      ],
      pieBreakdown: {
        completed: 21,
        skipped: 1,
        remaining: 6,
        total: 28,
      },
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
        { weekday: 7, shortLabel: "Sun", dateKey: "2026-12-13", completed: 1, scheduled: 2, rate: 50 },
        { weekday: 1, shortLabel: "Mon", dateKey: "2026-12-14", completed: 2, scheduled: 2, rate: 100 },
        { weekday: 2, shortLabel: "Tue", dateKey: "2026-12-15", completed: 2, scheduled: 2, rate: 100 },
        { weekday: 3, shortLabel: "Wed", dateKey: "2026-12-16", completed: 1, scheduled: 2, rate: 50 },
        { weekday: 4, shortLabel: "Thu", dateKey: "2026-12-17", completed: 1, scheduled: 2, rate: 50 },
      ],
    });
  }),

  http.get("*/api/v1/stats/weekly-review", () => {
    return HttpResponse.json({
      startDateKey: "2026-12-11",
      endDateKey: "2026-12-17",
      completionRate: 78,
      completedCount: 14,
      scheduledCount: 18,
      longestStreak: 7,
      bestDay: { label: "Tuesday", completed: 3, rate: 100 },
      win: "You kept a 7-day streak on Morning Walk.",
      suggestion: "Keep your morning routine anchored.",
    });
  }),

  http.post("*/api/v1/ai/weekly-narrative", () => {
    return HttpResponse.json({
      narrative: "",
      fallback: true,
    });
  }),

  http.get("*/api/v1/me/activity", () => {
    return HttpResponse.json({
      notifications: [
        {
          id: "rem-habit-1",
          type: "reminder",
          habitId: "habit-1",
          habitName: "Read 15 Pages",
          time: "21:30",
          message: "Scheduled tonight at 21:30",
        },
      ],
      activities: [
        {
          id: "act-1",
          habitId: "habit-2",
          habitName: "Morning Walk",
          dateKey: "2026-12-17",
          status: "done",
          note: "Crisp morning walk",
          createdAt: "2026-12-17T07:35:00.000Z",
        },
      ],
    });
  }),

  http.get("*/api/v1/ai/status", () => {
    return HttpResponse.json({
      enabled: true,
      model: "gemini-2.5-flash",
      dailyLimit: 20,
      remainingToday: 20,
    });
  }),
];
