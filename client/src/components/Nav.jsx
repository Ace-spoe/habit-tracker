import { useAuth } from "../context/AuthContext";
import { Link } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faLayerGroup } from "@fortawesome/free-solid-svg-icons";
import ThemeToggle from "./ui/ThemeToggle";

const LogoIcon = () => (
  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-accent text-accent-ink flex items-center justify-center shadow-xs shrink-0">
    <FontAwesomeIcon icon={faLayerGroup} className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
  </div>
);

const Nav = () => {
  const { user } = useAuth();

  return (
    <header className="sticky top-0 z-30 bg-glass-strong backdrop-blur-md border-b border-border-subtle w-full">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 sm:py-4 flex items-center justify-between gap-2 sm:gap-3">
        <Link
          to={user ? "/dashboard" : "/"}
          className="min-h-[44px] inline-flex items-center gap-2 group rounded-xl whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
        >
          <LogoIcon />
          <span className="font-semibold text-base sm:text-2xl tracking-tight text-ink group-hover:text-accent-text transition-colors whitespace-nowrap">
            HabitFlow
          </span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <ThemeToggle />
          {user ? (
            <Link
              to="/dashboard"
              className="hf-btn-lively min-h-[44px] inline-flex items-center px-3.5 sm:px-4 py-2 bg-accent hover:bg-accent-hover text-accent-ink font-semibold text-sm rounded-xl transition-all shadow-sm whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
            >
              Go to Today
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="min-h-[44px] inline-flex items-center px-3.5 sm:px-4 py-2 rounded-xl font-semibold text-sm whitespace-nowrap transition-colors bg-accent hover:bg-accent-hover text-accent-ink shadow-sm sm:bg-transparent sm:hover:bg-transparent sm:shadow-none sm:text-ink-muted sm:hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="hf-btn-lively hidden sm:inline-flex min-h-[44px] items-center px-4 py-2.5 bg-accent hover:bg-accent-hover text-accent-ink font-semibold text-sm rounded-xl transition-all shadow-sm whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
              >
                Get Started
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
};

export default Nav;
