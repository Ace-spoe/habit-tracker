import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider, onlineManager } from "@tanstack/react-query";
import { http, HttpResponse, delay } from "msw";
import { server } from "../test/mocks/server";
import { useCheckInHabit } from "../hooks/useHabits";

const mockIdb = vi.hoisted(() => ({
  get: vi.fn(),
  set: vi.fn(),
  del: vi.fn(),
}));

vi.mock("idb-keyval", () => ({
  get: mockIdb.get,
  set: mockIdb.set,
  del: mockIdb.del,
}));

import { createIDBPersister } from "../lib/queryPersister";
import {
  createQueryClient,
  resumePausedMutationsSafely,
  setReplayUnauthorizedHandler,
} from "../lib/queryClient";
import SyncStatusChip from "../components/SyncStatusChip";

describe("T-14 Offline-first & Sync", () => {
  const originalOnLine = navigator.onLine;

  beforeEach(() => {
    mockIdb.get.mockReset();
    mockIdb.set.mockReset();
    mockIdb.del.mockReset();
    Object.defineProperty(navigator, "onLine", {
      value: true,
      configurable: true,
    });
  });

  afterEach(() => {
    onlineManager.setOnline(true);
    Object.defineProperty(navigator, "onLine", {
      value: originalOnLine,
      configurable: true,
    });
  });

  describe("createIDBPersister", () => {
    test("persists, restores, and removes client state via idb-keyval", async () => {
      const persister = createIDBPersister("test-cache-key");
      const sampleClient = { timestamp: 12345, clientState: { queries: [] } };

      mockIdb.set.mockResolvedValueOnce(undefined);
      mockIdb.get.mockResolvedValueOnce(sampleClient);
      mockIdb.del.mockResolvedValueOnce(undefined);

      await persister.persistClient(sampleClient);
      expect(mockIdb.set).toHaveBeenCalledWith("test-cache-key", sampleClient);

      const restored = await persister.restoreClient();
      expect(mockIdb.get).toHaveBeenCalledWith("test-cache-key");
      expect(restored).toEqual(sampleClient);

      await persister.removeClient();
      expect(mockIdb.del).toHaveBeenCalledWith("test-cache-key");
    });

    test("falls back safely when indexedDB / idb-keyval throws", async () => {
      const persister = createIDBPersister("test-cache-key");
      mockIdb.set.mockRejectedValueOnce(new ReferenceError("indexedDB is not defined"));
      mockIdb.get.mockRejectedValueOnce(new ReferenceError("indexedDB is not defined"));
      mockIdb.del.mockRejectedValueOnce(new ReferenceError("indexedDB is not defined"));

      await expect(persister.persistClient({ any: "data" })).resolves.toBeUndefined();
      await expect(persister.restoreClient()).resolves.toBeUndefined();
      await expect(persister.removeClient()).resolves.toBeUndefined();
    });
  });

  describe("SyncStatusChip", () => {
    test("renders Synced, Offline (with pending count), and Syncing states with icon + text", async () => {
      const queryClient = createQueryClient();

      server.use(
        http.put("*/api/v1/habits/:id/completions/:dateKey", async () => {
          await delay(80);
          return HttpResponse.json({ message: "Completion saved" });
        })
      );

      let triggerCheckIn;
      function TestHarness() {
        const checkIn = useCheckInHabit();
        triggerCheckIn = checkIn.mutate;
        return <SyncStatusChip />;
      }

      render(
        <QueryClientProvider client={queryClient}>
          <TestHarness />
        </QueryClientProvider>
      );

      const status = screen.getByRole("status");
      expect(status).toHaveTextContent(/synced/i);
      expect(status.querySelector("svg")).toBeInTheDocument();

      // Go offline and queue a check-in mutation
      act(() => {
        onlineManager.setOnline(false);
        Object.defineProperty(navigator, "onLine", {
          value: false,
          configurable: true,
        });
        window.dispatchEvent(new Event("offline"));
      });

      act(() => {
        triggerCheckIn({ habitId: "h1", dateKey: "2026-12-12", completed: true });
      });

      await waitFor(() => {
        expect(screen.getByRole("status")).toHaveTextContent(/offline/i);
        expect(screen.getByRole("status")).toHaveTextContent(/1 pending/i);
      });

      // Come back online -> Syncing while request is in flight, then Synced
      act(() => {
        onlineManager.setOnline(true);
        Object.defineProperty(navigator, "onLine", {
          value: true,
          configurable: true,
        });
        window.dispatchEvent(new Event("online"));
        resumePausedMutationsSafely(queryClient);
      });

      await waitFor(() => {
        expect(screen.getByRole("status")).toHaveTextContent(/syncing/i);
      });

      await waitFor(() => {
        expect(screen.getByRole("status")).toHaveTextContent(/^synced$/i);
      });
    });
  });

  describe("401 handling during mutation replay", () => {
    test("stops replay cleanly on 401 without firing remaining paused mutations", async () => {
      const queryClient = createQueryClient();
      expect(queryClient.getDefaultOptions().queries?.gcTime).toBeGreaterThanOrEqual(
        1000 * 60 * 60 * 24
      );

      let callCount = 0;
      server.use(
        http.put("*/api/v1/habits/:id/completions/:dateKey", () => {
          callCount += 1;
          return HttpResponse.json(
            { error: { code: "UNAUTHORIZED", message: "Session expired" } },
            { status: 401 }
          );
        })
      );

      let triggerCheckIn;
      function TestHarness() {
        const checkIn = useCheckInHabit();
        triggerCheckIn = checkIn.mutate;
        return null;
      }

      render(
        <QueryClientProvider client={queryClient}>
          <TestHarness />
        </QueryClientProvider>
      );

      act(() => {
        onlineManager.setOnline(false);
        triggerCheckIn({ habitId: "h1", dateKey: "2026-12-12", completed: true });
        triggerCheckIn({ habitId: "h2", dateKey: "2026-12-12", completed: true });
      });

      await waitFor(() => {
        const paused = queryClient
          .getMutationCache()
          .getAll()
          .filter((m) => m.state.isPaused);
        expect(paused).toHaveLength(2);
      });

      const onUnauthorized = vi.fn();
      setReplayUnauthorizedHandler(queryClient, onUnauthorized);
      onlineManager.setOnline(true);

      await resumePausedMutationsSafely(queryClient, { onUnauthorized });

      expect(callCount).toBe(1);
      expect(onUnauthorized).toHaveBeenCalledTimes(1);
      const remainingPaused = queryClient
        .getMutationCache()
        .getAll()
        .filter((m) => m.state.isPaused);
      expect(remainingPaused).toHaveLength(1);
    });
  });
});
