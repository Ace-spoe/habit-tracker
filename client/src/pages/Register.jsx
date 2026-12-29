import { useId, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { Check, Loader2 } from "lucide-react";
import { apiClient } from "../lib/apiClient";
import { HF_EASE } from "../components/ui/MotionPrimitives";
import SpotlightCard from "../components/ui/SpotlightCard";
import SpecularButton from "../components/ui/SpecularButton";
import { useTheme } from "../context/ThemeContext";

const SAMPLE_ITEMS = [
  { name: "Drink water", min: "1 glass", status: "done" },
  { name: "Walk outside", min: "2 minutes", status: "skip" },
  { name: "Read tonight", min: "1 page", status: "todo" },
];

const Register = () => {
  const shouldReduceMotion = useReducedMotion();
  const { resolvedTheme } = useTheme();
  const [formData, setFormData] = useState({
    username: "",
    email: "",
    password: "",
  });
  const [err, setErr] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();

  const usernameId = useId();
  const emailId = useId();
  const passwordId = useId();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    setErr(null);
    setIsSubmitting(true);

    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      await apiClient.post("/api/v1/auth/register", { ...formData, timezone });
      navigate("/login");
    } catch (error) {
      setErr(error?.message || "Registration failed");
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
        {/* Left Calm Product Preview Panel */}
        <div className="hidden md:flex md:w-1/2 bg-surface-elevated p-8 lg:p-10 flex-col items-center justify-center border-r border-line">
          <SpotlightCard
            theme={resolvedTheme}
            spotlightColor="var(--hf-accent)"
            intensity={0.12}
            borderGlow={0.48}
            proximity={72}
            flare={false}
            className="w-full max-w-sm rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <h2 className="text-sm font-semibold text-ink">First day ledger</h2>
              <span className="text-xs text-ink-muted">Sample preview</span>
            </div>

            <div className="space-y-2.5">
              {SAMPLE_ITEMS.map((item) => (
                <div
                  key={item.name}
                  className="p-3 rounded-xl bg-surface-elevated border border-border-subtle flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink truncate">{item.name}</p>
                    <p className="text-xs text-ink-muted">Min: {item.min}</p>
                  </div>
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs shrink-0 ${
                      item.status === "done"
                        ? "bg-accent text-accent-ink"
                        : item.status === "skip"
                          ? "bg-surface text-ink-muted border border-line"
                          : "bg-surface border border-line-strong text-ink-subtle"
                    }`}
                    aria-hidden="true"
                  >
                    {item.status === "done" ? (
                      <Check className="w-3.5 h-3.5" strokeWidth={2} />
                    ) : item.status === "skip" ? (
                      "»"
                    ) : (
                      "—"
                    )}
                  </span>
                </div>
              ))}
            </div>
          </SpotlightCard>

          <div className="text-center mt-6 max-w-xs space-y-1.5">
            <p className="text-sm font-medium text-ink">
              Start small, stay local
            </p>
            <p className="text-xs text-ink-muted leading-relaxed">
              Your time zone is detected automatically so every check-in matches your local day.
            </p>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="w-full md:w-1/2 p-6 sm:p-10 flex flex-col justify-between">
          <div className="my-auto py-6 max-w-sm w-full mx-auto">
            <div className="mb-8">
              <h1 className="text-2xl sm:text-3xl font-semibold text-ink tracking-tight mb-2">
                Create an account
              </h1>
              <p className="text-sm text-ink-muted">
                Set up your personal habit ledger in a minute
              </p>
            </div>

            {err && (
              <motion.div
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
                  htmlFor={usernameId}
                  className="block text-xs font-medium text-ink-muted mb-1.5"
                >
                  Username
                </label>
                <input
                  id={usernameId}
                  type="text"
                  autoComplete="username"
                  placeholder="johndoe"
                  required
                  value={formData.username}
                  onChange={(e) =>
                    setFormData({ ...formData, username: e.target.value })
                  }
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-line text-sm text-ink placeholder:text-ink-subtle bg-surface-elevated focus:bg-surface focus:outline-none focus:ring-2 focus:ring-focus-ring transition-colors"
                />
              </div>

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
                <label
                  htmlFor={passwordId}
                  className="block text-xs font-medium text-ink-muted mb-1.5"
                >
                  Password
                </label>
                <input
                  id={passwordId}
                  type="password"
                  autoComplete="new-password"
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
                <span>{isSubmitting ? "Creating account…" : "Register"}</span>
              </SpecularButton>
            </form>

            <p className="text-center text-xs text-ink-muted mt-6">
              Already have an account?{" "}
              <Link
                to="/login"
                className="font-medium text-accent-text hover:underline"
              >
                Sign in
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
      </main>
    </motion.div>
  );
};

export default Register;
