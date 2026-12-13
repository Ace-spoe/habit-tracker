export default function EmptyState({
  icon = null,
  title,
  description,
  actionLabel,
  onAction,
  children,
  className = "",
}) {
  return (
    <div
      className={`bg-surface rounded-3xl p-8 sm:p-10 text-center border border-line shadow-sm space-y-3 ${className}`}
    >
      {icon && (
        <div className="mx-auto w-11 h-11 rounded-2xl bg-accent-soft border border-accent-line text-accent-text flex items-center justify-center">
          {icon}
        </div>
      )}
      {title && <h3 className="text-base font-bold text-ink">{title}</h3>}
      {description && (
        <p className="text-xs sm:text-sm text-ink-subtle max-w-md mx-auto">
          {description}
        </p>
      )}
      {actionLabel && onAction && (
        <div className="pt-2">
          <button
            type="button"
            onClick={onAction}
            className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 bg-accent hover:bg-accent-hover text-accent-ink font-bold text-xs sm:text-sm rounded-xl transition-colors cursor-pointer"
          >
            {actionLabel}
          </button>
        </div>
      )}
      {children}
    </div>
  );
}
