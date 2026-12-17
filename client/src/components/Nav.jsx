import { useAuth } from "../context/AuthContext";
import { Link, useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faLayerGroup, faMagnifyingGlass } from "@fortawesome/free-solid-svg-icons";
import { apiClient } from "../lib/apiClient";
import SyncStatusChip from "./SyncStatusChip";
import ThemeToggle from "./ui/ThemeToggle";

const LogoIcon = () => (
  <div className="w-8 h-8 rounded-xl bg-accent text-accent-ink flex items-center justify-center shadow-xs">
    <FontAwesomeIcon icon={faLayerGroup} className="w-4 h-4" aria-hidden="true" />
  </div>
);

const Nav = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await apiClient.post("/api/v1/auth/logout");
    } catch (err) {
      console.log("Logout request failed:", err);
    }
    logout();
    navigate("/login");
  };

  // Unauthenticated Public Header
  if (!user) {
    return (
      <header className="sticky top-0 z-30 bg-glass-strong backdrop-blur-md border-b border-border-subtle w-full">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between gap-3">
          <Link
            to="/"
            className="min-h-[44px] min-w-[44px] inline-flex items-center gap-2.5 group rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
          >
            <LogoIcon />
            <span className="font-semibold text-xl sm:text-2xl tracking-tight text-ink group-hover:text-accent-text transition-colors">
              HabitFlow
            </span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle />
            <Link
              to="/login"
              className="min-h-[44px] inline-flex items-center px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-ink-muted hover:text-ink rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="hf-btn-lively min-h-[44px] inline-flex items-center px-4 py-2.5 bg-accent hover:bg-accent-hover text-accent-ink font-semibold text-xs sm:text-sm rounded-xl transition-all shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>
    );
  }

  // Standalone Authenticated Header (preserved for backward-compatible tests/routes)
  return (
    <header className="sticky top-0 z-30 bg-glass-strong backdrop-blur-md border-b border-line">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 sm:py-4 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <Link
          to="/"
          className="min-h-[44px] min-w-[44px] flex items-center gap-2 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
        >
          <LogoIcon />
          <span className="font-semibold text-xl tracking-tight text-ink">HabitFlow</span>
        </Link>

        <nav
          aria-label="Primary"
          className="flex items-center space-x-3 sm:space-x-6 text-sm font-medium text-ink-muted"
        >
          <Link
            to="/dashboard"
            className="min-h-[44px] px-2 inline-flex items-center hover:text-accent-text rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
          >
            Dashboard
          </Link>
          <Link
            to="/overview"
            className="min-h-[44px] px-2 inline-flex items-center hover:text-accent-text rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
          >
            Overview
          </Link>
          <Link
            to="/profile"
            className="min-h-[44px] px-2 inline-flex items-center hover:text-accent-text rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
          >
            Profile
          </Link>
        </nav>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() =>
              window.dispatchEvent(new CustomEvent("habitflow:open-command-palette"))
            }
            className="min-h-[44px] min-w-[44px] inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface-muted px-3 py-2 text-xs sm:text-sm font-medium text-ink hover:bg-surface cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 whitespace-nowrap"
          >
            <FontAwesomeIcon
              icon={faMagnifyingGlass}
              className="w-3.5 h-3.5 shrink-0 text-ink-muted"
              aria-hidden="true"
            />
            <span>Search / AI</span>
            <kbd
              aria-hidden="true"
              className="hidden sm:inline-flex items-center rounded-md border border-line bg-surface px-1.5 py-0.5 text-[11px] font-sans font-medium text-ink-muted"
            >
              Ctrl+K
            </kbd>
          </button>
          <SyncStatusChip />
          <ThemeToggle />
          <button
            type="button"
            onClick={handleLogout}
            className="min-h-[44px] bg-ink text-surface text-xs md:text-sm font-semibold px-4 py-2.5 rounded-full hover:opacity-90 transition-all motion-reduce:transition-none shadow-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
          >
            Logout
          </button>
        </div>
      </div>
    </header>
  );
};

export default Nav;
