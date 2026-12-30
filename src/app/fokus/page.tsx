"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  Timer,
  Flame,
  ShieldCheck,
  ShieldAlert,
  Bell,
  Volume2,
  VolumeX,
  MoonStar,
  Plus,
  X,
  Sparkles,
  Lock,
} from "lucide-react";
import { useAppData } from "@/context/AppDataContext";
import { useFocusTimer } from "@/context/FocusTimerContext";
import { CATEGORY_META, cn, isoTimestampToLocalDate } from "@/lib/utils";
import type { Category, FocusMode } from "@/types";

const PRESETS: { mode: FocusMode; label: string; minutes: number }[] = [
  { mode: "sprint", label: "Sprint 15m", minutes: 15 },
  { mode: "pomodoro", label: "Pomodoro 25m", minutes: 25 },
  { mode: "deep", label: "Deep Work 50m", minutes: 50 },
];

function FocusPageContent() {
  const searchParams = useSearchParams();
  const initialTaskId = searchParams.get("taskId") || "";
  const { state, showToast } = useAppData();
  const {
    mode,
    durationMin,
    secondsLeft,
    running,
    isSessionPureFocus,
    selectedTaskId,
    category,
    comboInfo,
    lastReward,
    dismissLastReward,
    prayerReminderEnabled,
    prayerSoundEnabled,
    setPrayerReminderEnabled,
    setPrayerSoundEnabled,
    prayerAlert,
    dismissPrayerAlert,
    pauseForPrayer,
    nextPrayer,
    pureFocusEnabled,
    setPureFocusEnabled,
    blockedDomains,
    addBlockedDomain,
    removeBlockedDomain,
    bridgePayload,
    selectPreset,
    setSelectedTaskId,
    setCategory,
    toggleRun,
    resetTimer,
    completeEarly,
  } = useFocusTimer();

  const [customMinInput, setCustomMinInput] = useState(String(durationMin));
  const [newDomain, setNewDomain] = useState("");
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelCountdown, setCancelCountdown] = useState(10);

  const openTasks = useMemo(
    () => state.tasks.filter((t) => !t.is_completed),
    [state.tasks]
  );

  // Pre-select task from query string if not currently running another task
  useEffect(() => {
    if (!initialTaskId || running) return;
    if (selectedTaskId !== initialTaskId) {
      setSelectedTaskId(initialTaskId);
    }
    const found = state.tasks.find((t) => t.id === initialTaskId);
    if (found) setCategory(found.category);
  }, [
    initialTaskId,
    running,
    selectedTaskId,
    state.tasks,
    setSelectedTaskId,
    setCategory,
  ]);

  // 10-second cooldown modal when canceling during Pure Focus Mode
  useEffect(() => {
    if (!cancelModalOpen) return;
    setCancelCountdown(10);
    const id = window.setInterval(() => {
      setCancelCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [cancelModalOpen]);

  function handleResetOrCancelClick() {
    if (running && isSessionPureFocus) {
      setCancelModalOpen(true);
      return;
    }
    resetTimer();
  }

  function handleAddDomain(e: React.FormEvent) {
    e.preventDefault();
    if (!newDomain.trim()) return;
    const ok = addBlockedDomain(newDomain);
    if (ok) {
      setNewDomain("");
      showToast("Domain ditambahkan ke daftar blokir");
    } else {
      showToast("Format domain tidak valid atau sudah ada");
    }
  }

  const totalSec = durationMin * 60;
  const elapsedSec = totalSec - secondsLeft;
  const pct = totalSec > 0 ? Math.min(100, (elapsedSec / totalSec) * 100) : 0;
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  const radius = 108;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (pct / 100) * circumference;

  const totalFocusMin = state.focusSessions
    .filter((f) => f.completed)
    .reduce((s, f) => s + f.duration_minutes, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Mode Fokus
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Timer Pomodoro &amp; Deep Work dengan Combo XP, Pengingat Adzan, dan
            fondasi Focus Bridge.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/70 text-amber-800 dark:text-amber-200 text-xs font-extrabold">
            <Flame className="w-4 h-4 text-orange-500 fill-orange-500" />
            <span>{comboInfo.badgeLabel}</span>
          </div>
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/70 text-indigo-700 dark:text-indigo-200 text-xs font-bold">
            <Timer className="w-4 h-4" /> Total: {(totalFocusMin / 60).toFixed(1)}{" "}
            jam
          </div>
        </div>
      </div>

      {/* Subtle 5-Minute Pre-Adzan Alert Banner (does NOT stop timer automatically) */}
      {prayerAlert && (
        <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-300 dark:border-emerald-700 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <MoonStar className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-emerald-900 dark:text-emerald-100">
                Pengingat Adzan {prayerAlert.name} ({prayerAlert.time})
              </p>
              <p className="text-xs text-emerald-700 dark:text-emerald-300">
                ±{prayerAlert.minutesRemaining} menit lagi menuju waktu sholat.
                Timer tetap berjalan — jeda kapan pun kamu siap.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={pauseForPrayer}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer transition"
            >
              Jeda untuk Sholat
            </button>
            <button
              type="button"
              onClick={dismissPrayerAlert}
              className="p-1.5 rounded-lg text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 cursor-pointer"
              aria-label="Tutup pengingat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Last Completed Session Reward Breakdown Card */}
      {lastReward && (
        <div className="rounded-2xl bg-gradient-to-r from-indigo-50 via-purple-50 to-amber-50 dark:from-indigo-950/60 dark:via-purple-950/50 dark:to-amber-950/40 border border-indigo-200 dark:border-indigo-800/70 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Sparkles className="w-5 h-5 text-indigo-600 dark:text-indigo-300 shrink-0 mt-0.5" />
            <div className="text-xs space-y-0.5">
              <p className="font-extrabold text-slate-900 dark:text-white text-sm">
                Sesi #{lastReward.sessionNumberToday} Selesai! +{lastReward.xpAwarded}{" "}
                XP &amp; +{lastReward.coinsAwarded} Koin
              </p>
              <p className="text-slate-600 dark:text-slate-300">
                Dasar: {lastReward.baseXp} XP / {lastReward.baseCoins} koin
                {lastReward.comboMultiplier > 1 && (
                  <span className="font-bold text-orange-600 dark:text-orange-400">
                    {" "}
                    · Combo {lastReward.comboMultiplier}x
                  </span>
                )}
                {lastReward.isPureFocus && lastReward.pureFocusBonusXp > 0 && (
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">
                    {" "}
                    · Fokus Murni (+{lastReward.pureFocusBonusXp} XP / +25%)
                  </span>
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={dismissLastReward}
            className="text-xs font-bold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Timer Card */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-xs flex flex-col items-center">
          {/* Combo & Pure Focus Status Badges */}
          <div className="flex flex-wrap justify-center items-center gap-2 mb-4">
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-extrabold bg-orange-50 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-800/70">
              {comboInfo.badgeLabel}
            </span>
            {isSessionPureFocus && (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-extrabold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70">
                <Lock className="w-3 h-3" /> Fokus Murni +25% XP
              </span>
            )}
          </div>

          {/* Preset Pills */}
          <div className="flex flex-wrap justify-center items-center gap-2 mb-6">
            {PRESETS.map((p) => (
              <button
                key={p.mode}
                type="button"
                onClick={() => {
                  selectPreset(p.mode, p.minutes);
                  setCustomMinInput(String(p.minutes));
                }}
                className={cn(
                  "px-4 py-1.5 rounded-full text-xs font-bold transition cursor-pointer",
                  mode === p.mode
                    ? "bg-[#5B4BCE] text-white shadow-sm"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                )}
              >
                {p.label}
              </button>
            ))}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const mins = Number(customMinInput);
                if (mins >= 1 && mins <= 240) {
                  selectPreset("custom", mins);
                }
              }}
              className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 rounded-full px-2.5 py-1"
            >
              <input
                type="number"
                min={1}
                max={240}
                value={customMinInput}
                onChange={(e) => setCustomMinInput(e.target.value)}
                className="w-11 bg-transparent text-xs font-bold text-slate-700 dark:text-slate-200 text-center outline-none"
                aria-label="Menit kustom"
              />
              <button
                type="submit"
                className="text-[11px] font-bold text-[#5B4BCE] dark:text-indigo-300 hover:underline cursor-pointer"
              >
                Set (m)
              </button>
            </form>
          </div>

          {/* Circular Progress Ring */}
          <div className="relative w-64 h-64 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 240 240">
              <circle
                cx="120"
                cy="120"
                r={radius}
                stroke="currentColor"
                className="text-indigo-50 dark:text-slate-800"
                strokeWidth="12"
                fill="none"
              />
              <circle
                cx="120"
                cy="120"
                r={radius}
                stroke={isSessionPureFocus ? "#10B981" : "#5B4BCE"}
                strokeWidth="12"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white tabular-nums">
                {mm}:{ss}
              </span>
              <span className="mt-2 px-3 py-0.5 rounded-full text-xs font-bold bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300">
                {CATEGORY_META[category].label}
              </span>
              <span className="mt-1 text-[10px] font-semibold text-slate-400 dark:text-slate-500">
                Sesi #{comboInfo.currentSessionNumber} hari ini (
                {comboInfo.multiplier}x)
              </span>
            </div>
          </div>

          {/* Controls */}
          <div className="mt-6 flex items-center gap-3">
            <button
              type="button"
              onClick={handleResetOrCancelClick}
              className="p-3 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              aria-label={running && isSessionPureFocus ? "Batalkan Sesi" : "Reset"}
              title={running && isSessionPureFocus ? "Batalkan Sesi" : "Reset"}
            >
              <RotateCcw className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={toggleRun}
              className="px-8 py-3.5 rounded-full bg-[#5B4BCE] hover:bg-[#4A3BB8] text-white font-bold text-sm flex items-center gap-2 shadow-lg shadow-indigo-200 dark:shadow-indigo-950/60 cursor-pointer active:scale-95 transition"
            >
              {running ? (
                <>
                  <Pause className="w-5 h-5" /> Jeda
                </>
              ) : (
                <>
                  <Play className="w-5 h-5" /> Mulai Fokus
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => void completeEarly()}
              title="Catat sesi selesai sekarang"
              className="p-3 rounded-full bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 cursor-pointer"
            >
              <CheckCircle2 className="w-5 h-5" />
            </button>
          </div>

          {/* Persistent Timer Indicator */}
          <div className="mt-4 inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/70 px-3 py-1.5 rounded-full text-center">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>
              Timer tersimpan permanen — tetap berjalan walau HP mati atau tab
              ditutup
            </span>
          </div>

          {/* Context Selectors */}
          <div className="mt-6 w-full grid grid-cols-1 sm:grid-cols-2 gap-3 pt-6 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                Fokus untuk Tugas (Opsional)
              </label>
              <select
                value={selectedTaskId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedTaskId(id);
                  const found = state.tasks.find((t) => t.id === id);
                  if (found) setCategory(found.category);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm bg-white dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="">Sesi fokus umum</option>
                {openTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    [{CATEGORY_META[t.category].label}] {t.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                Kategori Waktu
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Category)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm bg-white dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="kerjaan">Kerjaan</option>
                <option value="kuliah">Kuliah</option>
                <option value="pribadi">Pribadi</option>
              </select>
            </div>
          </div>

          {/* Combo Guide Strip */}
          <div className="mt-4 w-full grid grid-cols-3 gap-2 text-center text-[11px]">
            {[
              { n: 1, label: "Sesi #1", mult: "1x", active: comboInfo.currentSessionNumber === 1 },
              { n: 2, label: "Sesi #2", mult: "1.25x", active: comboInfo.currentSessionNumber === 2 },
              { n: 3, label: "Sesi #3+", mult: "1.5x", active: comboInfo.currentSessionNumber >= 3 },
            ].map((step) => (
              <div
                key={step.n}
                className={cn(
                  "rounded-xl py-2 px-2 border transition",
                  step.active
                    ? "bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 font-extrabold"
                    : "bg-slate-50 dark:bg-slate-800/60 border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400"
                )}
              >
                <div>{step.label}</div>
                <div className="text-xs font-extrabold">{step.mult} XP &amp; Koin</div>
              </div>
            ))}
          </div>
        </section>

        {/* Right Column: Prayer Integration + Focus Bridge + History */}
        <div className="lg:col-span-5 space-y-5">
          {/* Feature 4: Prayer Reminder Integration */}
          <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Bell className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-bold text-slate-900 dark:text-white text-sm">
                    Pengingat 5 Menit Sebelum Adzan
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {nextPrayer
                      ? `Sholat berikutnya: ${nextPrayer.name} (${nextPrayer.time})`
                      : "Memuat jadwal sholat..."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={prayerReminderEnabled}
                onClick={() => setPrayerReminderEnabled(!prayerReminderEnabled)}
                className={cn(
                  "w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 cursor-pointer",
                  prayerReminderEnabled
                    ? "bg-emerald-600"
                    : "bg-slate-300 dark:bg-slate-700"
                )}
              >
                <span
                  className={cn(
                    "block w-5 h-5 rounded-full bg-white shadow-xs transition-transform",
                    prayerReminderEnabled ? "translate-x-5" : "translate-x-0"
                  )}
                />
              </button>
            </div>

            {prayerReminderEnabled && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
                  {prayerSoundEnabled ? (
                    <Volume2 className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                  )}
                  Suara chime lembut saat pengingat
                </span>
                <button
                  type="button"
                  onClick={() => setPrayerSoundEnabled(!prayerSoundEnabled)}
                  className={cn(
                    "px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer transition",
                    prayerSoundEnabled
                      ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                  )}
                >
                  {prayerSoundEnabled ? "Aktif" : "Senyap"}
                </button>
              </div>
            )}
          </section>

          {/* Feature 5: Focus Bridge (Pure Focus & Blocked Domains) */}
          <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-bold text-slate-900 dark:text-white text-sm">
                    Mode Fokus Murni (Daftar Blokir)
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Bonus <strong className="text-emerald-600 dark:text-emerald-400">+25% XP</strong>{" "}
                    &amp; siap dibaca Chrome/Edge Extension
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={pureFocusEnabled}
                onClick={() => setPureFocusEnabled(!pureFocusEnabled)}
                className={cn(
                  "w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 cursor-pointer",
                  pureFocusEnabled
                    ? "bg-indigo-600"
                    : "bg-slate-300 dark:bg-slate-700"
                )}
              >
                <span
                  className={cn(
                    "block w-5 h-5 rounded-full bg-white shadow-xs transition-transform",
                    pureFocusEnabled ? "translate-x-5" : "translate-x-0"
                  )}
                />
              </button>
            </div>

            {/* Domain Blocklist Editor */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap gap-1.5">
                {blockedDomains.map((domain) => (
                  <span
                    key={domain}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                  >
                    {domain}
                    <button
                      type="button"
                      onClick={() => removeBlockedDomain(domain)}
                      className="text-slate-400 hover:text-rose-500 cursor-pointer"
                      aria-label={`Hapus ${domain}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>

              <form onSubmit={handleAddDomain} className="flex gap-2">
                <input
                  value={newDomain}
                  onChange={(e) => setNewDomain(e.target.value)}
                  placeholder="Tambah domain (mis. reddit.com)"
                  className="flex-1 min-w-0 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs dark:text-slate-100 outline-none focus:border-indigo-500"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" /> Tambah
                </button>
              </form>
            </div>

            {/* Live Focus Bridge Status Indicator */}
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-700/70 px-3 py-2 text-[10px] font-mono text-slate-500 dark:text-slate-400 flex items-center justify-between gap-2">
              <span className="truncate">
                Bridge:{" "}
                <strong
                  className={
                    bridgePayload.isFocusActive
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-slate-600 dark:text-slate-300"
                  }
                >
                  {bridgePayload.isFocusActive ? "ACTIVE" : "IDLE"}
                </strong>{" "}
                · {bridgePayload.blockedDomains.length} domain
              </span>
              {bridgePayload.isFocusActive && (
                <span>{bridgePayload.remainingMinutes}m</span>
              )}
            </div>
          </section>

          {/* Focus History */}
          <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-4">
            <h2 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2">
              <Timer className="w-4 h-4 text-[#5B4BCE]" /> Riwayat Sesi Fokus
            </h2>

            {state.focusSessions.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                Belum ada sesi fokus tercatat.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                {state.focusSessions.slice(0, 15).map((fs) => {
                  const cat = CATEGORY_META[fs.category];
                  const task = state.tasks.find((t) => t.id === fs.task_id);
                  return (
                    <div
                      key={fs.id}
                      className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-700/60 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                          {task ? task.title : `Sesi Fokus ${cat.label}`}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {isoTimestampToLocalDate(fs.started_at)} · {cat.label}{" "}
                          · {fs.mode}
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 text-xs font-extrabold shrink-0">
                        {fs.duration_minutes} m
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* 10-Second Cooldown Confirmation Modal (Pure Focus Mode) */}
      {cancelModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl shadow-2xl max-w-sm w-full p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-50 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 dark:text-white text-base">
                  Batalkan Mode Fokus Murni?
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Bonus +25% XP &amp; progres combo sesi ini tidak akan tercatat.
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 p-3 text-center">
              <p className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                {cancelCountdown > 0
                  ? `Tunggu ${cancelCountdown} detik untuk berpikir ulang...`
                  : "Tombol pembatalan sekarang sudah dibuka."}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setCancelModalOpen(false)}
                className="py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
              >
                Lanjut Fokus
              </button>
              <button
                type="button"
                disabled={cancelCountdown > 0}
                onClick={() => {
                  resetTimer();
                  setCancelModalOpen(false);
                }}
                className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-500 text-white text-xs font-bold transition cursor-pointer disabled:cursor-not-allowed"
              >
                {cancelCountdown > 0
                  ? `Tetap Batalkan (${cancelCountdown})`
                  : "Tetap Batalkan"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function FokusPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-sm text-slate-400">Memuat timer fokus...</div>
      }
    >
      <FocusPageContent />
    </Suspense>
  );
}
