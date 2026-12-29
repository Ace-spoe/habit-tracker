import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Check } from "lucide-react";
import { HF_EASE } from "../components/ui/MotionPrimitives";
import SpotlightCard from "../components/ui/SpotlightCard";
import TiltedCard from "../components/ui/TiltedCard";
import SpecularButton from "../components/ui/SpecularButton";
import { useTheme } from "../context/ThemeContext";

const PREVIEW_DAYS = ["M", "T", "W", "T", "F", "S", "S"];

const PREVIEW_HABITS = [
  {
    name: "Morning walk",
    min: "Min: 2-minute walk outside",
    streak: "14 days",
    doneToday: true,
    days: ["done", "done", "skip", "done", "done", "done", "done"],
  },
  {
    name: "Read before bed",
    min: "Min: 1 page",
    streak: "9 days",
    doneToday: true,
    days: ["done", "done", "done", "skip", "done", "done", "done"],
  },
  {
    name: "Drink water",
    min: "Min: 1 glass",
    streak: "6 days",
    doneToday: false,
    days: ["done", "skip", "done", "done", "done", "done", "todo"],
  },
];

const FEATURES = [
  {
    index: "01",
    title: "Neutral skip days",
    body: "Rest or travel without resetting your progress. Skips stay neutral so one busy day never turns into a broken streak.",
  },
  {
    index: "02",
    title: "2-minute minimums",
    body: "Pair every habit with a tiny fallback version. On low-energy days, showing up for two minutes still counts.",
  },
  {
    index: "03",
    title: "Local time-zone streaks",
    body: "Your day ends when your local clock hits midnight, never the server's. Offline check-ins sync cleanly when you reconnect.",
  },
];

