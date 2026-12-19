import { describe, it, expect, vi, beforeAll, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { http, HttpResponse } from "msw";
import { server } from "../test/mocks/server";
import { createQueryClient } from "../lib/queryClient";
import { AuthProvider } from "../context/AuthContext";
import { ThemeProvider } from "../context/ThemeContext";
import AppShell from "../components/AppShell";
import PageHero from "../components/PageHero";
import CommandPalette from "../components/CommandPalette";
import { useCompletionsRange } from "../hooks/useActivity";

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = () => {};
  }
});

const mockUser = {
  _id: "user-1",
  username: "alice",
  email: "alice@example.com",
  role: "user",
  timezone: "Asia/Riyadh",
  profilePicture: { url: "", public_id: "" },
};

function renderWithProviders(ui, { route = "/dashboard" } = {}) {
  const queryClient = createQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[route]}>
        <ThemeProvider>
          <AuthProvider>{ui}</AuthProvider>
        </ThemeProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("AppShell, PageHero, NotificationsPopover, AiCoachFab & CommandPalette", () => {
  beforeEach(() => {
    localStorage.clear();
    server.use(
      http.get("*/api/v1/auth/me", () =>
        HttpResponse.json({ success: true, userData: mockUser })
      ),
      http.get("*/api/v1/habits", () =>
        HttpResponse.json({
          data: [],
          pagination: { currentPage: 1, totalPages: 1, totalItems: 0 },
        })
      )
    );
  });

  it("renders sticky decluttered sidebar, compact mobile header, 5-tab mobile bottom nav, and AiCoachFab clearance", async () => {
    renderWithProviders(
      <AppShell dueCount={3}>
        <PageHero
          eyebrow="Daily Check-In"
          title="Today"
          subtitle="Stay steady without perfectionism"
          rightSlot={<button type="button">Filter</button>}
        />
      </AppShell>
    );

    expect(await screen.findByText("alice")).toBeInTheDocument();
    expect(screen.getByText("Asia/Riyadh")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();

    expect(screen.getByText("Daily Check-In")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Today" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Filter" })).toBeInTheDocument();

    const sidebar = screen.getByLabelText("Sidebar navigation");
    expect(sidebar.className).toContain("sticky");
    expect(sidebar.className).toContain("top-3");
    expect(sidebar.className).toContain("h-[calc(100dvh-1.5rem)]");

    // Decluttered sidebar: no New Habit, Command/Search, or Personal nav group
    expect(within(sidebar).queryByRole("button", { name: /new habit/i })).not.toBeInTheDocument();
    expect(within(sidebar).queryByRole("button", { name: /command/i })).not.toBeInTheDocument();
    expect(within(sidebar).queryByText("Personal")).not.toBeInTheDocument();

    const primaryNav = within(sidebar).getByRole("navigation", { name: "Primary" });
    const primaryLinks = within(primaryNav).getAllByRole("link");
    expect(primaryLinks).toHaveLength(4);
    primaryLinks.forEach((link) => {
      expect(link.className).toContain("text-sm");
      const svg = link.querySelector("svg");
      expect(svg?.getAttribute("class")).toContain("w-5");
      expect(svg?.getAttribute("class")).toContain("h-5");
    });

    expect(within(primaryNav).getByRole("link", { name: /today/i })).toHaveAttribute(
      "href",
      "/dashboard"
    );
    expect(within(primaryNav).getByRole("link", { name: /calendar/i })).toHaveAttribute(
      "href",
      "/calendar"
    );
    expect(within(primaryNav).getByRole("link", { name: /my habits/i })).toHaveAttribute(
      "href",
      "/habits"
    );
    expect(within(primaryNav).getByRole("link", { name: /insights/i })).toHaveAttribute(
      "href",
      "/insights"
    );

    // Sidebar footer keeps Profile, Settings gear beside Profile, Logout, Sync & Notifications
    expect(within(sidebar).getByRole("link", { name: /alice/i })).toHaveAttribute(
      "href",
      "/profile"
    );
    expect(within(sidebar).getByRole("link", { name: "Settings" })).toHaveAttribute(
      "href",
      "/settings"
    );
    expect(within(sidebar).getByRole("button", { name: "Logout" })).toBeInTheDocument();

    // Mobile top header: only Logo+Title, SyncStatusChip, NotificationsPopover, Profile
    const mobileHeader = screen.getByRole("banner");
    expect(within(mobileHeader).getByText("Today")).toBeInTheDocument();
    expect(within(mobileHeader).getByRole("link", { name: "Profile" })).toHaveAttribute(
      "href",
      "/profile"
    );
    expect(
      within(mobileHeader).queryByRole("button", { name: /command palette/i })
    ).not.toBeInTheDocument();
    expect(within(mobileHeader).queryByRole("button", { name: /new habit/i })).not.toBeInTheDocument();
    expect(within(mobileHeader).queryByRole("link", { name: "Settings" })).not.toBeInTheDocument();
    // Only one Logout button (in sidebar, extra mobile Logout strip removed)
    expect(screen.getAllByRole("button", { name: "Logout" })).toHaveLength(1);

    // Mobile bottom nav: 5-tab grid with Settings and >=44px targets
    const mobileNav = screen.getByRole("navigation", { name: "Mobile navigation" });
    expect(mobileNav.className).toContain("grid-cols-5");
    const mobileLinks = within(mobileNav).getAllByRole("link");
    expect(mobileLinks).toHaveLength(5);
    expect(within(mobileNav).getByRole("link", { name: "Settings" })).toHaveAttribute(
      "href",
      "/settings"
    );
    mobileLinks.forEach((link) => {
      expect(link.className).toContain("min-h-[44px]");
    });

    // AiCoachFab clears 5-tab mobile bottom nav
    const aiBtn = screen.getByRole("button", { name: /open ai coach/i });
    expect(aiBtn.className).toContain("bottom-24");
    expect(aiBtn.className).toContain("lg:bottom-6");
  });

  it("toggles Gemini-style sidebar collapse/expand via panel button, hover/focus logo swap, and Ctrl+B", async () => {
    const user = userEvent.setup();

    renderWithProviders(
      <AppShell>
        <div>Body content</div>
      </AppShell>
    );

    await screen.findByText("alice");
    const sidebar = screen.getByLabelText("Sidebar navigation");
    expect(sidebar).toHaveAttribute("data-collapsed", "false");
    expect(sidebar.className).toContain("w-60");

    const collapseBtn = within(sidebar).getByRole("button", { name: /collapse sidebar/i });
    await user.click(collapseBtn);
    expect(sidebar).toHaveAttribute("data-collapsed", "true");
    expect(sidebar.className).toContain("w-20");
    expect(localStorage.getItem("habitflow-sidebar-collapsed")).toBe("true");

    // Collapsed logo button swaps to open-sidebar icon (faBars) on hover/focus and expands on click
    const openBtn = within(sidebar).getByRole("button", { name: "Open sidebar" });
    expect(openBtn).toHaveAttribute("title", "Open sidebar");
    expect(openBtn.querySelector("svg")).toHaveAttribute("data-icon", "layer-group");

    await user.hover(openBtn);
    expect(openBtn.querySelector("svg")).toHaveAttribute("data-icon", "bars");
    await user.unhover(openBtn);
    expect(openBtn.querySelector("svg")).toHaveAttribute("data-icon", "layer-group");

    await user.click(openBtn);
    expect(sidebar).toHaveAttribute("data-collapsed", "false");
    expect(localStorage.getItem("habitflow-sidebar-collapsed")).toBe("false");

    await user.keyboard("{Control>}b{/Control}");
    expect(sidebar).toHaveAttribute("data-collapsed", "true");
    expect(localStorage.getItem("habitflow-sidebar-collapsed")).toBe("true");

    await user.keyboard("{Control>}b{/Control}");
    expect(sidebar).toHaveAttribute("data-collapsed", "false");
    expect(localStorage.getItem("habitflow-sidebar-collapsed")).toBe("false");
  });

  it("AiCoachFab dispatches habitflow:open-command-palette in AI mode and opens CommandPalette", async () => {
    const user = userEvent.setup();
    const events = [];
    const listener = (e) => events.push(e.detail);
    window.addEventListener("habitflow:open-command-palette", listener);

    renderWithProviders(
      <>
        <AppShell>
          <div>Today Body</div>
        </AppShell>
        <CommandPalette />
      </>
    );

    await screen.findByText("alice");
    const aiBtn = screen.getByRole("button", { name: /open ai coach/i });
    await user.click(aiBtn);

    expect(events).toEqual([{ mode: "ai" }]);

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", { name: /ask ai/i })
    ).toHaveAttribute("aria-pressed", "true");

    window.removeEventListener("habitflow:open-command-palette", listener);
  });

  it("NotificationsPopover displays notifications and switches to Activities tab", async () => {
    const user = userEvent.setup();

    renderWithProviders(
      <AppShell>
        <div>Today Body</div>
      </AppShell>
    );

    await screen.findByText("alice");
    const bellButtons = screen.getAllByRole("button", { name: /notifications/i });
    await user.click(bellButtons[0]);

    expect(await screen.findByText("Read 15 Pages")).toBeInTheDocument();
    expect(screen.getByText(/scheduled tonight at 21:30/i)).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /activities/i }));
    expect(await screen.findByText("Morning Walk")).toBeInTheDocument();
    expect(screen.getByText(/crisp morning walk/i)).toBeInTheDocument();
  });

  it("CommandPalette includes all redesigned navigation routes including Go to Overview", async () => {
    const user = userEvent.setup();

    renderWithProviders(<CommandPalette open onOpenChange={vi.fn()} />);

    await screen.findByRole("dialog");
    expect(screen.getByText("Go to Today")).toBeInTheDocument();
    expect(screen.getByText("Go to Dashboard")).toBeInTheDocument();
    expect(screen.getByText("Go to Calendar")).toBeInTheDocument();
    expect(screen.getByText("Go to My Habits")).toBeInTheDocument();
    expect(screen.getByText("Go to Insights")).toBeInTheDocument();
    expect(screen.getByText("Go to Overview")).toBeInTheDocument();
    expect(screen.getByText("Go to Settings")).toBeInTheDocument();
    expect(screen.getByText("Go to Profile")).toBeInTheDocument();

    await user.keyboard("{Escape}");
  });

  it("useCompletionsRange fetches batch completions for date range", async () => {
    function RangeProbe() {
      const { data, isSuccess } = useCompletionsRange("2026-12-11", "2026-12-17");
      if (!isSuccess) return <span>loading</span>;
      return <span data-testid="range-count">{data.data.length}</span>;
    }

    renderWithProviders(<RangeProbe />);

    await waitFor(() => {
      expect(screen.getByTestId("range-count")).toHaveTextContent("1");
    });
  });
});
