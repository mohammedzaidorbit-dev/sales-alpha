import * as React from "react";
import { cn } from "@/lib/utils";

export function LoadingSkeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-lg bg-slate-200/80 dark:bg-slate-800",
        className
      )}
      {...props}
    />
  );
}

export function SkeletonCard() {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between">
        <LoadingSkeleton className="h-4 w-28" />
        <LoadingSkeleton className="h-9 w-9 rounded-lg" />
      </div>
      <LoadingSkeleton className="mt-4 h-7 w-24" />
      <LoadingSkeleton className="mt-3 h-3.5 w-36" />
    </div>
  );
}

export function SkeletonTable({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <LoadingSkeleton className="h-9 w-full" />
      {Array.from({ length: rows }).map((_, idx) => (
        <LoadingSkeleton key={idx} className="h-12 w-full" />
      ))}
    </div>
  );
}
