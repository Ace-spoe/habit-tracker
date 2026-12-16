import { describe, expect, test } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { delay, http, HttpResponse } from "msw";
import { AuthProvider } from "../context/AuthContext";
import PublicRoute from "../components/PublicRoute";
import ProtectedRoute from "../components/ProtectedRoute";
import { server } from "../test/mocks/server";

function renderWithRouter(initialEntries = ["/login"]) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={initialEntries}>
        <Routes>
          <Route
            path="/login"
            element={
              <PublicRoute>
                <div>Login Page</div>
              </PublicRoute>
            }
          />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <div>Dashboard Page</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
}

describe("PublicRoute", () => {
  test("renders accessible loading status without 'Fetching your habits...' while auth is pending", () => {
    server.use(
      http.get("*/api/v1/auth/me", async () => {
        await delay("infinite");
        return HttpResponse.json({});
      })
    );

    renderWithRouter(["/login"]);

    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status).toHaveTextContent("Loading...");
    expect(screen.queryByText(/fetching your habits/i)).not.toBeInTheDocument();
  });

  test("redirects authenticated users to /dashboard", async () => {
    server.use(
      http.get("*/api/v1/auth/me", () => {
        return HttpResponse.json({
          success: true,
          userData: { _id: "user-1", username: "alice", timezone: "UTC" },
        });
      })
    );

    renderWithRouter(["/login"]);

    await waitFor(() => {
      expect(screen.getByText("Dashboard Page")).toBeInTheDocument();
    });
  });

  test("renders children when /api/v1/auth/me returns 401", async () => {
    renderWithRouter(["/login"]);

    await waitFor(() => {
      expect(screen.getByText("Login Page")).toBeInTheDocument();
    });
  });
});

describe("ProtectedRoute", () => {
  test("renders accessible loading status while auth is pending", () => {
    server.use(
      http.get("*/api/v1/auth/me", async () => {
        await delay("infinite");
        return HttpResponse.json({});
      })
    );

    renderWithRouter(["/dashboard"]);

    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status).toHaveTextContent("Loading...");
  });

  test("redirects unauthenticated users to /login", async () => {
    renderWithRouter(["/dashboard"]);

    await waitFor(() => {
      expect(screen.getByText("Login Page")).toBeInTheDocument();
    });
  });
});
