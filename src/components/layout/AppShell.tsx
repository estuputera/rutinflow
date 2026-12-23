"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Sun,
  CheckSquare,
  Leaf,
  BarChart3,
  Clock,
  Target,
  Hourglass,
  Bell,
  MoonStar,
  Settings,
  Database,
  Download,
  Timer,
  Plus,
  Flag,
  LogOut,
  Menu,
  X,
  Cloud,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { cn, getTodayISO } from "@/lib/utils";
import { useAppData } from "@/context/AppDataContext";
import { useFocusTimer } from "@/context/FocusTimerContext";
import { QuickAddModal } from "@/components/modals/QuickAddModal";
import { EveningReviewModal } from "@/components/modals/EveningReviewModal";
import { PwaInstallBanner } from "@/components/pwa/PwaInstallPrompt";

const MAIN_NAV = [
  { href: "/", label: "Hari Ini", icon: Sun },
  { href: "/tugas", label: "Tugas", icon: CheckSquare },
  { href: "/jadwal", label: "Jadwal", icon: Clock },
  { href: "/habit", label: "Habit", icon: Leaf },
  { href: "/goals", label: "Goals", icon: Target },
  { href: "/rapor", label: "Rapor", icon: BarChart3 },
];

const MANAGE_NAV = [
  { href: "/tugas#countdown", label: "Hitung mundur", icon: Hourglass },
  { href: "/jadwal-sholat", label: "Jadwal sholat", icon: MoonStar },
  { href: "/pengaturan#notifikasi", label: "Notifikasi", icon: Bell },
];

