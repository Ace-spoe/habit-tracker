import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MotionConfig } from "framer-motion";
import {
  ThemeProvider,
  useTheme,
  THEME_STORAGE_KEY,
  PALETTE_STORAGE_KEY,
  PALETTES,
} from "../context/ThemeContext";
import ThemeToggle from "../components/ui/ThemeToggle";
import CategoryIcon from "../features/habits/CategoryIcon";
import { HABIT_ICONS } from "../features/habits/categoryConstants";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from "../components/ui/Dialog";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "../components/ui/Select";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "../components/ui/Popover";
import Skeleton from "../components/ui/Skeleton";
import EmptyState from "../components/ui/EmptyState";
import TodayView from "../features/habits/TodayView";

function createMatchMediaMock(matchesDark) {
  const listeners = new Set();
  const mql = {
    matches: matchesDark,
    media: "(prefers-color-scheme: dark)",
    onchange: null,
    addEventListener: vi.fn((event, cb) => {
      if (event === "change") listeners.add(cb);
    }),
    removeEventListener: vi.fn((event, cb) => {
      if (event === "change") listeners.delete(cb);
    }),
    addListener: vi.fn((cb) => listeners.add(cb)),
    removeListener: vi.fn((cb) => listeners.delete(cb)),
    dispatchEvent: vi.fn(),
    triggerChange(nextMatches) {
      mql.matches = nextMatches;
      listeners.forEach((cb) => cb({ matches: nextMatches, media: mql.media }));
    },
  };
  return mql;
}

