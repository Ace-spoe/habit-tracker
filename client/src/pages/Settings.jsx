import { useId, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Check,
  Download,
  Globe,
  Monitor,
  Moon,
  Palette,
  Sun,
} from "lucide-react";
import PageHero from "../components/PageHero";
import { HF_EASE } from "../components/ui/MotionPrimitives";
import { PALETTES, useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";
import { apiClient } from "../lib/apiClient";
import ReminderSettingsCard from "../features/reminders/ReminderSettingsCard";
import CalendarFeedCard from "../features/calendar/CalendarFeedCard";

const THEME_MODES = [
  { id: "light", label: "Light", Icon: Sun },
  { id: "dark", label: "Dark", Icon: Moon },
  { id: "system", label: "System", Icon: Monitor },
];

const getTimeZoneOptions = (currentTz) => {
  let zones = [];
  if (typeof Intl.supportedValuesOf === "function") {
    try {
      zones = Intl.supportedValuesOf("timeZone");
    } catch {
      zones = [];
    }
  }
  if (zones.length === 0) {
    zones = [
      "UTC",
      "America/New_York",
      "America/Chicago",
      "America/Denver",
      "America/Los_Angeles",
      "Europe/London",
      "Europe/Berlin",
      "Asia/Riyadh",
      "Asia/Tokyo",
    ];
  }
  const set = new Set(["UTC", ...zones]);
  if (currentTz) set.add(currentTz);
  return Array.from(set);
};

export default function Settings() {
  const prefersReduced = useReducedMotion();
  const { theme, resolvedTheme, palette, setTheme, setPalette } = useTheme();
  const { user, updateUser } = useAuth();

  const [selectedTimezone, setSelectedTimezone] = useState(null);
  const [timezoneLoading, setTimezoneLoading] = useState(false);
  const [exportLoading, setExportLoading] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const timezoneSelectId = useId();

  const timezone =
    selectedTimezone ??
    user?.timezone ??
    (Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
  const timezoneOptions = getTimeZoneOptions(timezone);

  async function handleUpdateTimezone(e) {
    e.preventDefault();
    setErrorMessage("");
    setStatusMessage("");
    setTimezoneLoading(true);

    try {
      const response = await apiClient.patch("/api/v1/user/profile", { timezone });
      const updatedTz = response?.userData?.timezone || timezone;
      updateUser({ timezone: updatedTz });
      setSelectedTimezone(null);
      setStatusMessage(response?.message || "Time zone updated.");
    } catch (error) {
      setErrorMessage(error?.message || "Failed to update time zone");
    } finally {
      setTimezoneLoading(false);
    }
  }

  async function handleExport(format) {
    setErrorMessage("");
    setStatusMessage("");
    setExportLoading(format);

    try {
      const res = await fetch(`/api/v1/me/export?format=${format}`, {
        method: "GET",
        credentials: "include",
      });

      if (!res.ok) {
        const payload = await res.json().catch(() => null);
        throw new Error(
          payload?.error?.message || `Failed to export ${format.toUpperCase()}`
        );
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `habitflow-export.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      setStatusMessage(`Exported your data as ${format.toUpperCase()}.`);
    } catch (error) {
      setErrorMessage(
        error?.message || `Failed to export ${format.toUpperCase()}`
      );
    } finally {
      setExportLoading("");
    }
  }

  return (
    <div className="w-full space-y-5 font-sans text-ink">
      {/* Page Hero */}
      <div className="p-5 sm:p-6 rounded-2xl bg-surface border border-line">
        <PageHero
          eyebrow="Preferences & Integrations"
          title="Settings"
          subtitle="Appearance, color palette, time zone, reminders, calendar feed, and data export"
        />
      </div>

      {/* Status / Error Alerts */}
      {errorMessage && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-danger-soft border border-danger-line text-danger text-sm font-medium"
        >
          {errorMessage}
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="p-3.5 rounded-xl bg-accent-soft border border-accent-line text-accent-text text-sm font-medium"
        >
          {statusMessage}
        </div>
      )}

      {/* Appearance: Theme Mode & 6-Palette Color Switcher */}
      <section className="p-5 sm:p-6 rounded-2xl bg-surface border border-line space-y-5">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-surface-elevated border border-border-subtle text-ink-muted flex items-center justify-center shrink-0">
            <Palette className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-medium text-ink">Appearance</h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Choose Light, Dark, or System mode and switch across all 6 color palettes.
            </p>
          </div>
        </div>

        {/* Theme Mode Selector with sliding layoutId pill */}
        <div className="space-y-2 max-w-md">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink-muted">Theme mode</span>
            <span className="text-xs text-ink-subtle">
              Active: <span className="text-ink font-medium capitalize">{resolvedTheme}</span>
            </span>
          </div>
          <div
            role="group"
            aria-label="Theme mode"
            className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-surface-elevated border border-border-subtle"
          >
            {THEME_MODES.map(({ id, label, Icon }) => {
              const isSelected = theme === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setTheme(id)}
                  className={`relative min-h-[36px] px-3 rounded-md text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    isSelected ? "text-ink" : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="theme-mode-pill"
                      transition={
                        prefersReduced ? { duration: 0 } : { duration: 0.18, ease: HF_EASE }
                      }
                      className="absolute inset-0 rounded-md bg-surface border border-line"
                    />
                  )}
                  <Icon className="relative z-10 w-3.5 h-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                  <span className="relative z-10">{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 6-Palette Color Switcher */}
        <div className="space-y-2.5 pt-1">
          <div className="text-xs font-medium text-ink-muted">Color palette</div>
          <div
            role="group"
            aria-label="Color palette"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5"
          >
            {PALETTES.map((pal) => {
              const isSelected = palette === pal.id;
              return (
                <button
                  key={pal.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setPalette(pal.id)}
                  className={`hf-control min-h-[56px] p-3 rounded-xl text-left flex items-center gap-3 border cursor-pointer ${
                    isSelected
                      ? "bg-accent-soft border-accent-line ring-1 ring-accent-text/40"
                      : "bg-surface-elevated border-border-subtle hover:border-line-strong"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="w-6 h-6 rounded-full shrink-0 border border-black/15 flex items-center justify-center text-white"
                    style={{ backgroundColor: pal.swatch }}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5" strokeWidth={2} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-ink truncate">
                      {pal.name}
                    </div>
                    <div className="text-xs text-ink-muted truncate">
                      {pal.description}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Time Zone (constrained width) */}
      <section className="p-5 sm:p-6 rounded-2xl bg-surface border border-line space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-surface-elevated border border-border-subtle text-ink-muted flex items-center justify-center shrink-0">
            <Globe className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-medium text-ink">Time zone</h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Daily streaks and check-ins align with your chosen local day.
            </p>
          </div>
        </div>

        <form onSubmit={handleUpdateTimezone} className="space-y-3 max-w-xs">
          <div>
            <label
              htmlFor={timezoneSelectId}
              className="block text-xs font-medium text-ink-muted mb-1.5"
            >
              Time zone
            </label>
            <select
              id={timezoneSelectId}
              value={timezone}
              onChange={(e) => setSelectedTimezone(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-line text-sm text-ink bg-surface-elevated focus:bg-surface focus:outline-none focus:ring-2 focus:ring-focus-ring"
            >
              {timezoneOptions.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={timezoneLoading}
            className="hf-control min-h-[40px] px-4 py-2 bg-accent hover:bg-accent-hover text-accent-ink font-medium text-sm rounded-lg disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {timezoneLoading ? "Saving…" : "Save time zone"}
          </button>
        </form>
      </section>

      {/* Push Reminders */}
      <ReminderSettingsCard />

      {/* Calendar Feed */}
      <CalendarFeedCard />

      {/* Your Data */}
      <section className="p-5 sm:p-6 rounded-2xl bg-surface border border-line space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-surface-elevated border border-border-subtle text-ink-muted flex items-center justify-center shrink-0">
            <Download className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-medium text-ink">Your data</h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Download a copy of your habits and completion history in JSON or CSV format.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => handleExport("json")}
            disabled={Boolean(exportLoading)}
            className="hf-control min-h-[40px] px-4 py-2 bg-surface-elevated border border-line hover:border-line-strong text-ink font-medium text-sm rounded-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {exportLoading === "json" ? "Exporting JSON…" : "Export JSON"}
          </button>
          <button
            type="button"
            onClick={() => handleExport("csv")}
            disabled={Boolean(exportLoading)}
            className="hf-control min-h-[40px] px-4 py-2 bg-surface-elevated border border-line hover:border-line-strong text-ink font-medium text-sm rounded-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {exportLoading === "csv" ? "Exporting CSV…" : "Export CSV"}
          </button>
        </div>
      </section>
    </div>
  );
}
