import { useId, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useNavigate, Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { apiClient } from "../lib/apiClient";

const Login = () => {
  const shouldReduceMotion = useReducedMotion();
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const [err, setErr] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorVersion, setErrorVersion] = useState(0);
  const emailId = useId();
  const passwordId = useId();

  const { login } = useAuth();
  const navigate = useNavigate();

  // Calendar Grid Data Structure (7 columns x 5 rows)
  const calendarDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  // August 2026 dates (August 1st is Saturday -> 5 padding cells from previous month)
  const calendarDates = [
    { day: 27, currentMonth: false },
    { day: 28, currentMonth: false },
    { day: 29, currentMonth: false },
    { day: 30, currentMonth: false },
    { day: 31, currentMonth: false },
    { day: 1, currentMonth: true },
    { day: 2, currentMonth: true },
    { day: 3, currentMonth: true, hasDot: true },
    { day: 4, currentMonth: true },
    { day: 5, currentMonth: true, hasDot: true },
    { day: 6, currentMonth: true },
    { day: 7, currentMonth: true },
    { day: 8, currentMonth: true },
    { day: 9, currentMonth: true },
    { day: 10, currentMonth: true },
    { day: 11, currentMonth: true, isToday: true },
    { day: 12, currentMonth: true, hasDot: true },
    { day: 13, currentMonth: true },
    { day: 14, currentMonth: true },
    { day: 15, currentMonth: true },
    { day: 16, currentMonth: true },
    { day: 17, currentMonth: true, hasDot: true },
    { day: 18, currentMonth: true },
    { day: 19, currentMonth: true },
    { day: 20, currentMonth: true },
    { day: 21, currentMonth: true, hasDot: true },
    { day: 22, currentMonth: true },
    { day: 23, currentMonth: true },
    { day: 24, currentMonth: true },
    { day: 25, currentMonth: true },
    { day: 26, currentMonth: true, hasDot: true },
    { day: 27, currentMonth: true },
    { day: 28, currentMonth: true },
    { day: 29, currentMonth: true },
    { day: 30, currentMonth: true },
  ];

  // Stagger Animations for Dates
  const gridContainerVariants = {
    hidden: shouldReduceMotion ? { opacity: 1 } : { opacity: 0 },
    visible: {
      opacity: 1,
      transition: shouldReduceMotion
        ? { duration: 0 }
        : {
            staggerChildren: 0.03,
            delayChildren: 0.2,
          },
    },
  };

  const dayItemVariants = {
    hidden: shouldReduceMotion ? { opacity: 1, scale: 1, y: 0 } : { opacity: 0, scale: 0.8, y: 5 },
    visible: { opacity: 1, scale: 1, y: 0 },
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    setErr("");
    setIsSubmitting(true);

    try {
      const response = await apiClient.post("/api/v1/auth/login", formData);

      let meData;
      try {
        meData = await apiClient.get("/api/v1/auth/me");
      } catch (meErr) {
        if (meErr?.status === 401) {
          setErrorVersion((v) => v + 1);
          setErr("Your browser is blocking cookies for this site.");
          return;
        }
        throw meErr;
      }

      login(meData.userData || response.userData);
      navigate("/dashboard");
    } catch (error) {
      setErrorVersion((v) => v + 1);
      if (error?.code === "NETWORK_ERROR") {
        setErr("Unable to connect. Please check your internet connection.");
      } else {
        setErr(error?.message || "Something went wrong. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
      className="relative min-h-screen w-full bg-canvas flex items-center justify-center p-0 md:p-6 font-sans text-ink overflow-x-hidden"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-32 left-1/4 w-[520px] h-[340px] rounded-full blur-[120px] z-0"
        style={{ background: "var(--hf-glow)" }}
      />

      <main className="relative z-10 w-full max-w-6xl min-h-screen md:min-h-[700px] hf-glass-card md:rounded-3xl overflow-hidden flex flex-col md:flex-row">
        {/* Left Form Panel */}
        <div className="w-full md:w-1/2 p-8 sm:p-12 flex flex-col justify-between">
          <div className="my-auto py-8 max-w-sm w-full mx-auto">
            {/* Form Header */}
            <div className="text-center mb-8">
              <h1 className="text-3xl font-semibold text-ink tracking-tight mb-2">
                Welcome back
              </h1>
              <p className="text-xs text-ink-muted">
                Enter your credentials to access your habit dashboard
              </p>
            </div>

            {/* Error Display */}
            {err && (
              <motion.div
                key={errorVersion}
                initial={shouldReduceMotion ? false : { opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                role="alert"
                className="mb-4 p-3 rounded-xl bg-danger-soft border border-danger-line text-danger text-xs font-medium text-center"
              >
                {err}
              </motion.div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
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
                  autoComplete="email"
                  placeholder="name@example.com"
                  required
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({ ...formData, email: e.target.value })
                  }
                  className="w-full min-h-[44px] px-4 py-3 rounded-xl border border-line text-sm text-ink placeholder:text-ink-muted hf-nested-card focus:outline-none focus:ring-2 focus:ring-focus-ring focus:border-transparent transition-all"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor={passwordId}
                    className="block text-xs font-semibold text-ink-muted"
                  >
                    Password
                  </label>
                  <Link
                    to="/forgot-password"
                    className="min-h-[24px] inline-flex items-center text-xs font-semibold text-accent-text hover:underline transition-colors"
                  >
                    Forgot password?
                  </Link>
                </div>
                <input
                  id={passwordId}
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  required
                  value={formData.password}
                  onChange={(e) =>
                    setFormData({ ...formData, password: e.target.value })
                  }
                  className="w-full min-h-[44px] px-4 py-3 rounded-xl border border-line text-sm text-ink placeholder:text-ink-muted hf-nested-card focus:outline-none focus:ring-2 focus:ring-focus-ring focus:border-transparent transition-all"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="hf-btn-lively w-full min-h-[44px] py-3.5 px-4 bg-accent hover:bg-accent-hover disabled:opacity-65 disabled:cursor-not-allowed text-accent-ink font-semibold text-sm rounded-xl transition-all shadow-sm mt-2 cursor-pointer inline-flex items-center justify-center gap-2"
              >
                {isSubmitting && (
                  <span
                    aria-hidden="true"
                    className="w-4 h-4 rounded-full border-2 border-accent-ink/30 border-t-accent-ink animate-spin"
                  />
                )}
                <span>{isSubmitting ? "Signing in..." : "Sign In"}</span>
              </button>
            </form>

            <p className="text-center text-xs text-ink-muted mt-6">
              Don&apos;t have an account?{" "}
              <Link
                to="/register"
                className="font-semibold text-accent-text hover:underline transition-colors"
              >
                Sign up
              </Link>
            </p>
          </div>

          {/* Footer */}
          <div className="text-center md:text-left text-[11px] text-ink-muted flex flex-col sm:flex-row justify-between items-center gap-2 pt-4">
            <p>© {new Date().getFullYear()} HabitFlow Technologies Inc.</p>
            <div className="flex justify-center gap-4">
              <Link
                to="/privacy"
                className="min-h-[24px] inline-flex items-center hover:text-ink transition-colors"
              >
                Privacy
              </Link>
              <Link
                to="/terms"
                className="min-h-[24px] inline-flex items-center hover:text-ink transition-colors"
              >
                Terms
              </Link>
            </div>
          </div>
        </div>

        {/* Right Calendar Panel (Only visible on md+ / Desktop) */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          className="hidden md:flex md:w-1/2 hf-nested-card p-8 sm:p-12 flex-col items-center justify-center relative overflow-hidden border-l border-border-subtle"
        >
          {/* Ambient Glow Orbs */}
          <div
            aria-hidden="true"
            className="absolute top-1/4 left-1/4 w-64 h-64 rounded-full blur-3xl pointer-events-none"
            style={{ background: "var(--hf-glow)" }}
          />
          <div
            aria-hidden="true"
            className="absolute bottom-1/4 right-1/4 w-64 h-64 rounded-full blur-3xl pointer-events-none"
            style={{ background: "var(--hf-glow)" }}
          />

          {/* Glassmorphism Calendar Card */}
          <motion.div
            initial={shouldReduceMotion ? false : { scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="relative w-full max-w-md hf-glass-strong rounded-3xl p-6 sm:p-8"
          >
            {/* Header: Month & Year */}
            <div className="flex justify-between items-center mb-6">
              <div>
                <h2 className="font-semibold text-ink text-xl sm:text-2xl tracking-tight">
                  August 2026
                </h2>
                <p className="text-xs text-ink-muted font-medium mt-0.5">
                  Consistency Overview
                </p>
              </div>

              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-accent-soft border border-accent-line text-xs font-semibold text-accent-text">
                <span className="w-2 h-2 rounded-full bg-accent animate-pulse" aria-hidden="true" />
                Active Track
              </div>
            </div>

            {/* Days Header Row */}
            <div className="grid grid-cols-7 text-center mb-3">
              {calendarDays.map((day, idx) => (
                <span
                  key={idx}
                  className="text-[11px] font-semibold text-ink-muted uppercase tracking-wider"
                >
                  {day}
                </span>
              ))}
            </div>

            {/* Dates Grid with Staggered Fade-in */}
            <motion.div
              variants={gridContainerVariants}
              initial="hidden"
              animate="visible"
              className="grid grid-cols-7 gap-y-2 justify-items-center text-center"
            >
              {calendarDates.map((item, idx) => (
                <motion.div
                  key={idx}
                  variants={dayItemVariants}
                  className="flex flex-col items-center justify-center relative w-9 h-10"
                >
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold transition-all ${
                      item.isToday
                        ? "bg-accent text-accent-ink font-semibold shadow-sm"
                        : item.currentMonth
                        ? "text-ink font-medium"
                        : "text-ink-muted"
                    }`}
                  >
                    {item.day}
                  </div>

                  {item.hasDot && (
                    <span
                      aria-hidden="true"
                      className="w-1.5 h-1.5 rounded-full bg-accent absolute bottom-0 shadow-xs"
                    />
                  )}
                </motion.div>
              ))}
            </motion.div>
          </motion.div>

          {/* Right Panel Tagline */}
          <div className="text-center mt-8 z-10">
            <span className="inline-block px-3 py-1 rounded-full text-[11px] font-semibold text-accent-text bg-accent-soft border border-accent-line mb-3">
              measure what matters
            </span>
            <h2 className="text-2xl sm:text-3xl font-semibold text-ink tracking-tight">
              Build Better Habits, Daily
            </h2>
            <p className="text-xs text-ink-muted mt-2 max-w-xs mx-auto leading-relaxed">
              Track your progress, visualize your growth, and stay consistent with HabitFlow.
            </p>
          </div>
        </motion.div>
      </main>
    </motion.div>
  );
};

export default Login;
