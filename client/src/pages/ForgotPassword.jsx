import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { apiClient } from "../lib/apiClient";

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
      initial={shouldReduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
      className="min-h-screen w-full bg-canvas flex items-center justify-center p-4 font-sans text-ink"
    >
      <div className="w-full max-w-md bg-surface rounded-3xl shadow-2xl shadow-teal-900/10 border border-line p-8 sm:p-10">
        <div className="text-center mb-6">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight mb-2">
            Forgot password
          </h1>
          <p className="text-xs sm:text-sm text-ink-subtle">
            Enter your email and we will send you a link to reset your password.
          </p>
        </div>

        {err && (
          <div
            id={errId}
            role="alert"
            className="mb-4 p-3 rounded-xl bg-danger-soft border border-danger-line text-danger text-xs sm:text-sm font-medium text-center"
          >
            {err}
          </div>
        )}

        {successMessage ? (
          <div
            role="status"
            className="p-4 rounded-2xl bg-accent-soft border border-accent-line text-accent-text text-sm text-center space-y-4"
          >
            <p className="font-medium">{successMessage}</p>
            <Link
              to="/login"
              className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 bg-accent hover:bg-accent-hover text-accent-ink font-bold text-sm rounded-xl transition-all"
            >
              Back to Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor={emailId}
                className="block text-xs font-semibold text-ink-muted mb-1.5"
              >
                Email Address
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
                className="w-full min-h-[44px] px-4 py-3 rounded-xl border border-line text-sm text-ink placeholder:text-ink-subtle bg-surface-muted/60 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent transition-all"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[44px] py-3 px-4 bg-accent hover:bg-accent-hover text-accent-ink font-bold text-sm rounded-xl transition-all shadow-md shadow-teal-500/20 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {loading ? "Sending..." : "Send Reset Link"}
            </button>
          </form>
        )}

        <p className="text-center text-xs text-ink-subtle mt-6">
          Remembered your password?{" "}
          <Link
            to="/login"
            className="font-semibold text-accent-text hover:underline transition-colors"
          >
            Sign in
          </Link>
        </p>
      </div>
    </motion.div>
  );
};

export default ForgotPassword;
