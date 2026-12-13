import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router-dom";
import { server } from "../test/mocks/server";
import { AuthProvider } from "../context/AuthContext";
import PushPermissionPrompt from "../features/reminders/PushPermissionPrompt";
import ReminderSettingsCard from "../features/reminders/ReminderSettingsCard";
import HabitFormDialog from "../features/habits/HabitFormDialog";

function mockPushEnvironment({ permission = "default", existingSubscription = null } = {}) {
  const requestPermissionMock = vi.fn().mockResolvedValue("granted");
  const subscribeMock = vi.fn().mockResolvedValue({
    endpoint: "https://push.example.com/sub/1",
    toJSON: () => ({
      endpoint: "https://push.example.com/sub/1",
      keys: {
        p256dh: "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U",
        auth: "tBHItJI5svbpez7KI4CCXg",
      },
    }),
    unsubscribe: vi.fn().mockResolvedValue(true),
  });
  const getSubscriptionMock = vi.fn().mockResolvedValue(existingSubscription);

  Object.defineProperty(window, "Notification", {
    configurable: true,
    writable: true,
    value: {
      permission,
      requestPermission: requestPermissionMock,
    },
  });

  Object.defineProperty(window, "PushManager", {
    configurable: true,
    writable: true,
    value: function PushManager() {},
  });

  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    writable: true,
    value: {
      ready: Promise.resolve({
        pushManager: {
          getSubscription: getSubscriptionMock,
          subscribe: subscribeMock,
        },
      }),
    },
  });

  return { requestPermissionMock, subscribeMock, getSubscriptionMock };
}

