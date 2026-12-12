import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

vi.mock("workbox-precaching", () => ({
  cleanupOutdatedCaches: vi.fn(),
  matchPrecache: vi.fn(),
  precacheAndRoute: vi.fn(),
}));

vi.mock("workbox-routing", () => ({
  NavigationRoute: vi.fn(function NavigationRoute(handler, options) {
    this.handler = handler;
    this.options = options;
  }),
  registerRoute: vi.fn(),
}));

describe("Service Worker push and notificationclick handlers", () => {
  let swModule;
  let showNotificationMock;
  let matchAllMock;
  let openWindowMock;
  let fetchMock;

  beforeEach(async () => {
    vi.resetModules();
    showNotificationMock = vi.fn().mockResolvedValue(undefined);
    matchAllMock = vi.fn().mockResolvedValue([]);
    openWindowMock = vi.fn().mockResolvedValue(undefined);
    fetchMock = vi.fn().mockResolvedValue({ ok: true });

    globalThis.self.__WB_MANIFEST = [];
    globalThis.self.registration = {
      showNotification: showNotificationMock,
    };
    globalThis.self.clients = {
      matchAll: matchAllMock,
      openWindow: openWindowMock,
    };
    globalThis.fetch = fetchMock;

    swModule = await import("../sw.js");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("handlePushEvent displays a calm notification with Done and Skip actions", async () => {
    let waitUntilPromise;
    const event = {
      data: {
        json: () => ({
          habitId: "habit-123",
          habitName: "Read 20 pages",
          minVersion: "Read 1 page",
          timeZone: "America/New_York",
          dateKey: "2026-12-12",
        }),
      },
      waitUntil: (p) => {
        waitUntilPromise = p;
      },
    };

    swModule.handlePushEvent(event);
    await waitUntilPromise;

    expect(showNotificationMock).toHaveBeenCalledTimes(1);
    const [title, options] = showNotificationMock.mock.calls[0];
    expect(title).toBe("Read 20 pages");
    expect(options.body).toMatch(/Read 1 page/i);
    expect(options.actions).toEqual([
      { action: "done", title: "Done" },
      { action: "skip", title: "Skip" },
    ]);
    expect(options.data).toMatchObject({
      habitId: "habit-123",
      timeZone: "America/New_York",
      dateKey: "2026-12-12",
      url: "/dashboard",
    });
  });

  test("handleNotificationClick with 'done' action sends PUT completion with status done", async () => {
    let waitUntilPromise;
    const closeMock = vi.fn();
    const event = {
      action: "done",
      notification: {
        close: closeMock,
        data: {
          habitId: "habit-123",
          timeZone: "America/New_York",
          dateKey: "2026-12-12",
          url: "/dashboard",
        },
      },
      waitUntil: (p) => {
        waitUntilPromise = p;
      },
    };

    swModule.handleNotificationClick(event);
    await waitUntilPromise;

    expect(closeMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/habits/habit-123/completions/2026-12-12",
      expect.objectContaining({
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "done" }),
      })
    );
    expect(openWindowMock).not.toHaveBeenCalled();
  });

  test("handleNotificationClick with 'skip' action computes dateKey from timeZone when missing and sends status skipped", async () => {
    let waitUntilPromise;
    const closeMock = vi.fn();
    const expectedDateKey = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Tokyo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    const event = {
      action: "skip",
      notification: {
        close: closeMock,
        data: {
          habitId: "habit-456",
          timeZone: "Asia/Tokyo",
          url: "/dashboard",
        },
      },
      waitUntil: (p) => {
        waitUntilPromise = p;
      },
    };

    swModule.handleNotificationClick(event);
    await waitUntilPromise;

    expect(closeMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      `/api/v1/habits/habit-456/completions/${expectedDateKey}`,
      expect.objectContaining({
        method: "PUT",
        credentials: "include",
        body: JSON.stringify({ status: "skipped" }),
      })
    );
  });

  test("handleNotificationClick default click focuses existing client or opens /dashboard", async () => {
    let waitUntilPromise;
    const focusMock = vi.fn().mockResolvedValue(undefined);
    matchAllMock.mockResolvedValueOnce([
      { url: "https://example.com/dashboard", focus: focusMock },
    ]);

    const event = {
      action: "",
      notification: {
        close: vi.fn(),
        data: { habitId: "habit-123", url: "/dashboard" },
      },
      waitUntil: (p) => {
        waitUntilPromise = p;
      },
    };

    swModule.handleNotificationClick(event);
    await waitUntilPromise;

    expect(focusMock).toHaveBeenCalledTimes(1);
    expect(openWindowMock).not.toHaveBeenCalled();

    matchAllMock.mockResolvedValueOnce([]);
    swModule.handleNotificationClick(event);
    await waitUntilPromise;

    expect(openWindowMock).toHaveBeenCalledWith("/dashboard");
  });
});
