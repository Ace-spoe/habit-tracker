import { useCallback, useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ListChecks,
  LogOut,
  Menu,
  PanelLeft,
  Settings,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiClient } from "../lib/apiClient";
import BrandMark from "./BrandMark";
import SyncStatusChip from "./SyncStatusChip";
import NotificationsPopover from "./NotificationsPopover";
import AiCoachFab from "./AiCoachFab";

const SIDEBAR_STORAGE_KEY = "habitflow-sidebar-collapsed";

const WORKSPACE_LINKS = [
  {
    to: "/dashboard",
    label: "Today",
    mobileLabel: "Today",
    icon: CheckCircle2,
    match: (path) => path === "/dashboard",
  },
  {
    to: "/calendar",
    label: "Calendar",
    mobileLabel: "Calendar",
    icon: CalendarDays,
    match: (path) => path === "/calendar",
  },
  {
    to: "/habits",
    label: "My Habits",
    mobileLabel: "Habits",
    icon: ListChecks,
    match: (path) => path === "/habits" || path.startsWith("/habits/"),
  },
  {
    to: "/insights",
    label: "Insights",
    mobileLabel: "Insights",
    icon: BarChart3,
    match: (path) => path === "/insights" || path === "/overview",
  },
];

const MOBILE_NAV_LINKS = [
  ...WORKSPACE_LINKS,
  {
    to: "/settings",
    label: "Settings",
    mobileLabel: "Settings",
    icon: Settings,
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
      {/* Desktop Docked Flush Sidebar (240px / 64px collapsed) */}
      <aside
        aria-label="Sidebar navigation"
        data-collapsed={collapsed ? "true" : "false"}
        className={`hidden lg:flex flex-col shrink-0 bg-sidebar border-r border-line lg:fixed lg:inset-y-0 lg:left-0 z-20 transition-[width] duration-200 ${
          collapsed ? "w-16" : "w-60"
        }`}
      >
        {/* Brand + Collapse Toggle */}
        <div
          className={`h-14 px-3 flex items-center border-b border-line ${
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
              title="Open sidebar (Ctrl+B)"
              className="hf-control min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer"
            >
              {logoHovered || logoFocused ? (
                <Menu className="w-5 h-5" strokeWidth={1.5} aria-hidden="true" data-icon="menu" />
              ) : (
                <BrandMark size={24} />
              )}
            </button>
          ) : (
            <>
              <Link
                to="/dashboard"
                className="flex items-center gap-2.5 min-w-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <BrandMark size={24} />
                <span className="text-base font-semibold tracking-tight text-ink truncate">
                  HabitFlow
                </span>
              </Link>

              <button
                type="button"
                onClick={toggleSidebar}
                aria-label="Collapse sidebar"
                aria-expanded={true}
                title="Collapse sidebar (Ctrl+B)"
                className="hf-control min-w-[32px] min-h-[32px] rounded-lg text-ink-muted hover:text-ink hover:bg-surface-muted cursor-pointer flex items-center justify-center"
              >
                <PanelLeft className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              </button>
            </>
          )}
        </div>

        {/* Navigation Links (36px rows, 2-4px gap, 20px icon column) */}
        <nav aria-label="Primary" className="flex-1 px-2.5 py-3 space-y-1 overflow-y-auto">
          {!collapsed && (
            <div className="px-2.5 pb-1.5 text-xs font-medium text-ink-subtle">
              Workspace
            </div>
          )}
          {WORKSPACE_LINKS.map((item) => {
            const isActive = item.match(location.pathname);
            const IconComponent = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                title={collapsed ? item.label : undefined}
                className={`hf-control w-full min-h-[36px] px-2.5 rounded-lg text-sm font-medium flex items-center justify-between border ${
                  isActive
                    ? "bg-surface text-ink border-line"
                    : "border-transparent text-ink-muted hover:text-ink hover:bg-surface/60"
                }`}
              >
                <span className={`flex items-center gap-2.5 min-w-0 ${collapsed ? "mx-auto" : ""}`}>
                  <span className="w-5 h-5 flex items-center justify-center shrink-0">
                    <IconComponent
                      className={`w-4 h-4 ${isActive ? "text-accent-text" : ""}`}
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                  </span>
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </span>
                {!collapsed && item.to === "/dashboard" && cachedDueCount !== null && cachedDueCount > 0 && (
                  <span className="text-xs font-medium tabular-nums text-ink-muted">
                    {cachedDueCount}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Sidebar Footer: AI Coach, Sync, Notifications, Profile/Settings, Logout */}
        <div className="p-2.5 space-y-2 border-t border-line">
          <AiCoachFab collapsed={collapsed} />

          <div
            className={`flex items-center gap-1.5 ${
              collapsed ? "flex-col" : "justify-between"
            }`}
          >
            {!collapsed && <SyncStatusChip />}
            <NotificationsPopover align="start" triggerClassName="!min-w-[36px] !min-h-[36px]" />
          </div>

          <div
            className={`flex items-center gap-1 ${
              collapsed ? "flex-col" : "justify-between"
            }`}
          >
            <Link
              to="/profile"
              aria-label={collapsed ? "Profile" : undefined}
              title="Profile"
              className={`flex items-center gap-2 p-1.5 rounded-lg hover:bg-surface/70 transition-colors ${
                collapsed ? "justify-center" : "flex-1 min-w-0"
              }`}
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={user?.username || "Profile"}
                  className="w-7 h-7 rounded-full object-cover shrink-0 border border-line"
                />
              ) : (
                <div className="w-7 h-7 rounded-full font-medium text-xs flex items-center justify-center shrink-0 bg-accent-soft text-accent-text border border-accent-line">
                  {initials}
                </div>
              )}
              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium text-ink truncate">
                    {user?.username || "Account"}
                  </div>
                  <div className="text-xs text-ink-subtle truncate">
                    {user?.timezone || "UTC"}
                  </div>
                </div>
              )}
            </Link>

            <Link
              to="/settings"
              aria-label="Settings"
              title="Settings"
              className="hf-control min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-ink-muted hover:text-ink hover:bg-surface/70 shrink-0"
            >
              <Settings className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            aria-label="Logout"
            title="Logout"
            className="hf-control w-full min-h-[36px] px-2.5 rounded-lg text-xs font-medium flex items-center justify-center gap-2 text-ink-muted hover:text-danger hover:bg-danger-soft cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div
        className={`flex-1 flex flex-col min-w-0 relative z-10 transition-[padding] duration-200 ${
          collapsed ? "lg:pl-16" : "lg:pl-60"
        }`}
      >
        {/* Mobile Compact Top Header (< lg) */}
        <header className="lg:hidden sticky top-0 z-20 h-14 px-3 flex items-center justify-between gap-2 bg-glass-strong backdrop-blur-md border-b border-line">
          <Link
            to="/dashboard"
            className="flex items-center gap-2 min-w-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <BrandMark size={22} />
            <span className="font-semibold text-sm text-ink truncate">
              {routeTitle}
            </span>
          </Link>

          <div className="flex items-center gap-1 shrink-0">
            <SyncStatusChip />
            <AiCoachFab compact />
            <NotificationsPopover triggerClassName="w-9 !min-w-[36px] !min-h-[44px] !bg-transparent !border-transparent" align="end" />

            <Link
              to="/profile"
              aria-label="Profile"
              title="Profile"
              className="w-9 min-h-[44px] rounded-full flex items-center justify-center text-accent-text text-xs font-medium shrink-0"
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={user?.username || "Profile"}
                  className="w-7 h-7 rounded-full object-cover border border-line"
                />
              ) : (
                <span className="w-7 h-7 rounded-full flex items-center justify-center bg-accent-soft text-accent-text border border-accent-line">
                  {initials}
                </span>
              )}
            </Link>
          </div>
        </header>

        <main className="flex-1 min-w-0 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 pb-24 lg:pb-8">
          {children}
        </main>
      </div>

      {/* Mobile Fixed Bottom Nav (< lg) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-20 bg-glass-strong backdrop-blur-md border-t border-line grid grid-cols-5 px-1 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))]"
      >
        {MOBILE_NAV_LINKS.map((item) => {
          const isActive = item.match(location.pathname);
          const IconComponent = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={`min-h-[48px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 rounded-lg text-xs font-medium transition-colors ${
                isActive
                  ? "text-accent-text bg-accent-soft"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              <IconComponent className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              <span>{item.mobileLabel}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
