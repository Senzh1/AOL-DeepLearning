import type { SkeletonProps } from '../types/ui'

export function Skeleton({ className = '' }: SkeletonProps) {
  return <span className={`block animate-skeleton rounded-control bg-sunken ${className}`} aria-hidden="true" />
}
