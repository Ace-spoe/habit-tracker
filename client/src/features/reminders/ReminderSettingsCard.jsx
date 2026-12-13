import { useEffect, useId, useState } from "react";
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
    <div className="bg-surface-muted/50 rounded-2xl p-6 sm:p-8 border border-line shadow-sm">
      <div className="mb-6">
        <h2 className="text-lg font-bold text-ink">Reminders</h2>
        <p className="text-xs text-ink-subtle">
          Manage gentle nudges, quiet hours, and push notifications on this device.
        </p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mb-4 p-3 rounded-xl bg-danger-soft border border-danger-line text-danger text-xs font-medium"
        >
          {errorMessage}
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="mb-4 p-3 rounded-xl bg-accent-soft border border-accent-line text-accent-text text-xs font-medium"
        >
          {statusMessage}
        </div>
      )}

      <div className="mb-6 p-4 rounded-xl bg-surface border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3 max-w-xl">
        <div>
          <p className="text-xs font-bold text-ink">Device push notifications</p>
          <p className="text-xs text-ink-subtle mt-0.5">{pushStatusLabel}</p>
        </div>
        {pushSupported && permission !== "denied" && (
          <button
            type="button"
            onClick={handleTogglePush}
            disabled={pushLoading}
            className={`min-h-[44px] px-4 py-2 rounded-xl font-bold text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent motion-reduce:transition-none cursor-pointer disabled:opacity-50 ${
              isSubscribed
                ? "bg-surface-muted hover:bg-surface-muted/80 text-ink border border-line"
                : "bg-accent hover:bg-accent-hover text-accent-ink shadow-sm"
            }`}
          >
            {pushLoading
              ? "Updating..."
              : isSubscribed
              ? "Disable push notifications"
              : "Enable push notifications"}
          </button>
        )}
      </div>

      <form onSubmit={handleSaveSettings} className="space-y-4 max-w-xl">
        <label
          htmlFor={pausedId}
          className="flex items-center justify-between gap-3 min-h-[44px] p-3.5 rounded-xl bg-surface border border-line cursor-pointer"
        >
          <span>
            <span className="block text-xs font-bold text-ink">
              Pause all reminders
            </span>
            <span className="block text-[11px] text-ink-subtle">
              Take a break anytime without changing individual habit schedules
            </span>
          </span>
          <input
            id={pausedId}
            type="checkbox"
            checked={pausedAll}
            onChange={(e) => setDraftPausedAll(e.target.checked)}
            className="w-5 h-5 accent-teal-600 cursor-pointer"
          />
        </label>

        <label
          htmlFor={gentlePushId}
          className="flex items-center justify-between gap-3 min-h-[44px] p-3.5 rounded-xl bg-surface border border-line cursor-pointer"
        >
          <span>
            <span className="block text-xs font-bold text-ink">
              Gentle comeback nudges
            </span>
            <span className="block text-[11px] text-ink-subtle">
              At most one gentle nudge per day when a habit slips — never guilt-tripping.
            </span>
          </span>
          <input
            id={gentlePushId}
            type="checkbox"
            checked={gentlePushEnabled}
            onChange={(e) => setDraftGentlePushEnabled(e.target.checked)}
            className="w-5 h-5 accent-teal-600 cursor-pointer"
          />
        </label>

        <div className="p-3.5 rounded-xl bg-surface border border-line space-y-3">
          <label
            htmlFor={quietId}
            className="flex items-center justify-between gap-3 min-h-[44px] cursor-pointer"
          >
            <span>
              <span className="block text-xs font-bold text-ink">
                Quiet hours
              </span>
              <span className="block text-[11px] text-ink-subtle">
                Hold reminder notifications during your rest window
              </span>
            </span>
            <input
              id={quietId}
              type="checkbox"
              checked={quietEnabled}
              onChange={(e) => setDraftQuietEnabled(e.target.checked)}
              className="w-5 h-5 accent-teal-600 cursor-pointer"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label
                htmlFor={quietStartId}
                className="block text-xs font-semibold text-ink-muted mb-1"
              >
                Quiet hours start
              </label>
              <input
                id={quietStartId}
                type="time"
                value={quietStart}
                onChange={(e) => setDraftQuietStart(e.target.value)}
                disabled={!quietEnabled}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-line text-sm text-ink bg-surface-muted/60 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent disabled:opacity-50"
              />
            </div>

            <div>
              <label
                htmlFor={quietEndId}
                className="block text-xs font-semibold text-ink-muted mb-1"
              >
                Quiet hours end
              </label>
              <input
                id={quietEndId}
                type="time"
                value={quietEnd}
                onChange={(e) => setDraftQuietEnd(e.target.value)}
                disabled={!quietEnabled}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-line text-sm text-ink bg-surface-muted/60 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent disabled:opacity-50"
              />
            </div>
          </div>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-6 py-3 bg-accent hover:bg-accent-hover text-accent-ink font-bold text-sm rounded-xl transition-colors shadow-md shadow-teal-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent motion-reduce:transition-none disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {saving ? "Saving..." : "Save reminder settings"}
          </button>
        </div>
      </form>
    </div>
  );
}
