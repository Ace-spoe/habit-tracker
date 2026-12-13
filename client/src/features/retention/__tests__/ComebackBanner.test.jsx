import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { http, HttpResponse } from "msw";
import { server } from "../../../test/mocks/server";
import { createQueryClient } from "../../../lib/queryClient";
import ComebackBanner from "../ComebackBanner";

function renderWithProviders(ui) {
  const queryClient = createQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      {ui}
      <Toaster />
    </QueryClientProvider>
  );
}

const comebackHabitWithMin = {
  _id: "habit-1",
  name: "Run 5km",
  minVersion: "Walk 5 minutes",
  archived: false,
  retention: {
    atRisk: true,
    needsComeback: true,
    daysMissed: 4,
  },
};

const comebackHabitWithoutMin = {
  _id: "habit-2",
  name: "Read 20 pages",
  archived: false,
  retention: {
    atRisk: true,
    needsComeback: true,
    daysMissed: 3,
  },
};

const regularHabit = {
  _id: "habit-3",
  name: "Drink water",
  archived: false,
  retention: {
    atRisk: false,
    needsComeback: false,
    daysMissed: 0,
  },
};

describe("T-20 ComebackBanner", () => {
  test("renders nothing when no active habits need comeback", () => {
    const { rerender } = renderWithProviders(
      <ComebackBanner habits={[regularHabit]} />
    );
    expect(screen.queryByRole("region", { name: /welcome back/i })).toBeNull();

    rerender(
      <QueryClientProvider client={createQueryClient()}>
        <ComebackBanner
          habits={[
            {
              ...comebackHabitWithMin,
              archived: true,
            },
          ]}
        />
      </QueryClientProvider>
    );
    expect(screen.queryByRole("region", { name: /welcome back/i })).toBeNull();
  });

  test("renders calm comeback banner for needsComeback habits and adopts minVersion via POST /api/v1/habits/:id/restart-smaller", async () => {
    let postedBody = null;
    const onRestartSuccess = vi.fn();

    server.use(
      http.post("*/api/v1/habits/habit-1/restart-smaller", async ({ request }) => {
        postedBody = await request.json();
        return HttpResponse.json({
          success: true,
          data: {
            ...comebackHabitWithMin,
            name: "Walk 5 minutes",
            retention: { atRisk: false, needsComeback: false, daysMissed: 0 },
          },
        });
      })
    );

    const user = userEvent.setup();
    renderWithProviders(
      <ComebackBanner
        habits={[comebackHabitWithMin, regularHabit]}
        onRestartSuccess={onRestartSuccess}
      />
    );

    expect(
      screen.getByRole("heading", { name: /welcome back — ready to restart smaller\?/i })
    ).toBeInTheDocument();
    expect(screen.getByText("Run 5km")).toBeInTheDocument();
    expect(screen.getByText(/away for 4 scheduled days/i)).toBeInTheDocument();
    expect(screen.getByText(/smaller version: walk 5 minutes/i)).toBeInTheDocument();
    expect(screen.queryByText("Drink water")).not.toBeInTheDocument();

    const restartBtn = screen.getByRole("button", { name: /restart smaller/i });
    await user.click(restartBtn);

    await waitFor(() => {
      expect(postedBody).toEqual({
        minVersion: "Walk 5 minutes",
        dismissOnly: false,
      });
      expect(onRestartSuccess).toHaveBeenCalledTimes(1);
    });
  });

  test("allows entering a custom smaller version when habit.minVersion is not set", async () => {
    let postedBody = null;

    server.use(
      http.post("*/api/v1/habits/habit-2/restart-smaller", async ({ request }) => {
        postedBody = await request.json();
        return HttpResponse.json({
          success: true,
          data: {
            ...comebackHabitWithoutMin,
            minVersion: "Read 1 page",
            retention: { atRisk: false, needsComeback: false, daysMissed: 0 },
          },
        });
      })
    );

    const user = userEvent.setup();
    renderWithProviders(<ComebackBanner habits={[comebackHabitWithoutMin]} />);

    const input = screen.getByLabelText(/smaller version for read 20 pages/i);
    await user.type(input, "Read 1 page");
    await user.click(screen.getByRole("button", { name: /restart smaller/i }));

    await waitFor(() => {
      expect(postedBody).toEqual({
        minVersion: "Read 1 page",
        dismissOnly: false,
      });
    });
  });

  test("dismisses cleanly for today via dismissOnly: true when clicking Keep current plan", async () => {
    let postedBody = null;
    const onRestartSuccess = vi.fn();

    server.use(
      http.post("*/api/v1/habits/habit-1/restart-smaller", async ({ request }) => {
        postedBody = await request.json();
        return HttpResponse.json({
          success: true,
          data: {
            ...comebackHabitWithMin,
            retention: { atRisk: true, needsComeback: false, daysMissed: 4 },
          },
        });
      })
    );

    const user = userEvent.setup();
    renderWithProviders(
      <ComebackBanner
        habits={[comebackHabitWithMin]}
        onRestartSuccess={onRestartSuccess}
      />
    );

    await user.click(screen.getByRole("button", { name: /keep current plan/i }));

    await waitFor(() => {
      expect(postedBody).toEqual({
        dismissOnly: true,
      });
      expect(onRestartSuccess).toHaveBeenCalledTimes(1);
    });
  });
});
