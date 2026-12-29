import { useId, useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useNavigate, Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { Loader2 } from "lucide-react";
import { apiClient } from "../lib/apiClient";
import { HF_EASE } from "../components/ui/MotionPrimitives";
import SpotlightCard from "../components/ui/SpotlightCard";
import SpecularButton from "../components/ui/SpecularButton";
import { useTheme } from "../context/ThemeContext";

const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function buildLiveMonthPreview() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const todayDay = now.getDate();

  const monthLabel = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(now);

  const firstDayJs = new Date(year, month, 1).getDay();
  const leadingBlanks = (firstDayJs + 6) % 7; // Monday = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevMonthDays = new Date(year, month, 0).getDate();

  const cells = [];
  for (let i = leadingBlanks - 1; i >= 0; i -= 1) {
    cells.push({ day: prevMonthDays - i, currentMonth: false, isToday: false, marker: null });
  }
  for (let d = 1; d <= daysInMonth; d += 1) {
    let marker = null;
    if (d < todayDay) {
      if (d % 5 === 0) marker = "skip";
      else if (d % 7 !== 0) marker = "done";
    }
    cells.push({ day: d, currentMonth: true, isToday: d === todayDay, marker });
  }
  while (cells.length % 7 !== 0) {
    cells.push({
      day: cells.length - (leadingBlanks + daysInMonth) + 1,
      currentMonth: false,
      isToday: false,
      marker: null,
    });
  }

  return { monthLabel, cells };
}

const Login = () => {
  const shouldReduceMotion = useReducedMotion();
  const { resolvedTheme } = useTheme();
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

  const { monthLabel, cells } = useMemo(() => buildLiveMonthPreview(), []);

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
      initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.25, ease: HF_EASE }}
      className="min-h-[calc(100dvh-4rem)] w-full bg-canvas flex items-center justify-center p-0 md:p-6 font-sans text-ink"
    >
      <main className="w-full max-w-5xl min-h-[calc(100dvh-4rem)] md:min-h-[620px] bg-surface md:border md:border-line md:rounded-2xl overflow-hidden flex flex-col md:flex-row">
        {/* Left Form Panel */}
        <div className="w-full md:w-1/2 p-6 sm:p-10 flex flex-col justify-between">
          <div className="my-auto py-6 max-w-sm w-full mx-auto">
            <div className="mb-8">
              <h1 className="text-2xl sm:text-3xl font-semibold text-ink tracking-tight mb-2">
                Sign in
              </h1>
              <p className="text-sm text-ink-muted">
                Enter your email and password to open your daily ledger
              </p>
            </div>

            {err && (
              <motion.div
                key={errorVersion}
                initial={shouldReduceMotion ? false : { opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                role="alert"
                className="mb-4 p-3 rounded-lg bg-danger-soft border border-danger-line text-danger text-xs font-medium"
              >
                {err}
              </motion.div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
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
                  autoComplete="email"
                  placeholder="name@example.com"
                  required
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({ ...formData, email: e.target.value })
                  }
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-line text-sm text-ink placeholder:text-ink-subtle bg-surface-elevated focus:bg-surface focus:outline-none focus:ring-2 focus:ring-focus-ring transition-colors"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor={passwordId}
                    className="block text-xs font-medium text-ink-muted"
                  >
                    Password
                  </label>
                  <Link
                    to="/forgot-password"
                    className="min-h-[24px] inline-flex items-center text-xs font-medium text-accent-text hover:underline"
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
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-line text-sm text-ink placeholder:text-ink-subtle bg-surface-elevated focus:bg-surface focus:outline-none focus:ring-2 focus:ring-focus-ring transition-colors"
                />
              </div>

              <SpecularButton
                type="submit"
                subtle
                disabled={isSubmitting}
                className="hf-control w-full min-h-[44px] py-2.5 px-4 bg-accent disabled:opacity-65 disabled:cursor-not-allowed text-accent-ink font-medium text-sm rounded-lg mt-2 cursor-pointer inline-flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
              >
                {isSubmitting && (
                  <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" strokeWidth={1.5} aria-hidden="true" />
                )}
                <span>{isSubmitting ? "Signing in…" : "Sign in"}</span>
              </SpecularButton>
            </form>

            <p className="text-center text-xs text-ink-muted mt-6">
              Don&apos;t have an account?{" "}
              <Link
                to="/register"
                className="font-medium text-accent-text hover:underline"
              >
                Sign up
              </Link>
            </p>
          </div>

          <div className="text-xs text-ink-muted flex flex-col sm:flex-row justify-between items-center gap-2 pt-4 border-t border-line">
            <p className="tabular-nums">© 2026 HabitFlow</p>
            <div className="flex gap-4">
              <Link to="/privacy" className="min-h-[24px] inline-flex items-center hover:text-ink">
                Privacy
              </Link>
              <Link to="/terms" className="min-h-[24px] inline-flex items-center hover:text-ink">
                Terms
              </Link>
            </div>
          </div>
        </div>

        {/* Right Live Calendar Preview Panel */}
        <div className="hidden md:flex md:w-1/2 bg-surface-elevated p-8 lg:p-10 flex-col items-center justify-center border-l border-line">
          <SpotlightCard
            theme={resolvedTheme}
            spotlightColor="var(--hf-accent)"
            intensity={0.12}
            borderGlow={0.48}
            proximity={72}
            flare={false}
            className="w-full max-w-sm rounded-2xl p-6 space-y-5"
          >
            <div className="flex justify-between items-baseline gap-2">
              <h2 className="font-semibold text-ink text-lg tracking-tight tabular-nums">
                {monthLabel}
              </h2>
              <span className="text-xs text-ink-muted">Sample preview</span>
            </div>

            <div className="grid grid-cols-7 text-center">
              {WEEKDAY_LABELS.map((day) => (
                <span key={day} className="text-xs font-medium text-ink-subtle">
                  {day}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-y-2 justify-items-center text-center" aria-hidden="true">
              {cells.map((item, idx) => (
                <div
                  key={idx}
                  className="flex flex-col items-center justify-center w-9 h-9 relative"
                >
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs tabular-nums ${
                      item.isToday
                        ? "bg-accent text-accent-ink font-semibold"
                        : item.currentMonth
                          ? "text-ink font-medium"
                          : "text-ink-subtle"
                    }`}
                  >
                    {item.day}
                  </div>
                  {item.marker === "done" && (
                    <span
                      aria-hidden="true"
                      className="w-1 h-1 rounded-full bg-accent absolute bottom-0"
                    />
                  )}
                  {item.marker === "skip" && (
                    <span
                      aria-hidden="true"
                      className="text-xs leading-none text-ink-muted absolute -bottom-0.5"
                    >
                      »
                    </span>
                  )}
                </div>
              ))}
            </div>
          </SpotlightCard>

          <div className="text-center mt-6 max-w-xs space-y-1.5">
            <p className="text-sm font-medium text-ink">
              Steady beats perfect
            </p>
            <p className="text-xs text-ink-muted leading-relaxed">
              Neutral skip days and 2-minute minimums keep your routine going without guilt.
            </p>
          </div>
        </div>
      </main>
    </motion.div>
  );
};

export default Login;
