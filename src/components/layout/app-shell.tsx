"use client";

import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Shield,
  LayoutDashboard,
  ListChecks,
  ClipboardCheck,
  ShieldAlert,
  Search,
  Puzzle,
  CalendarClock,
  Trophy,
  User,
  LockKeyhole,
  LogOut,
  Menu,
  X,
  Zap,
  PanelLeftClose,
  PanelLeftOpen,
  GripVertical,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn, formatXp } from "@/lib/utils";
import { getLevelInfo } from "@/lib/gamification/levels";
import { Badge } from "@/components/ui/badge";
import type { SessionContext } from "@/lib/auth/session";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/tasks", label: "Training Tasks", icon: ListChecks },
  { href: "/quizzes", label: "Quizzes & Tests", icon: ClipboardCheck },
  { href: "/scenarios", label: "Cyber Scenarios", icon: ShieldAlert },
  { href: "/investigations", label: "Mystery Investigations", icon: Search },
  { href: "/puzzles", label: "Cyber Puzzles", icon: Puzzle },
  { href: "/monthly", label: "Monthly Challenges", icon: CalendarClock },
  { href: "/leaderboards", label: "Leaderboards", icon: Trophy },
  { href: "/profile", label: "My Profile", icon: User },
];

const SIDEBAR_STORAGE_KEY = "cyberquest_sidebar_width";
const DEFAULT_SIDEBAR_WIDTH = 256;
const COLLAPSED_SIDEBAR_WIDTH = 76;
const MIN_EXPANDED_WIDTH = 192;
const MAX_SIDEBAR_WIDTH = 420;

const widthListeners = new Set<() => void>();

function subscribeSidebarWidth(callback: () => void) {
  widthListeners.add(callback);
  window.addEventListener("storage", callback);
  return () => {
    widthListeners.delete(callback);
    window.removeEventListener("storage", callback);
  };
}

function getSidebarWidthSnapshot(): number {
  if (typeof window === "undefined") return DEFAULT_SIDEBAR_WIDTH;
  const raw = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
  const parsed = raw ? Number(raw) : NaN;
  if (!Number.isFinite(parsed)) return DEFAULT_SIDEBAR_WIDTH;
  if (parsed <= COLLAPSED_SIDEBAR_WIDTH + 10) return COLLAPSED_SIDEBAR_WIDTH;
  return Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_EXPANDED_WIDTH, parsed));
}

function persistSidebarWidth(width: number) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(Math.round(width)));
  widthListeners.forEach((cb) => cb());
}

