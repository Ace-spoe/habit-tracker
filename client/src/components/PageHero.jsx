export default function PageHero({
  eyebrow,
  title,
  subtitle,
  rightSlot = null,
  className = "",
}) {
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-4 pb-1 ${className}`}
    >
      <div className="min-w-0">
        {eyebrow && (
          <div className="text-xs font-medium uppercase tracking-wider text-accent-text mb-1">
            {eyebrow}
          </div>
        )}
        <h1 className="text-xl leading-7 sm:text-3xl sm:leading-tight font-semibold tracking-tight text-ink truncate">
          {title}
        </h1>
        {subtitle && (
          <p className="text-xs sm:text-sm text-ink-muted mt-1">{subtitle}</p>
        )}
      </div>
      {rightSlot && <div className="shrink-0 max-w-full">{rightSlot}</div>}
    </div>
  );
}
