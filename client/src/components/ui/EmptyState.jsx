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
      className={`bg-surface rounded-2xl p-8 text-center border border-line space-y-3 ${className}`}
    >
      {icon && (
        <div className="mx-auto w-10 h-10 rounded-xl bg-accent-soft border border-accent-line text-accent-text flex items-center justify-center">
          {icon}
        </div>
      )}
      {title && <h3 className="text-base font-medium text-ink">{title}</h3>}
      {description && (
        <p className="text-xs sm:text-sm text-ink-muted max-w-md mx-auto">
          {description}
        </p>
      )}
      {actionLabel && onAction && (
        <div className="pt-2">
          <button
            type="button"
            onClick={onAction}
            className="hf-control inline-flex items-center justify-center min-h-[44px] px-4 py-2 bg-accent hover:bg-accent-hover text-accent-ink font-medium text-sm rounded-lg cursor-pointer"
          >
            {actionLabel}
          </button>
        </div>
      )}
      {children}
    </div>
  );
}
