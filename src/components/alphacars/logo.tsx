import Link from "next/link";
import { cn } from "@/lib/utils";

export function AlphaCarsLogo({
  href = "/",
  className,
}: {
  href?: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 rounded-sm",
        className
      )}
    >
      <svg
        width="26"
        height="26"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <circle
          cx="16"
          cy="16"
          r="14.25"
          stroke="currentColor"
          strokeWidth="1.6"
        />
        <path
          d="M16 3.5L17.9 14.5L26.8 22.3L16 17.5L5.2 22.3L14.1 14.5L16 3.5Z"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
      </svg>
      <span className="font-display text-lg font-bold tracking-tight sm:text-xl">
        AlphaCars
      </span>
    </Link>
  );
}
