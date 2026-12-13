import { useEffect, useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '../components/ui/Dialog'
import { useAuth } from '../context/AuthContext'
import { m, AnimatePresence } from 'framer-motion'
import { apiClient } from '../lib/apiClient';
import ReminderSettingsCard from '../features/reminders/ReminderSettingsCard';
import CalendarFeedCard from '../features/calendar/CalendarFeedCard';

// SVG Icons
const CameraIcon = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
  </svg>
);

const TrashIcon = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
  </svg>
);

const ShieldLockIcon = () => (
  <svg className="w-5 h-5 text-accent-text" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
  </svg>
);

const UploadIcon = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
  </svg>
);

const getTimeZoneOptions = (currentTz) => {
  let zones = []
  if (typeof Intl.supportedValuesOf === 'function') {
    try {
      zones = Intl.supportedValuesOf('timeZone')
    } catch {
      zones = []
    }
  }
  if (zones.length === 0) {
    zones = [
      'UTC',
      'America/New_York',
      'America/Chicago',
      'America/Denver',
      'America/Los_Angeles',
      'Europe/London',
      'Europe/Berlin',
      'Asia/Tokyo'
    ]
  }
  const set = new Set(['UTC', ...zones])
  if (currentTz) set.add(currentTz)
  return Array.from(set)
}

