import { useEffect, useId, useState } from "react";
import { Bell } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { apiClient } from "../../lib/apiClient";
import {
  getExistingPushSubscription,
  getNotificationPermission,
  isPushSupported,
  subscribeToPush,
  unsubscribeFromPush,
} from "../../lib/pushClient";

export default function ReminderSettingsCard() {
  const { user, updateUser } = useAuth();

  const [draftPausedAll, setDraftPausedAll] = useState(null);
  const [draftGentlePushEnabled, setDraftGentlePushEnabled] = useState(null);
  const [draftQuietEnabled, setDraftQuietEnabled] = useState(null);
  const [draftQuietStart, setDraftQuietStart] = useState(null);
  const [draftQuietEnd, setDraftQuietEnd] = useState(null);

  const pausedAll = draftPausedAll ?? Boolean(user?.reminderSettings?.pausedAll);
  const gentlePushEnabled =
    draftGentlePushEnabled ?? (user?.reminderSettings?.gentlePushEnabled ?? true);
  const quietEnabled =
    draftQuietEnabled ?? Boolean(user?.reminderSettings?.quietHours?.enabled);
  const quietStart =
    draftQuietStart ?? (user?.reminderSettings?.quietHours?.start || "22:00");
  const quietEnd =
    draftQuietEnd ?? (user?.reminderSettings?.quietHours?.end || "07:00");
  const [saving, setSaving] = useState(false);
  const [pushLoading, setPushLoading] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [permission, setPermission] = useState(() => getNotificationPermission());
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const pausedId = useId();
  const gentlePushId = useId();
  const quietId = useId();
  const quietStartId = useId();
  const quietEndId = useId();

  const pushSupported = isPushSupported();

  useEffect(() => {
    let active = true;
    if (!pushSupported) return undefined;

    getExistingPushSubscription()
      .then((sub) => {
        if (active) {
          setIsSubscribed(Boolean(sub));
        }
      })
      .catch(() => {
        if (active) {
          setIsSubscribed(false);
        }
      });

    return () => {
      active = false;
    };
  }, [pushSupported]);

  async function handleTogglePush() {
    setErrorMessage("");
    setStatusMessage("");
    setPushLoading(true);
    try {
      if (isSubscribed) {
        await unsubscribeFromPush();
        setIsSubscribed(false);
        setStatusMessage("Push notifications turned off for this device.");
      } else {
        const result = await subscribeToPush();
        setPermission(result.status);
        setIsSubscribed(Boolean(result.subscribed));
        if (result.subscribed) {
          setStatusMessage("Push notifications enabled on this device.");
        } else {
          setErrorMessage(
            "Notification permission was not granted. You can enable it in your browser settings."
          );
        }
      }
    } catch (error) {
      setErrorMessage(error?.message || "Failed to update push notification status.");
    } finally {
      setPushLoading(false);
    }
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    setErrorMessage("");
    setStatusMessage("");
    setSaving(true);
    try {
      const nextSettings = {
        pausedAll,
        gentlePushEnabled,
        quietHours: {
          enabled: quietEnabled,
          start: quietStart,
          end: quietEnd,
        },
      };
      const response = await apiClient.patch("/api/v1/user/profile", {
        reminderSettings: nextSettings,
      });
      updateUser({
        reminderSettings: response.userData?.reminderSettings || nextSettings,
      });
      setDraftPausedAll(null);
      setDraftGentlePushEnabled(null);
      setDraftQuietEnabled(null);
      setDraftQuietStart(null);
      setDraftQuietEnd(null);
      setStatusMessage("Reminder settings saved.");
    } catch (error) {
      setErrorMessage(error?.message || "Failed to save reminder settings.");
    } finally {
      setSaving(false);
    }
  }

  let pushStatusLabel = "Not enabled on this device";
  if (!pushSupported) {
    pushStatusLabel = "Not supported in this browser";
  } else if (permission === "denied") {
    pushStatusLabel = "Blocked in browser settings";
  } else if (isSubscribed) {
    pushStatusLabel = "Enabled on this device";
  }

  return (
    <section className="bg-surface rounded-2xl p-5 sm:p-6 border border-line space-y-5">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg bg-surface-elevated border border-border-subtle text-ink-muted flex items-center justify-center shrink-0">
          <Bell className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
        </div>
        <div>
          <h2 className="text-base font-medium text-ink">Reminders</h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Manage gentle nudges, quiet hours, and push notifications on this device.
          </p>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="p-3 rounded-lg bg-danger-soft border border-danger-line text-danger text-xs font-medium"
        >
          {errorMessage}
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="p-3 rounded-lg bg-accent-soft border border-accent-line text-accent-text text-xs font-medium"
        >
          {statusMessage}
        </div>
      )}

      <div className="p-4 rounded-xl bg-surface-elevated border border-border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3 max-w-xl">
        <div>
          <p className="text-xs font-medium text-ink">Device push notifications</p>
          <p className="text-xs text-ink-muted mt-0.5">{pushStatusLabel}</p>
        </div>
        {pushSupported && permission !== "denied" && (
          <button
            type="button"
            onClick={handleTogglePush}
            disabled={pushLoading}
            className={`hf-control min-h-[40px] px-4 py-2 rounded-lg font-medium text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer disabled:opacity-50 ${
              isSubscribed
                ? "bg-surface hover:bg-surface-muted text-ink border border-line"
                : "bg-accent hover:bg-accent-hover text-accent-ink"
            }`}
          >
            {pushLoading
              ? "Updating…"
              : isSubscribed
                ? "Disable push notifications"
                : "Enable push notifications"}
          </button>
        )}
      </div>

      <form onSubmit={handleSaveSettings} className="space-y-3 max-w-xl">
        <label
          htmlFor={pausedId}
          className="flex items-center justify-between gap-3 min-h-[44px] p-3.5 rounded-xl bg-surface-elevated border border-border-subtle cursor-pointer"
        >
          <span>
            <span className="block text-xs font-medium text-ink">
              Pause all reminders
            </span>
            <span className="block text-xs text-ink-muted mt-0.5">
              Take a break anytime without changing individual habit schedules
            </span>
          </span>
          <input
            id={pausedId}
            type="checkbox"
            checked={pausedAll}
            onChange={(e) => setDraftPausedAll(e.target.checked)}
            className="w-4 h-4 accent-[var(--hf-accent)] cursor-pointer shrink-0"
          />
        </label>

        <label
          htmlFor={gentlePushId}
          className="flex items-center justify-between gap-3 min-h-[44px] p-3.5 rounded-xl bg-surface-elevated border border-border-subtle cursor-pointer"
        >
          <span>
            <span className="block text-xs font-medium text-ink">
              Gentle comeback nudges
            </span>
            <span className="block text-xs text-ink-muted mt-0.5">
              At most one gentle nudge per day when a habit slips
            </span>
          </span>
          <input
            id={gentlePushId}
            type="checkbox"
            checked={gentlePushEnabled}
            onChange={(e) => setDraftGentlePushEnabled(e.target.checked)}
            className="w-4 h-4 accent-[var(--hf-accent)] cursor-pointer shrink-0"
          />
        </label>

        <div className="p-3.5 rounded-xl bg-surface-elevated border border-border-subtle space-y-3">
          <label
            htmlFor={quietId}
            className="flex items-center justify-between gap-3 min-h-[44px] cursor-pointer"
          >
            <span>
              <span className="block text-xs font-medium text-ink">
                Quiet hours
              </span>
              <span className="block text-xs text-ink-muted mt-0.5">
                Hold reminder notifications during your rest window
              </span>
            </span>
            <input
              id={quietId}
              type="checkbox"
              checked={quietEnabled}
              onChange={(e) => setDraftQuietEnabled(e.target.checked)}
              className="w-4 h-4 accent-[var(--hf-accent)] cursor-pointer shrink-0"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label
                htmlFor={quietStartId}
                className="block text-xs font-medium text-ink-muted mb-1"
              >
                Quiet hours start
              </label>
              <input
                id={quietStartId}
                type="time"
                value={quietStart}
                onChange={(e) => setDraftQuietStart(e.target.value)}
                disabled={!quietEnabled}
                className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-line text-sm text-ink bg-surface focus:outline-none focus:ring-2 focus:ring-focus-ring disabled:opacity-50 tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor={quietEndId}
                className="block text-xs font-medium text-ink-muted mb-1"
              >
                Quiet hours end
              </label>
              <input
                id={quietEndId}
                type="time"
                value={quietEnd}
                onChange={(e) => setDraftQuietEnd(e.target.value)}
                disabled={!quietEnabled}
                className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-line text-sm text-ink bg-surface focus:outline-none focus:ring-2 focus:ring-focus-ring disabled:opacity-50 tabular-nums"
              />
            </div>
          </div>
        </div>

        <div className="pt-1">
          <button
            type="submit"
            disabled={saving}
            className="hf-control min-h-[40px] px-4 py-2 bg-accent hover:bg-accent-hover text-accent-ink font-medium text-sm rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {saving ? "Saving…" : "Save reminder settings"}
          </button>
        </div>
      </form>
    </section>
  );
}
