import { useCallback, useEffect, useRef, useState } from "react";

const SpecularButton = ({
  as: Component = "button",
  className = "",
  children,
  onPointerMove,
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

  const handlePointerMove = useCallback(
    (event) => {
      if (!reduced && ref.current) {
        const rect = ref.current.getBoundingClientRect();
        ref.current.style.setProperty("--bx", `${event.clientX - rect.left}px`);
        ref.current.style.setProperty("--by", `${event.clientY - rect.top}px`);
      }
      onPointerMove?.(event);
    },
    [onPointerMove, reduced]
  );

  const active = hovered && !reduced;

  return (
    <Component
      ref={ref}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onPointerMove={handlePointerMove}
      className={`relative isolate overflow-hidden ${className}`.trim()}
      {...rest}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-200 motion-reduce:hidden"
        style={{
          opacity: active ? 1 : 0,
          background:
            "radial-gradient(130px circle at var(--bx, 50%) var(--by, 50%), color-mix(in srgb, var(--hf-accent-ink) 13%, transparent), transparent 68%)",
        }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] rounded-[inherit] p-px transition-opacity duration-200 motion-reduce:hidden"
        style={{
          opacity: active ? 1 : 0,
          background:
            "radial-gradient(120px circle at var(--bx, 50%) var(--by, 50%), color-mix(in srgb, var(--hf-accent-ink) 62%, transparent), transparent 68%)",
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