const Profile = () => {
  const [selectedFile, setSelectedFile] = useState(null)
  const [formData, setFormData] = useState({
    oldPassword: '',
    newPassword: '',
    confirmNewPassword: ''
  })
  const [loading, setLoading] = useState(false)
  const [passwordLoading, setPasswordLoading] = useState(false)
  const [timezoneLoading, setTimezoneLoading] = useState(false)
  const [exportLoading, setExportLoading] = useState('')
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [err, setErr] = useState('')
  const [communication, setCommunication] = useState('')
  const [imageURL, setImageURL] = useState('')

  const { updateUser, logout, user } = useAuth()
  const navigate = useNavigate()
  const [selectedTimezone, setSelectedTimezone] = useState(null)
  const fileInputRef = useRef(null)

  const timezone =
    selectedTimezone ?? user?.timezone ?? (Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC')

  useEffect(() => {
    if (!imageURL.startsWith('blob:')) {
      return
    }

    return () => URL.revokeObjectURL(imageURL)
  }, [imageURL])

  // Default Avatar Fallback SVG
  const defaultAvatar = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='%2394a3b8' viewBox='0 0 24 24'%3E%3Cpath d='M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 3c1.66 0 3 1.34 3 3s-1.34 3-3 3-3-1.34-3-3 1.34-3 3-3zm0 14.2c-2.5 0-4.71-1.28-6-3.22.03-1.99 4-3.08 6-3.08 1.99 0 5.97 1.09 6 3.08-1.29 1.94-3.5 3.22-6 3.22z'/%3E%3C/svg%3E";

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (file) {
      setSelectedFile(file);
      setImageURL(URL.createObjectURL(file));
      handleUploadProfilePic(file);
    }
  };

  const handleUploadProfilePic = async (fileToUpload) => {
    const file = fileToUpload || selectedFile;
    if (!file) {
      setErr('Please select an image to upload');
      return;
    }

    try {
      setErr('');
      setCommunication('');
      setLoading(true);

      const data = new FormData();
      data.append('profilePicture', file);

      const response = await apiClient.patch('/api/v1/user/profile-picture', data);

      updateUser({ url: response.imageData.secure_url, public_id: response.imageData.public_id });
      setCommunication(response.message || 'Profile picture updated successfully!');
    } catch (error) {
      setImageURL('');
      setErr(error?.message || 'Failed to upload profile picture');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteProfilePic = async () => {
    try {
      setErr('');
      setCommunication('');
      setLoading(true);

      const response = await apiClient.delete('/api/v1/user/profile-picture');

      setImageURL('');
      setSelectedFile(null);
      updateUser({ url: '', public_id: '' });
      setCommunication(response?.message || 'Profile picture removed successfully');
    } catch (error) {
      setErr(error?.message || 'Failed to delete profile picture');
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async () => {
    try {
      setErr('');
      setCommunication('');
      setPasswordLoading(true);
      const response = await apiClient.post('/api/v1/user/change-password', {
        oldPassword: formData.oldPassword,
        newPassword: formData.newPassword
      });

      setCommunication(response.message || 'Password changed successfully!');
      setFormData({ oldPassword: '', newPassword: '', confirmNewPassword: '' });
    } catch (error) {
      setErr(error?.message || 'Failed to change password');
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleUpdateTimezone = async (e) => {
    e.preventDefault();
    try {
      setErr('');
      setCommunication('');
      setTimezoneLoading(true);

      const response = await apiClient.patch('/api/v1/user/profile', { timezone });

      const updatedTz = response.userData?.timezone || timezone;
      updateUser({ timezone: updatedTz });
      setSelectedTimezone(null);
      setCommunication(response.message || 'Time zone updated successfully!');
    } catch (error) {
      setErr(error?.message || 'Failed to update time zone');
    } finally {
      setTimezoneLoading(false);
    }
  };

  const handleExport = async (format) => {
    try {
      setErr('');
      setCommunication('');
      setExportLoading(format);

      const res = await fetch(`/api/v1/me/export?format=${format}`, {
        method: 'GET',
        credentials: 'include'
      });

      if (!res.ok) {
        const payload = await res.json().catch(() => null);
        throw new Error(payload?.error?.message || `Failed to export ${format.toUpperCase()}`);
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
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
      setExportLoading('');
    }
  };

  const handleDeleteAccount = async () => {
    try {
      setErr('');
      setCommunication('');
      setDeleteLoading(true);
      await apiClient.delete('/api/v1/me');
      setDeleteDialogOpen(false);
      logout();
      navigate('/login');
    } catch (error) {
      setErr(error?.message || 'Failed to delete account');
    } finally {
      setDeleteLoading(false);
    }
  };

  const timezoneOptions = getTimeZoneOptions(timezone);
  const currentAvatarSrc = imageURL || user?.profilePicture?.url || user?.avatar || defaultAvatar;

  return (
    <m.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
      className="min-h-screen w-full bg-canvas flex justify-center py-6 sm:py-10 px-4 font-sans text-ink"
    >
      <div className="w-full max-w-4xl bg-surface rounded-3xl shadow-2xl shadow-teal-900/10 border border-line overflow-hidden flex flex-col my-auto">
        
        {/* Cover Banner */}
        <m.div
          initial={{ y: -30, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="h-44 sm:h-56 w-full bg-gradient-to-r from-accent-hover via-accent to-teal-300 relative overflow-hidden"
        >
          {/* Subtle Ambient Decorative Circles */}
          <div className="absolute top-1/2 left-1/4 w-72 h-72 bg-white/10 rounded-full blur-2xl pointer-events-none"></div>
          <div className="absolute -bottom-10 right-10 w-60 h-60 bg-white/15 rounded-full blur-2xl pointer-events-none"></div>
        </m.div>

        {/* Avatar Section & User Info */}
        <div className="px-6 sm:px-10 pb-6 relative border-b border-line">
          <div className="flex flex-col sm:flex-row items-center sm:items-end justify-between -mt-16 sm:-mt-20 gap-4 sm:gap-6">
            
            {/* Scaled Avatar */}
            <m.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.2, ease: "easeOut" }}
              className="relative group"
            >
              <div className="w-32 h-32 sm:w-36 sm:h-36 rounded-full border-4 border-surface shadow-xl bg-surface-muted overflow-hidden flex items-center justify-center relative">
                <img
                  src={currentAvatarSrc}
                  alt="Profile"
                  width={144}
                  height={144}
                  className="w-full h-full object-cover"
                />
                
                {/* Upload Overlay Loader */}
                {loading && (
                  <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm flex items-center justify-center">
                    <div className="w-7 h-7 border-3 border-surface border-t-transparent rounded-full animate-spin"></div>
                  </div>
                )}
              </div>

              {/* Quick Edit (Pencil) Badge */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={loading}
                title="Change Avatar"
                className="absolute bottom-1 right-1 sm:bottom-2 sm:right-2 p-2.5 bg-accent hover:bg-accent-hover text-accent-ink rounded-full shadow-lg border-2 border-surface transition-all active:scale-95 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <CameraIcon />
              </button>
            </m.div>

            {/* Hidden File Input */}
            <input
              type="file"
              ref={fileInputRef}
              accept="image/*"
              disabled={loading}
              className="hidden"
              onChange={handleFileChange}
            />

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-center sm:justify-end gap-3 w-full sm:w-auto pt-2 sm:pt-0">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={loading}
                className="min-h-[44px] px-4 py-2.5 bg-accent hover:bg-accent-hover text-accent-ink font-bold text-xs sm:text-sm rounded-xl transition-all shadow-md shadow-teal-500/20 active:scale-[0.98] flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <UploadIcon />
                Change Profile Picture
              </button>

              <button
                type="button"
                onClick={handleDeleteProfilePic}
                disabled={loading}
                className="min-h-[44px] px-4 py-2.5 bg-danger-soft hover:opacity-90 text-danger font-bold text-xs sm:text-sm rounded-xl transition-all border border-danger-line active:scale-[0.98] flex items-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                <TrashIcon />
                Remove Picture
              </button>
            </div>
          </div>

          {/* Username & Email Meta */}
          <div className="mt-4 text-center sm:text-left">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
              {user?.username || 'Habit Tracker Member'}
            </h1>
            <p className="text-xs sm:text-sm text-ink-subtle mt-1">
              {user?.email || 'user@habitflow.com'}
            </p>
          </div>
        </div>

        {/* Feedback Alert Banners */}
        <div className="px-6 sm:px-10 pt-4">
          <AnimatePresence>
            {err && (
              <m.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="p-3.5 rounded-xl bg-danger-soft border border-danger-line text-danger text-xs sm:text-sm font-medium text-center"
              >
                {err}
              </m.div>
            )}

            {communication && (
              <m.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="p-3.5 rounded-xl bg-accent-soft border border-accent-line text-accent-text text-xs sm:text-sm font-medium text-center"
              >
                {communication}
              </m.div>
            )}
          </AnimatePresence>
        </div>

        {/* Preferences / Time Zone Section Card */}
        <div className="px-6 sm:px-10 pt-6">
          <div className="bg-surface-muted/50 rounded-2xl p-6 sm:p-8 border border-line shadow-sm">
            <div className="mb-6">
              <h2 className="text-lg font-bold text-ink">Preferences</h2>
              <p className="text-xs text-ink-subtle">
                Set your time zone so daily streaks and check-ins align with your local day
              </p>
            </div>

            <form onSubmit={handleUpdateTimezone} className="space-y-4 max-w-xl">
              <div>
                <label htmlFor="timezone-select" className="block text-xs font-semibold text-ink-muted mb-1.5">
                  Time Zone
                </label>
                <select
                  id="timezone-select"
                  value={timezone}
                  onChange={(e) => setSelectedTimezone(e.target.value)}
                  className="w-full min-h-[44px] px-4 py-3 rounded-xl border border-line text-sm text-ink bg-surface focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent transition-all"
                >
                  {timezoneOptions.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={timezoneLoading}
                  className="min-h-[44px] px-6 py-3 bg-accent hover:bg-accent-hover text-accent-ink font-bold text-sm rounded-xl transition-all shadow-md shadow-teal-500/20 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {timezoneLoading ? 'Saving...' : 'Save Time Zone'}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Reminders Section Card */}
        <div className="px-6 sm:px-10 pt-6">
          <ReminderSettingsCard />
        </div>

        {/* Security / Password Section Card */}
        <div className="p-6 sm:p-10">
          <div className="bg-surface-muted/50 rounded-2xl p-6 sm:p-8 border border-line shadow-sm">
            
            {/* Card Title */}
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2.5 bg-accent-soft rounded-xl border border-accent-line">
                <ShieldLockIcon />
              </div>
              <div>
                <h2 className="text-lg font-bold text-ink">Security</h2>
                <p className="text-xs text-ink-subtle">
                  Update your password to keep your account safe
                </p>
              </div>
            </div>

            {/* Change Password Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setErr('');
                setCommunication('');

                if (formData.newPassword === formData.confirmNewPassword) {
                  handleChangePassword();
                } else {
                  setErr('New password and confirmation do not match');
                }
              }}
              className="space-y-4 max-w-xl"
            >
              <div>
                <label className="block text-xs font-semibold text-ink-muted mb-1.5">
                  Current Password
                </label>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={formData.oldPassword}
                  onChange={(e) =>
                    setFormData({ ...formData, oldPassword: e.target.value })
                  }
                  className="w-full min-h-[44px] px-4 py-3 rounded-xl border border-line text-sm text-ink placeholder:text-ink-subtle bg-surface focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-muted mb-1.5">
                  New Password
                </label>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={formData.newPassword}
                  onChange={(e) =>
                    setFormData({ ...formData, newPassword: e.target.value })
                  }
                  className="w-full min-h-[44px] px-4 py-3 rounded-xl border border-line text-sm text-ink placeholder:text-ink-subtle bg-surface focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-muted mb-1.5">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={formData.confirmNewPassword}
                  onChange={(e) =>
                    setFormData({ ...formData, confirmNewPassword: e.target.value })
                  }
                  className="w-full min-h-[44px] px-4 py-3 rounded-xl border border-line text-sm text-ink placeholder:text-ink-subtle bg-surface focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent transition-all"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={passwordLoading}
                  className="min-h-[44px] px-6 py-3 bg-accent hover:bg-accent-hover text-accent-ink font-bold text-sm rounded-xl transition-all shadow-md shadow-teal-500/20 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {passwordLoading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Calendar Feed Section Card */}
        <div className="px-6 sm:px-10 pb-6">
          <CalendarFeedCard />
        </div>

        {/* Data Export Section Card */}
        <div className="px-6 sm:px-10 pb-6">
          <div className="bg-surface-muted/50 rounded-2xl p-6 sm:p-8 border border-line shadow-sm">
            <div className="mb-4">
              <h2 className="text-lg font-bold text-ink">Your Data</h2>
              <p className="text-xs text-ink-subtle">
                Download a copy of your habits and completion history in JSON or CSV format
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => handleExport('json')}
                disabled={Boolean(exportLoading)}
                className="min-h-[44px] px-5 py-2.5 bg-surface hover:bg-surface-muted text-ink font-bold text-sm rounded-xl border border-line transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {exportLoading === 'json' ? 'Exporting JSON...' : 'Export JSON'}
              </button>
              <button
                type="button"
                onClick={() => handleExport('csv')}
                disabled={Boolean(exportLoading)}
                className="min-h-[44px] px-5 py-2.5 bg-surface hover:bg-surface-muted text-ink font-bold text-sm rounded-xl border border-line transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {exportLoading === 'csv' ? 'Exporting CSV...' : 'Export CSV'}
              </button>
            </div>
          </div>
        </div>

        {/* Danger Zone / Delete Account Section Card */}
        <div className="px-6 sm:px-10 pb-10">
          <div className="bg-danger-soft rounded-2xl p-6 sm:p-8 border border-danger-line shadow-sm">
            <div className="mb-4">
              <h2 className="text-lg font-bold text-danger">Danger Zone</h2>
              <p className="text-xs text-danger">
                Permanently delete your account, all habits, completion logs, and profile picture. This cannot be undone.
              </p>
            </div>

            <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
              <DialogTrigger asChild>
                <button
                  type="button"
                  className="min-h-[44px] px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm rounded-xl transition-all shadow-sm cursor-pointer"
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
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm cursor-pointer disabled:opacity-50"
                  >
                    {deleteLoading ? 'Deleting...' : 'Yes, delete my account'}
                  </button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>

      </div>
    </m.div>
  );
};

export default Profile;