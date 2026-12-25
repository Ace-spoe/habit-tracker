import { useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { m, AnimatePresence } from "framer-motion";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faDownload,
  faGlobe,
  faLock,
  faPlus,
  faRightFromBracket,
  faTrash,
  faTriangleExclamation,
} from "@fortawesome/free-solid-svg-icons";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "../components/ui/Dialog";
import PageHero from "../components/PageHero";
import { useAuth } from "../context/AuthContext";
import { apiClient } from "../lib/apiClient";
import ReminderSettingsCard from "../features/reminders/ReminderSettingsCard";
import CalendarFeedCard from "../features/calendar/CalendarFeedCard";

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

const defaultAvatar =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='%2394a3b8' viewBox='0 0 24 24'%3E%3Cpath d='M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 3c1.66 0 3 1.34 3 3s-1.34 3-3 3-3-1.34-3-3 1.34-3 3-3zm0 14.2c-2.5 0-4.71-1.28-6-3.22.03-1.99 4-3.08 6-3.08 1.99 0 5.97 1.09 6 3.08-1.29 1.94-3.5 3.22-6 3.22z'/%3E%3C/svg%3E";

const Profile = () => {
  const [selectedFile, setSelectedFile] = useState(null);
  const [formData, setFormData] = useState({
    oldPassword: "",
    newPassword: "",
    confirmNewPassword: "",
  });
  const [loading, setLoading] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [timezoneLoading, setTimezoneLoading] = useState(false);
  const [exportLoading, setExportLoading] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [err, setErr] = useState("");
  const [communication, setCommunication] = useState("");
  const [imageURL, setImageURL] = useState("");

  const { updateUser, logout, user } = useAuth();
  const navigate = useNavigate();
  const [selectedTimezone, setSelectedTimezone] = useState(null);
  const fileInputRef = useRef(null);

  const tzSelectId = useId();
  const oldPwId = useId();
  const newPwId = useId();
  const confirmPwId = useId();
  const securityHeadingId = useId();
  const preferencesHeadingId = useId();
  const dataHeadingId = useId();
  const dangerHeadingId = useId();

  const timezone =
    selectedTimezone ??
    user?.timezone ??
    (Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");

  useEffect(() => {
    if (!imageURL.startsWith("blob:")) {
      return undefined;
    }

    return () => URL.revokeObjectURL(imageURL);
  }, [imageURL]);

  const handleUploadProfilePic = async (fileToUpload) => {
    const file = fileToUpload || selectedFile;
    if (!file) {
      setErr("Please select an image to upload");
      return;
    }

    try {
      setErr("");
      setCommunication("");
      setLoading(true);

      const data = new FormData();
      data.append("profilePicture", file);

      const response = await apiClient.patch("/api/v1/user/profile-picture", data);

      updateUser({
        url: response.imageData.secure_url,
        public_id: response.imageData.public_id,
      });
      setCommunication(
        response.message || "Profile picture updated successfully!"
      );
    } catch (error) {
      setImageURL("");
      setErr(error?.message || "Failed to upload profile picture");
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) {
      setSelectedFile(file);
      setImageURL(URL.createObjectURL(file));
      handleUploadProfilePic(file);
    }
  };

  const handleDeleteProfilePic = async () => {
    try {
      setErr("");
      setCommunication("");
      setLoading(true);

      const response = await apiClient.delete("/api/v1/user/profile-picture");

      setImageURL("");
      setSelectedFile(null);
      updateUser({ url: "", public_id: "" });
      setCommunication(
        response?.message || "Profile picture removed successfully"
      );
    } catch (error) {
      setErr(error?.message || "Failed to delete profile picture");
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async () => {
    try {
      setErr("");
      setCommunication("");
      setPasswordLoading(true);
      const response = await apiClient.post("/api/v1/user/change-password", {
        oldPassword: formData.oldPassword,
        newPassword: formData.newPassword,
      });

      setCommunication(response.message || "Password changed successfully!");
      setFormData({
        oldPassword: "",
        newPassword: "",
        confirmNewPassword: "",
      });
    } catch (error) {
      setErr(error?.message || "Failed to change password");
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleUpdateTimezone = async (e) => {
    e.preventDefault();
    try {
      setErr("");
      setCommunication("");
      setTimezoneLoading(true);

      const response = await apiClient.patch("/api/v1/user/profile", {
        timezone,
      });

      const updatedTz = response.userData?.timezone || timezone;
      updateUser({ timezone: updatedTz });
      setSelectedTimezone(null);
      setCommunication(
        response.message || "Time zone updated successfully!"
      );
    } catch (error) {
      setErr(error?.message || "Failed to update time zone");
    } finally {
      setTimezoneLoading(false);
    }
  };

  const handleExport = async (format) => {
    try {
      setErr("");
      setCommunication("");
      setExportLoading(format);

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

      setCommunication(`Exported your data as ${format.toUpperCase()}.`);
    } catch (error) {
      setErr(error?.message || `Failed to export ${format.toUpperCase()}`);
    } finally {
      setExportLoading("");
    }
  };

  const handleDeleteAccount = async () => {
    try {
      setErr("");
      setCommunication("");
      setDeleteLoading(true);
      await apiClient.delete("/api/v1/me");
      setDeleteDialogOpen(false);
      logout();
      navigate("/login");
    } catch (error) {
      setErr(error?.message || "Failed to delete account");
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await apiClient.post("/api/v1/auth/logout");
    } catch {
      // Ignore network errors on logout
    }
    logout();
    navigate("/login");
  };

  const timezoneOptions = getTimeZoneOptions(timezone);
  const currentAvatarSrc =
    imageURL || user?.profilePicture?.url || user?.avatar || defaultAvatar;

  return (
    <m.div
      initial={false}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.35 }}
      className="max-w-5xl mx-auto w-full space-y-5 font-sans text-ink"
    >
      {/* Glassmorphic Account Header Card */}
      <section className="p-5 sm:p-6 rounded-3xl hf-glass-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-5 min-w-0 text-center sm:text-left">
            {/* Avatar Circle + '+' Upload Overlay */}
            <div className="relative shrink-0">
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full border-2 border-line bg-accent-soft overflow-hidden flex items-center justify-center relative shadow-sm">
                <img
                  src={currentAvatarSrc}
                  alt="Profile"
                  width={112}
                  height={112}
                  className="w-full h-full object-cover"
                />
                {loading && (
                  <div className="absolute inset-0 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center">
                    <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={loading}
                aria-label="Upload Profile Picture"
                title="Upload Profile Picture"
                className="hf-btn-lively absolute -bottom-1 -right-1 w-9 h-9 rounded-full bg-accent hover:bg-accent-hover text-accent-ink border-2 border-canvas flex items-center justify-center text-sm font-semibold shadow-md cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <FontAwesomeIcon icon={faPlus} className="w-3.5 h-3.5" aria-hidden="true" />
              </button>

              <input
                type="file"
                ref={fileInputRef}
                accept="image/*"
                disabled={loading}
                className="hidden"
                aria-label="Profile picture file input"
                onChange={handleFileChange}
              />
            </div>

            <div className="min-w-0">
              <PageHero
                eyebrow="Account"
                title={user?.username || "Habit Tracker Member"}
                subtitle={user?.email || "user@habitflow.com"}
                className="!pb-0"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleLogout}
              className="hf-btn-lively min-h-[44px] px-4 py-2.5 hf-nested-card hover:border-line-strong text-ink font-semibold text-sm rounded-xl inline-flex items-center gap-2 cursor-pointer"
            >
              <FontAwesomeIcon icon={faRightFromBracket} className="w-4 h-4" aria-hidden="true" />
              <span>Log out</span>
            </button>
            <button
              type="button"
              onClick={handleDeleteProfilePic}
              disabled={loading}
              className="hf-btn-lively min-h-[44px] px-4 py-2.5 bg-danger-soft hover:opacity-90 text-danger font-semibold text-sm rounded-xl border border-danger-line inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <FontAwesomeIcon icon={faTrash} className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Remove Picture</span>
            </button>
          </div>
        </div>
      </section>

      {/* Feedback Alert Banners */}
      <AnimatePresence>
        {err && (
          <m.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            role="alert"
            className="p-3.5 rounded-2xl bg-danger-soft border border-danger-line text-danger text-xs sm:text-sm font-medium text-center"
          >
            {err}
          </m.div>
        )}

        {communication && (
          <m.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            role="status"
            aria-live="polite"
            className="p-3.5 rounded-2xl bg-accent-soft border border-accent-line text-accent-text text-xs sm:text-sm font-medium text-center"
          >
            {communication}
          </m.div>
        )}
      </AnimatePresence>

      {/* Security · Change Password */}
      <section
        aria-labelledby={securityHeadingId}
        className="p-5 sm:p-6 rounded-3xl hf-glass-card space-y-5"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-accent-soft border border-accent-line text-accent-text flex items-center justify-center shrink-0">
            <FontAwesomeIcon icon={faLock} className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2
              id={securityHeadingId}
              className="text-base sm:text-lg font-semibold text-ink"
            >
              Security · Change Password
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Update your password to keep your account safe.
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setErr("");
            setCommunication("");

            if (formData.newPassword === formData.confirmNewPassword) {
              handleChangePassword();
            } else {
              setErr("New password and confirmation do not match");
            }
          }}
          className="space-y-4 max-w-xl"
        >
          <div>
            <label
              htmlFor={oldPwId}
              className="block text-xs font-semibold text-ink-muted mb-1.5"
            >
              Current Password
            </label>
            <input
              id={oldPwId}
              type="password"
              required
              autoComplete="current-password"
              placeholder="••••••••"
              value={formData.oldPassword}
              onChange={(e) =>
                setFormData({ ...formData, oldPassword: e.target.value })
              }
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-line text-sm text-ink placeholder:text-ink-muted hf-nested-card focus:outline-none focus:ring-2 focus:ring-focus-ring transition-[border-color,box-shadow]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor={newPwId}
                className="block text-xs font-semibold text-ink-muted mb-1.5"
              >
                New Password
              </label>
              <input
                id={newPwId}
                type="password"
                required
                autoComplete="new-password"
                placeholder="••••••••"
                value={formData.newPassword}
                onChange={(e) =>
                  setFormData({ ...formData, newPassword: e.target.value })
                }
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-line text-sm text-ink placeholder:text-ink-muted hf-nested-card focus:outline-none focus:ring-2 focus:ring-focus-ring transition-[border-color,box-shadow]"
              />
            </div>

            <div>
              <label
                htmlFor={confirmPwId}
                className="block text-xs font-semibold text-ink-muted mb-1.5"
              >
                Confirm New Password
              </label>
              <input
                id={confirmPwId}
                type="password"
                required
                autoComplete="new-password"
                placeholder="••••••••"
                value={formData.confirmNewPassword}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    confirmNewPassword: e.target.value,
                  })
                }
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-line text-sm text-ink placeholder:text-ink-muted hf-nested-card focus:outline-none focus:ring-2 focus:ring-focus-ring transition-[border-color,box-shadow]"
              />
            </div>
          </div>

          <div className="pt-1">
            <button
              type="submit"
              disabled={passwordLoading}
              className="hf-btn-lively min-h-[44px] px-6 py-2.5 bg-accent hover:bg-accent-hover text-accent-ink font-semibold text-sm rounded-xl shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {passwordLoading ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </section>

      {/* Preferences / Time Zone */}
      <section
        aria-labelledby={preferencesHeadingId}
        className="p-5 sm:p-6 rounded-3xl hf-glass-card space-y-4"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-accent-soft border border-accent-line text-accent-text flex items-center justify-center shrink-0">
            <FontAwesomeIcon icon={faGlobe} className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2
              id={preferencesHeadingId}
              className="text-base sm:text-lg font-semibold text-ink"
            >
              Preferences
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Set your time zone so daily streaks and check-ins align with your local day.
            </p>
          </div>
        </div>

        <form onSubmit={handleUpdateTimezone} className="space-y-4 max-w-xl">
          <div>
            <label
              htmlFor={tzSelectId}
              className="block text-xs font-semibold text-ink-muted mb-1.5"
            >
              Time Zone
            </label>
            <select
              id={tzSelectId}
              value={timezone}
              onChange={(e) => setSelectedTimezone(e.target.value)}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-line text-sm text-ink hf-nested-card focus:outline-none focus:ring-2 focus:ring-focus-ring transition-[border-color,box-shadow]"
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

      {/* Reminders */}
      <ReminderSettingsCard />

      {/* Calendar Feed */}
      <CalendarFeedCard />

      {/* Your Data */}
      <section
        aria-labelledby={dataHeadingId}
        className="p-5 sm:p-6 rounded-3xl hf-glass-card space-y-4"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-accent-soft border border-accent-line text-accent-text flex items-center justify-center shrink-0">
            <FontAwesomeIcon icon={faDownload} className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2
              id={dataHeadingId}
              className="text-base sm:text-lg font-semibold text-ink"
            >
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
            className="hf-btn-lively min-h-[44px] px-5 py-2.5 hf-nested-card hover:border-line-strong text-ink font-semibold text-sm rounded-xl cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {exportLoading === "json" ? "Exporting JSON..." : "Export JSON"}
          </button>
          <button
            type="button"
            onClick={() => handleExport("csv")}
            disabled={Boolean(exportLoading)}
            className="hf-btn-lively min-h-[44px] px-5 py-2.5 hf-nested-card hover:border-line-strong text-ink font-semibold text-sm rounded-xl cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {exportLoading === "csv" ? "Exporting CSV..." : "Export CSV"}
          </button>
        </div>
      </section>

      {/* Danger Zone */}
      <section
        aria-labelledby={dangerHeadingId}
        className="p-5 sm:p-6 rounded-3xl bg-danger-soft border border-danger-line shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-600/15 border border-danger-line text-danger flex items-center justify-center shrink-0">
            <FontAwesomeIcon icon={faTriangleExclamation} className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2
              id={dangerHeadingId}
              className="text-base sm:text-lg font-semibold text-danger"
            >
              Danger Zone
            </h2>
            <p className="text-xs text-danger mt-0.5">
              Permanently delete your account, all habits, completion logs, and profile picture. This cannot be undone.
            </p>
          </div>
        </div>

        <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <DialogTrigger asChild>
            <button
              type="button"
              className="hf-btn-lively min-h-[44px] px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm rounded-xl shadow-sm shrink-0 cursor-pointer"
            >
              Delete Account
            </button>
          </DialogTrigger>

          <DialogContent showCloseButton={false}>
            <DialogTitle>Delete your account?</DialogTitle>
            <DialogDescription className="mt-2 text-sm text-ink-muted">
              This will permanently remove your profile, all habits, and all check-in history. You cannot undo this action.
            </DialogDescription>

            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <DialogClose asChild>
                <button
                  type="button"
                  disabled={deleteLoading}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl border border-line bg-surface hover:bg-surface-muted text-ink font-semibold text-sm cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
              </DialogClose>
              <button
                type="button"
                onClick={handleDeleteAccount}
                disabled={deleteLoading}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm cursor-pointer disabled:opacity-50"
              >
                {deleteLoading ? "Deleting..." : "Yes, delete my account"}
              </button>
            </div>
          </DialogContent>
        </Dialog>
      </section>
    </m.div>
  );
};

export default Profile;
