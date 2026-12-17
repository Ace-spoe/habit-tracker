import { beforeEach, afterEach, describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "../context/AuthContext";
import {
  PALETTES,
  PALETTE_STORAGE_KEY,
  THEME_STORAGE_KEY,
  ThemeProvider,
} from "../context/ThemeContext";
import { server } from "../test/mocks/server";
import Settings from "../pages/Settings";

function createMatchMediaMock(matchesDark = false) {
  return {
    matches: matchesDark,
    media: "(prefers-color-scheme: dark)",
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  };
}

function renderSettings() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ThemeProvider>
          <AuthProvider>
            <Settings />
          </AuthProvider>
        </ThemeProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const mockUser = {
  _id: "user-1",
  username: "alice",
  email: "alice@example.com",
  role: "user",
  timezone: "UTC",
  reminderSettings: {
    pausedAll: false,
    gentlePushEnabled: true,
    quietHours: { enabled: false, start: "22:00", end: "07:00" },
  },
  profilePicture: { url: "", public_id: "" },
};

describe("Settings page", () => {
  const originalMatchMedia = window.matchMedia;

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove("dark");
    document.documentElement.removeAttribute("data-palette");
    window.matchMedia = vi.fn().mockReturnValue(createMatchMediaMock(false));

    server.use(
      http.get("*/api/v1/auth/me", () =>
        HttpResponse.json({ success: true, userData: mockUser })
      )
    );
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    vi.restoreAllMocks();
  });

  test("renders PageHero, ReminderSettingsCard, and CalendarFeedCard", async () => {
    renderSettings();

    expect(screen.getByText("Preferences & Integrations")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: "Settings" })
    ).toBeInTheDocument();

    expect(
      await screen.findByRole("heading", { name: /^reminders$/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /calendar feed \(ics\)/i })
    ).toBeInTheDocument();
  });

  test("switches Light, Dark, and System theme modes with aria-pressed and persistence", async () => {
    window.matchMedia = vi.fn().mockReturnValue(createMatchMediaMock(true));
    const user = userEvent.setup();
    renderSettings();

    const lightBtn = screen.getByRole("button", { name: /^light$/i });
    const darkBtn = screen.getByRole("button", { name: /^dark$/i });
    const systemBtn = screen.getByRole("button", { name: /^system$/i });

    expect(systemBtn).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement.classList.contains("dark")).toBe(true);

    await user.click(lightBtn);
    expect(lightBtn).toHaveAttribute("aria-pressed", "true");
    expect(darkBtn).toHaveAttribute("aria-pressed", "false");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");

    await user.click(darkBtn);
    expect(darkBtn).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");

    await user.click(systemBtn);
    expect(systemBtn).toHaveAttribute("aria-pressed", "true");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("system");
  });

  test("renders all 6 color palettes and updates data-palette and localStorage on click", async () => {
    const user = userEvent.setup();
    renderSettings();

    expect(PALETTES).toHaveLength(6);

    for (const pal of PALETTES) {
      const btn = screen.getByRole("button", {
        name: new RegExp(pal.name.replace("&", "\\&"), "i"),
      });
      expect(btn).toBeInTheDocument();
      expect(screen.getByText(pal.description)).toBeInTheDocument();

      await user.click(btn);
      expect(btn).toHaveAttribute("aria-pressed", "true");
      expect(document.documentElement.getAttribute("data-palette")).toBe(pal.id);
      expect(localStorage.getItem(PALETTE_STORAGE_KEY)).toBe(pal.id);
    }
  });

  test("displays user timezone and updates it via PATCH /api/v1/user/profile", async () => {
    let patchedBody = null;

    server.use(
      http.patch("*/api/v1/user/profile", async ({ request }) => {
        patchedBody = await request.json();
        return HttpResponse.json({
          success: true,
          message: "Profile updated successfully",
          userData: {
            ...mockUser,
            timezone: patchedBody.timezone,
          },
        });
      })
    );

    const user = userEvent.setup();
    renderSettings();

    const tzSelect = await screen.findByLabelText(/time\s*zone/i);
    await waitFor(() => {
      expect(tzSelect.value).toBe("UTC");
    });

    await user.selectOptions(tzSelect, "Asia/Riyadh");
    await user.click(screen.getByRole("button", { name: /save time\s*zone/i }));

    await waitFor(() => {
      expect(patchedBody).toEqual({ timezone: "Asia/Riyadh" });
      expect(screen.getByText(/profile updated/i)).toBeInTheDocument();
    });
    expect(tzSelect.value).toBe("Asia/Riyadh");
  });

  test("triggers JSON and CSV exports via GET /api/v1/me/export", async () => {
    const requestedFormats = [];
    const createObjectURLSpy = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:mock-url");
    const revokeObjectURLSpy = vi
      .spyOn(URL, "revokeObjectURL")
      .mockImplementation(() => {});

    server.use(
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
        return HttpResponse.json({
          user: { email: "alice@example.com" },
          habits: [],
          completions: [],
        });
      })
    );

    const user = userEvent.setup();
    renderSettings();

    await screen.findByRole("button", { name: /export json/i });
    await user.click(screen.getByRole("button", { name: /export json/i }));
    await user.click(screen.getByRole("button", { name: /export csv/i }));

    await waitFor(() => {
      expect(requestedFormats).toEqual(["json", "csv"]);
    });

    createObjectURLSpy.mockRestore();
    revokeObjectURLSpy.mockRestore();
  });
});
