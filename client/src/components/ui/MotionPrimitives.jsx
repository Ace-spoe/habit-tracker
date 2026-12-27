/* eslint-disable react-refresh/only-export-components */
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

export const HF_EASE = [0.22, 1, 0.36, 1];
export const HF_SPRING = { type: "spring", stiffness: 420, damping: 24 };
export const MILESTONES = [7, 14, 30, 100];

const BURST_ANGLES = [0, 60, 120, 180, 240, 300];

/**
 * One-shot small radial particle burst (GPU transform + opacity only).
 * Disabled under prefers-reduced-motion.
 */
export function RadialBurst({ active, count = 6, radius = 20, size = 4, className = "" }) {
  const prefersReduced = useReducedMotion();
  if (!active || prefersReduced) return null;

  const angles =
    count === 6
      ? BURST_ANGLES
      : Array.from({ length: count }, (_, i) => (360 / count) * i);

  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 flex items-center justify-center ${className}`}
    >
      {angles.map((deg) => {
        const rad = (deg * Math.PI) / 180;
        const tx = Math.cos(rad) * radius;
        const ty = Math.sin(rad) * radius;
        return (
          <motion.span
            key={deg}
            initial={{ x: 0, y: 0, scale: 0.4, opacity: 0.95 }}
            animate={{ x: tx, y: ty, scale: 0, opacity: 0 }}
            transition={{ duration: 0.55, ease: HF_EASE }}
            style={{ width: size, height: size }}
            className="absolute rounded-full bg-accent"
          />
        );
      })}
    </span>
  );
}

/**
 * Rewarding animated checkmark indicator for habit check-in.
 * - Done: pathLength draw (0->1) + spring pop + one-shot soft ring ripple.
 * - Skipped: calm neutral » glyph with gentle horizontal settle.
 * - Empty: subtle dot/ring.
 */
export function AnimatedCheckGlyph({ status, triggerKey = 0, shouldReduceMotion = false }) {
  const isDone = status === "done";
  const isSkipped = status === "skipped";
  const [rippleKey, setRippleKey] = useState(0);
  const prevStatusRef = useRef(status);

  useEffect(() => {
    if (prevStatusRef.current !== "done" && status === "done" && !shouldReduceMotion) {
      setRippleKey((k) => k + 1);
    }
    prevStatusRef.current = status;
  }, [status, triggerKey, shouldReduceMotion]);

  if (isDone) {
    return (
      <span className="relative inline-flex items-center justify-center w-4 h-4 shrink-0">
        {!shouldReduceMotion && rippleKey > 0 && (
          <motion.span
            key={rippleKey}
            aria-hidden="true"
            initial={{ scale: 0.85, opacity: 0.55 }}
            animate={{ scale: 2.1, opacity: 0 }}
            transition={{ duration: 0.48, ease: HF_EASE }}
            className="pointer-events-none absolute inset-0 rounded-full border border-accent"
          />
        )}
        <svg
          width="14"
          height="14"
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
          className="relative z-10"
        >
          <motion.path
            d="M3 8.5L6.5 12L13 4.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={shouldReduceMotion ? { pathLength: 1 } : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={
              shouldReduceMotion ? { duration: 0 } : { duration: 0.24, ease: HF_EASE }
            }
          />
        </svg>
      </span>
    );
  }

  if (isSkipped) {
    return (
      <motion.span
        key={`skip-${triggerKey}`}
        aria-hidden="true"
        initial={shouldReduceMotion ? false : { x: -4, opacity: 0.7 }}
        animate={{ x: 0, opacity: 1 }}
        transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.22, ease: HF_EASE }}
        className="inline-flex items-center justify-center w-4 h-4 text-xs leading-none font-medium shrink-0"
      >
        »
      </motion.span>
    );
  }

  return null;
}

/**
 * Rolling streak figure with tabular-nums, milestone badge burst, and subtle accent fade.
 */
export function StreakCounter({ value, label, shouldReduceMotion = false }) {
  const numericVal = Number(value || 0);
  const prevRef = useRef(numericVal);
  const [pulseKey, setPulseKey] = useState(0);
  const isMilestone = MILESTONES.includes(numericVal);

  useEffect(() => {
    if (numericVal > prevRef.current) {
      setPulseKey((k) => k + 1);
    }
    prevRef.current = numericVal;
  }, [numericVal]);

  return (
    <span className="relative inline-flex items-center gap-1 tabular-nums">
      <motion.span
        key={`${numericVal}-${pulseKey}`}
        initial={
          shouldReduceMotion || pulseKey === 0
            ? false
            : { y: 6, opacity: 0.4, color: "var(--hf-accent-text)" }
        }
        animate={{ y: 0, opacity: 1, color: "var(--hf-ink-muted)" }}
        transition={
          shouldReduceMotion ? { duration: 0 } : { duration: 0.42, ease: HF_EASE }
        }
        className="inline-block"
      >
        {label}
      </motion.span>
      {pulseKey > 0 && isMilestone && (
        <RadialBurst
          key={`milestone-${pulseKey}`}
          active
          count={8}
          radius={22}
          size={4}
        />
      )}
    </span>
  );
}

/**
 * GPU-composited scaleX daily progress bar with one-shot 100% completion celebration burst.
 */
export function DailyProgressBar({ progressPct, label = "Daily completion progress" }) {
  const prefersReduced = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, Number(progressPct || 0)));
  const prevRef = useRef(clamped);
  const [burstKey, setBurstKey] = useState(0);

  useEffect(() => {
    if (prevRef.current < 100 && clamped === 100 && !prefersReduced) {
      setBurstKey((k) => k + 1);
    }
    prevRef.current = clamped;
  }, [clamped, prefersReduced]);

  return (
    <div className="relative flex items-center gap-3">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        className="flex-1 h-2 rounded-full overflow-hidden bg-surface-muted border border-border-subtle"
      >
        <motion.div
          className="h-full w-full rounded-full bg-accent origin-left"
          initial={false}
          animate={{ scaleX: clamped / 100 }}
          transition={
            prefersReduced
              ? { duration: 0 }
              : { duration: 0.42, ease: HF_EASE }
          }
        />
      </div>
      <div className="relative shrink-0 min-w-[40px] text-right">
        <span className="text-xs font-medium tabular-nums text-ink-muted">
          {clamped}%
        </span>
        <RadialBurst key={burstKey} active={burstKey > 0} count={6} radius={18} size={3.5} />
      </div>
    </div>
  );
}
