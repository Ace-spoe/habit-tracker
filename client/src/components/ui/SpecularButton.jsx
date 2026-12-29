import { useCallback, useEffect, useRef, useState } from "react";

const SpecularButton = ({
  as: Component = "button",
  variant = "primary",
  subtle = false,
  className = "",
  children,
  disabled = false,
  onPointerMove,
  onPointerEnter,
  onPointerLeave,
  style,
  ...rest
}) => {
  const ref = useRef(null);
  const [hovered, setHovered] = useState(false);
  const [reduced, setReduced] = useState(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return false;
    }
    return Boolean(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  });

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return undefined;
    }
    const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handleChange = (event) => setReduced(Boolean(event.matches));
    mql.addEventListener?.("change", handleChange);
    return () => mql.removeEventListener?.("change", handleChange);
  }, []);

  useEffect(() => {
    if (reduced || disabled || typeof window === "undefined") return undefined;

    const handleWindowMove = (event) => {
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const dx = Math.max(0, rect.left - event.clientX, event.clientX - rect.right);
      const dy = Math.max(0, rect.top - event.clientY, event.clientY - rect.bottom);
      const dist = Math.hypot(dx, dy);
      if (dist <= 96) {
        const clampedX = Math.max(-20, Math.min(rect.width + 20, event.clientX - rect.left));
        const clampedY = Math.max(-20, Math.min(rect.height + 20, event.clientY - rect.top));
        el.style.setProperty("--bx", `${clampedX}px`);
        el.style.setProperty("--by", `${clampedY}px`);
      }
    };

    window.addEventListener("pointermove", handleWindowMove, { passive: true });
    return () => window.removeEventListener("pointermove", handleWindowMove);
  }, [disabled, reduced]);

  const handlePointerMove = useCallback(
    (event) => {
      if (!reduced && !disabled && ref.current) {
        const rect = ref.current.getBoundingClientRect();
        ref.current.style.setProperty("--bx", `${event.clientX - rect.left}px`);
        ref.current.style.setProperty("--by", `${event.clientY - rect.top}px`);
      }
      onPointerMove?.(event);
    },
    [disabled, onPointerMove, reduced]
  );

  const handlePointerEnter = useCallback(
    (event) => {
      if (!disabled) setHovered(true);
      onPointerEnter?.(event);
    },
    [disabled, onPointerEnter]
  );

  const handlePointerLeave = useCallback(
    (event) => {
      setHovered(false);
      onPointerLeave?.(event);
    },
    [onPointerLeave]
  );

  const isSecondary = variant === "secondary";
  const showDynamic = !reduced && !disabled;
  const active = hovered && showDynamic;

  const boxShadow = isSecondary
    ? active
      ? "0 8px 18px -10px color-mix(in srgb, var(--hf-accent) 30%, transparent), inset 0 1px 0 color-mix(in srgb, var(--hf-ink) 8%, transparent)"
      : "0 1px 2px rgba(31, 27, 22, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.25)"
    : subtle
      ? active
        ? "0 6px 14px -8px color-mix(in srgb, var(--hf-accent) 36%, transparent), inset 0 1px 0 rgba(255, 255, 255, 0.3), inset 0 -1px 0 rgba(0, 0, 0, 0.08)"
        : "0 3px 10px -6px color-mix(in srgb, var(--hf-accent) 26%, transparent), inset 0 1px 0 rgba(255, 255, 255, 0.22), inset 0 -1px 0 rgba(0, 0, 0, 0.06)"
      : active
        ? "0 12px 24px -10px color-mix(in srgb, var(--hf-accent) 60%, transparent), inset 0 1px 0 rgba(255, 255, 255, 0.55), inset 0 -1px 0 rgba(0, 0, 0, 0.14)"
        : "0 6px 16px -8px color-mix(in srgb, var(--hf-accent) 45%, transparent), inset 0 1px 0 rgba(255, 255, 255, 0.42), inset 0 -1px 0 rgba(0, 0, 0, 0.12)";

  const topSheen = isSecondary
    ? "linear-gradient(180deg, color-mix(in srgb, var(--hf-ink) 4%, transparent) 0%, transparent 55%)"
    : subtle
      ? "linear-gradient(180deg, rgba(255, 255, 255, 0.1) 0%, rgba(255, 255, 255, 0.02) 45%, rgba(255, 255, 255, 0) 100%)"
      : "linear-gradient(180deg, rgba(255, 255, 255, 0.22) 0%, rgba(255, 255, 255, 0.05) 48%, rgba(255, 255, 255, 0) 100%)";

  const pointerFill = isSecondary
    ? "radial-gradient(96px circle at var(--bx, 24%) var(--by, 0%), color-mix(in srgb, var(--hf-accent) 14%, transparent), transparent 68%)"
    : subtle
      ? "radial-gradient(96px circle at var(--bx, 24%) var(--by, 0%), rgba(255, 255, 255, 0.14), transparent 68%)"
      : "radial-gradient(96px circle at var(--bx, 24%) var(--by, 0%), rgba(255, 255, 255, 0.28), transparent 68%)";

  const edgeGradient = isSecondary
    ? showDynamic
      ? "radial-gradient(96px circle at var(--bx, 24%) var(--by, 0%), color-mix(in srgb, var(--hf-accent) 85%, transparent), color-mix(in srgb, var(--hf-accent) 32%, transparent) 55%, var(--hf-line-strong) 100%)"
      : "var(--hf-line)"
    : subtle
      ? showDynamic
        ? "radial-gradient(92px circle at var(--bx, 24%) var(--by, 0%), rgba(255, 255, 255, 0.65), rgba(255, 255, 255, 0.2) 55%, rgba(255, 255, 255, 0.08) 100%)"
        : "rgba(255, 255, 255, 0.16)"
      : showDynamic
        ? "radial-gradient(92px circle at var(--bx, 24%) var(--by, 0%), rgba(255, 255, 255, 0.98), rgba(255, 255, 255, 0.35) 55%, rgba(255, 255, 255, 0.14) 100%)"
        : "rgba(255, 255, 255, 0.25)";

  return (
    <Component
      ref={ref}
      disabled={Component === "button" ? disabled : undefined}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onPointerMove={handlePointerMove}
      style={{
        "--bx": "24%",
        "--by": "0%",
        boxShadow,
        ...style,
      }}
      className={`group relative isolate overflow-hidden transition-[box-shadow,transform,background-color] duration-200 ${className}`.trim()}
      {...rest}
    >
      {/* Resting top sheen */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit]"
        style={{ background: topSheen }}
      />

      {/* Pointer-following specular fill */}
      {showDynamic && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-200"
          style={{
            opacity: active ? 1 : isSecondary ? 0.18 : subtle ? 0.08 : 0.22,
            background: pointerFill,
          }}
        />
      )}

      {/* Idle hairline + bright cursor-tracking 1.5px specular edge */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] rounded-[inherit] p-[1.5px] transition-opacity duration-200"
        style={{
          opacity: showDynamic
            ? active
              ? subtle
                ? 0.78
                : 1
              : isSecondary
                ? 0.55
                : subtle
                  ? 0.38
                  : 0.62
            : 0.45,
          background: edgeGradient,
          WebkitMask:
            "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
          WebkitMaskComposite: "xor",
          mask: "linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)",
        }}
      />

      <span className="relative z-[2] inline-flex items-center justify-center gap-[inherit]">
        {children}
      </span>
    </Component>
  );
};

export default SpecularButton;
