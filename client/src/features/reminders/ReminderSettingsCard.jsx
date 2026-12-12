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
  const [draftQuietEnabled, setDraftQuietEnabled] = useState(null);
  const [draftQuietStart, setDraftQuietStart] = useState(null);
  const [draftQuietEnd, setDraftQuietEnd] = useState(null);

  const pausedAll = draftPausedAll ?? Boolean(user?.reminderSettings?.pausedAll);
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
    <div className="bg-slate-50/70 rounded-2xl p-6 sm:p-8 border border-slate-100 shadow-sm">
      <div className="mb-6">
        <h2 className="text-lg font-bold text-slate-900">Reminders</h2>
        <p className="text-xs text-slate-500">
          Manage gentle nudges, quiet hours, and push notifications on this device.
        </p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium"
        >
          {errorMessage}
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="mb-4 p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-xs font-medium"
        >
          {statusMessage}
        </div>
      )}

      <div className="mb-6 p-4 rounded-xl bg-white border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 max-w-xl">
        <div>
          <p className="text-xs font-bold text-slate-900">Device push notifications</p>
          <p className="text-xs text-slate-500 mt-0.5">{pushStatusLabel}</p>
        </div>
        {pushSupported && permission !== "denied" && (
          <button
            type="button"
            onClick={handleTogglePush}
            disabled={pushLoading}
            className={`min-h-[44px] px-4 py-2 rounded-xl font-bold text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 motion-reduce:transition-none cursor-pointer disabled:opacity-50 ${
              isSubscribed
                ? "bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200"
                : "bg-teal-400 hover:bg-teal-500 text-slate-950 shadow-sm"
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
          className="flex items-center justify-between gap-3 min-h-[44px] p-3.5 rounded-xl bg-white border border-slate-200/80 cursor-pointer"
        >
          <span>
            <span className="block text-xs font-bold text-slate-900">
              Pause all reminders
            </span>
            <span className="block text-[11px] text-slate-500">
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

        <div className="p-3.5 rounded-xl bg-white border border-slate-200/80 space-y-3">
          <label
            htmlFor={quietId}
            className="flex items-center justify-between gap-3 min-h-[44px] cursor-pointer"
          >
            <span>
              <span className="block text-xs font-bold text-slate-900">
                Quiet hours
              </span>
              <span className="block text-[11px] text-slate-500">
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
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Quiet hours start
              </label>
              <input
                id={quietStartId}
                type="time"
                value={quietStart}
                onChange={(e) => setDraftQuietStart(e.target.value)}
                disabled={!quietEnabled}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:opacity-50"
              />
            </div>

            <div>
              <label
                htmlFor={quietEndId}
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Quiet hours end
              </label>
              <input
                id={quietEndId}
                type="time"
                value={quietEnd}
                onChange={(e) => setDraftQuietEnd(e.target.value)}
                disabled={!quietEnabled}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:opacity-50"
              />
            </div>
          </div>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-6 py-3 bg-teal-400 hover:bg-teal-500 text-slate-950 font-bold text-sm rounded-xl transition-colors shadow-md shadow-teal-400/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 motion-reduce:transition-none disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {saving ? "Saving..." : "Save reminder settings"}
          </button>
        </div>
      </form>
    </div>
  );
}
