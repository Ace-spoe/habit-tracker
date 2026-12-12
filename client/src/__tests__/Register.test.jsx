import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { server } from "../test/mocks/server";
import Register from "../pages/Register";

function renderRegister() {
  return render(
    <MemoryRouter initialEntries={["/register"]}>
      <Routes>
        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<div>Login Page</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe("Register page", () => {
  test("sends browser-detected timezone on registration", async () => {
    let capturedBody = null;
    server.use(
      http.post("*/api/v1/auth/register", async ({ request }) => {
        capturedBody = await request.json();
        return HttpResponse.json(
          { success: true, message: "Registered Successfully!", userId: "user-1" },
          { status: 201 }
        );
      })
    );

    const originalResolvedOptions = Intl.DateTimeFormat.prototype.resolvedOptions;
    const resolvedSpy = vi
      .spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions")
      .mockReturnValue({ ...originalResolvedOptions.call(new Intl.DateTimeFormat()), timeZone: "America/New_York" });

    const user = userEvent.setup();
    renderRegister();

    fireEvent.change(screen.getByPlaceholderText("johndoe"), {
      target: { value: "alice" },
    });
    fireEvent.change(screen.getByPlaceholderText("name@example.com"), {
      target: { value: "alice@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText("••••••••"), {
      target: { value: "Password123!" },
    });
    await user.click(screen.getByRole("button", { name: /register/i }));

    await waitFor(() => {
      expect(screen.getByText("Login Page")).toBeInTheDocument();
    });

    expect(capturedBody).toMatchObject({
      username: "alice",
      email: "alice@example.com",
      password: "Password123!",
      timezone: "America/New_York",
    });

    resolvedSpy.mockRestore();
  });

  test("displays error.message when registration fails", async () => {
    server.use(
      http.post("*/api/v1/auth/register", () => {
        return HttpResponse.json(
          { error: { code: "USER_EXISTS", message: "User with such data exists" } },
          { status: 400 }
        );
      })
    );

    const user = userEvent.setup();
    renderRegister();

    fireEvent.change(screen.getByPlaceholderText("johndoe"), {
      target: { value: "alice" },
    });
    fireEvent.change(screen.getByPlaceholderText("name@example.com"), {
      target: { value: "alice@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText("••••••••"), {
      target: { value: "Password123!" },
    });
    await user.click(screen.getByRole("button", { name: /register/i }));

    await waitFor(() => {
      expect(screen.getByText("User with such data exists")).toBeInTheDocument();
    });
  });
});
