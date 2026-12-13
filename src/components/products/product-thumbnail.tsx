"use client";

import * as React from "react";
import { Package } from "lucide-react";
import { cn } from "@/lib/utils";

interface ProductThumbnailProps {
  src?: string | null;
  alt: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function ProductThumbnail({
  src,
  alt,
  size = "sm",
  className,
}: ProductThumbnailProps) {
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null);
  const hasError = Boolean(src) && failedSrc === src;

  const dimensions =
    size === "lg"
      ? "h-20 w-20 rounded-2xl"
      : size === "md"
        ? "h-12 w-12 rounded-xl"
        : "h-10 w-10 rounded-lg";

  if (!src || hasError) {
    return (
      <div
        className={cn(
          "flex shrink-0 items-center justify-center border border-slate-200 bg-slate-100 text-slate-400 dark:border-slate-700 dark:bg-slate-800",
          dimensions,
          className
        )}
      >
        <Package className={size === "lg" ? "h-8 w-8" : "h-4 w-4"} />
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      onError={() => setFailedSrc(src)}
      className={cn(
        "shrink-0 border border-slate-200 object-cover dark:border-slate-700",
        dimensions,
        className
      )}
    />
  );
}
