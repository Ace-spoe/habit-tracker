import { useEffect, useId, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { m, AnimatePresence } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  Lock,
  LogOut,
  Plus,
  Settings as SettingsIcon,
  Trash2,
} from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "../components/ui/Dialog";
import PageHero from "../components/PageHero";
import { HF_EASE } from "../components/ui/MotionPrimitives";
import { useAuth } from "../context/AuthContext";
import { apiClient } from "../lib/apiClient";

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
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [err, setErr] = useState("");
  const [communication, setCommunication] = useState("");
  const [imageURL, setImageURL] = useState("");

  const { updateUser, logout, user } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const oldPwId = useId();
  const newPwId = useId();
  const confirmPwId = useId();
  const securityHeadingId = useId();
  const dangerHeadingId = useId();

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
      setCommunication(response.message || "Profile picture updated.");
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
      setCommunication(response?.message || "Profile picture removed.");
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

      setCommunication(response.message || "Password changed successfully.");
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

  const currentAvatarSrc =
    imageURL || user?.profilePicture?.url || user?.avatar || defaultAvatar;

  return (
    <m.div
      initial={false}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2, ease: HF_EASE }}
      className="w-full space-y-5 font-sans text-ink"
    >
      {/* Account Header Card */}
      <section className="p-5 sm:p-6 rounded-2xl bg-surface border border-line">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-5 min-w-0 text-center sm:text-left">
            {/* Avatar Circle + '+' Upload Overlay */}
            <div className="relative shrink-0">
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full border border-line bg-surface-elevated overflow-hidden flex items-center justify-center relative">
                <img
                  src={currentAvatarSrc}
                  alt="Profile"
                  width={96}
                  height={96}
                  className="w-full h-full object-cover"
                />
                {loading && (
                  <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={loading}
                aria-label="Upload Profile Picture"
                title="Upload profile picture"
                className="hf-control absolute -bottom-0.5 -right-0.5 w-8 h-8 rounded-full bg-accent hover:bg-accent-hover text-accent-ink border-2 border-surface flex items-center justify-center cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Plus className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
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
                title={user?.username || "HabitFlow Member"}
                subtitle={user?.email || ""}
                className="!pb-0"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={handleLogout}
              className="hf-control min-h-[44px] px-4 py-2 bg-surface-elevated border border-line hover:border-line-strong text-ink font-medium text-sm rounded-lg inline-flex items-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              <span>Log out</span>
            </button>
            <button
              type="button"
              onClick={handleDeleteProfilePic}
              disabled={loading}
              className="hf-control min-h-[44px] px-4 py-2 bg-danger-soft hover:opacity-90 text-danger font-medium text-sm rounded-lg border border-danger-line inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              <span>Remove picture</span>
            </button>
          </div>
        </div>
      </section>

      {/* Feedback Alert Banners */}
      <AnimatePresence>
        {err && (
          <m.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            role="alert"
            className="p-3.5 rounded-xl bg-danger-soft border border-danger-line text-danger text-sm font-medium text-center"
          >
            {err}
          </m.div>
        )}

        {communication && (
          <m.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            role="status"
            aria-live="polite"
            className="p-3.5 rounded-xl bg-accent-soft border border-accent-line text-accent-text text-sm font-medium text-center"
          >
            {communication}
          </m.div>
        )}
      </AnimatePresence>

      {/* Preferences Shortcut Link Card */}
      <Link
        to="/settings"
        className="group p-5 rounded-2xl bg-surface border border-line hover:border-line-strong flex items-center justify-between gap-4 transition-colors"
      >
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-surface-elevated border border-border-subtle text-ink-muted flex items-center justify-center shrink-0">
            <SettingsIcon className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-medium text-ink">
              Preferences and integrations
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Theme mode, color palettes, time zone ({user?.timezone || "UTC"}), reminders, ICS calendar feed, and data export
            </p>
          </div>
        </div>
        <ArrowRight
          className="w-4 h-4 text-ink-subtle group-hover:text-ink transition-colors shrink-0"
          strokeWidth={1.5}
          aria-hidden="true"
        />
      </Link>

      {/* Security · Change Password */}
      <section
        aria-labelledby={securityHeadingId}
        className="p-5 sm:p-6 rounded-2xl bg-surface border border-line space-y-5"
      >
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-surface-elevated border border-border-subtle text-ink-muted flex items-center justify-center shrink-0">
            <Lock className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
          </div>
          <div>
            <h2
              id={securityHeadingId}
              className="text-base font-medium text-ink"
            >
              Change password
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Update your password to keep your account secure.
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
              className="block text-xs font-medium text-ink-muted mb-1.5"
            >
              Current password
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
              className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-line text-sm text-ink placeholder:text-ink-subtle bg-surface-elevated focus:bg-surface focus:outline-none focus:ring-2 focus:ring-focus-ring"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor={newPwId}
                className="block text-xs font-medium text-ink-muted mb-1.5"
              >
                New password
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
                className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-line text-sm text-ink placeholder:text-ink-subtle bg-surface-elevated focus:bg-surface focus:outline-none focus:ring-2 focus:ring-focus-ring"
              />
            </div>

            <div>
              <label
                htmlFor={confirmPwId}
                className="block text-xs font-medium text-ink-muted mb-1.5"
              >
                Confirm new password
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
                className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-line text-sm text-ink placeholder:text-ink-subtle bg-surface-elevated focus:bg-surface focus:outline-none focus:ring-2 focus:ring-focus-ring"
              />
            </div>
          </div>

          <div className="pt-1">
            <button
              type="submit"
              disabled={passwordLoading}
              className="hf-control min-h-[40px] px-4 py-2 bg-accent hover:bg-accent-hover text-accent-ink font-medium text-sm rounded-lg disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {passwordLoading ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      </section>

      {/* Danger Zone (semantic danger tokens, no hardcoded rose) */}
      <section
        aria-labelledby={dangerHeadingId}
        className="p-5 sm:p-6 rounded-2xl bg-danger-soft border border-danger-line flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-surface border border-danger-line text-danger flex items-center justify-center shrink-0">
            <AlertTriangle className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
          </div>
          <div>
            <h2
              id={dangerHeadingId}
              className="text-base font-medium text-danger"
            >
              Delete account
            </h2>
            <p className="text-xs text-danger/90 mt-0.5">
              Permanently remove your account, habits, completion logs, and profile picture. This cannot be undone.
            </p>
          </div>
        </div>

        <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <DialogTrigger asChild>
            <button
              type="button"
              className="hf-control min-h-[40px] px-4 py-2 bg-danger text-surface hover:opacity-90 font-medium text-sm rounded-lg shrink-0 cursor-pointer"
            >
              Delete account
            </button>
          </DialogTrigger>

          <DialogContent showCloseButton={false}>
            <DialogTitle>Delete your account?</DialogTitle>
            <DialogDescription className="mt-2 text-sm text-ink-muted">
              This will permanently remove your profile, all habits, and all check-in history. You cannot undo this action.
            </DialogDescription>

            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <DialogClose asChild>
                <button
                  type="button"
                  disabled={deleteLoading}
                  className="hf-control min-h-[40px] px-4 py-2 rounded-lg border border-line bg-surface-elevated hover:bg-surface-muted text-ink font-medium text-sm cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
              </DialogClose>
              <button
                type="button"
                onClick={handleDeleteAccount}
                disabled={deleteLoading}
                className="hf-control min-h-[40px] px-4 py-2 rounded-lg bg-danger text-surface hover:opacity-90 font-medium text-sm cursor-pointer disabled:opacity-50"
              >
                {deleteLoading ? "Deleting…" : "Yes, delete my account"}
              </button>
            </div>
          </DialogContent>
        </Dialog>
      </section>
    </m.div>
  );
};

export default Profile;
