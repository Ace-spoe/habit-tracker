import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider, useAuth } from "../context/AuthContext";
import { server } from "../test/mocks/server";
import ForgotPassword from "../pages/ForgotPassword";
import ResetPassword from "../pages/ResetPassword";
import Profile from "../pages/Profile";

function AuthStateProbe() {
  const { user } = useAuth();
  return <div data-testid="auth-state">{user ? user.email : "logged-out"}</div>;
}

describe("Account lifecycle UI (T-12)", () => {
  test("ForgotPassword submits email and displays generic success message", async () => {
    let submittedBody = null;

    server.use(
      http.post("*/api/v1/auth/forgot-password", async ({ request }) => {
        submittedBody = await request.json();
        return HttpResponse.json({
          success: true,
          message: "If an account with that email exists, a password reset link has been sent.",
        });
      })
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/forgot-password"]}>
        <AuthProvider>
          <Routes>
            <Route path="/forgot-password" element={<ForgotPassword />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    const emailInput = await screen.findByLabelText(/email address/i);
    await user.type(emailInput, "alice@example.com");
    await user.click(screen.getByRole("button", { name: /send reset link/i }));

    await waitFor(() => {
      expect(submittedBody).toEqual({ email: "alice@example.com" });
      expect(
        screen.getByText(/if an account with that email exists, a password reset link has been sent/i)
      ).toBeInTheDocument();
    });
  });

  test("ResetPassword validates password match and submits token + password", async () => {
    let resetBody = null;

    server.use(
      http.post("*/api/v1/auth/reset-password", async ({ request }) => {
        resetBody = await request.json();
        return HttpResponse.json({
          success: true,
          message: "Password has been reset successfully",
        });
      })
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/reset-password?token=abc123token"]}>
        <AuthProvider>
          <Routes>
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/login" element={<div>Login Page</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    const newPw = await screen.findByLabelText(/^new password$/i);
    const confirmPw = screen.getByLabelText(/confirm new password/i);

    await user.type(newPw, "NewPassword123!");
    await user.type(confirmPw, "Mismatch123!");
    await user.click(screen.getByRole("button", { name: /reset password/i }));

    expect(await screen.findByText(/passwords do not match/i)).toBeInTheDocument();
    expect(resetBody).toBeNull();

    await user.clear(confirmPw);
    await user.type(confirmPw, "NewPassword123!");
    await user.click(screen.getByRole("button", { name: /reset password/i }));

    await waitFor(() => {
      expect(resetBody).toEqual({ token: "abc123token", password: "NewPassword123!" });
      expect(screen.getByText(/password has been reset successfully/i)).toBeInTheDocument();
    });
  });

  test("Profile triggers JSON and CSV exports and deletes account via Radix confirmation dialog", async () => {
    const requestedFormats = [];
    let deletedCalled = false;

    const createObjectURLSpy = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:mock-url");
    const revokeObjectURLSpy = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});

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
      http.get("*/api/v1/me/export", ({ request }) => {
        const url = new URL(request.url);
        const fmt = url.searchParams.get("format");
        requestedFormats.push(fmt);
        if (fmt === "csv") {
          return new HttpResponse("habitId,habitName\n1,Run", {
            status: 200,
            headers: { "Content-Type": "text/csv" },
          });
        }
        return HttpResponse.json({ user: { email: "alice@example.com" }, habits: [], completions: [] });
      }),
      http.delete("*/api/v1/me", () => {
        deletedCalled = true;
        return HttpResponse.json({ success: true, message: "Account deleted successfully" });
      })
    );

    const user = userEvent.setup();
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={["/profile"]}>
          <AuthProvider>
            <AuthStateProbe />
            <Routes>
              <Route path="/profile" element={<Profile />} />
              <Route path="/login" element={<div>Login Route</div>} />
            </Routes>
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("auth-state")).toHaveTextContent("alice@example.com");
    });

    await user.click(screen.getByRole("button", { name: /export json/i }));
    await user.click(screen.getByRole("button", { name: /export csv/i }));

    await waitFor(() => {
      expect(requestedFormats).toEqual(["json", "csv"]);
    });

    await user.click(screen.getByRole("button", { name: /^delete account$/i }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /yes, delete my account/i }));

    await waitFor(() => {
      expect(deletedCalled).toBe(true);
      expect(screen.getByTestId("auth-state")).toHaveTextContent("logged-out");
    });

    createObjectURLSpy.mockRestore();
    revokeObjectURLSpy.mockRestore();
  });
});
