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
  const { state } = useAppData();
  const {
    mode,
    durationMin,
    secondsLeft,
    running,
    selectedTaskId,
    category,
    selectPreset,
    setSelectedTaskId,
    setCategory,
    toggleRun,
    resetTimer,
    completeEarly,
  } = useFocusTimer();

  const [customMinInput, setCustomMinInput] = useState(String(durationMin));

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
  }, [initialTaskId, running, selectedTaskId, state.tasks, setSelectedTaskId, setCategory]);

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
          <h1 className="text-2xl font-extrabold text-slate-900">Mode Fokus</h1>
          <p className="text-sm text-slate-500">
            Timer Pomodoro &amp; Deep Work yang tetap berjalan di latar belakang
            meski pindah halaman, tab ditutup, atau HP mati.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-bold">
          <Flame className="w-4 h-4" /> Total Fokus:{" "}
          {(totalFocusMin / 60).toFixed(1)} jam
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Timer Card */}
        <section className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-xs flex flex-col items-center">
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
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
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
              className="inline-flex items-center gap-1 bg-slate-100 rounded-full px-2.5 py-1"
            >
              <input
                type="number"
                min={1}
                max={240}
                value={customMinInput}
                onChange={(e) => setCustomMinInput(e.target.value)}
                className="w-11 bg-transparent text-xs font-bold text-slate-700 text-center outline-none"
                aria-label="Menit kustom"
              />
              <button
                type="submit"
                className="text-[11px] font-bold text-[#5B4BCE] hover:underline cursor-pointer"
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
                stroke="#EEF2FF"
                strokeWidth="12"
                fill="none"
              />
              <circle
                cx="120"
                cy="120"
                r={radius}
                stroke="#5B4BCE"
                strokeWidth="12"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-5xl font-extrabold tracking-tight text-slate-900 tabular-nums">
                {mm}:{ss}
              </span>
              <span className="mt-2 px-3 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700">
                {CATEGORY_META[category].label}
              </span>
            </div>
          </div>

          {/* Controls */}
          <div className="mt-6 flex items-center gap-3">
            <button
              type="button"
              onClick={resetTimer}
              className="p-3 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              aria-label="Reset"
            >
              <RotateCcw className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={toggleRun}
              className="px-8 py-3.5 rounded-full bg-[#5B4BCE] hover:bg-[#4A3BB8] text-white font-bold text-sm flex items-center gap-2 shadow-lg shadow-indigo-200 cursor-pointer active:scale-95 transition"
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
              className="p-3 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 cursor-pointer"
            >
              <CheckCircle2 className="w-5 h-5" />
            </button>
          </div>

          {/* Persistent Timer Indicator */}
          <div className="mt-4 inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-3 py-1.5 rounded-full">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>
              Timer tersimpan permanen — tetap berjalan walau HP mati atau tab ditutup
            </span>
          </div>

          {/* Context Selectors */}
          <div className="mt-6 w-full grid grid-cols-1 sm:grid-cols-2 gap-3 pt-6 border-t border-slate-100">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">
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
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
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
              <label className="block text-xs font-semibold text-slate-500 mb-1">
                Kategori Waktu
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Category)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="kerjaan">Kerjaan</option>
                <option value="kuliah">Kuliah</option>
                <option value="pribadi">Pribadi</option>
              </select>
            </div>
          </div>
        </section>

        {/* Focus History */}
        <section className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs space-y-4">
          <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
            <Timer className="w-4 h-4 text-[#5B4BCE]" /> Riwayat Sesi Fokus
          </h2>

          {state.focusSessions.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              Belum ada sesi fokus tercatat.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {state.focusSessions.slice(0, 15).map((fs) => {
                const cat = CATEGORY_META[fs.category];
                const task = state.tasks.find((t) => t.id === fs.task_id);
                return (
                  <div
                    key={fs.id}
                    className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-800 truncate">
                        {task ? task.title : `Sesi Fokus ${cat.label}`}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {isoTimestampToLocalDate(fs.started_at)} · {cat.label} ·{" "}
                        {fs.mode}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-extrabold shrink-0">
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
