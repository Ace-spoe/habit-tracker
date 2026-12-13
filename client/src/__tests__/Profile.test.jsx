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
});
