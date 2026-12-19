import { describe, expect, test } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { http, HttpResponse } from "msw";
import { AuthProvider } from "../context/AuthContext";
import { server } from "../test/mocks/server";
import { createQueryClient } from "../lib/queryClient";
import {
  addDaysToDateKey,
  formatDateKeyLabel,
  getIsoWeekdayFromDateKey,
  getTodayDateKey,
  parseDateKeyParts,
} from "../lib/dateKey";
import Calendar from "../pages/Calendar";

const mockUser = {
  _id: "user-1",
  username: "alice",
  email: "alice@example.com",
  role: "user",
  timezone: "UTC",
};

function getDifferentWeekday(dateKey) {
  const wd = getIsoWeekdayFromDateKey(dateKey);
  return wd === 7 ? 1 : wd + 1;
}

function buildFixtures() {
  const todayKey = getTodayDateKey("UTC");
  const pastKey = addDaysToDateKey(todayKey, -1);
  const futureKey = addDaysToDateKey(todayKey, 1);
  const otherWeekday = getDifferentWeekday(pastKey);

  const mockHabits = [
    {
      _id: "h-done",
      name: "Morning Walk",
      category: "Health",
      schedule: { type: "daily" },
      minVersion: "10 min walk",
      currentStreak: 3,
    },
    {
      _id: "h-skip",
      name: "Deep Work",
      category: "Productivity",
      schedule: { type: "daily" },
      minVersion: "25 min block",
      currentStreak: 1,
    },
    {
      _id: "h-miss",
      name: "Read 15 Pages",
      category: "Learning",
      schedule: { type: "daily" },
      minVersion: "2 pages",
      currentStreak: 0,
    },
    {
      _id: "h-off",
      name: "Long Run",
      category: "Fitness",
      schedule: { type: "weekdays", days: [otherWeekday] },
      minVersion: "1 km",
      currentStreak: 2,
    },
  ];

  return { todayKey, pastKey, futureKey, mockHabits };
}

function setupCommonHandlers({ mockHabits, pastKey, onPut, onRange }) {
  server.use(
    http.get("*/api/v1/auth/me", () => {
      return HttpResponse.json({ success: true, userData: mockUser });
    }),
    http.get("*/api/v1/habits", ({ request }) => {
      const url = new URL(request.url);
      const cat = url.searchParams.get("category");
      const filtered = cat
        ? mockHabits.filter((h) => h.category === cat)
        : mockHabits;
      return HttpResponse.json({
        data: filtered,
        pagination: { currentPage: 1, totalPages: 1, totalItems: filtered.length },
      });
    }),
    http.get("*/api/v1/completions", ({ request }) => {
      const url = new URL(request.url);
      const from = url.searchParams.get("from");
      const to = url.searchParams.get("to");
      onRange?.({ from, to });
      return HttpResponse.json({
        from,
        to,
        timeZone: "UTC",
        data: [
          {
            _id: "c-past-done",
            habitId: "h-done",
            dateKey: pastKey,
            status: "done",
            note: "Great walk yesterday",
          },
          {
            _id: "c-past-skip",
            habitId: "h-skip",
            dateKey: pastKey,
            status: "skipped",
            note: "Travel day",
          },
        ],
      });
    }),
    http.put("*/api/v1/habits/:id/completions/:dateKey", async ({ params, request }) => {
      const body = await request.json();
      onPut?.({ habitId: params.id, dateKey: params.dateKey, body });
      return HttpResponse.json({
        message: "Completion saved",
        data: {
          _id: "c-new",
          habitId: params.id,
          dateKey: params.dateKey,
          status: body.status,
          note: body.note || "",
        },
      });
    })
  );
}

