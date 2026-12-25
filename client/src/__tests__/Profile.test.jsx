import { describe, expect, test } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "../context/AuthContext";
import { server } from "../test/mocks/server";
import Profile from "../pages/Profile";

function renderProfile() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <AuthProvider>
          <Profile />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("Profile page", () => {
  test("displays user timezone and updates it via PATCH /api/v1/user/profile", async () => {
    let patchedBody = null;

    server.use(
      http.get("*/api/v1/auth/me", () => {
        return HttpResponse.json({
          success: true,
          userData: {
            _id: "user-1",
            username: "alice",
            email: "alice@example.com",
            role: "user",
            timezone: "UTC",
            profilePicture: { url: "", public_id: "" },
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
            role: "user",
            timezone: patchedBody.timezone,
            profilePicture: { url: "", public_id: "" },
          },
        });
      })
    );

    const user = userEvent.setup();
    renderProfile();

    const tzSelect = await screen.findByLabelText(/time\s*zone/i);
    await waitFor(() => {
      expect(tzSelect.value).toBe("UTC");
    });

    await user.selectOptions(tzSelect, "America/New_York");
    await user.click(screen.getByRole("button", { name: /save time\s*zone/i }));

    await waitFor(() => {
      expect(patchedBody).toEqual({ timezone: "America/New_York" });
      expect(screen.getByText(/profile updated/i)).toBeInTheDocument();
    });
    expect(tzSelect.value).toBe("America/New_York");
  });

  test("renders avatar + upload overlay, user info, security password change, reminders, and calendar feed", async () => {
    let passwordBody = null;

    server.use(
      http.get("*/api/v1/auth/me", () => {
        return HttpResponse.json({
          success: true,
          userData: {
            _id: "user-1",
            username: "alice",
            email: "alice@example.com",
            role: "user",
            timezone: "UTC",
            profilePicture: { url: "", public_id: "" },
          },
        });
      }),
      http.post("*/api/v1/user/change-password", async ({ request }) => {
        passwordBody = await request.json();
        return HttpResponse.json({
          success: true,
          message: "Password changed successfully!",
        });
      })
    );

    const user = userEvent.setup();
    renderProfile();

    expect(
      await screen.findByRole("heading", { level: 1, name: "alice" })
    ).toBeInTheDocument();
    expect(screen.getByText("alice@example.com")).toBeInTheDocument();
    expect(screen.getByAltText("Profile")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /upload profile picture/i })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /change profile picture/i })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /remove picture/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /log out/i })
    ).toHaveClass("min-h-[44px]");
    expect(
      screen.getByRole("heading", { name: /^reminders$/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /calendar feed \(ics\)/i })
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText(/current password/i), "OldPass123!");
    await user.type(screen.getByLabelText(/^new password$/i), "NewPass123!");
    await user.type(screen.getByLabelText(/confirm new password/i), "NewPass123!");
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() => {
      expect(passwordBody).toEqual({
        oldPassword: "OldPass123!",
        newPassword: "NewPass123!",
      });
      expect(
        screen.getByText(/password changed successfully!/i)
      ).toBeInTheDocument();
    });
  });

  test("clicking Log out calls POST /api/v1/auth/logout", async () => {
    let logoutCalled = false;

    server.use(
      http.get("*/api/v1/auth/me", () => {
        return HttpResponse.json({
          success: true,
          userData: {
            _id: "user-1",
            username: "alice",
            email: "alice@example.com",
            role: "user",
            timezone: "UTC",
            profilePicture: { url: "", public_id: "" },
          },
        });
      }),
      http.post("*/api/v1/auth/logout", () => {
        logoutCalled = true;
        return HttpResponse.json({ success: true });
      })
    );

    const user = userEvent.setup();
    renderProfile();

    const logoutBtn = await screen.findByRole("button", { name: /log out/i });
    await user.click(logoutBtn);

    await waitFor(() => {
      expect(logoutCalled).toBe(true);
    });
  });
});
