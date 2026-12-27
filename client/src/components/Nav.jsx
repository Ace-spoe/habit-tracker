import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import BrandMark from "./BrandMark";
import ThemeToggle from "./ui/ThemeToggle";

const Nav = () => {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const isLoginPage = pathname === "/login";
  const isRegisterPage = pathname === "/register";

  return (
    <header className="sticky top-0 z-30 bg-glass-strong backdrop-blur-md border-b border-line w-full">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <Link
          to={user ? "/dashboard" : "/"}
          className="min-h-[44px] inline-flex items-center gap-2.5 rounded-lg whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
        >
          <BrandMark size={24} />
          <span className="font-semibold text-base sm:text-lg tracking-tight text-ink whitespace-nowrap">
            HabitFlow
          </span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <ThemeToggle />
          {user ? (
            <Link
              to="/dashboard"
              className="hf-control min-h-[40px] inline-flex items-center px-3.5 py-2 bg-accent hover:bg-accent-hover text-accent-ink font-medium text-sm rounded-lg whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
            >
              Go to Today
            </Link>
          ) : (
            <>
              {!isLoginPage && (
                <Link
                  to="/login"
                  className="hf-control min-h-[40px] inline-flex items-center px-3 py-2 rounded-lg font-medium text-sm whitespace-nowrap text-ink-muted hover:text-ink hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
                >
                  Sign In
                </Link>
              )}
              {!isRegisterPage && (
                <Link
                  to="/register"
                  className="hf-control min-h-[40px] inline-flex items-center px-3.5 py-2 bg-accent hover:bg-accent-hover text-accent-ink font-medium text-sm rounded-lg whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
                >
                  Get Started
                </Link>
              )}
            </>
          )}
        </div>
      </div>
    </header>
  );
};

export default Nav;
