import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { server } from "../../../test/mocks/server";
import AiConfirmationCard from "../AiConfirmationCard";

function renderWithQuery(ui) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe("AiConfirmationCard", () => {
  test("does not mutate on render and only calls PUT completion when Confirm is clicked", async () => {
    const user = userEvent.setup();
    const putCalls = [];
    const onConfirmed = vi.fn();

    server.use(
      http.put("*/api/v1/habits/:id/completions/:dateKey", async ({ params, request }) => {
        const body = await request.json();
        putCalls.push({ params, body });
        return HttpResponse.json({ success: true });
      })
    );

    renderWithQuery(
      <AiConfirmationCard
        proposal={{
          type: "proposal",
          tool: "completeHabit",
          args: {
            habitId: "habit-1",
            habitName: "Meditate",
            dateKey: "2026-12-12",
          },
        }}
        onConfirmed={onConfirmed}
      />
    );

    expect(screen.getByText('Mark "Meditate" as done')).toBeInTheDocument();
    expect(screen.getByText("Date: 2026-12-12")).toBeInTheDocument();
    expect(putCalls).toHaveLength(0);

    await user.click(screen.getByRole("button", { name: "Confirm" }));

    await waitFor(() => {
      expect(putCalls).toHaveLength(1);
    });
    expect(putCalls[0]).toMatchObject({
      params: { id: "habit-1", dateKey: "2026-12-12" },
      body: { status: "done" },
    });
    expect(onConfirmed).toHaveBeenCalledTimes(1);
  });

  test("executes createHabit POST only when Confirm is clicked", async () => {
    const user = userEvent.setup();
    const postCalls = [];

    server.use(
      http.post("*/api/v1/habits", async ({ request }) => {
        postCalls.push(await request.json());
        return HttpResponse.json({ _id: "habit-99" }, { status: 201 });
      })
    );

    renderWithQuery(
      <AiConfirmationCard
        proposal={{
          type: "proposal",
          tool: "createHabit",
          args: {
            name: "Stretch",
            schedule: { type: "daily" },
            minVersion: "Touch toes for 1 min",
          },
        }}
      />
    );

    expect(postCalls).toHaveLength(0);

    await user.click(screen.getByRole("button", { name: "Confirm" }));

    await waitFor(() => {
      expect(postCalls).toHaveLength(1);
    });
    expect(postCalls[0]).toMatchObject({
      name: "Stretch",
      schedule: { type: "daily" },
      minVersion: "Touch toes for 1 min",
    });
  });

  test("calls onCancel without firing any mutation", async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    let mutated = false;

    server.use(
      http.put("*/api/v1/habits/:id/completions/:dateKey", () => {
        mutated = true;
        return HttpResponse.json({ success: true });
      })
    );

    renderWithQuery(
      <AiConfirmationCard
        proposal={{
          type: "proposal",
          tool: "skipHabit",
          args: {
            habitId: "habit-1",
            habitName: "Meditate",
            dateKey: "2026-12-13",
          },
        }}
        onCancel={onCancel}
      />
    );

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(mutated).toBe(false);
  });
});
