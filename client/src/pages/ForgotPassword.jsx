import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { apiClient } from "../lib/apiClient";

const ForgotPassword = () => {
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
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
      className="min-h-screen w-full bg-[#f0fdfa] flex items-center justify-center p-4 font-sans text-slate-800"
    >
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl shadow-teal-900/10 border border-teal-100/50 p-8 sm:p-10">
        <div className="text-center mb-6">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mb-2">
            Forgot password
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Enter your email and we will send you a link to reset your password.
          </p>
        </div>

        {err && (
          <div
            id={errId}
            role="alert"
            className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-medium text-center"
          >
            {err}
          </div>
        )}

        {successMessage ? (
          <div
            role="status"
            className="p-4 rounded-2xl bg-teal-50 border border-teal-200 text-teal-900 text-sm text-center space-y-4"
          >
            <p className="font-medium">{successMessage}</p>
            <Link
              to="/login"
              className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 bg-teal-400 hover:bg-teal-500 text-slate-950 font-bold text-sm rounded-xl transition-all"
            >
              Back to Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor={emailId}
                className="block text-xs font-semibold text-slate-700 mb-1.5"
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
                className="w-full min-h-[44px] px-4 py-3 rounded-xl border border-slate-200 text-sm bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-400 focus:border-transparent transition-all"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[44px] py-3 px-4 bg-teal-400 hover:bg-teal-500 text-slate-950 font-bold text-sm rounded-xl transition-all shadow-md shadow-teal-400/20 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {loading ? "Sending..." : "Send Reset Link"}
            </button>
          </form>
        )}

        <p className="text-center text-xs text-slate-500 mt-6">
          Remembered your password?{" "}
          <Link
            to="/login"
            className="font-semibold text-teal-700 hover:text-teal-800 transition-colors"
          >
            Sign in
          </Link>
        </p>
      </div>
    </motion.div>
  );
};

export default ForgotPassword;