describe("T-16 Reminders UI", () => {
  beforeEach(() => {
    vi.stubEnv(
      "VITE_VAPID_PUBLIC_KEY",
      "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U"
    );
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  describe("PushPermissionPrompt", () => {
    test("does not call Notification.requestPermission() on mount; requests only on user click and posts subscription", async () => {
      const { requestPermissionMock, subscribeMock } = mockPushEnvironment({ permission: "default" });
      let postedBody = null;

      server.use(
        http.post("*/api/v1/push/subscribe", async ({ request }) => {
          postedBody = await request.json();
          return HttpResponse.json({ success: true }, { status: 201 });
        })
      );

      const onSubscribed = vi.fn();
      const onDismiss = vi.fn();
      const user = userEvent.setup();

      render(
        <PushPermissionPrompt
          open={true}
          onSubscribed={onSubscribed}
          onDismiss={onDismiss}
        />
      );

      expect(requestPermissionMock).not.toHaveBeenCalled();
      expect(screen.getByText(/gentle reminder/i)).toBeInTheDocument();

      const enableBtn = screen.getByRole("button", { name: /enable reminders/i });
      await user.click(enableBtn);

      await waitFor(() => {
        expect(requestPermissionMock).toHaveBeenCalledTimes(1);
        expect(subscribeMock).toHaveBeenCalledTimes(1);
        expect(postedBody).toMatchObject({
          endpoint: "https://push.example.com/sub/1",
          keys: {
            p256dh: expect.any(String),
            auth: expect.any(String),
          },
        });
      });
      expect(onSubscribed).toHaveBeenCalledTimes(1);
    });
  });

  describe("HabitFormDialog reminder controls", () => {
    test("submits per-habit reminder { enabled, time, weekdays }", async () => {
      const onSubmit = vi.fn().mockResolvedValue(undefined);
      const user = userEvent.setup();

      render(
        <HabitFormDialog
          open={true}
          onOpenChange={vi.fn()}
          onSubmit={onSubmit}
        />
      );

      await user.type(screen.getByLabelText(/habit name/i), "Stretch");
      await user.click(screen.getByLabelText(/enable reminder/i));

      const timeInput = screen.getByLabelText(/reminder time/i);
      await user.clear(timeInput);
      await user.type(timeInput, "08:30");

      // Uncheck Saturday and Sunday so weekdays = [1,2,3,4,5]
      await user.click(screen.getByRole("checkbox", { name: /reminder saturday/i }));
      await user.click(screen.getByRole("checkbox", { name: /reminder sunday/i }));

      await user.click(screen.getByRole("button", { name: /create habit/i }));

      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledWith(
          expect.objectContaining({
            name: "Stretch",
            reminder: {
              enabled: true,
              time: "08:30",
              weekdays: [1, 2, 3, 4, 5],
            },
          })
        );
      });
    });
  });

  describe("ReminderSettingsCard", () => {
    test("saves pausedAll and quietHours via PATCH /api/v1/user/profile", async () => {
      mockPushEnvironment({ permission: "default" });
      let patchedBody = null;

      server.use(
        http.get("*/api/v1/auth/me", () => {
          return HttpResponse.json({
            success: true,
            userData: {
              _id: "user-1",
              username: "alice",
              email: "alice@example.com",
              timezone: "UTC",
              reminderSettings: {
                pausedAll: false,
                quietHours: { enabled: false, start: "22:00", end: "07:00" },
              },
            },
          });
        }),
        http.patch("*/api/v1/user/profile", async ({ request }) => {
          patchedBody = await request.json();
          return HttpResponse.json({
            success: true,
            message: "Profile updated successfully",
            userData: {
              _id: "user-1",
              username: "alice",
              email: "alice@example.com",
              timezone: "UTC",
              reminderSettings: patchedBody.reminderSettings,
            },
          });
        })
      );

      const user = userEvent.setup();
      render(
        <MemoryRouter>
          <AuthProvider>
            <ReminderSettingsCard />
          </AuthProvider>
        </MemoryRouter>
      );

      const pauseToggle = await screen.findByRole("checkbox", { name: /pause all reminders/i });
      const quietToggle = screen.getByRole("checkbox", { name: /quiet hours/i });

      await user.click(pauseToggle);
      await user.click(quietToggle);

      const startInput = screen.getByLabelText(/quiet hours start/i);
      const endInput = screen.getByLabelText(/quiet hours end/i);
      await user.clear(startInput);
      await user.type(startInput, "21:30");
      await user.clear(endInput);
      await user.type(endInput, "08:00");

      await user.click(screen.getByRole("button", { name: /save reminder settings/i }));

      await waitFor(() => {
        expect(patchedBody).toEqual({
          reminderSettings: {
            pausedAll: true,
            gentlePushEnabled: true,
            quietHours: {
              enabled: true,
              start: "21:30",
              end: "08:00",
            },
          },
        });
      });
    });

    test("toggles gentlePushEnabled and persists via PATCH /api/v1/user/profile", async () => {
      mockPushEnvironment({ permission: "default" });
      let patchedBody = null;

      server.use(
        http.get("*/api/v1/auth/me", () => {
          return HttpResponse.json({
            success: true,
            userData: {
              _id: "user-1",
              username: "alice",
              email: "alice@example.com",
              timezone: "UTC",
              reminderSettings: {
                pausedAll: false,
                gentlePushEnabled: true,
                quietHours: { enabled: false, start: "22:00", end: "07:00" },
              },
            },
          });
        }),
        http.patch("*/api/v1/user/profile", async ({ request }) => {
          patchedBody = await request.json();
          return HttpResponse.json({
            success: true,
            message: "Profile updated successfully",
            userData: {
              _id: "user-1",
              username: "alice",
              email: "alice@example.com",
              timezone: "UTC",
              reminderSettings: patchedBody.reminderSettings,
            },
          });
        })
      );

      const user = userEvent.setup();
      render(
        <MemoryRouter>
          <AuthProvider>
            <ReminderSettingsCard />
          </AuthProvider>
        </MemoryRouter>
      );

      const gentlePushToggle = await screen.findByRole("checkbox", {
        name: /gentle comeback nudges/i,
      });
      expect(gentlePushToggle).toBeChecked();

      await user.click(gentlePushToggle);
      expect(gentlePushToggle).not.toBeChecked();

      await user.click(screen.getByRole("button", { name: /save reminder settings/i }));

      await waitFor(() => {
        expect(patchedBody).toEqual({
          reminderSettings: {
            pausedAll: false,
            gentlePushEnabled: false,
            quietHours: {
              enabled: false,
              start: "22:00",
              end: "07:00",
            },
          },
        });
      });
    });

    test("disables existing push subscription via DELETE /api/v1/push/subscribe", async () => {
      const unsubscribeMock = vi.fn().mockResolvedValue(true);
      mockPushEnvironment({
        permission: "granted",
        existingSubscription: {
          endpoint: "https://push.example.com/sub/1",
          unsubscribe: unsubscribeMock,
        },
      });

      let deletedBody = null;
      server.use(
        http.get("*/api/v1/auth/me", () => {
          return HttpResponse.json({
            success: true,
            userData: {
              _id: "user-1",
              username: "alice",
              email: "alice@example.com",
              timezone: "UTC",
              reminderSettings: {
                pausedAll: false,
                quietHours: { enabled: false, start: "22:00", end: "07:00" },
              },
            },
          });
        }),
        http.delete("*/api/v1/push/subscribe", async ({ request }) => {
          deletedBody = await request.json();
          return HttpResponse.json({ success: true });
        })
      );

      const user = userEvent.setup();
      render(
        <MemoryRouter>
          <AuthProvider>
            <ReminderSettingsCard />
          </AuthProvider>
        </MemoryRouter>
      );

      const disableBtn = await screen.findByRole("button", { name: /disable push notifications/i });
      await user.click(disableBtn);

      await waitFor(() => {
        expect(deletedBody).toEqual({ endpoint: "https://push.example.com/sub/1" });
        expect(unsubscribeMock).toHaveBeenCalledTimes(1);
      });
    });
  });
});
