import { useCallback, useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBars,
  faCalendarDays,
  faChartColumn,
  faCircleCheck,
  faGear,
  faLayerGroup,
  faListCheck,
  faRightFromBracket,
  faTableColumns,
} from "@fortawesome/free-solid-svg-icons";
import { useAuth } from "../context/AuthContext";
import { apiClient } from "../lib/apiClient";
import SyncStatusChip from "./SyncStatusChip";
import NotificationsPopover from "./NotificationsPopover";
import AiCoachFab from "./AiCoachFab";

const SIDEBAR_STORAGE_KEY = "habitflow-sidebar-collapsed";

const WORKSPACE_LINKS = [
  {
    to: "/dashboard",
    label: "Today",
    mobileLabel: "Today",
    icon: faCircleCheck,
    match: (path) => path === "/dashboard",
  },
  {
    to: "/calendar",
    label: "Calendar",
    mobileLabel: "Calendar",
    icon: faCalendarDays,
    match: (path) => path === "/calendar",
  },
  {
    to: "/habits",
    label: "My Habits",
    mobileLabel: "Habits",
    icon: faListCheck,
    match: (path) => path === "/habits" || path.startsWith("/habits/"),
  },
  {
    to: "/insights",
    label: "Insights",
    mobileLabel: "Insights",
    icon: faChartColumn,
    match: (path) => path === "/insights" || path === "/overview",
  },
];

const MOBILE_NAV_LINKS = [
  ...WORKSPACE_LINKS,
  {
    to: "/settings",
    label: "Settings",
    mobileLabel: "Settings",
    icon: faGear,
    match: (path) => path === "/settings",
  },
];

function getRouteTitle(pathname) {
  if (pathname === "/dashboard") return "Today";
  if (pathname === "/calendar") return "Calendar";
  if (pathname === "/habits" || pathname.startsWith("/habits/")) return "My Habits";
  if (pathname === "/insights" || pathname === "/overview") return "Insights";
  if (pathname === "/settings") return "Settings";
  if (pathname === "/profile") return "Profile";
  return "HabitFlow";
}

