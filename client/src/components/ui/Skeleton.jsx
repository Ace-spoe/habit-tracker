export default function Skeleton({ className = "", ...props }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse motion-reduce:animate-none rounded-xl bg-surface-muted ${className}`}
      {...props}
    />
  );
}

export function SkeletonCard({ className = "" }) {
  return (
    <div
      aria-hidden="true"
      className={`bg-surface rounded-2xl p-5 border border-line space-y-3 ${className}`}
    >
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-5 w-20 rounded-full" />
        <Skeleton className="h-5 w-16 rounded-full" />
      </div>
      <Skeleton className="h-5 w-2/3" />
      <Skeleton className="h-3.5 w-1/2" />
      <div className="pt-2 flex items-center justify-between gap-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-11 w-28 rounded-xl" />
      </div>
    </div>
  );
}
