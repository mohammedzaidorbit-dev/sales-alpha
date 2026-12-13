"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { adminPath } from "@/lib/constants";

export function LandingActions() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3 sm:justify-start">
      <Link
        href={adminPath("/login")}
        className="inline-flex h-11 items-center gap-2 rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white shadow-2xs transition-colors hover:bg-indigo-700"
      >
        Login to Workspace
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}

export function LandingNavCta() {
  return (
    <div className="flex items-center gap-2.5">
      <Link
        href={adminPath("/login")}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700"
      >
        Login
      </Link>
    </div>
  );
}
