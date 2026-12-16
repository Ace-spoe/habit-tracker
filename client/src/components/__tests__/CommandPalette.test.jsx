import { afterEach, beforeAll, describe, expect, test } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { http, HttpResponse } from "msw";
import { server } from "../../test/mocks/server";
import { AuthProvider } from "../../context/AuthContext";
import { ThemeProvider } from "../../context/ThemeContext";
import CommandPalette from "../CommandPalette";
import Nav from "../Nav";

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = () => {};
  }
});

function renderPalette({ authenticated = true, withNav = false } = {}) {
  if (authenticated) {
    server.use(
      http.get("*/api/v1/auth/me", () =>
        HttpResponse.json({
          userData: {
            _id: "user-1",
            username: "alice",
            email: "alice@example.com",
            timezone: "UTC",
          },
        })
      )
    );
  }

  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={client}>
      <ThemeProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={["/dashboard"]}>
            {withNav ? <Nav /> : null}
            <CommandPalette />
            <Routes>
              <Route path="/dashboard" element={<div>Dashboard Page</div>} />
              <Route path="/overview" element={<div>Overview Page</div>} />
              <Route path="/profile" element={<div>Profile Page</div>} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

const sampleHabits = [
  {
    _id: "h1",
    name: "Meditate",
    schedule: { type: "daily" },
    doneToday: false,
    skippedToday: false,
  },
  {
    _id: "h2",
    name: "Gym",
    schedule: { type: "timesPerWeek", target: 3 },
    doneToday: false,
    skippedToday: false,
  },
];

describe("CommandPalette", () => {
  test("opens on Ctrl+K, filters items, and navigates to Overview", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("*/api/v1/habits", () => HttpResponse.json({ data: sampleHabits })),
      http.get("*/api/v1/ai/status", () => HttpResponse.json({ enabled: false }))
    );

    renderPalette();

    await waitFor(() => {
      expect(screen.getByText("Dashboard Page")).toBeInTheDocument();
    });

    await user.keyboard("{Control>}k{/Control}");

    const input = await screen.findByLabelText("Command palette search");
    await user.type(input, "Overview");

    const overviewItem = await screen.findByText("Go to Overview");
    await user.click(overviewItem);

    expect(await screen.findByText("Overview Page")).toBeInTheDocument();
  });

  test("marks a habit done and skips a daily habit via idempotent PUT", async () => {
    const user = userEvent.setup();
    const putCalls = [];

    server.use(
      http.get("*/api/v1/habits", () => HttpResponse.json({ data: sampleHabits })),
      http.get("*/api/v1/ai/status", () => HttpResponse.json({ enabled: false })),
      http.put("*/api/v1/habits/:id/completions/:dateKey", async ({ params, request }) => {
        putCalls.push({ params, body: await request.json() });
        return HttpResponse.json({ success: true });
      })
    );

    renderPalette();
    await waitFor(() => {
      expect(screen.getByText("Dashboard Page")).toBeInTheDocument();
    });

    await user.keyboard("{Control>}k{/Control}");
    await user.click(await screen.findByText("Mark done: Meditate"));

    await waitFor(() => {
      expect(putCalls).toHaveLength(1);
    });
    expect(putCalls[0].params.id).toBe("h1");
    expect(putCalls[0].body).toEqual({ status: "done" });

    // Reopen and skip Meditate (Gym is timesPerWeek so it should not have Skip today)
    await user.keyboard("{Control>}k{/Control}");
    expect(screen.queryByText("Skip today: Gym")).not.toBeInTheDocument();
    await user.click(await screen.findByText("Skip today: Meditate"));

    await waitFor(() => {
      expect(putCalls).toHaveLength(2);
    });
    expect(putCalls[1].params.id).toBe("h1");
    expect(putCalls[1].body).toEqual({ status: "skipped" });
  });

  test("renders AI confirmation card for natural-language command and writes only on Confirm", async () => {
    const user = userEvent.setup();
    const putCalls = [];

    server.use(
      http.get("*/api/v1/habits", () => HttpResponse.json({ data: sampleHabits })),
      http.get("*/api/v1/ai/status", () => HttpResponse.json({ enabled: true })),
      http.post("*/api/v1/ai/command", () =>
        HttpResponse.json({
          type: "proposal",
          tool: "completeHabit",
          args: {
            habitId: "h1",
            habitName: "Meditate",
            dateKey: "2026-12-12",
          },
        })
      ),
      http.put("*/api/v1/habits/:id/completions/:dateKey", async ({ params, request }) => {
        putCalls.push({ params, body: await request.json() });
        return HttpResponse.json({ success: true });
      })
    );

    renderPalette();
    await waitFor(() => {
      expect(screen.getByText("Dashboard Page")).toBeInTheDocument();
    });

    await user.keyboard("{Control>}k{/Control}");
    const input = await screen.findByLabelText("Command palette search");
    await user.type(input, "log meditate yesterday");

    const askAiItem = await screen.findByText(/Ask AI:/);
    await user.click(askAiItem);

    expect(await screen.findByText('Mark "Meditate" as done')).toBeInTheDocument();
    expect(putCalls).toHaveLength(0);

    await user.click(screen.getByRole("button", { name: "Confirm" }));

    await waitFor(() => {
      expect(putCalls).toHaveLength(1);
    });
    expect(putCalls[0]).toMatchObject({
      params: { id: "h1", dateKey: "2026-12-12" },
      body: { status: "done" },
    });
  });

  describe("custom open event, Ask AI mode, and Nav trigger", () => {
    const originalOnLineDescriptor = Object.getOwnPropertyDescriptor(
      Navigator.prototype,
      "onLine"
    );

    afterEach(() => {
      if (originalOnLineDescriptor) {
        Object.defineProperty(navigator, "onLine", originalOnLineDescriptor);
      } else {
        delete navigator.onLine;
      }
    });

    test("opens via habitflow:open-command-palette event in command mode by default and AI mode when requested", async () => {
      server.use(
        http.get("*/api/v1/habits", () => HttpResponse.json({ data: sampleHabits })),
        http.get("*/api/v1/ai/status", () => HttpResponse.json({ enabled: true }))
      );

      renderPalette();
      await waitFor(() => {
        expect(screen.getByText("Dashboard Page")).toBeInTheDocument();
      });

      // Default (no detail) opens in command mode
      act(() => {
        window.dispatchEvent(new CustomEvent("habitflow:open-command-palette"));
      });

      expect(await screen.findByLabelText("Command palette search")).toBeInTheDocument();
      expect(await screen.findByText("Go to Overview")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "How was my week?" })).not.toBeInTheDocument();

      // Dispatching with detail: { mode: "ai" } switches to Ask AI mode
      act(() => {
        window.dispatchEvent(
          new CustomEvent("habitflow:open-command-palette", { detail: { mode: "ai" } })
        );
      });

      expect(await screen.findByRole("button", { name: "How was my week?" })).toBeInTheDocument();
    });

    test("shows starter prompt chips in Ask AI mode and writes only on Confirm", async () => {
      const user = userEvent.setup();
      const postBodies = [];
      const putCalls = [];

      server.use(
        http.get("*/api/v1/habits", () => HttpResponse.json({ data: sampleHabits })),
        http.get("*/api/v1/ai/status", () => HttpResponse.json({ enabled: true })),
        http.post("*/api/v1/ai/command", async ({ request }) => {
          postBodies.push(await request.json());
          return HttpResponse.json({
            type: "proposal",
            tool: "completeHabit",
            args: {
              habitId: "h1",
              habitName: "Meditate",
              dateKey: "2026-12-16",
            },
          });
        }),
        http.put("*/api/v1/habits/:id/completions/:dateKey", async ({ params, request }) => {
          putCalls.push({ params, body: await request.json() });
          return HttpResponse.json({ success: true });
        })
      );

      renderPalette();
      await waitFor(() => {
        expect(screen.getByText("Dashboard Page")).toBeInTheDocument();
      });

      act(() => {
        window.dispatchEvent(
          new CustomEvent("habitflow:open-command-palette", { detail: { mode: "ai" } })
        );
      });

      const weekChip = await screen.findByRole("button", { name: "How was my week?" });
      const logChip = screen.getByRole("button", { name: "Log a habit for today" });
      const smallerChip = screen.getByRole("button", { name: "Suggest a smaller version" });
      expect(weekChip).toBeInTheDocument();
      expect(logChip).toBeInTheDocument();
      expect(smallerChip).toBeInTheDocument();

      await user.click(logChip);

      await waitFor(() => {
        expect(postBodies).toHaveLength(1);
      });
      expect(postBodies[0]).toMatchObject({ prompt: "Log a habit for today" });

      expect(await screen.findByText('Mark "Meditate" as done')).toBeInTheDocument();
      expect(putCalls).toHaveLength(0);

      await user.click(screen.getByRole("button", { name: "Confirm" }));

      await waitFor(() => {
        expect(putCalls).toHaveLength(1);
      });
      expect(putCalls[0]).toMatchObject({
        params: { id: "h1", dateKey: "2026-12-16" },
        body: { status: "done" },
      });
    });

    test("shows clear inline feedback when AI is disabled", async () => {
      server.use(
        http.get("*/api/v1/habits", () => HttpResponse.json({ data: sampleHabits })),
        http.get("*/api/v1/ai/status", () => HttpResponse.json({ enabled: false }))
      );

      renderPalette();
      await waitFor(() => {
        expect(screen.getByText("Dashboard Page")).toBeInTheDocument();
      });

      act(() => {
        window.dispatchEvent(
          new CustomEvent("habitflow:open-command-palette", { detail: { mode: "ai" } })
        );
      });

      expect(
        await screen.findByText(/ai.*(disabled|unavailable|not enabled|turned off)/i)
      ).toBeInTheDocument();
    });

    test("shows clear inline feedback when offline in Ask AI mode", async () => {
      server.use(
        http.get("*/api/v1/habits", () => HttpResponse.json({ data: sampleHabits })),
        http.get("*/api/v1/ai/status", () => HttpResponse.json({ enabled: true }))
      );

      Object.defineProperty(navigator, "onLine", {
        configurable: true,
        value: false,
      });

      renderPalette();
      await waitFor(() => {
        expect(screen.getByText("Dashboard Page")).toBeInTheDocument();
      });

      act(() => {
        window.dispatchEvent(new Event("offline"));
        window.dispatchEvent(
          new CustomEvent("habitflow:open-command-palette", { detail: { mode: "ai" } })
        );
      });

      expect(await screen.findByText(/offline/i)).toBeInTheDocument();
    });

    test("authenticated Nav renders Search / AI button (>= 44px target) that opens CommandPalette", async () => {
      const user = userEvent.setup();
      server.use(
        http.get("*/api/v1/habits", () => HttpResponse.json({ data: sampleHabits })),
        http.get("*/api/v1/ai/status", () => HttpResponse.json({ enabled: true }))
      );

      renderPalette({ withNav: true });
      await waitFor(() => {
        expect(screen.getByText("Dashboard Page")).toBeInTheDocument();
      });

      const trigger = await screen.findByRole("button", { name: /search.*ai/i });
      expect(trigger).toHaveClass("min-h-[44px]");

      await user.click(trigger);

      expect(await screen.findByRole("dialog")).toBeInTheDocument();
    });
  });
});
