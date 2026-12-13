import { Skeleton } from './Skeleton'

export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat halaman" className="flex flex-col gap-4">
      <Skeleton className="h-9 w-56" />
      <Skeleton className="h-4 w-full max-w-xl" />
      <Skeleton className="mt-2 h-80 w-full" />
    </div>
  )
}