export function AppShell({
  session,
  children,
}: {
  session: SessionContext;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [dragWidth, setDragWidth] = useState<number | null>(null);
  const draggingRef = useRef(false);

  const storedWidth = useSyncExternalStore(
    subscribeSidebarWidth,
    getSidebarWidthSnapshot,
    () => DEFAULT_SIDEBAR_WIDTH
  );

  const sidebarWidth = dragWidth ?? storedWidth;
  const isCollapsed = sidebarWidth <= COLLAPSED_SIDEBAR_WIDTH + 10;

  const levelInfo = getLevelInfo(session.profile.total_xp);

  const handleDragMove = useCallback((clientX: number) => {
    if (clientX < 135) {
      setDragWidth(COLLAPSED_SIDEBAR_WIDTH);
    } else {
      const clamped = Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_EXPANDED_WIDTH, clientX));
      setDragWidth(clamped);
    }
  }, []);

  useEffect(() => {
    function onPointerMove(e: PointerEvent) {
      if (!draggingRef.current) return;
      handleDragMove(e.clientX);
    }

    function onPointerUp(e: PointerEvent) {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      document.body.classList.remove("select-none");
      const finalWidth =
        e.clientX < 135
          ? COLLAPSED_SIDEBAR_WIDTH
          : Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_EXPANDED_WIDTH, e.clientX));
      persistSidebarWidth(finalWidth);
      setDragWidth(null);
    }

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [handleDragMove]);

  function startResize(e: React.PointerEvent) {
    e.preventDefault();
    draggingRef.current = true;
    document.body.classList.add("select-none");
    handleDragMove(e.clientX);
  }

  function toggleCollapse() {
    persistSidebarWidth(isCollapsed ? DEFAULT_SIDEBAR_WIDTH : COLLAPSED_SIDEBAR_WIDTH);
  }

  async function handleLogout() {
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  function renderNavContent(compact: boolean) {
    return (
      <div className={cn("flex h-full flex-col justify-between", compact ? "p-2.5" : "p-4")}>
        <div className="space-y-6">
          <div className={cn("flex items-center", compact ? "justify-center" : "justify-between px-2 py-1")}>
            <Link
              href="/dashboard"
              className="flex items-center gap-3 min-w-0"
              onClick={() => setMobileOpen(false)}
              title="CyberQuest Dashboard"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/30 bg-white text-black">
                <Shield className="h-5 w-5" />
              </div>
              {!compact && (
                <div className="min-w-0">
                  <div className="text-base font-bold tracking-tight text-white truncate">
                    Cyber<span className="text-neutral-400">Quest</span>
                  </div>
                  <div className="text-[11px] font-mono text-neutral-500 truncate">
                    OPS TRAINING PLATFORM
                  </div>
                </div>
              )}
            </Link>

            {!compact && (
              <button
                type="button"
                onClick={toggleCollapse}
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
                className="hidden lg:inline-flex rounded-md p-1.5 text-neutral-400 hover:bg-neutral-900 hover:text-white transition-colors cursor-pointer"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            )}
          </div>

          {compact && (
            <div className="hidden lg:flex justify-center">
              <button
                type="button"
                onClick={toggleCollapse}
                title="Expand sidebar"
                aria-label="Expand sidebar"
                className="rounded-md p-2 text-neutral-400 hover:bg-neutral-900 hover:text-white transition-colors cursor-pointer"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            </div>
          )}

          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={compact ? item.label : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "click-press flex items-center rounded-lg py-2.5 text-sm font-medium transition-all duration-200",
                    compact ? "justify-center px-2" : "gap-3 px-3",
                    active
                      ? "bg-white text-black font-semibold shadow-sm shadow-white/10"
                      : "text-neutral-400 hover:bg-neutral-900 hover:text-white border border-transparent",
                    !compact && active && "translate-x-1",
                    !compact && !active && "hover:translate-x-0.5"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!compact && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}

            {session.role === "super_admin" && (
              <div className="pt-3 mt-3 border-t border-neutral-800">
                <Link
                  href="/admin"
                  title={compact ? "Super Admin" : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "click-press flex items-center rounded-lg py-2.5 text-sm font-medium transition-all duration-200",
                    compact ? "justify-center px-2" : "gap-3 px-3",
                    pathname.startsWith("/admin")
                      ? "bg-white text-black font-semibold"
                      : "text-neutral-200 hover:bg-neutral-900 hover:text-white border border-neutral-800",
                    !compact && pathname.startsWith("/admin") && "translate-x-1"
                  )}
                >
                  <LockKeyhole className="h-4 w-4 shrink-0" />
                  {!compact && <span className="truncate">Super Admin</span>}
                </Link>
              </div>
            )}
          </nav>
        </div>

        <div className="space-y-3 border-t border-neutral-800 pt-4">
          {!compact ? (
            <div className="rounded-lg border border-neutral-800 bg-black p-3">
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="font-semibold text-white truncate">
                  @{session.profile.username}
                </span>
                <Badge variant="default" className="text-[10px] px-2 py-0 shrink-0">
                  Lvl {levelInfo.current.level}
                </Badge>
              </div>
              <div className="mt-1 text-xs text-neutral-400 truncate">
                {levelInfo.current.title}
              </div>
              <div className="mt-2 flex items-center gap-1.5 text-xs font-mono text-white">
                <Zap className="h-3.5 w-3.5 shrink-0" />
                <span>{formatXp(session.profile.total_xp)} XP</span>
              </div>
            </div>
          ) : (
            <div
              title={`@${session.profile.username} • ${formatXp(session.profile.total_xp)} XP`}
              className="flex justify-center"
            >
              <Badge variant="default" className="text-[10px] px-1.5 py-0.5 font-mono">
                L{levelInfo.current.level}
              </Badge>
            </div>
          )}

          <button
            onClick={handleLogout}
            disabled={signingOut}
            title={compact ? "Sign Out" : undefined}
            className={cn(
              "click-press flex w-full items-center rounded-lg py-2 text-sm text-neutral-400 hover:bg-neutral-900 hover:text-white transition-colors cursor-pointer",
              compact ? "justify-center px-2" : "gap-2.5 px-3"
            )}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!compact && <span>{signingOut ? "Signing out..." : "Sign Out"}</span>}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cyber-grid flex">
      {/* Resizable Desktop Side Flex Box */}
      <aside
        style={{ width: `${sidebarWidth}px` }}
        className={cn(
          "hidden lg:block shrink-0 border-r border-neutral-800 bg-[#050505] sticky top-0 h-screen overflow-y-auto relative",
          dragWidth === null && "transition-[width] duration-200 ease-out"
        )}
      >
        {renderNavContent(isCollapsed)}

        {/* Drag-to-Resize Handle */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize navigation sidebar"
          aria-valuemin={COLLAPSED_SIDEBAR_WIDTH}
          aria-valuemax={MAX_SIDEBAR_WIDTH}
          aria-valuenow={sidebarWidth}
          tabIndex={0}
          title="Drag to resize • Double-click to reset"
          onPointerDown={startResize}
          onDoubleClick={() => persistSidebarWidth(DEFAULT_SIDEBAR_WIDTH)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") {
              e.preventDefault();
              const next =
                sidebarWidth - 16 < MIN_EXPANDED_WIDTH
                  ? COLLAPSED_SIDEBAR_WIDTH
                  : sidebarWidth - 16;
              persistSidebarWidth(next);
            } else if (e.key === "ArrowRight") {
              e.preventDefault();
              const next = isCollapsed
                ? MIN_EXPANDED_WIDTH
                : Math.min(MAX_SIDEBAR_WIDTH, sidebarWidth + 16);
              persistSidebarWidth(next);
            }
          }}
          className={cn(
            "group absolute top-0 right-0 h-full w-2 cursor-col-resize flex items-center justify-center transition-colors z-20",
            dragWidth !== null ? "bg-white/25" : "hover:bg-white/15"
          )}
        >
          <div
            className={cn(
              "flex h-10 w-3 items-center justify-center rounded-full border border-neutral-700 bg-black text-neutral-400 opacity-0 group-hover:opacity-100 transition-opacity",
              dragWidth !== null && "opacity-100 border-white text-white"
            )}
          >
            <GripVertical className="h-3 w-3" />
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-[#050505] border-r border-neutral-800 h-full overflow-y-auto pb-[env(safe-area-inset-bottom)]">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-2 text-neutral-400 hover:text-white"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
            {renderNavContent(false)}
          </aside>
        </div>
      )}

      {/* Flexible Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-14 border-b border-neutral-800 bg-black/90 backdrop-blur-md px-3 sm:px-4 lg:px-8 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg border border-neutral-800 p-2.5 text-neutral-200 hover:bg-neutral-900 shrink-0"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <Link href="/dashboard" className="lg:hidden font-bold text-sm tracking-tight text-white truncate">
              Cyber<span className="text-neutral-400">Quest</span>
            </Link>
            <div className="text-xs font-mono text-neutral-400 hidden lg:block">
              CYBERQUEST // {pathname.replace("/", "").toUpperCase() || "DASHBOARD"}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {session.role === "super_admin" && (
              <Link href="/admin">
                <Badge variant="default" className="cursor-pointer hover:bg-neutral-200">
                  <LockKeyhole className="h-3 w-3" />
                  <span className="hidden sm:inline">Super Admin</span>
                  <span className="sm:hidden">Admin</span>
                </Badge>
              </Link>
            )}
            <Link
              href="/profile"
              className="flex items-center gap-1.5 sm:gap-2 rounded-full border border-neutral-800 bg-[#0a0a0a] px-2.5 sm:px-3 py-1.5 text-xs text-neutral-200 hover:border-white/50 transition-colors"
            >
              <span className="h-2 w-2 rounded-full bg-white shrink-0" />
              <span className="font-medium max-w-[80px] sm:max-w-none truncate">
                {session.profile.username}
              </span>
              <span className="text-neutral-600 hidden xs:inline">|</span>
              <span className="font-mono text-white shrink-0">
                {formatXp(session.profile.total_xp)} XP
              </span>
            </Link>
          </div>
        </header>

        <main className="flex-1 px-3.5 py-5 pb-24 sm:px-4 sm:py-6 lg:px-8 lg:py-8 max-w-7xl w-full mx-auto">
          {children}
        </main>

        {/* Mobile Bottom Quick-Navigation Bar */}
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-neutral-800 bg-black/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
        >
          <div className="grid grid-cols-5 h-16">
            {[
              { href: "/dashboard", label: "Home", icon: LayoutDashboard },
              { href: "/tasks", label: "Tasks", icon: ListChecks },
              { href: "/quizzes", label: "Quizzes", icon: ClipboardCheck },
              { href: "/scenarios", label: "Scenarios", icon: ShieldAlert },
              { href: "/leaderboards", label: "Ranks", icon: Trophy },
            ].map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "click-press flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors",
                    active ? "text-white" : "text-neutral-500 hover:text-neutral-300"
                  )}
                >
                  <Icon className={cn("h-4 w-4", active && "scale-110")} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