const Home = () => {
  const shouldReduceMotion = useReducedMotion();
  const { resolvedTheme } = useTheme();

  const enter = (delay = 0) => ({
    initial: shouldReduceMotion ? false : { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    transition: shouldReduceMotion
      ? { duration: 0 }
      : { duration: 0.35, delay, ease: HF_EASE },
  });

  return (
    <div className="min-h-[calc(100dvh-4rem)] w-full bg-canvas flex flex-col justify-between font-sans text-ink">
      {/* Hero Section */}
      <main className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-16 lg:py-20 grid grid-cols-1 lg:grid-cols-12 items-center gap-10 lg:gap-12">
        {/* Left: Calm Headline & Actions */}
        <motion.div {...enter(0)} className="lg:col-span-5 space-y-6 text-left">
          <h1 className="text-3xl sm:text-5xl font-semibold text-ink tracking-tight leading-[1.12]">
            A forgiving daily ledger for habits that stick
          </h1>

          <p className="text-sm sm:text-base text-ink-muted max-w-md leading-relaxed">
            Keep momentum with neutral skip days, 2-minute minimums, and streaks calculated in your own time zone.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <SpecularButton
              as={Link}
              to="/register"
              className="hf-control min-h-[44px] px-5 py-2.5 bg-accent text-accent-ink font-medium text-sm rounded-lg inline-flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
            >
              <span>Create account</span>
              <ArrowRight
                className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </SpecularButton>

            <SpecularButton
              as={Link}
              to="/login"
              variant="secondary"
              className="hf-control min-h-[44px] px-5 py-2.5 bg-surface text-ink font-medium text-sm rounded-lg inline-flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
            >
              Sign in
            </SpecularButton>
          </div>
        </motion.div>

        {/* Right: Coded Product Preview (Today Card + 7-day strip) */}
        <motion.div {...enter(0.08)} className="lg:col-span-7">
          <TiltedCard
            autoSize
            intro={false}
            showTooltip={false}
            rotateAmplitude={4}
            scaleOnHover={1.01}
            glare={0.07}
            shadow={0.14}
            parallax={0}
            radius={16}
            perspective={900}
            gyroscope={false}
            style={{
              "--tc-rim-color": "var(--hf-line)",
              "--tc-rim-light": "transparent",
              "--tc-shadow-color":
                resolvedTheme === "dark"
                  ? "rgba(0, 0, 0, 0.55)"
                  : "rgba(31, 27, 22, 0.22)",
            }}
          >
            <div
              role="img"
              aria-label="Sample weekly habit consistency chart showing Today check-ins, neutral skip markers, and local streaks"
              className="w-full rounded-2xl bg-surface p-5 sm:p-6 space-y-5"
            >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-line">
              <div>
                <h2 className="text-base font-semibold text-ink">Today</h2>
                <p className="text-xs text-ink-muted tabular-nums mt-0.5">
                  2 of 3 completed · 67%
                </p>
              </div>
              <span className="px-2 py-0.5 rounded-md text-xs font-medium text-ink-muted bg-surface-elevated border border-line">
                Sample preview
              </span>
            </div>

            {/* Day Header */}
            <div className="hidden sm:flex items-center justify-end gap-1.5 pr-1 text-xs font-medium text-ink-subtle tabular-nums">
              {PREVIEW_DAYS.map((day, idx) => (
                <span
                  key={idx}
                  className={`w-6 text-center ${
                    idx === 6 ? "text-accent-text font-semibold" : ""
                  }`}
                >
                  {day}
                </span>
              ))}
            </div>

            {/* Preview Habit Rows */}
            <div className="divide-y divide-line">
              {PREVIEW_HABITS.map((habit) => (
                <div
                  key={habit.name}
                  className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border ${
                        habit.doneToday
                          ? "bg-accent border-accent text-accent-ink"
                          : "bg-surface border-line-strong text-ink-subtle"
                      }`}
                      aria-hidden="true"
                    >
                      {habit.doneToday && <Check className="w-3.5 h-3.5" strokeWidth={2} />}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink truncate">
                        {habit.name}
                      </p>
                      <p className="text-xs text-ink-muted truncate tabular-nums">
                        {habit.min} · Streak: {habit.streak}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 pl-9 sm:pl-0 shrink-0" aria-hidden="true">
                    {habit.days.map((status, idx) => {
                      const isToday = idx === 6;
                      if (status === "done") {
                        return (
                          <span
                            key={idx}
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${
                              isToday
                                ? "bg-accent text-accent-ink"
                                : "bg-accent-soft text-accent-text border border-accent-line"
                            }`}
                          >
                            ✓
                          </span>
                        );
                      }
                      if (status === "skip") {
                        return (
                          <span
                            key={idx}
                            className="w-6 h-6 rounded-full flex items-center justify-center text-xs bg-surface-elevated text-ink-muted border border-line"
                          >
                            »
                          </span>
                        );
                      }
                      return (
                        <span
                          key={idx}
                          className={`w-6 h-6 rounded-full flex items-center justify-center text-xs border ${
                            isToday
                              ? "border-accent-text text-accent-text"
                              : "border-dashed border-line-strong text-ink-subtle"
                          }`}
                        >
                          {isToday ? "•" : "—"}
                        </span>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Quiet Legend */}
            <div className="flex flex-wrap items-center gap-4 pt-4 border-t border-line text-xs text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="text-accent-text font-medium" aria-hidden="true">✓</span>
                <span>Completed</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="text-ink-muted font-medium" aria-hidden="true">»</span>
                <span>Neutral skip</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="text-ink-subtle font-medium" aria-hidden="true">—</span>
                <span>Rest / empty</span>
              </span>
            </div>
          </div>
          </TiltedCard>
        </motion.div>
      </main>

      {/* Feature Cards Grid — always visible (no opacity: 0 scroll trap) */}
      <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 pb-16">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {FEATURES.map((feat) => (
            <SpotlightCard
              key={feat.index}
              theme={resolvedTheme}
              spotlightColor="var(--hf-accent)"
              intensity={0.12}
              borderGlow={0.48}
              proximity={72}
              flare={false}
              className="rounded-2xl p-6 space-y-2"
            >
              <span className="text-xs font-medium text-accent-text tabular-nums block">
                {feat.index}
              </span>
              <h3 className="text-base font-semibold text-ink">
                {feat.title}
              </h3>
              <p className="text-sm text-ink-muted leading-relaxed">
                {feat.body}
              </p>
            </SpotlightCard>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="w-full border-t border-line bg-surface py-5 px-4 sm:px-6 mt-auto">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-ink-muted">
          <p className="tabular-nums">© 2026 HabitFlow</p>
          <div className="flex items-center gap-6">
            <Link
              to="/privacy"
              className="min-h-[36px] inline-flex items-center hover:text-ink transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              Privacy Policy
            </Link>
            <Link
              to="/terms"
              className="min-h-[36px] inline-flex items-center hover:text-ink transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              Terms of Service
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Home;
