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
  test("renders avatar + upload overlay, user info, Settings link, and security password change", async () => {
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
      screen.getByRole("button", { name: /remove picture/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /log out/i })
    ).toHaveClass("min-h-[44px]");

    // Clean separation: Preferences & integrations link points to /settings
    expect(
      screen.getByRole("link", { name: /preferences and integrations/i })
    ).toHaveAttribute("href", "/settings");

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
