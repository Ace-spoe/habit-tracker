import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "../context/AuthContext";
import { server } from "../test/mocks/server";
import Login from "../pages/Login";

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={["/login"]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/dashboard" element={<div>Dashboard Page</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe("Login page", () => {
  test("calls relative /api/v1/auth/login and navigates to /dashboard when /api/v1/auth/me succeeds", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    let meAuthed = false;

    server.use(
      http.post("*/api/v1/auth/login", async () => {
        meAuthed = true;
        return HttpResponse.json({
          success: true,
          message: "logged in successfully",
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
      http.get("*/api/v1/auth/me", () => {
        if (!meAuthed) {
          return HttpResponse.json(
            { error: { code: "UNAUTHORIZED", message: "Unauthorized user" } },
            { status: 401 }
          );
        }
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
      })
    );

    const user = userEvent.setup();
    renderLogin();

    fireEvent.change(screen.getByPlaceholderText("name@example.com"), {
      target: { value: "alice@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText("••••••••"), {
      target: { value: "Password123!" },
    });
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByText("Dashboard Page")).toBeInTheDocument();
    });

    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/v1/auth/login",
      expect.objectContaining({ method: "POST", credentials: "include" })
    );
    fetchSpy.mockRestore();
  });

  test("shows blocked-cookie warning when /api/v1/auth/login succeeds but /api/v1/auth/me returns 401", async () => {
    const user = userEvent.setup();
    renderLogin();

    fireEvent.change(screen.getByPlaceholderText("name@example.com"), {
      target: { value: "alice@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText("••••••••"), {
      target: { value: "Password123!" },
    });
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => {
      expect(
        screen.getByText("Your browser is blocking cookies for this site.")
      ).toBeInTheDocument();
    });
    expect(screen.queryByText("Dashboard Page")).not.toBeInTheDocument();
  });

  test("displays error message on 401 response", async () => {
    const user = userEvent.setup();
    renderLogin();

    fireEvent.change(screen.getByPlaceholderText("name@example.com"), {
      target: { value: "alice@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText("••••••••"), {
      target: { value: "WrongPass!" },
    });
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByText("Invalid Email or password")).toBeInTheDocument();
    });
  });

  test("clears previous error and shows loading state while resubmitting", async () => {
    let resolveSecond;
    let callCount = 0;

    server.use(
      http.post("*/api/v1/auth/login", async () => {
        callCount += 1;
        if (callCount === 1) {
          return new HttpResponse(null, { status: 502 });
        }
        await new Promise((resolve) => {
          resolveSecond = resolve;
        });
        return new HttpResponse(null, { status: 502 });
      })
    );

    const user = userEvent.setup();
    renderLogin();

    fireEvent.change(screen.getByPlaceholderText("name@example.com"), {
      target: { value: "alice@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText("••••••••"), {
      target: { value: "Password123!" },
    });

    await user.click(screen.getByRole("button", { name: /sign in/i }));
    expect(
      await screen.findByText("Unable to reach the server right now. Please try again in a moment.")
    ).toBeInTheDocument();

    // Resubmit: old error clears immediately and button shows Signing in...
    await user.click(screen.getByRole("button", { name: /sign in/i }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /signing in/i })).toBeDisabled();

    resolveSecond();
    expect(
      await screen.findByText("Unable to reach the server right now. Please try again in a moment.")
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /sign in/i })).toBeEnabled();
  });
});
