"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Play, Pause, RotateCcw, CheckCircle2, Timer, Flame } from "lucide-react";
import { useAppData } from "@/context/AppDataContext";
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
  const { state, addFocusSession } = useAppData();

  const [mode, setMode] = useState<FocusMode>("pomodoro");
  const [durationMin, setDurationMin] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState(initialTaskId);
  const [category, setCategory] = useState<Category>("kerjaan");

  const startedAtRef = useRef<string | null>(null);
  const endTimeMsRef = useRef<number | null>(null);
  const sessionCompletedRef = useRef<boolean>(false);

  const openTasks = useMemo(
    () => state.tasks.filter((t) => !t.is_completed),
    [state.tasks]
  );

  // Sync category when selecting a task
  useEffect(() => {
    if (!selectedTaskId) return;
    const found = state.tasks.find((t) => t.id === selectedTaskId);
    if (found) setCategory(found.category);
  }, [selectedTaskId, state.tasks]);

  const completeSession = useCallback(
    async (mins: number) => {
      if (sessionCompletedRef.current) return;
      sessionCompletedRef.current = true;
      endTimeMsRef.current = null;
      setRunning(false);

      const actualMins = Math.max(1, mins);
      await addFocusSession({
        task_id: selectedTaskId || null,
        category,
        started_at: startedAtRef.current || new Date().toISOString(),
        ended_at: new Date().toISOString(),
        duration_minutes: actualMins,
        mode,
        completed: true,
      });
      startedAtRef.current = null;

      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        try {
          new Notification("RutinFlow — Sesi Fokus Selesai!", {
            body: `Hebat! Kamu menyelesaikan ${actualMins} menit fokus (${CATEGORY_META[category].label}).`,
          });
        } catch {
          // Ignore notification errors in mobile WebView
        }
      }
    },
    [addFocusSession, selectedTaskId, category, mode]
  );

  // Wall-clock accurate interval (tetap akurat walau tab/layar HP sempat tidur)
  useEffect(() => {
    if (!running) return;

    const id = window.setInterval(() => {
      if (!endTimeMsRef.current) return;
      const remaining = Math.max(
        0,
        Math.ceil((endTimeMsRef.current - Date.now()) / 1000)
      );
      setSecondsLeft(remaining);
      if (remaining <= 0) {
        window.clearInterval(id);
        void completeSession(durationMin);
      }
    }, 500);

    return () => window.clearInterval(id);
  }, [running, durationMin, completeSession]);

  function selectPreset(p: (typeof PRESETS)[number]) {
    setRunning(false);
    setMode(p.mode);
    setDurationMin(p.minutes);
    setSecondsLeft(p.minutes * 60);
    startedAtRef.current = null;
    endTimeMsRef.current = null;
    sessionCompletedRef.current = false;
  }

  function toggleRun() {
    if (running) {
      // Pause: freeze remaining seconds
      if (endTimeMsRef.current) {
        const remaining = Math.max(
          0,
          Math.ceil((endTimeMsRef.current - Date.now()) / 1000)
        );
        setSecondsLeft(remaining);
      }
      endTimeMsRef.current = null;
      setRunning(false);
      return;
    }

    // Start / Resume
    const startSec = secondsLeft <= 0 ? durationMin * 60 : secondsLeft;
    if (secondsLeft <= 0) {
      setSecondsLeft(startSec);
    }
    if (!startedAtRef.current) {
      startedAtRef.current = new Date().toISOString();
    }
    sessionCompletedRef.current = false;
    endTimeMsRef.current = Date.now() + startSec * 1000;
    setRunning(true);
  }

  function resetTimer() {
    setRunning(false);
    setSecondsLeft(durationMin * 60);
    startedAtRef.current = null;
    endTimeMsRef.current = null;
    sessionCompletedRef.current = false;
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
          <h1 className="text-2xl font-extrabold text-slate-900">Mode Fokus</h1>
          <p className="text-sm text-slate-500">
            Timer Pomodoro & Deep Work yang langsung mencatat progres ke XP dan
            Integrate Sheet.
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
          <div className="flex flex-wrap justify-center gap-2 mb-6">
            {PRESETS.map((p) => (
              <button
                key={p.mode}
                type="button"
                onClick={() => selectPreset(p)}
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
              onClick={async () => {
                sessionCompletedRef.current = false;
                const doneMins = Math.max(
                  1,
                  Math.round(elapsedSec / 60) || durationMin
                );
                await completeSession(doneMins);
                setSecondsLeft(durationMin * 60);
              }}
              title="Catat sesi selesai sekarang"
              className="p-3 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 cursor-pointer"
            >
              <CheckCircle2 className="w-5 h-5" />
            </button>
          </div>

          {/* Context Selectors */}
          <div className="mt-8 w-full grid grid-cols-1 sm:grid-cols-2 gap-3 pt-6 border-t border-slate-100">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">
                Fokus untuk Tugas (Opsional)
              </label>
              <select
                value={selectedTaskId}
                onChange={(e) => setSelectedTaskId(e.target.value)}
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
    <Suspense fallback={<div className="p-8 text-sm text-slate-400">Memuat timer fokus...</div>}>
      <FocusPageContent />
    </Suspense>
  );
}
