import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";

// SVG Icons
const FlameIcon = () => (
  <svg className="w-4 h-4 text-warning fill-current" aria-hidden="true" viewBox="0 0 24 24">
    <path d="M12 23c-4.97 0-9-3.58-9-8 0-4.19 3.02-7.58 6.16-10.97C9.7 3.46 10.3 2.82 11 2c.38 1.13 1.05 2.21 2.02 3.18C14.75 6.91 17 8.84 17 12c0 .34-.03.67-.08 1-.39-1.25-1.34-2.25-2.58-2.71-1.32-.49-2.71.07-3.32 1.25-.42.82-.32 1.83.25 2.54.43.53 1.07.82 1.73.82.34 0 .68-.08 1-.24.78-.39 1.22-1.25 1.05-2.11C16.82 13.91 18 15.34 18 17c0 3.31-2.69 6-6 6z" />
  </svg>
);

const CheckCircleIcon = () => (
  <svg
    className="w-4 h-4 text-accent-text"
    aria-hidden="true"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
    strokeWidth={2.5}
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
    />
  </svg>
);

const ArrowRightIcon = () => (
  <svg
    className="w-4 h-4"
    aria-hidden="true"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
    strokeWidth={2.5}
  >
    <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
  </svg>
);

const Home = () => {
  const shouldReduceMotion = useReducedMotion();
  const chartData = [
    { day: "M", fullDay: "Monday", height: "55%" },
    { day: "T", fullDay: "Tuesday", height: "38%" },
    { day: "W", fullDay: "Wednesday", height: "78%", highlighted: true },
    { day: "T", fullDay: "Thursday", height: "62%" },
    { day: "F", fullDay: "Friday", height: "82%" },
    { day: "S", fullDay: "Saturday", height: "54%" },
    { day: "S", fullDay: "Sunday", height: "35%" },
  ];

  // Hero Text Sequential Stagger
  const heroContainerVariants = {
    hidden: shouldReduceMotion ? { opacity: 1 } : { opacity: 0 },
    visible: {
      opacity: 1,
      transition: shouldReduceMotion
        ? { duration: 0 }
        : {
            staggerChildren: 0.15,
            delayChildren: 0.1,
          },
    },
  };

  const heroItemVariants = {
    hidden: shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 },
    visible: {
      opacity: 1,
      y: 0,
      transition: shouldReduceMotion ? { duration: 0 } : { duration: 0.6, ease: "easeOut" },
    },
  };

  // Bar Chart Stagger
  const barContainerVariants = {
    hidden: shouldReduceMotion ? { opacity: 1 } : { opacity: 0 },
    visible: {
      opacity: 1,
      transition: shouldReduceMotion
        ? { duration: 0 }
        : {
            staggerChildren: 0.08,
            delayChildren: 0.3,
          },
    },
  };

  // Bottom Cards Scroll Variant
  const cardScrollVariants = {
    hidden: shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 40 },
    visible: (i) => ({
      opacity: 1,
      y: 0,
      transition: shouldReduceMotion
        ? { duration: 0 }
        : {
            duration: 0.6,
            delay: i * 0.12,
            ease: "easeOut",
          },
    }),
  };

  return (
    <div className="relative min-h-screen w-full bg-canvas flex flex-col justify-between font-sans text-ink overflow-x-hidden">
      {/* Ambient Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-32 left-1/4 w-[520px] h-[340px] rounded-full blur-[120px] z-0"
        style={{ background: "var(--hf-glow)" }}
      />

      {/* Hero Section */}
      <main className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-12 flex flex-col-reverse lg:flex-row items-center justify-between gap-8 lg:gap-16">
        {/* Left Side: Animated Bar Chart & Floating Stats Cards */}
        <div className="w-full lg:w-1/2 flex justify-center items-center relative">
          {/* Background Ambient Orbs */}
          <motion.div
            animate={
              shouldReduceMotion
                ? undefined
                : {
                    scale: [1, 1.2, 1],
                    x: [0, 15, 0],
                    y: [0, -15, 0],
                  }
            }
            transition={{
              duration: 8,
              repeat: Infinity,
              ease: "easeInOut",
            }}
            aria-hidden="true"
            className="absolute -top-10 -left-10 w-72 h-72 rounded-full blur-3xl pointer-events-none"
            style={{ background: "var(--hf-glow)" }}
          />

          <motion.div
            animate={
              shouldReduceMotion
                ? undefined
                : {
                    scale: [1, 1.15, 1],
                    x: [0, -20, 0],
                    y: [0, 20, 0],
                  }
            }
            transition={{
              duration: 10,
              repeat: Infinity,
              ease: "easeInOut",
            }}
            aria-hidden="true"
            className="absolute -bottom-10 -right-10 w-72 h-72 rounded-full blur-3xl pointer-events-none"
            style={{ background: "var(--hf-glow)" }}
          />

          {/* Chart Wrapper Container */}
          <div className="relative w-full max-w-lg hf-glass-card p-4 sm:p-8 lg:p-10 rounded-3xl flex flex-col items-center overflow-visible">
            {/* Floating Card 1: Desktop/Tablet Spring Bounce */}
            <motion.div
              initial={shouldReduceMotion ? false : { x: -90, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{
                type: "spring",
                stiffness: 110,
                damping: 14,
                delay: 0.6,
              }}
              className="hidden sm:flex absolute -top-5 -left-8 hf-glass-strong px-4 py-3 rounded-2xl items-center gap-3 z-20"
            >
              <div className="p-2 bg-accent-soft rounded-xl border border-accent-line">
                <CheckCircleIcon />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-ink-muted uppercase tracking-wider">
                  Weekly Score
                </p>
                <p className="text-sm font-bold text-ink">
                  87% Completed
                </p>
              </div>
            </motion.div>

            {/* Floating Card 2: Desktop/Tablet Spring Bounce */}
            <motion.div
              initial={shouldReduceMotion ? false : { x: 90, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{
                type: "spring",
                stiffness: 110,
                damping: 14,
                delay: 0.7,
              }}
              className="hidden sm:flex absolute -bottom-5 -right-8 hf-glass-strong px-4 py-3 rounded-2xl items-center gap-3 z-20"
            >
              <div className="p-2 bg-warning-soft rounded-xl border border-warning-line">
                <FlameIcon />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-ink-muted uppercase tracking-wider">
                  Current Momentum
                </p>
                <p className="text-sm font-bold text-ink">
                  14 Days Active Streak
                </p>
              </div>
            </motion.div>

            {/* Main Frosted Glass Card (flat padding on mobile to prevent cramped bars) */}
            <div className="w-full sm:hf-nested-card rounded-2xl p-0 sm:p-8 relative z-10">
              <div className="flex justify-between items-start sm:items-center mb-4 sm:mb-6 gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-ink text-sm sm:text-lg">
                      Weekly Habit Performance
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wider text-accent-text bg-accent-soft border border-accent-line">
                      Sample preview
                    </span>
                  </div>
                  <p className="text-xs text-ink-muted mt-0.5">
                    Illustrative consistency preview
                  </p>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-ink-muted font-medium shrink-0 whitespace-nowrap">
                  <span
                    className="w-2.5 h-2.5 rounded-full bg-accent animate-pulse"
                    aria-hidden="true"
                  />
                  Today
                </div>
              </div>

              {/* Mobile Inline Stats Strip (replaces overlapping floating pills) */}
              <div className="grid grid-cols-2 gap-2.5 mb-4 sm:hidden">
                <div className="hf-nested-card rounded-xl px-3 py-2.5 flex items-center gap-2">
                  <div className="p-1.5 bg-accent-soft rounded-lg border border-accent-line shrink-0">
                    <CheckCircleIcon />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-ink-muted truncate">Weekly Score</p>
                    <p className="text-sm font-bold text-ink">87%</p>
                  </div>
                </div>
                <div className="hf-nested-card rounded-xl px-3 py-2.5 flex items-center gap-2">
                  <div className="p-1.5 bg-warning-soft rounded-lg border border-warning-line shrink-0">
                    <FlameIcon />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-ink-muted truncate">Active Streak</p>
                    <p className="text-sm font-bold text-ink">14 Days</p>
                  </div>
                </div>
              </div>

              {/* Bar Chart Container */}
              <div
                role="img"
                aria-label="Sample weekly habit consistency chart showing illustrative daily completion percentages"
                className="relative h-44 sm:h-52 w-full flex flex-col justify-between pt-2"
              >
                {[100, 80, 60, 40, 20, 0].map((val) => (
                  <div key={val} aria-hidden="true" className="w-full flex items-center gap-2.5 sm:gap-3">
                    <span className="text-[11px] font-medium text-ink-muted w-6 text-right shrink-0">
                      {val}
                    </span>
                    <div className="flex-1 border-b border-line" />
                  </div>
                ))}

                {/* Staggered Animated Bars */}
                <motion.div
                  variants={barContainerVariants}
                  initial="hidden"
                  animate="visible"
                  className="absolute inset-0 pl-8 sm:pl-9 pr-1 sm:pr-3 pb-4 grid grid-cols-7 gap-2 sm:gap-3 items-end"
                >
                  {chartData.map((bar, idx) => (
                    <div
                      key={idx}
                      aria-label={`${bar.fullDay}: ${bar.height}`}
                      className="relative flex flex-col items-center h-full justify-end"
                    >
                      {bar.highlighted && (
                        <div className="absolute -top-3 w-3.5 h-3.5 rounded-full bg-accent border-2 border-surface shadow-sm flex items-center justify-center">
                          <div className="w-1 h-1 rounded-full bg-surface" />
                        </div>
                      )}
                      <motion.div
                        initial={shouldReduceMotion ? false : { height: 0 }}
                        animate={{ height: bar.height }}
                        transition={{
                          duration: 0.8,
                          ease: "easeOut",
                        }}
                        className="w-full max-w-[28px] rounded-t-lg bg-accent shadow-sm"
                        style={{
                          opacity: bar.highlighted ? 1 : 0.78,
                        }}
                      />
                      <span className="absolute -bottom-5 text-[11px] font-semibold text-ink-muted">
                        {bar.day}
                      </span>
                    </div>
                  ))}
                </motion.div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Hero Text & Calls to Action */}
        <motion.div
          variants={heroContainerVariants}
          initial="hidden"
          animate="visible"
          className="w-full lg:w-1/2 space-y-6 text-center lg:text-left"
        >
          <motion.div variants={heroItemVariants}>
            <span className="inline-block px-3.5 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider text-accent-text bg-accent-soft border border-accent-line shadow-sm">
              Measure What Matters
            </span>
          </motion.div>

          <motion.h1
            variants={heroItemVariants}
            className="text-[30px] sm:text-5xl lg:text-6xl font-semibold text-ink tracking-tight leading-[1.18]"
          >
            Build Better Habits,{" "}
            <span className="text-accent-text">Every Single Day</span>
          </motion.h1>

          <motion.p
            variants={heroItemVariants}
            className="text-base text-ink-muted max-w-lg mx-auto lg:mx-0 leading-[1.6] font-normal"
          >
            Track your daily consistency, analyze long-term growth patterns, and transform small daily actions into permanent life changes with HabitFlow.
          </motion.p>

          <motion.div
            variants={heroItemVariants}
            className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 sm:gap-4 pt-1"
          >
            <Link
              to="/register"
              className="hf-btn-lively w-full sm:w-auto min-h-[44px] px-7 py-3 bg-accent hover:bg-accent-hover text-accent-ink font-semibold text-base sm:text-sm rounded-2xl transition-all shadow-md flex items-center justify-center gap-2"
            >
              Start Free Today
              <ArrowRightIcon />
            </Link>

            <Link
              to="/login"
              className="hf-btn-lively w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center px-7 py-3 hf-glass-card text-ink font-semibold text-base sm:text-sm rounded-2xl"
            >
              Sign In to Account
            </Link>
          </motion.div>

          <motion.div
            variants={heroItemVariants}
            className="flex items-center justify-center lg:justify-start gap-6 text-xs text-ink-muted pt-4 font-medium"
          >
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-accent" aria-hidden="true" />
              No credit card required
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-accent" aria-hidden="true" />
              Instant setup
            </div>
          </motion.div>
        </motion.div>
      </main>

      {/* Feature Cards Grid (01, 02, 03) */}
      <section className="relative z-10 w-full max-w-7xl mx-auto px-6 py-12 my-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Card 01 */}
          <motion.div
            custom={0}
            variants={cardScrollVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-50px" }}
            className="hf-glass-card rounded-3xl p-8 flex flex-col justify-between hover:border-accent-line transition-[transform,border-color,box-shadow]"
          >
            <div>
              <span className="text-2xl font-semibold text-accent-text mb-4 block">
                01
              </span>
              <h3 className="text-xl font-semibold text-ink mb-2">
                Visual Progress
              </h3>
              <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
                Interactive weekly bar charts and 5-week GitHub-style activity heatmaps ensure you always know your exact consistency score.
              </p>
            </div>
          </motion.div>

          {/* Card 02 */}
          <motion.div
            custom={1}
            variants={cardScrollVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-50px" }}
            className="hf-glass-card rounded-3xl p-8 flex flex-col justify-between hover:border-accent-line transition-[transform,border-color,box-shadow]"
          >
            <div>
              <span className="text-2xl font-semibold text-accent-text mb-4 block">
                02
              </span>
              <h3 className="text-xl font-semibold text-ink mb-2">
                Streak Protection
              </h3>
              <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
                Stay motivated with real-time daily momentum badges, active streak counters, and one-tap daily completion logs.
              </p>
            </div>
          </motion.div>

          {/* Card 03 */}
          <motion.div
            custom={2}
            variants={cardScrollVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-50px" }}
            className="hf-glass-card rounded-3xl p-8 flex flex-col justify-between hover:border-accent-line transition-[transform,border-color,box-shadow]"
          >
            <div>
              <span className="text-2xl font-semibold text-accent-text mb-4 block">
                03
              </span>
              <h3 className="text-xl font-semibold text-ink mb-2">
                Custom Frequencies
              </h3>
              <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
                Tailor habits to your personal routine with flexible daily, weekly, or monthly check-in goals and automated filtering.
              </p>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 w-full hf-glass-strong text-ink-muted py-5 px-6 sm:px-12 border-t border-border-subtle mt-auto">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-medium">
          <p>© {new Date().getFullYear()} HabitFlow Technologies Inc. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <Link
              to="/privacy"
              className="min-h-[44px] inline-flex items-center hover:text-ink transition-colors rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
            >
              Privacy Policy
            </Link>
            <Link
              to="/terms"
              className="min-h-[44px] inline-flex items-center hover:text-ink transition-colors rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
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