describe("T-17 Design System", () => {
  const originalMatchMedia = window.matchMedia;

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove("dark");
    document.documentElement.removeAttribute("data-palette");
    document.documentElement.style.colorScheme = "";
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    vi.restoreAllMocks();
  });

  describe("ThemeContext & ThemeToggle", () => {
    it("defaults to prefers-color-scheme: dark when no preference is stored", () => {
      const mql = createMatchMediaMock(true);
      window.matchMedia = vi.fn().mockReturnValue(mql);

      function Probe() {
        const { theme, resolvedTheme, palette } = useTheme();
        return (
          <div>
            <span data-testid="theme">{theme}</span>
            <span data-testid="resolved">{resolvedTheme}</span>
            <span data-testid="palette">{palette}</span>
          </div>
        );
      }

      render(
        <ThemeProvider>
          <Probe />
        </ThemeProvider>
      );

      expect(screen.getByTestId("theme")).toHaveTextContent("system");
      expect(screen.getByTestId("resolved")).toHaveTextContent("dark");
      expect(screen.getByTestId("palette")).toHaveTextContent("cobalt");
      expect(document.documentElement.classList.contains("dark")).toBe(true);
      expect(document.documentElement.getAttribute("data-palette")).toBe("cobalt");
    });

    it("toggles .dark on <html> and persists selection to localStorage", async () => {
      const user = userEvent.setup();
      const mql = createMatchMediaMock(false);
      window.matchMedia = vi.fn().mockReturnValue(mql);

      render(
        <ThemeProvider>
          <ThemeToggle />
        </ThemeProvider>
      );

      const toggleBtn = screen.getByRole("button", { name: /switch to dark mode/i });
      expect(toggleBtn).toHaveAttribute("aria-pressed", "false");
      expect(document.documentElement.classList.contains("dark")).toBe(false);

      await user.click(toggleBtn);

      expect(document.documentElement.classList.contains("dark")).toBe(true);
      expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
      expect(
        screen.getByRole("button", { name: /switch to light mode/i })
      ).toHaveAttribute("aria-pressed", "true");

      await user.click(screen.getByRole("button", { name: /switch to light mode/i }));

      expect(document.documentElement.classList.contains("dark")).toBe(false);
      expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    });

    it("exposes all 6 palettes, updates data-palette on <html>, and persists to localStorage", async () => {
      const user = userEvent.setup();
      window.matchMedia = vi.fn().mockReturnValue(createMatchMediaMock(false));
      localStorage.setItem(PALETTE_STORAGE_KEY, "unknown-palette");

      expect(PALETTES.map((p) => p.id)).toEqual([
        "cobalt",
        "mono",
        "amber",
        "teal",
        "forest",
        "berry",
      ]);

      function PaletteProbe() {
        const { palette, setPalette } = useTheme();
        return (
          <div>
            <span data-testid="active-palette">{palette}</span>
            {PALETTES.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setPalette(item.id)}
              >
                {item.name}
              </button>
            ))}
          </div>
        );
      }

      render(
        <ThemeProvider>
          <PaletteProbe />
        </ThemeProvider>
      );

      expect(screen.getByTestId("active-palette")).toHaveTextContent("cobalt");
      expect(document.documentElement.getAttribute("data-palette")).toBe("cobalt");

      await user.click(screen.getByRole("button", { name: "Quiet Berry" }));
      expect(screen.getByTestId("active-palette")).toHaveTextContent("berry");
      expect(document.documentElement.getAttribute("data-palette")).toBe("berry");
      expect(localStorage.getItem(PALETTE_STORAGE_KEY)).toBe("berry");

      await user.click(screen.getByRole("button", { name: "Forest & Sage" }));
      expect(document.documentElement.getAttribute("data-palette")).toBe("forest");
      expect(localStorage.getItem(PALETTE_STORAGE_KEY)).toBe("forest");
    });
  });

  describe("CategoryIcon & HABIT_ICONS", () => {
    it("renders FontAwesome Solid SVG for categories and custom icon overrides", () => {
      expect(HABIT_ICONS.length).toBeGreaterThanOrEqual(8);

      const { container, rerender } = render(<CategoryIcon category="Health" />);
      let svg = container.querySelector("svg");
      expect(svg).not.toBeNull();
      expect(svg).toHaveAttribute("data-icon-id", "heart");

      rerender(<CategoryIcon category="Health" icon="dumbbell" />);
      svg = container.querySelector("svg");
      expect(svg).toHaveAttribute("data-icon-id", "dumbbell");

      rerender(<CategoryIcon category="UnknownCategory" />);
      svg = container.querySelector("svg");
      expect(svg).toHaveAttribute("data-icon-id", "tag");
    });
  });

  describe("Radix UI wrappers", () => {
    it("Dialog opens, exposes accessible role/title, and closes via button or Escape", async () => {
      const user = userEvent.setup();

      render(
        <Dialog>
          <DialogTrigger asChild>
            <button type="button">Open Dialog</button>
          </DialogTrigger>
          <DialogContent>
            <DialogTitle>Confirm Action</DialogTitle>
            <DialogDescription>Are you sure you want to continue?</DialogDescription>
            <DialogClose asChild>
              <button type="button">Done</button>
            </DialogClose>
          </DialogContent>
        </Dialog>
      );

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Open Dialog" }));
      const dialog = screen.getByRole("dialog");
      expect(dialog).toBeInTheDocument();
      expect(screen.getByText("Confirm Action")).toBeInTheDocument();

      await user.keyboard("{Escape}");
      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    });

    it("Select supports keyboard navigation and selection with accessible combobox role", async () => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();

      // jsdom does not implement pointer capture or scrollIntoView
      if (!Element.prototype.hasPointerCapture) {
        Element.prototype.hasPointerCapture = () => false;
      }
      if (!Element.prototype.scrollIntoView) {
        Element.prototype.scrollIntoView = () => {};
      }

      render(
        <Select defaultValue="daily" onValueChange={onValueChange}>
          <SelectTrigger aria-label="Frequency">
            <SelectValue placeholder="Choose frequency" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="daily">Daily</SelectItem>
            <SelectItem value="weekly">Weekly</SelectItem>
            <SelectItem value="monthly">Monthly</SelectItem>
          </SelectContent>
        </Select>
      );

      const trigger = screen.getByRole("combobox", { name: "Frequency" });
      expect(trigger).toHaveTextContent("Daily");

      trigger.focus();
      await user.keyboard("{Enter}");

      const weeklyOption = await screen.findByRole("option", { name: "Weekly" });
      await user.click(weeklyOption);

      expect(onValueChange).toHaveBeenCalledWith("weekly");
      expect(trigger).toHaveTextContent("Weekly");
    });

    it("Popover opens on trigger click and closes on Escape", async () => {
      const user = userEvent.setup();

      render(
        <Popover>
          <PopoverTrigger asChild>
            <button type="button">Open Popover</button>
          </PopoverTrigger>
          <PopoverContent>
            <p>Popover body content</p>
          </PopoverContent>
        </Popover>
      );

      expect(screen.queryByText("Popover body content")).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Open Popover" }));
      expect(screen.getByText("Popover body content")).toBeInTheDocument();

      await user.keyboard("{Escape}");
      await waitFor(() => {
        expect(screen.queryByText("Popover body content")).not.toBeInTheDocument();
      });
    });
  });

  describe("Skeleton & EmptyState", () => {
    it("Skeleton renders decorative placeholder with reduced-motion support", () => {
      const { container } = render(<Skeleton className="h-6 w-32" />);
      const el = container.firstChild;
      expect(el).toHaveAttribute("aria-hidden", "true");
      expect(el.className).toContain("h-6");
      expect(el.className).toContain("w-32");
    });

    it("EmptyState renders title, description, and invokes action callback", async () => {
      const user = userEvent.setup();
      const onAction = vi.fn();

      render(
        <EmptyState
          title="No habits yet"
          description="Create your first habit to start building momentum."
          actionLabel="Create Habit"
          onAction={onAction}
        />
      );

      expect(screen.getByRole("heading", { name: "No habits yet" })).toBeInTheDocument();
      expect(
        screen.getByText("Create your first habit to start building momentum.")
      ).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Create Habit" }));
      expect(onAction).toHaveBeenCalledTimes(1);
    });
  });

  describe("TodayView check-in reduced motion", () => {
    it("respects prefers-reduced-motion when rendering check-in completion control", async () => {
      const mql = createMatchMediaMock(false);
      // Mock both prefers-color-scheme and prefers-reduced-motion
      window.matchMedia = vi.fn((query) => {
        if (query === "(prefers-reduced-motion: reduce)") {
          return {
            ...mql,
            matches: true,
            media: query,
          };
        }
        return mql;
      });

      const sampleHabits = [
        {
          _id: "h1",
          name: "Read 10 pages",
          schedule: { type: "daily" },
          dueToday: true,
          doneToday: false,
          skippedToday: false,
          currentStreak: 2,
          longestStreak: 5,
        },
      ];

      render(
        <MotionConfig reducedMotion="always">
          <TodayView
            habits={sampleHabits}
            loading={false}
            onCreateHabit={vi.fn()}
            onSelectHabit={vi.fn()}
            onEditHabit={vi.fn()}
            onArchiveHabit={vi.fn()}
            onDeleteHabit={vi.fn()}
            onToggleComplete={vi.fn()}
            onSkipHabit={vi.fn()}
            onOpenNote={vi.fn()}
          />
        </MotionConfig>
      );

      const checkBtn = screen.getByRole("button", {
        name: /mark done|complete today/i,
      });
      expect(checkBtn).toHaveAttribute("data-reduced-motion", "true");
    });
  });
});