function getInitials(username) {
  const clean = String(username || "HF").trim();
  if (!clean) return "HF";
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

export default function AppShell({ children, dueCount: dueCountProp }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
    } catch {
      return false;
    }
  });
  const [logoHovered, setLogoHovered] = useState(false);
  const [logoFocused, setLogoFocused] = useState(false);

  const toggleSidebar = useCallback(() => {
    setLogoHovered(false);
    setLogoFocused(false);
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  useEffect(() => {
    function handleKeyDown(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "b") {
        const tag = event.target?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
          return;
        }
        event.preventDefault();
        toggleSidebar();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleSidebar]);

  const handleLogout = async () => {
    try {
      await apiClient.post("/api/v1/auth/logout");
    } catch {
      // Ignore network errors on logout
    }
    logout();
    navigate("/login");
  };

  const getCachedDueCount = () => {
    if (typeof dueCountProp === "number") return dueCountProp;
    const queries = queryClient.getQueriesData({ queryKey: ["habits", "list"] });
    for (const [, data] of queries) {
      if (Array.isArray(data?.data)) {
        return data.data.filter((h) => h.dueToday && !h.doneToday && !h.skippedToday).length;
      }
    }
    return null;
  };
  const cachedDueCount = getCachedDueCount();

  const routeTitle = getRouteTitle(location.pathname);
  const initials = getInitials(user?.username);
  const avatarUrl = user?.profilePicture?.url;

  return (
    <div className="relative min-h-dvh w-full flex bg-canvas text-ink overflow-x-clip">
      {/* Subtle Ambient Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-32 left-1/4 w-[520px] h-[340px] rounded-full blur-[120px] z-0"
        style={{ background: "var(--hf-glow)" }}
      />

      {/* Desktop Collapsible Left Sidebar */}
      <aside
        aria-label="Sidebar navigation"
        data-collapsed={collapsed ? "true" : "false"}
        className={`hidden lg:flex flex-col shrink-0 rounded-3xl hf-glass-card lg:fixed lg:top-3 lg:left-3 lg:bottom-3 z-20 transition-[width] duration-200 ${
          collapsed ? "w-24" : "w-64"
        }`}
      >
        {/* Brand + Gemini-style Collapse/Expand Toggle */}
        <div
          className={`h-16 px-3.5 flex items-center border-b border-border-subtle ${
            collapsed ? "justify-center" : "justify-between"
          }`}
        >
          {collapsed ? (
            <button
              type="button"
              onClick={toggleSidebar}
              onMouseEnter={() => setLogoHovered(true)}
              onMouseLeave={() => setLogoHovered(false)}
              onFocus={() => setLogoFocused(true)}
              onBlur={() => setLogoFocused(false)}
              aria-label="Open sidebar"
              aria-expanded={false}
              title="Open sidebar"
              className="group hf-btn-lively min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer"
            >
              <div className="w-11 h-11 rounded-2xl bg-accent text-accent-ink flex items-center justify-center shrink-0 shadow-xs">
                <FontAwesomeIcon
                  icon={logoHovered || logoFocused ? faBars : faLayerGroup}
                  className="w-6 h-6"
                  aria-hidden="true"
                />
              </div>
            </button>
          ) : (
            <>
              <Link
                to="/dashboard"
                className="flex items-center gap-3 min-w-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <div className="w-10 h-10 rounded-xl bg-accent text-accent-ink flex items-center justify-center shrink-0 shadow-xs">
                  <FontAwesomeIcon icon={faLayerGroup} className="w-5 h-5" aria-hidden="true" />
                </div>
                <span className="text-lg font-semibold tracking-tight text-ink truncate">
                  HabitFlow
                </span>
              </Link>

              <button
                type="button"
                onClick={toggleSidebar}
                aria-label="Collapse sidebar"
                aria-expanded={true}
                title="Collapse sidebar (Ctrl+B)"
                className="hf-btn-lively min-w-[40px] min-h-[40px] p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-nested cursor-pointer flex items-center justify-center"
              >
                <FontAwesomeIcon
                  icon={faTableColumns}
                  className="w-5 h-5"
                  aria-hidden="true"
                />
              </button>
            </>
          )}
        </div>

        {/* Navigation Links */}
        <nav aria-label="Primary" className="flex-1 px-3 py-3 space-y-1.5 overflow-y-auto">
          {WORKSPACE_LINKS.map((item) => {
            const isActive = item.match(location.pathname);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                title={collapsed ? item.label : undefined}
                className={`hf-btn-lively w-full min-h-[56px] px-3.5 rounded-2xl text-base font-medium flex items-center justify-between border transition-colors ${
                  isActive
                    ? "bg-accent-soft text-accent-soft-ink border-line"
                    : "border-transparent text-ink-muted hover:text-ink hover:bg-nested"
                }`}
              >
                <span className={`flex items-center gap-3.5 ${collapsed ? "mx-auto" : ""}`}>
                  <FontAwesomeIcon
                    icon={item.icon}
                    className="w-8 h-8 shrink-0"
                    aria-hidden="true"
                  />
                  {!collapsed && <span>{item.label}</span>}
                </span>
                {!collapsed && item.to === "/dashboard" && cachedDueCount !== null && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-accent text-accent-ink">
                    {cachedDueCount}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Sidebar Footer: Sync, Notifications, User Profile + Settings, Logout */}
        <div className="p-3 space-y-2.5 border-t border-border-subtle">
          <div
            className={`flex items-center gap-2 ${
              collapsed ? "flex-col" : "justify-between"
            }`}
          >
            {!collapsed && <SyncStatusChip />}
            <NotificationsPopover align="start" />
          </div>

          <div
            className={`flex items-center gap-1.5 ${
              collapsed ? "flex-col" : "justify-between"
            }`}
          >
            <Link
              to="/profile"
              aria-label={collapsed ? "Profile" : undefined}
              title="Profile"
              className={`flex items-center gap-2.5 p-1.5 rounded-xl hover:bg-nested transition-colors ${
                collapsed ? "justify-center" : "flex-1 min-w-0"
              }`}
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={user?.username || "Profile"}
                  className="w-8 h-8 rounded-full object-cover shrink-0 border border-line"
                />
              ) : (
                <div className="w-8 h-8 rounded-full font-semibold text-xs flex items-center justify-center shrink-0 bg-accent text-accent-ink">
                  {initials}
                </div>
              )}
              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium text-ink truncate">
                    {user?.username || "Account"}
                  </div>
                  <div className="text-[11px] text-ink-muted truncate">
                    {user?.timezone || "UTC"}
                  </div>
                </div>
              )}
            </Link>

            <Link
              to="/settings"
              aria-label="Settings"
              title="Settings"
              className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-ink-muted hover:text-ink hover:bg-nested transition-colors shrink-0"
            >
              <FontAwesomeIcon icon={faGear} className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            aria-label="Logout"
            title="Logout"
            className="hf-btn-lively w-full min-h-[44px] px-3 rounded-xl text-xs font-medium flex items-center justify-center gap-2 hf-nested-card text-ink-muted hover:text-danger cursor-pointer"
          >
            <FontAwesomeIcon
              icon={faRightFromBracket}
              className="w-5 h-5 shrink-0"
              aria-hidden="true"
            />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div
        className={`flex-1 flex flex-col min-w-0 relative z-10 transition-[padding] duration-200 ${
          collapsed ? "lg:pl-[6.75rem]" : "lg:pl-[16.75rem]"
        }`}
      >
        {/* Mobile Compact Top Header (< lg) */}
        <header className="lg:hidden h-14 px-2.5 sm:px-3 flex items-center justify-between gap-1.5 m-2 mb-0 rounded-2xl hf-glass-card">
          <Link
            to="/dashboard"
            className="flex items-center gap-2 min-w-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <div className="w-7 h-7 rounded-lg bg-accent text-accent-ink flex items-center justify-center shrink-0">
              <FontAwesomeIcon icon={faLayerGroup} className="w-3.5 h-3.5" aria-hidden="true" />
            </div>
            <span className="font-semibold text-sm text-ink truncate">
              {routeTitle}
            </span>
          </Link>

          <div className="flex items-center gap-1.5 shrink-0">
            <SyncStatusChip />

            <NotificationsPopover triggerClassName="w-9 !min-w-[36px]" align="end" />

            <Link
              to="/profile"
              aria-label="Profile"
              title="Profile"
              className="w-9 min-h-[44px] rounded-full flex items-center justify-center bg-accent-soft text-accent-soft-ink text-xs font-semibold shrink-0"
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={user?.username || "Profile"}
                  className="w-8 h-8 rounded-full object-cover border border-line"
                />
              ) : (
                initials
              )}
            </Link>
          </div>
        </header>

        <main className="flex-1 min-w-0 p-3 sm:p-5 pb-24 lg:pb-8">
          <div className="w-full">{children}</div>
        </main>
      </div>

      {/* Mobile Fixed Bottom Nav (< lg) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-[max(0.5rem,env(safe-area-inset-bottom))] inset-x-2 z-20 rounded-2xl hf-glass-strong grid grid-cols-5 px-1 py-1"
      >
        {MOBILE_NAV_LINKS.map((item) => {
          const isActive = item.match(location.pathname);
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium transition-colors ${
                isActive
                  ? "text-accent-text bg-accent-soft"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              <FontAwesomeIcon icon={item.icon} className="w-4 h-4" aria-hidden="true" />
              <span>{item.mobileLabel}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Floating AI Coach Pill/Orb */}
      <AiCoachFab />
    </div>
  );
}
