import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { Loader2 } from "lucide-react";
import { apiClient } from "../lib/apiClient";
import { HF_EASE } from "../components/ui/MotionPrimitives";

const ForgotPassword = () => {
  const shouldReduceMotion = useReducedMotion();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const emailId = useId();
  const errId = useId();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr("");
    setSuccessMessage("");

    const trimmed = email.trim();
    if (!trimmed) {
      setErr("Please enter your email address");
      return;
    }

    try {
      setLoading(true);
      const res = await apiClient.post("/api/v1/auth/forgot-password", {
        email: trimmed,
      });
      setSuccessMessage(
        res?.message ||
          "If an account with that email exists, a password reset link has been sent."
      );
    } catch (error) {
      if (error?.code === "NETWORK_ERROR") {
        setErr("Unable to connect. Please check your internet connection.");
      } else {
        setErr(error?.message || "Unable to process your request");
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
            Forgot password
          </h1>
          <p className="text-sm text-ink-muted">
            Enter your email and we will send you a link to reset your password.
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

        {successMessage ? (
          <div
            role="status"
            className="p-4 rounded-xl bg-accent-soft border border-accent-line text-accent-text text-sm space-y-4"
          >
            <p className="font-medium">{successMessage}</p>
            <Link
              to="/login"
              className="hf-control inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 bg-accent hover:bg-accent-hover text-accent-ink font-medium text-sm rounded-lg"
            >
              Back to sign in
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor={emailId}
                className="block text-xs font-medium text-ink-muted mb-1.5"
              >
                Email address
              </label>
              <input
                id={emailId}
                type="email"
                placeholder="name@example.com"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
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
              <span>{loading ? "Sending…" : "Send reset link"}</span>
            </button>
          </form>
        )}

        <p className="text-center text-xs text-ink-muted mt-6">
          Remembered your password?{" "}
          <Link to="/login" className="font-medium text-accent-text hover:underline">
            Sign in
          </Link>
        </p>
      </main>
    </motion.div>
  );
};

export default ForgotPassword;
