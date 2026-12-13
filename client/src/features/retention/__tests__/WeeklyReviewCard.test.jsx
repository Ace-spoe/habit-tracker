import { describe, expect, test } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { server } from "../../../test/mocks/server";
import WeeklyReviewCard from "../WeeklyReviewCard";

function renderWithQuery(ui) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

const sampleReview = {
  rangeDays: 7,
  startDateKey: "2026-12-07",
  endDateKey: "2026-12-13",
  completionRate: 82,
  completedCount: 14,
  scheduledCount: 17,
  bestDay: {
    weekday: 3,
    label: "Wednesday",
    shortLabel: "Wed",
    completed: 3,
    scheduled: 3,
    rate: 100,
  },
  longestStreak: 6,
  win: "Strong consistency this week—you completed 82% of your scheduled habits.",
  suggestion: "Your Wednesday routine is working well—see what makes that day easier to repeat.",
};

describe("WeeklyReviewCard", () => {
  test("renders deterministic weekly review stats when AI is disabled", async () => {
    server.use(
      http.get("*/api/v1/stats/weekly-review", () => HttpResponse.json(sampleReview)),
      http.get("*/api/v1/ai/status", () => HttpResponse.json({ enabled: false }))
    );

    renderWithQuery(<WeeklyReviewCard />);

    expect(await screen.findByText("82%")).toBeInTheDocument();
    expect(screen.getByText("14 of 17 scheduled")).toBeInTheDocument();
    expect(screen.getByText("Wednesday")).toBeInTheDocument();
    expect(screen.getByText("6 days")).toBeInTheDocument();
    expect(screen.getByText(sampleReview.win)).toBeInTheDocument();
    expect(screen.getByText(sampleReview.suggestion)).toBeInTheDocument();
    expect(screen.getByText("Strong week")).toBeInTheDocument();
    expect(screen.queryByText("Weekly summary")).not.toBeInTheDocument();
  });

  test("renders optional AI narrative alongside deterministic stats when AI is enabled", async () => {
    server.use(
      http.get("*/api/v1/stats/weekly-review", () => HttpResponse.json(sampleReview)),
      http.get("*/api/v1/ai/status", () => HttpResponse.json({ enabled: true })),
      http.post("*/api/v1/ai/weekly-narrative", () =>
        HttpResponse.json({
          fallback: false,
          narrative: "You completed 14 check-ins this week. Wednesday was your strongest day. Keep going.",
        })
      )
    );

    renderWithQuery(<WeeklyReviewCard />);

    expect(await screen.findByText("82%")).toBeInTheDocument();
    expect(
      await screen.findByText(
        "You completed 14 check-ins this week. Wednesday was your strongest day. Keep going."
      )
    ).toBeInTheDocument();
    expect(screen.getByText("Weekly summary")).toBeInTheDocument();
  });

  test("degrades cleanly to deterministic stats when AI narrative returns fallback", async () => {
    server.use(
      http.get("*/api/v1/stats/weekly-review", () => HttpResponse.json(sampleReview)),
      http.get("*/api/v1/ai/status", () => HttpResponse.json({ enabled: true })),
      http.post("*/api/v1/ai/weekly-narrative", () =>
        HttpResponse.json({
          fallback: true,
          reason: "UPSTREAM_RATE_LIMIT",
          narrative: "Deterministic fallback text",
        })
      )
    );

    renderWithQuery(<WeeklyReviewCard />);

    expect(await screen.findByText("82%")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByText("Generating weekly summary…")).not.toBeInTheDocument();
    });
    expect(screen.queryByText("Weekly summary")).not.toBeInTheDocument();
    expect(screen.queryByText("Deterministic fallback text")).not.toBeInTheDocument();
  });
});
