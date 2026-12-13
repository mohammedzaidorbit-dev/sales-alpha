"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Lock, Menu, Search, X } from "lucide-react";
import { AlphaCarsLogo } from "@/components/alphacars/logo";
import { alphaCarsConfig } from "@/lib/alphacars/site-config";
import { cn } from "@/lib/utils";

export function AlphaCarsNavbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    setSearchOpen(false);
    setMobileOpen(false);
    if (!trimmed) {
      router.push("/cars");
      return;
    }
    router.push(`/cars?q=${encodeURIComponent(trimmed)}`);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-neutral-200 bg-white/95 text-neutral-950 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-6 px-5 sm:h-[70px] sm:px-8">
        <div className="flex items-center gap-10">
          <AlphaCarsLogo className="text-neutral-950" />

          <nav
            aria-label="Primary Showroom Navigation"
            className="hidden items-center gap-7 md:flex"
          >
            {alphaCarsConfig.navLinks.map((link) => {
              const active =
                pathname === link.href ||
                pathname?.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "relative py-1 text-[13px] font-medium tracking-wide transition-colors",
                    active
                      ? "font-semibold text-neutral-950 after:absolute after:inset-x-0 after:-bottom-[22px] after:h-[2px] after:bg-neutral-950"
                      : "text-neutral-500 hover:text-neutral-950"
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3 sm:gap-4">
          <button
            type="button"
            onClick={() => setSearchOpen((prev) => !prev)}
            aria-label={searchOpen ? "Close search" : "Open model and parts search"}
            aria-expanded={searchOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-950 cursor-pointer"
          >
            {searchOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Search className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <Link
            href={alphaCarsConfig.adminLoginHref}
            className="hidden sm:inline-flex h-9 items-center gap-2 rounded-full bg-neutral-950 px-4 text-xs font-semibold tracking-wide text-white transition-colors hover:bg-neutral-800"
          >
            <Lock className="h-3 w-3" aria-hidden="true" />
            {alphaCarsConfig.adminLabel}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-neutral-300 text-neutral-900 md:hidden cursor-pointer"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Expandable Clean Search Bar */}
      {searchOpen && (
        <div className="border-t border-neutral-200 bg-[#f7f8fa]">
          <form
            onSubmit={handleSearch}
            className="mx-auto flex max-w-[1360px] items-center gap-3 px-5 py-3.5 sm:px-8"
          >
            <Search className="h-4 w-4 text-neutral-500 shrink-0" aria-hidden="true" />
            <input
              type="search"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search models, body styles, fuel type, or Hubli showroom stock..."
              aria-label="Search AlphaCars models"
              className="w-full bg-transparent text-sm text-neutral-950 placeholder:text-neutral-400 focus:outline-none"
            />
            <button
              type="submit"
              className="shrink-0 rounded-full bg-neutral-950 px-5 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800 cursor-pointer"
            >
              Search
            </button>
          </form>
        </div>
      )}

      {/* Minimalist Mobile Drawer */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
          className="fixed inset-0 z-50 flex flex-col bg-white text-neutral-950 md:hidden"
        >
          <div className="flex h-16 items-center justify-between border-b border-neutral-200 px-5">
            <AlphaCarsLogo className="text-neutral-950" />
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-neutral-300 text-neutral-900 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-8 space-y-6">
            <nav className="space-y-1">
              {[
                { label: "Home", href: "/" },
                ...alphaCarsConfig.navLinks,
              ].map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="block border-b border-neutral-200 py-4 font-display text-xl font-semibold text-neutral-950 transition-colors hover:text-neutral-600"
                >
                  {link.label}
                </Link>
              ))}
            </nav>

            <div className="space-y-3 pt-4">
              <Link
                href={alphaCarsConfig.adminLoginHref}
                onClick={() => setMobileOpen(false)}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-neutral-950 text-sm font-semibold text-white hover:bg-neutral-800"
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                {alphaCarsConfig.adminLabel}
              </Link>
              <a
                href={alphaCarsConfig.phoneHref}
                className="flex h-11 w-full items-center justify-center rounded-full border border-neutral-950 text-sm font-semibold text-neutral-950"
              >
                Call Showroom · {alphaCarsConfig.phoneDisplay}
              </a>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
