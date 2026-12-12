export function Skeleton({ className = '' }: { className?: string }) {
  return <span className={`block animate-shimmer rounded-control bg-sunken ${className}`} aria-hidden="true" />
}