const SETTINGS_NAV = [
  { href: "/pengaturan", label: "Umum", icon: Settings },
  { href: "/download", label: "Download App", icon: Download },
  { href: "/pengaturan#backup", label: "Data & backup", icon: Database },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const rawPathname = usePathname() || "/";
  // Normalisasi trailing slash agar kompatibel dengan Android Capacitor (output: export + trailingSlash: true)
  const pathname =
    rawPathname.length > 1 ? rawPathname.replace(/\/+$/, "") : rawPathname;
  const router = useRouter();
  const {
    loading,
    syncing,
    isAuthenticated,
    userEmail,
    syncError,
    clearSyncError,
    refreshCloudData,
    toastMessage,
    setQuickAddOpen,
    addTask,
    addHabit,
  } = useAppData();

  const { running: focusRunning, secondsLeft: focusSecondsLeft } =
    useFocusTimer();
  const focusClockLabel = `${String(Math.floor(focusSecondsLeft / 60)).padStart(
    2,
    "0"
  )}:${String(focusSecondsLeft % 60).padStart(2, "0")}`;

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickInput, setQuickInput] = useState("");
  const [quickType, setQuickType] = useState<"task" | "habit">("task");

  const isPublicRoute = pathname === "/login" || pathname === "/download";

  useEffect(() => {
    if (!loading && !isAuthenticated && !isPublicRoute) {
      router.replace("/login");
    }
  }, [loading, isAuthenticated, isPublicRoute, router]);

  // Fullscreen login page without app shell
  if (pathname === "/login") {
    return <>{children}</>;
  }

  // Allow /download publicly even before login
  if (pathname === "/download" && !isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#F4F7FB] text-slate-900">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </div>
      </div>
    );
  }

  // Pure Supabase Auth Guard
  if (loading || !isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#F4F7FB] flex flex-col items-center justify-center gap-3 p-6 text-slate-600">
        <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-md">
          <Flag className="w-6 h-6 fill-white" />
        </div>
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
          {loading ? "Menghubungkan ke Supabase..." : "Mengarahkan ke halaman login..."}
        </div>
      </div>
    );
  }

  const isHabitRoute = pathname.startsWith("/habit");
  const isRaporRoute = pathname.startsWith("/rapor");

  async function handleInlineQuickAdd(e: React.FormEvent) {
    e.preventDefault();
    const title = quickInput.trim();
    if (!title) {
      setQuickAddOpen(true);
      return;
    }
    if (quickType === "task") {
      await addTask({
        title,
        category: "kerjaan",
        priority: "medium",
        scheduled_date: getTodayISO(),
        estimated_minutes: 30,
      });
    } else {
      await addHabit({
        title,
        icon: "sparkles",
        color: "#16A34A",
        frequency: "daily",
        time_of_day: "pagi",
        monthly_target: 25,
      });
    }
    setQuickInput("");
  }

  return (
    <div className="min-h-screen bg-[#F4F7FB] text-slate-900 flex">
      {/* Desktop Sidebar (ala Rutin) */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200/80 z-30">
        <div className="p-5 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition">
              <Flag className="w-4 h-4 fill-white" />
            </div>
            <div>
              <span className="font-extrabold text-lg tracking-tight text-slate-900">
                RutinFlow
              </span>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => void refreshCloudData(false)}
            disabled={syncing}
            title={`Sinkronkan data Supabase (${userEmail})`}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200 transition cursor-pointer disabled:opacity-70"
          >
            <Cloud className="w-3 h-3" />
            <span>Cloud</span>
            <RefreshCw className={cn("w-2.5 h-2.5", syncing && "animate-spin")} />
          </button>
        </div>

        {/* + Tambah CTA */}
        <div className="px-4 pb-4">
          <button
            type="button"
            onClick={() => setQuickAddOpen(true)}
            className={cn(
              "w-full py-2.5 px-4 rounded-full font-semibold text-sm text-white shadow-sm flex items-center justify-center gap-2 transition cursor-pointer active:scale-[0.98]",
              isHabitRoute
                ? "bg-emerald-700 hover:bg-emerald-800"
                : "bg-blue-600 hover:bg-blue-700"
            )}
          >
            <Plus className="w-4 h-4" /> Tambah
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 space-y-5">
          <div className="space-y-1">
            {MAIN_NAV.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition",
                    active
                      ? item.href === "/habit"
                        ? "bg-emerald-50 text-emerald-800 font-semibold"
                        : "bg-blue-50 text-blue-700 font-semibold"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  )}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>

          <div>
            <p className="px-3.5 mb-1.5 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
              Atur
            </p>
            <div className="space-y-1">
              {MANAGE_NAV.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center gap-3 px-3.5 py-2 rounded-xl text-sm font-medium transition",
                      active
                        ? "bg-blue-50 text-blue-700 font-semibold"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    )}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          <div>
            <p className="px-3.5 mb-1.5 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
              Pengaturan
            </p>
            <div className="space-y-1">
              {SETTINGS_NAV.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center gap-3 px-3.5 py-2 rounded-xl text-sm font-medium transition",
                      active
                        ? "bg-blue-50 text-blue-700 font-semibold"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    )}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
              <Link
                href="/login"
                className="flex items-center gap-3 px-3.5 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>Akun Cloud</span>
              </Link>
            </div>
          </div>
        </nav>

        {/* Sticky Bottom Focus CTA */}
        <div className="p-4 border-t border-slate-100">
          <Link
            href="/fokus"
            className={cn(
              "w-full py-2.5 px-4 rounded-full text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-md shadow-indigo-200 transition active:scale-[0.98]",
              focusRunning
                ? "bg-emerald-600 hover:bg-emerald-700"
                : "bg-[#5B4BCE] hover:bg-[#4A3BB8]"
            )}
          >
            <Timer className={cn("w-4 h-4", focusRunning && "animate-pulse")} />
            {focusRunning ? `Fokus · ${focusClockLabel}` : "Mulai Fokus"}
          </Link>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="no-print lg:hidden fixed top-0 inset-x-0 h-14 bg-white/90 backdrop-blur-md border-b border-slate-200/80 z-30 px-4 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center">
            <Flag className="w-3.5 h-3.5 fill-white" />
          </div>
          <span className="font-extrabold text-base tracking-tight">RutinFlow</span>
        </Link>
        <div className="flex items-center gap-1.5">
          {focusRunning && (
            <Link
              href="/fokus"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#5B4BCE] text-white text-[11px] font-extrabold tabular-nums shadow-xs"
            >
              <Timer className="w-3.5 h-3.5 animate-pulse" />
              {focusClockLabel}
            </Link>
          )}
          <button
            type="button"
            onClick={() => void refreshCloudData(false)}
            disabled={syncing}
            title="Sinkronkan data cloud"
            aria-label="Sinkronkan data cloud"
            className="p-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={cn("w-4 h-4", syncing && "animate-spin")} />
          </button>
          <Link
            href="/jadwal"
            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700"
          >
            Jadwal
          </Link>
          <Link
            href="/goals"
            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700"
          >
            Goals
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="p-2 rounded-lg hover:bg-slate-100 text-slate-700"
            aria-label="Menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="no-print lg:hidden fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute top-14 right-3 w-64 bg-white rounded-2xl shadow-xl border border-slate-200 p-3 space-y-1"
          >
            {[
              { href: "/jadwal", label: "Time Blocking & Jadwal", icon: Clock },
              { href: "/goals", label: "Goals Mingguan & Bulanan", icon: Target },
              { href: "/jadwal-sholat", label: "Jadwal Sholat", icon: MoonStar },
              { href: "/pengaturan", label: "Pengaturan & Backup", icon: Settings },
              { href: "/download", label: "Download Desktop & HP", icon: Download },
              { href: "/login", label: "Akun Cloud", icon: LogOut },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  <Icon className="w-4 h-4 text-slate-500" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main
        className={cn(
          "flex-1 lg:pl-64 min-h-screen w-full",
          isRaporRoute ? "pb-28 lg:pb-12" : "pb-36 lg:pb-12",
          "pt-14 lg:pt-0"
        )}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 lg:py-7">
          <PwaInstallBanner />
          {syncError && (
            <div className="no-print mb-4 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-800 flex items-start justify-between gap-3">
              <div>
                <p className="font-bold">Gangguan Sinkronisasi Supabase</p>
                <p className="mt-0.5 leading-relaxed">{syncError}</p>
              </div>
              <button
                type="button"
                onClick={clearSyncError}
                className="text-rose-600 hover:text-rose-900 font-bold px-1.5 cursor-pointer"
              >
                ×
              </button>
            </div>
          )}
          {children}
        </div>
      </main>

      {/* Mobile Floating Quick-Add Bar (ala Rutin) */}
      {!isRaporRoute && pathname !== "/fokus" && (
        <form
          onSubmit={handleInlineQuickAdd}
          className="no-print lg:hidden fixed bottom-[72px] inset-x-3 z-30 bg-white rounded-full shadow-lg border border-slate-200/90 px-2 py-1.5 flex items-center gap-2"
        >
          <button
            type="button"
            onClick={() =>
              setQuickType((t) => (t === "task" ? "habit" : "task"))
            }
            className={cn(
              "px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0",
              quickType === "task"
                ? "bg-blue-50 text-blue-700"
                : "bg-emerald-50 text-emerald-700"
            )}
          >
            {quickType === "task" ? "Tugas" : "Habit"}
          </button>
          <input
            type="text"
            value={quickInput}
            onChange={(e) => setQuickInput(e.target.value)}
            placeholder={
              quickType === "task"
                ? "Tulis tugas cepat..."
                : "Tulis habit baru..."
            }
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400 min-w-0"
          />
          <button
            type="submit"
            className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm active:scale-95"
            aria-label="Tambah"
          >
            <Plus className="w-5 h-5" />
          </button>
        </form>
      )}

      {/* Mobile Bottom Nav */}
      <nav className="no-print lg:hidden fixed bottom-0 inset-x-0 h-16 bg-white border-t border-slate-200 z-30 px-2 grid grid-cols-5 items-center">
        <MobileNavItem href="/" label="Hari Ini" icon={Sun} active={pathname === "/"} />
        <MobileNavItem
          href="/tugas"
          label="Tugas"
          icon={CheckSquare}
          active={pathname.startsWith("/tugas")}
        />
        <div className="flex flex-col items-center justify-center -mt-6">
          <Link
            href="/fokus"
            className={cn(
              "w-12 h-12 rounded-full bg-[#5B4BCE] text-white flex items-center justify-center shadow-lg shadow-indigo-300 border-4 border-[#F4F7FB] active:scale-95 transition",
              pathname === "/fokus" && "ring-2 ring-indigo-400"
            )}
            aria-label="Fokus"
          >
            <Timer className="w-5 h-5" />
          </Link>
          <span className="text-[10px] font-semibold text-[#5B4BCE] mt-0.5">
            Fokus
          </span>
        </div>
        <MobileNavItem
          href="/habit"
          label="Habit"
          icon={Leaf}
          active={pathname.startsWith("/habit")}
        />
        <MobileNavItem
          href="/rapor"
          label="Rapor"
          icon={BarChart3}
          active={pathname.startsWith("/rapor")}
        />
      </nav>

      {/* Modals */}
      <QuickAddModal />
      <EveningReviewModal />

      {/* Toast Notification */}
      {toastMessage && (
        <div className="no-print fixed top-16 lg:top-6 right-4 z-50 bg-slate-900 text-white text-sm font-medium px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-2 animate-fade-in">
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
          {toastMessage}
        </div>
      )}
    </div>
  );
}

function MobileNavItem({
  href,
  label,
  icon: Icon,
  active,
}: {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "flex flex-col items-center justify-center gap-0.5 py-1",
        active ? "text-blue-600 font-semibold" : "text-slate-500"
      )}
    >
      <Icon className="w-5 h-5" />
      <span className="text-[10px]">{label}</span>
    </Link>
  );
}