function renderCalendar() {
  const queryClient = createQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <AuthProvider>
          <Calendar />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("Calendar page", () => {
  test("switches between Month, Week, Day, and Agenda views and filters by category", async () => {
    const { pastKey, futureKey, mockHabits } = buildFixtures();
    const rangeRequests = [];
    setupCommonHandlers({
      mockHabits,
      pastKey,
      onRange: (r) => rangeRequests.push(r),
    });

    const user = userEvent.setup();
    renderCalendar();

    expect(await screen.findByText("Schedule & History")).toBeInTheDocument();
    expect(
      await screen.findByRole("region", { name: /month calendar view/i })
    ).toBeInTheDocument();

    // Connected period stepper beside title + Jump to Today disabled on current period
    const periodNav = screen.getByRole("group", { name: /period navigation/i });
    expect(within(periodNav).getByRole("button", { name: /previous/i })).toBeInTheDocument();
    expect(within(periodNav).getByRole("button", { name: /next/i })).toBeInTheDocument();
    const jumpTodayBtn = screen.getByRole("button", { name: /jump to today/i });
    expect(jumpTodayBtn).toBeDisabled();

    // Week view
    await user.click(screen.getByRole("button", { name: "Week" }));
    expect(
      await screen.findByRole("region", { name: /week calendar view/i })
    ).toBeInTheDocument();

    // Day view + Next navigation to future date
    await user.click(screen.getByRole("button", { name: "Day" }));
    const dayView = await screen.findByRole("complementary", { name: /day view/i });
    expect(within(dayView).getByText(/today · live check-in/i)).toBeInTheDocument();

    await user.click(within(periodNav).getByRole("button", { name: /next/i }));
    expect(await within(dayView).findByText(formatDateKeyLabel(futureKey))).toBeInTheDocument();
    expect(within(dayView).getByText(/upcoming schedule/i)).toBeInTheDocument();
    expect(within(dayView).queryByRole("button", { name: /mark done/i })).not.toBeInTheDocument();
    expect(jumpTodayBtn).toBeEnabled();

    // Jump to Today + Agenda view
    await user.click(jumpTodayBtn);
    expect(jumpTodayBtn).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Agenda" }));
    expect(
      await screen.findByRole("region", { name: /agenda calendar view/i })
    ).toBeInTheDocument();

    // Category filter narrows habits
    await user.selectOptions(screen.getByLabelText(/filter by category/i), "Learning");
    await waitFor(() => {
      const currentInspector = screen.getByRole("complementary", {
        name: /day inspector/i,
      });
      expect(within(currentInspector).getByText("Read 15 Pages")).toBeInTheDocument();
      expect(within(currentInspector).queryByText("Morning Walk")).not.toBeInTheDocument();
    });

    expect(rangeRequests.length).toBeGreaterThanOrEqual(2);
  });

  test("enforces strictly read-only history for past days with Done, Skipped, Missed, Not scheduled", async () => {
    const { todayKey, pastKey, mockHabits } = buildFixtures();
    const todayParts = parseDateKeyParts(todayKey);
    const pastParts = parseDateKeyParts(pastKey);
    setupCommonHandlers({ mockHabits, pastKey });

    const user = userEvent.setup();
    renderCalendar();

    expect(
      await screen.findByRole("region", { name: /month calendar view/i })
    ).toBeInTheDocument();

    if (pastParts.month !== todayParts.month) {
      await user.click(screen.getByRole("button", { name: /previous/i }));
    }

    const pastCell = await screen.findByRole("button", {
      name: new RegExp(formatDateKeyLabel(pastKey).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
    });
    await user.click(pastCell);

    const inspector = screen.getByRole("complementary", { name: /day inspector/i });
    expect(within(inspector).getByText(/^read-only history$/i)).toBeInTheDocument();
    expect(within(inspector).getByText("Done")).toBeInTheDocument();
    expect(within(inspector).getByText("Skipped")).toBeInTheDocument();
    expect(within(inspector).getByText("Missed")).toBeInTheDocument();
    expect(within(inspector).getByText("Not scheduled")).toBeInTheDocument();
    expect(within(inspector).getByText("Great walk yesterday")).toBeInTheDocument();

    expect(within(inspector).queryByRole("button", { name: /mark done/i })).not.toBeInTheDocument();
    expect(within(inspector).queryByRole("button", { name: /^skip$/i })).not.toBeInTheDocument();
    expect(within(inspector).queryByRole("button", { name: /add note/i })).not.toBeInTheDocument();
    expect(within(inspector).queryByRole("button", { name: /clear/i })).not.toBeInTheDocument();
  });

  test("allows live Mark Done, Skip, and NoteDialog submission on Today", async () => {
    const { todayKey, pastKey, mockHabits } = buildFixtures();
    const putCalls = [];
    setupCommonHandlers({
      mockHabits,
      pastKey,
      onPut: (call) => putCalls.push(call),
    });

    const user = userEvent.setup();
    renderCalendar();

    const inspector = await screen.findByRole("complementary", { name: /day inspector/i });
    expect(within(inspector).getByText(/today · live check-in/i)).toBeInTheDocument();

    const markDoneButtons = await within(inspector).findAllByRole("button", { name: /mark done/i });
    await user.click(markDoneButtons[0]);
    await waitFor(() => {
      expect(putCalls[0]).toEqual({
        habitId: "h-done",
        dateKey: todayKey,
        body: { status: "done" },
      });
    });

    const skipButtons = within(inspector).getAllByRole("button", { name: /^skip$/i });
    await user.click(skipButtons[0]);
    await waitFor(() => {
      expect(putCalls[1]).toEqual({
        habitId: "h-done",
        dateKey: todayKey,
        body: { status: "skipped" },
      });
    });

    const addNoteButtons = within(inspector).getAllByRole("button", { name: /add note/i });
    await user.click(addNoteButtons[0]);
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText(/note/i), "Logged from calendar");
    await user.click(within(dialog).getByRole("button", { name: /save note/i }));
    await waitFor(() => {
      expect(putCalls[2]).toEqual({
        habitId: "h-done",
        dateKey: todayKey,
        body: { status: "done", note: "Logged from calendar" },
      });
    });
  });
});
