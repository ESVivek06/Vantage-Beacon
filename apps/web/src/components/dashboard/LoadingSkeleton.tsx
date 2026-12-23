import { cn } from '@/lib/utils';

interface LoadingSkeletonProps {
  rows?: number;
  height?: string;
  className?: string;
}

export function LoadingSkeleton({ rows = 3, height = 'h-16', className }: LoadingSkeletonProps) {
  return (
    <div className={cn('space-y-3', className)} aria-busy="true" aria-label="Loading content">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className={cn('rounded-xl bg-neutral-100 animate-pulse', height)} />
      ))}
    </div>
  );
}
