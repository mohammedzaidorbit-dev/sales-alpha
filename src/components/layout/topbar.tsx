"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Store,
  Sun,
  User,
} from "lucide-react";
import { adminPath,  APP_BRAND   } from "@/lib/constants";
import { ROLE_LABELS, can } from "@/lib/auth/permissions";
import { useDemoStoreVersion } from "@/lib/demo-store";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/services/notifications";
import { cn, formatDateTime } from "@/lib/utils";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { NotificationRow, UserRole } from "@/types/database";

interface TopbarProps {
  onOpenMobileMenu: () => void;
  businessName: string;
  userName: string;
  userEmail: string;
  userRole: UserRole;
  isDemoMode?: boolean;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "AS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Topbar({
  onOpenMobileMenu,
  businessName,
  userName,
  userEmail: _userEmail,
  userRole,
}: TopbarProps) {
  void _userEmail;
  const router = useRouter();
  const demoVersion = useDemoStoreVersion();
  const [searchQuery, setSearchQuery] = React.useState("");
  const [notifications, setNotifications] = React.useState<NotificationRow[]>([]);
  const [notifOpen, setNotifOpen] = React.useState(false);
  const [profileOpen, setProfileOpen] = React.useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = React.useState(false);
  const [isLoggingOut, setIsLoggingOut] = React.useState(false);
  const [isDark, setIsDark] = React.useState(false);

  const notifRef = React.useRef<HTMLDivElement>(null);
  const profileRef = React.useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((item) => !item.is_read).length;

  React.useEffect(() => {
    let active = true;
    listNotifications().then((rows) => {
      if (active) setNotifications(rows);
    });
    return () => {
      active = false;
    };
  }, [demoVersion]);

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
  };

  const handleSearchSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const query = searchQuery.trim();
    if (!query) return;
    router.push(`${adminPath("/products")}?search=${encodeURIComponent(query)}`);
  };

  const handleMarkAllRead = async () => {
    await markAllNotificationsRead();
    toast.success("All notifications marked as read");
  };

  const handleConfirmLogout = async () => {
    setIsLoggingOut(true);
    try {
      const resp = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });
      if (!resp.ok) {
        toast.error("Unable to sign out cleanly. Please try again.");
        return;
      }
      setLogoutConfirmOpen(false);
      toast.success(`Signed out of ${APP_BRAND.name}`);
      router.push(adminPath("/login"));
      router.refresh();
    } catch {
      toast.error("Unable to connect to authentication server.");
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <>
      <header className="print:hidden sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 dark:border-slate-800 dark:bg-slate-900/95">
        {/* Left: Mobile drawer trigger + Business Name */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 lg:hidden dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="hidden sm:flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 border border-slate-200/80 dark:bg-slate-800/70 dark:border-slate-700">
            <Store className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <span className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
              {businessName}
            </span>
          </div>
          <span className="text-sm font-bold text-slate-900 sm:hidden dark:text-white">
            {APP_BRAND.name}
          </span>
        </div>

        {/* Center: Global Search */}
        <form
          onSubmit={handleSearchSubmit}
          className="hidden md:flex flex-1 max-w-md mx-4"
        >
          <div className="relative w-full">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search products, SKU, invoices, customers..."
              aria-label="Global search"
              className="h-9.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-12 text-sm text-slate-800 placeholder:text-slate-400 transition-colors focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:focus:bg-slate-900"
            />
            <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 hidden rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-400 lg:inline-block dark:border-slate-700 dark:bg-slate-800">
              Ctrl K
            </kbd>
          </div>
        </form>

        {/* Right: Theme, Notifications, Profile & Logout */}
        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 dark:border-slate-700 dark:bg-slate-800/60">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              {ROLE_LABELS[userRole]}
            </span>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            title={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 cursor-pointer"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {/* Notifications Dropdown */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => {
                setNotifOpen((prev) => !prev);
                setProfileOpen(false);
              }}
              aria-label="Notifications"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 cursor-pointer"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white ring-2 ring-white dark:ring-slate-900">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl border border-slate-200 bg-white p-2 shadow-lg dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between px-3 py-2 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    Notifications
                  </span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 cursor-pointer"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {notifications.length === 0 ? (
                    <p className="px-3 py-6 text-center text-xs text-slate-400">
                      No notifications yet
                    </p>
                  ) : (
                    notifications.slice(0, 8).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => void markNotificationRead(item.id)}
                        className={cn(
                          "w-full rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer",
                          !item.is_read && "bg-indigo-50/50 dark:bg-indigo-950/30"
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                            {item.title}
                          </p>
                          {!item.is_read && (
                            <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-indigo-600" />
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {item.message}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-400">
                          {formatDateTime(item.created_at)}
                        </p>
                      </button>
                    ))
                  )}
                </div>
                <div className="border-t border-slate-100 pt-1.5 mt-1 dark:border-slate-800">
                  <Link
                    href={adminPath("/notifications")}
                    onClick={() => setNotifOpen(false)}
                    className="flex w-full items-center justify-center rounded-lg px-3 py-1.5 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/40"
                  >
                    View all notifications &amp; alerts →
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* Profile Menu */}
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => {
                setProfileOpen((prev) => !prev);
                setNotifOpen(false);
              }}
              className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white py-1 pl-1.5 pr-2.5 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 cursor-pointer"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-xs font-semibold text-white">
                {getInitials(userName)}
              </div>
              <div className="hidden text-left sm:block">
                <p className="text-xs font-semibold leading-none text-slate-800 dark:text-slate-100">
                  {userName}
                </p>
                <p className="mt-0.5 text-[11px] leading-none text-slate-500 dark:text-slate-400">
                  {ROLE_LABELS[userRole]}
                </p>
              </div>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-800 dark:bg-slate-900">
                <div className="border-b border-slate-100 px-3 py-2.5 dark:border-slate-800">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {userName}
                  </p>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {ROLE_LABELS[userRole]}
                  </p>
                </div>
                {can(userRole, "view", "settings") && (
                  <div className="py-1">
                    <Link
                      href={adminPath("/settings")}
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <User className="h-4 w-4 text-slate-400" />
                      Business Profile
                    </Link>
                    <Link
                      href={adminPath("/settings")}
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Settings className="h-4 w-4 text-slate-400" />
                      Workspace Settings
                    </Link>
                  </div>
                )}
                <div className="border-t border-slate-100 pt-1 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      setLogoutConfirmOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                    Log out
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Dedicated Logout Button */}
          <button
            type="button"
            onClick={() => setLogoutConfirmOpen(true)}
            aria-label="Log out"
            title="Log out"
            className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-rose-950/50 dark:hover:text-rose-400 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Logout</span>
          </button>
        </div>
      </header>

      <ConfirmDialog
        open={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        onConfirm={handleConfirmLogout}
        title="Sign out of AlphaStock?"
        description="Your current session will be ended and you will be returned to the sign-in page."
        confirmLabel="Log out"
        variant="danger"
        isLoading={isLoggingOut}
      />
    </>
  );
}
