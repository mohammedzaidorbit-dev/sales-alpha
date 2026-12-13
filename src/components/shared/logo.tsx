import Link from "next/link";
import { cn } from "@/lib/utils";
import { adminPath,  APP_BRAND   } from "@/lib/constants";

interface LogoProps {
  collapsed?: boolean;
  showTagline?: boolean;
  href?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function Logo({
  collapsed = false,
  showTagline = false,
  href = adminPath("/dashboard"),
  size = "md",
  className,
}: LogoProps) {
  const iconDimensions =
    size === "lg" ? "h-11 w-11" : size === "sm" ? "h-8 w-8" : "h-9 w-9";

  const content = (
    <div className={cn("flex items-center gap-2.5 select-none", className)}>
      <div
        className={cn(
          "relative flex shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-indigo-600 via-indigo-600 to-blue-600 text-white shadow-sm shadow-indigo-600/25",
          iconDimensions
        )}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="h-5 w-5"
          aria-hidden="true"
        >
          <path
            d="M12 3L4 7.5V16.5L12 21L20 16.5V7.5L12 3Z"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M12 12L20 7.5M12 12V21M12 12L4 7.5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M8.5 9.8L12 7.8L15.5 9.8"
            stroke="#c7d2fe"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {!collapsed && (
        <div className="flex flex-col leading-tight">
          <span
            className={cn(
              "font-bold tracking-tight text-slate-900 dark:text-white",
              size === "lg" ? "text-xl" : "text-[17px]"
            )}
          >
            Alpha<span className="text-indigo-600 dark:text-indigo-400">Stock</span>
          </span>
          {showTagline && (
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {APP_BRAND.tagline}
            </span>
          )}
        </div>
      )}
    </div>
  );

  if (!href) return content;

  return (
    <Link
      href={href}
      className="inline-flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-xl"
    >
      {content}
    </Link>
  );
}
