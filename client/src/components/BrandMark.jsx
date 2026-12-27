export default function BrandMark({ size = 24, className = "" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <rect x="0" y="0" width="32" height="32" rx="8" fill="currentColor" className="text-accent" />
      <rect
        x="11"
        y="11"
        width="10"
        height="10"
        rx="1.5"
        stroke="var(--hf-accent-ink)"
        strokeWidth="2.2"
        transform="rotate(45 16 16)"
      />
    </svg>
  );
}
