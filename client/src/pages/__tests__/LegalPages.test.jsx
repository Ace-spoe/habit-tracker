import { describe, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Privacy from "../Privacy";
import Terms from "../Terms";

describe("Legal pages (Privacy & Terms)", () => {
  test("Privacy page renders semantic landmarks, stored data, cookie, AI boundaries, and export/delete info", () => {
    render(
      <MemoryRouter>
        <Privacy />
      </MemoryRouter>
    );

    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: /privacy policy/i })
    ).toBeInTheDocument();

    const bodyText = document.body.textContent || "";
    expect(bodyText).toMatch(/email/i);
    expect(bodyText).toMatch(/timezone/i);
    expect(bodyText).toMatch(/habits/i);
    expect(bodyText).toMatch(/completions/i);
    expect(bodyText).toMatch(/push subscriptions/i);
    expect(bodyText).toMatch(/SameSite=Lax/i);
    expect(bodyText).toMatch(/HttpOnly/i);
    expect(bodyText).toMatch(/Gemini/i);
    expect(bodyText).toMatch(/opted in/i);
    expect(bodyText).toContain("/api/v1/me/export");
    expect(bodyText).toContain("/api/v1/me");

    const profileLink = screen.getByRole("link", { name: /profile/i });
    expect(profileLink).toHaveAttribute("href", "/profile");

    const termsLink = screen.getByRole("link", { name: /terms of service/i });
    expect(termsLink).toHaveAttribute("href", "/terms");
  });

  test("Terms page renders semantic landmarks, heading, and navigation links", () => {
    render(
      <MemoryRouter>
        <Terms />
      </MemoryRouter>
    );

    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: /terms of service/i })
    ).toBeInTheDocument();

    const bodyText = document.body.textContent || "";
    expect(bodyText).toMatch(/free/i);
    expect(bodyText).toMatch(/open-source/i);
    expect(bodyText).toMatch(/habit tracker/i);

    const privacyLink = screen.getByRole("link", { name: /privacy policy/i });
    expect(privacyLink).toHaveAttribute("href", "/privacy");

    const homeLink = screen.getByRole("link", { name: /back to home/i });
    expect(homeLink).toHaveAttribute("href", "/");
  });
});
