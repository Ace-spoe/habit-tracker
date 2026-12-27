import { useId, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { Loader2 } from "lucide-react";
import { apiClient } from "../lib/apiClient";
import { HF_EASE } from "../components/ui/MotionPrimitives";

const ResetPassword = () => {
  const shouldReduceMotion = useReducedMotion();
  const [searchParams] = useSearchParams();
  const token = (searchParams.get("token") || "").trim();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const passwordId = useId();
  const confirmId = useId();
  const errId = useId();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr("");
    setSuccessMessage("");

    if (!token) {
      setErr("Reset token is missing. Please request a new reset link.");
      return;
    }

    if (password.length < 8) {
      setErr("Password must be at least 8 characters");
      return;
    }

    if (password !== confirmPassword) {
      setErr("Passwords do not match");
      return;
    }

    try {
      setLoading(true);
      const res = await apiClient.post("/api/v1/auth/reset-password", {
        token,
        password,
      });
      setSuccessMessage(res?.message || "Password has been reset successfully");
      setPassword("");
      setConfirmPassword("");
    } catch (error) {
      if (error?.code === "NETWORK_ERROR") {
        setErr("Unable to connect. Please check your internet connection.");
      } else {
        setErr(error?.message || "Reset link is invalid or has expired");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.25, ease: HF_EASE }}
      className="min-h-[calc(100dvh-4rem)] w-full bg-canvas flex items-center justify-center p-4 font-sans text-ink"
    >
      <main className="w-full max-w-md bg-surface border border-line rounded-2xl p-6 sm:p-8">
        <div className="mb-6">
          <h1 className="text-2xl font-semibold text-ink tracking-tight mb-2">
            Reset password
          </h1>
          <p className="text-sm text-ink-muted">
            Choose a new password for your HabitFlow account.
          </p>
        </div>

        {err && (
          <div
            id={errId}
            role="alert"
            className="mb-4 p-3 rounded-lg bg-danger-soft border border-danger-line text-danger text-xs sm:text-sm font-medium"
          >
            {err}
          </div>
        )}

        {!token ? (
          <div className="p-4 rounded-xl bg-danger-soft border border-danger-line text-danger text-sm space-y-4">
            <p className="font-medium">
              Reset token is missing or invalid. Please request a new password reset link.
            </p>
            <Link
              to="/forgot-password"
              className="hf-control inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 bg-accent hover:bg-accent-hover text-accent-ink font-medium text-sm rounded-lg"
            >
              Request new link
            </Link>
          </div>
        ) : successMessage ? (
          <div
            role="status"
            className="p-4 rounded-xl bg-accent-soft border border-accent-line text-accent-text text-sm space-y-4"
          >
            <p className="font-medium">{successMessage}</p>
            <Link
              to="/login"
              className="hf-control inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 bg-accent hover:bg-accent-hover text-accent-ink font-medium text-sm rounded-lg"
            >
              Sign in
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor={passwordId}
                className="block text-xs font-medium text-ink-muted mb-1.5"
              >
                New password
              </label>
              <input
                id={passwordId}
                type="password"
                placeholder="••••••••"
                required
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={err ? "true" : "false"}
                aria-describedby={err ? errId : undefined}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-line text-sm text-ink placeholder:text-ink-subtle bg-surface-elevated focus:bg-surface focus:outline-none focus:ring-2 focus:ring-focus-ring transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor={confirmId}
                className="block text-xs font-medium text-ink-muted mb-1.5"
              >
                Confirm new password
              </label>
              <input
                id={confirmId}
                type="password"
                placeholder="••••••••"
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                aria-invalid={err ? "true" : "false"}
                aria-describedby={err ? errId : undefined}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-line text-sm text-ink placeholder:text-ink-subtle bg-surface-elevated focus:bg-surface focus:outline-none focus:ring-2 focus:ring-focus-ring transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="hf-control w-full min-h-[44px] py-2.5 px-4 bg-accent hover:bg-accent-hover text-accent-ink font-medium text-sm rounded-lg disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer inline-flex items-center justify-center gap-2"
            >
              {loading && (
                <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" strokeWidth={1.5} aria-hidden="true" />
              )}
              <span>{loading ? "Resetting…" : "Reset password"}</span>
            </button>
          </form>
        )}
      </main>
    </motion.div>
  );
};

export default ResetPassword;
