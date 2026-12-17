import { useId, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCheck,
  faDesktop,
  faDownload,
  faGlobe,
  faMoon,
  faPalette,
  faSun,
} from "@fortawesome/free-solid-svg-icons";
import PageHero from "../components/PageHero";
import { PALETTES, useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";
import { apiClient } from "../lib/apiClient";
import ReminderSettingsCard from "../features/reminders/ReminderSettingsCard";
import CalendarFeedCard from "../features/calendar/CalendarFeedCard";

const THEME_MODES = [
  { id: "light", label: "Light", icon: faSun },
  { id: "dark", label: "Dark", icon: faMoon },
  { id: "system", label: "System", icon: faDesktop },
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
      setStatusMessage(response?.message || "Time zone updated successfully.");
    } catch (error) {
      setErrorMessage(error?.message || "Failed to update time zone.");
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
    <div className="max-w-3xl mx-auto space-y-5 font-sans text-ink">
      {/* Page Hero */}
      <div className="p-5 sm:p-6 rounded-3xl hf-glass-card">
        <PageHero
          eyebrow="Preferences & Integrations"
          title="Settings"
          subtitle="Customize appearance, color palette, time zone, reminders, calendar feed, and data export."
        />
      </div>

      {/* Status / Error Alerts */}
      {errorMessage && (
        <div
          role="alert"
          className="p-3.5 rounded-2xl bg-danger-soft border border-danger-line text-danger text-xs sm:text-sm font-medium"
        >
          {errorMessage}
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="p-3.5 rounded-2xl bg-accent-soft border border-accent-line text-accent-text text-xs sm:text-sm font-medium"
        >
          {statusMessage}
        </div>
      )}

      {/* Appearance: Theme Mode & 6-Palette Color Switcher */}
      <section className="p-5 sm:p-6 rounded-3xl hf-glass-card space-y-5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-accent-soft border border-accent-line text-accent-text flex items-center justify-center shrink-0">
            <FontAwesomeIcon icon={faPalette} className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-ink">
              Appearance
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Choose Light, Dark, or System mode and switch across all 6 color palettes.
            </p>
          </div>
        </div>

        {/* Theme Mode Selector */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-ink-muted uppercase tracking-wider">
              Theme Mode
            </span>
            <span className="text-xs text-ink-muted">
              Active: <strong className="text-ink capitalize">{resolvedTheme}</strong>
            </span>
          </div>
          <div
            role="group"
            aria-label="Theme mode"
            className="grid grid-cols-3 gap-2"
          >
            {THEME_MODES.map((mode) => {
              const isSelected = theme === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setTheme(mode.id)}
                  className={`hf-btn-lively min-h-[44px] px-3 py-2.5 rounded-2xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 border transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-accent text-accent-ink border-accent"
                      : "hf-nested-card text-ink hover:border-line-strong"
                  }`}
                >
                  <FontAwesomeIcon icon={mode.icon} className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{mode.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 6-Palette Color Switcher */}
        <div className="space-y-2.5 pt-1">
          <div className="text-xs font-semibold text-ink-muted uppercase tracking-wider">
            Color Palette
          </div>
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
                  className={`hf-btn-lively min-h-[56px] p-3 rounded-2xl text-left flex items-center gap-3 border transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-accent-soft border-accent-text ring-1 ring-accent-text"
                      : "hf-nested-card hover:border-line-strong"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="w-7 h-7 rounded-full shrink-0 border-2 border-line-strong flex items-center justify-center text-white"
                    style={{ backgroundColor: pal.swatch }}
                  >
                    {isSelected && (
                      <FontAwesomeIcon icon={faCheck} className="w-3 h-3 drop-shadow-xs" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-ink truncate">
                      {pal.name}
                    </div>
                    <div className="text-[11px] text-ink-muted truncate">
                      {pal.description}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Time Zone */}
      <section className="p-5 sm:p-6 rounded-3xl hf-glass-card space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-accent-soft border border-accent-line text-accent-text flex items-center justify-center shrink-0">
            <FontAwesomeIcon icon={faGlobe} className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-ink">
              Time Zone
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Set your time zone so daily streaks and check-ins align with your local day.
            </p>
          </div>
        </div>

        <form onSubmit={handleUpdateTimezone} className="space-y-4 max-w-xl">
          <div>
            <label
              htmlFor={timezoneSelectId}
              className="block text-xs font-semibold text-ink-muted mb-1.5"
            >
              Time Zone
            </label>
            <select
              id={timezoneSelectId}
              value={timezone}
              onChange={(e) => setSelectedTimezone(e.target.value)}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-line text-sm text-ink hf-nested-card focus:outline-none focus:ring-2 focus:ring-focus-ring transition-all"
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
            className="hf-btn-lively min-h-[44px] px-6 py-2.5 bg-accent hover:bg-accent-hover text-accent-ink font-semibold text-sm rounded-xl transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {timezoneLoading ? "Saving..." : "Save Time Zone"}
          </button>
        </form>
      </section>

      {/* Push Reminders */}
      <ReminderSettingsCard />

      {/* Calendar Feed */}
      <CalendarFeedCard />

      {/* Your Data */}
      <section className="p-5 sm:p-6 rounded-3xl hf-glass-card space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-accent-soft border border-accent-line text-accent-text flex items-center justify-center shrink-0">
            <FontAwesomeIcon icon={faDownload} className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-ink">
              Your Data
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Download a copy of your habits and completion history in JSON or CSV format.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => handleExport("json")}
            disabled={Boolean(exportLoading)}
            className="hf-btn-lively min-h-[44px] px-5 py-2.5 hf-nested-card hover:border-line-strong text-ink font-semibold text-sm rounded-xl transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {exportLoading === "json" ? "Exporting JSON..." : "Export JSON"}
          </button>
          <button
            type="button"
            onClick={() => handleExport("csv")}
            disabled={Boolean(exportLoading)}
            className="hf-btn-lively min-h-[44px] px-5 py-2.5 hf-nested-card hover:border-line-strong text-ink font-semibold text-sm rounded-xl transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {exportLoading === "csv" ? "Exporting CSV..." : "Export CSV"}
          </button>
        </div>
      </section>
    </div>
  );
}
