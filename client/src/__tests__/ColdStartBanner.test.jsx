import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { http, HttpResponse } from "msw";
import { server } from "../test/mocks/server";
import { createQueryClient } from "../lib/queryClient";
import {
  apiClient,
  resetSlowServerTracking,
  setSlowServerThreshold,
} from "../lib/apiClient";
import SlowServerBanner from "../components/SlowServerBanner";
import { SkeletonCard } from "../components/ui/Skeleton";

describe("SlowServerBanner cold-start resilience", () => {
  beforeEach(() => {
    resetSlowServerTracking();
    setSlowServerThreshold(50);
  });

  afterEach(() => {
    resetSlowServerTracking();
  });

  test("renders calm cold-start message with retry action when request exceeds threshold, keeps skeleton visible, and clears on resolution", async () => {
    let resolveRequest;
    const pendingPromise = new Promise((resolve) => {
      resolveRequest = resolve;
    });

    server.use(
      http.get("*/api/v1/habits", async () => {
        await pendingPromise;
        return HttpResponse.json({
          data: [],
          pagination: { currentPage: 1, totalPages: 1, totalItems: 0 },
        });
      })
    );

    const queryClient = createQueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <SlowServerBanner />
          <div data-testid="skeleton-shell">
            <SkeletonCard />
          </div>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    const requestPromise = apiClient.get("/api/v1/habits");

    const banner = await screen.findByRole("status");
    expect(banner).toHaveAttribute("aria-live", "polite");
    expect(banner).toHaveTextContent(/waking up the server/i);
    expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument();
    expect(screen.getByTestId("skeleton-shell")).toBeInTheDocument();

    resolveRequest();
    await requestPromise;

    await waitFor(() => {
      expect(screen.queryByRole("status")).not.toBeInTheDocument();
    });
  });

  test("invokes onRetry when retry button is clicked", async () => {
    let resolveRequest;
    const pendingPromise = new Promise((resolve) => {
      resolveRequest = resolve;
    });

    server.use(
      http.get("*/api/v1/habits", async () => {
        await pendingPromise;
        return HttpResponse.json({ data: [] });
      })
    );

    const onRetry = vi.fn();
    const user = userEvent.setup();

    render(<SlowServerBanner onRetry={onRetry} />);

    const requestPromise = apiClient.get("/api/v1/habits");
    const retryBtn = await screen.findByRole("button", { name: /retry/i });
    await user.click(retryBtn);

    expect(onRetry).toHaveBeenCalledTimes(1);

    resolveRequest();
    await requestPromise;
  });
});
