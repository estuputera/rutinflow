"use client";

import React, { useEffect, useState } from "react";
import { Moon, X, Sparkles } from "lucide-react";
import { useAppData } from "@/context/AppDataContext";
import type { MoodType } from "@/types";
import { cn, getTodayISO, MOOD_META } from "@/lib/utils";

const MOOD_LIST: MoodType[] = [
  "happy",
  "loved",
  "calm",
  "okay",
  "tired",
  "sad",
  "stressed",
];

export function EveningReviewModal() {
  const {
    eveningReviewOpen,
    setEveningReviewOpen,
    state,
    upsertDailyCheckin,
  } = useAppData();

  const todayISO = getTodayISO();
  const existing = state.dailyCheckins.find((c) => c.checkin_date === todayISO);

  const [mood, setMood] = useState<MoodType>(existing?.mood ?? "happy");
  const [sleepHours, setSleepHours] = useState<number>(
    existing?.sleep_hours ?? 7.5
  );
  const [note, setNote] = useState<string>(existing?.evening_note ?? "");

  useEffect(() => {
    if (existing) {
      if (existing.mood) setMood(existing.mood);
      if (existing.sleep_hours !== null && existing.sleep_hours !== undefined) {
        const num = Number(existing.sleep_hours);
        if (!Number.isNaN(num) && num > 0) setSleepHours(num);
      }
      setNote(existing.evening_note ?? "");
    }
  }, [existing]);

  if (!eveningReviewOpen) return null;

  const unfinishedToday = state.tasks.filter(
    (t) => !t.is_completed && t.scheduled_date <= todayISO
  );

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    await upsertDailyCheckin({
      checkin_date: todayISO,
      mood,
      sleep_hours: Number(sleepHours) || 7,
      evening_note: note.trim(),
      closed_day: true,
    });
    setEveningReviewOpen(false);
  }

  return (
    <div className="no-print fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
        <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-900 text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Moon className="w-5 h-5 text-amber-300" />
            <div>
              <h2 className="font-bold text-base">Tutup Hari (Evening Review)</h2>
              <p className="text-xs text-blue-200">
                Catat mood & tidurmu agar otomatis masuk ke Integrate Sheet
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setEveningReviewOpen(false)}
            className="p-1.5 rounded-lg hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-5">
          {/* Mood Picker */}
          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
              Bagaimana perasaanmu hari ini?
            </label>
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
              {MOOD_LIST.map((m) => {
                const meta = MOOD_META[m];
                const selected = mood === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMood(m)}
                    className={cn(
                      "flex flex-col items-center gap-1 py-2 px-1 rounded-xl border transition cursor-pointer",
                      selected
                        ? "border-blue-600 bg-blue-50 scale-105 shadow-xs"
                        : "border-slate-200 hover:bg-slate-50"
                    )}
                  >
                    <span className="text-xl">{meta.emoji}</span>
                    <span className="text-[10px] font-semibold text-slate-700">
                      {meta.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sleep Hours */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                Durasi Tidur (Jam)
              </label>
              <span
                className={cn(
                  "text-xs font-bold px-2.5 py-0.5 rounded-full",
                  sleepHours >= 7
                    ? "bg-blue-100 text-blue-800"
                    : sleepHours >= 6
                    ? "bg-amber-100 text-amber-800"
                    : "bg-rose-100 text-rose-800"
                )}
              >
                {sleepHours} jam —{" "}
                {sleepHours >= 7
                  ? "Ideal untuk fokus"
                  : sleepHours >= 6
                  ? "Agak kurang"
                  : "Kurang tidur"}
              </span>
            </div>
            <input
              type="range"
              min={3}
              max={11}
              step={0.5}
              value={sleepHours}
              onChange={(e) => setSleepHours(Number(e.target.value))}
              className="w-full accent-blue-600"
            />
            <div className="flex justify-between text-[11px] text-slate-400 mt-0.5">
              <span>3j</span>
              <span>6j</span>
              <span>7j+</span>
              <span>9j</span>
              <span>11j</span>
            </div>
          </div>

          {/* Note */}
          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
              Refleksi Singkat Hari Ini (Opsional)
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Apa hal baik yang berhasil kamu lakukan hari ini?"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-blue-500 outline-none"
            />
          </div>

          {/* Carry-over Notice */}
          {unfinishedToday.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900">
              Ada <strong>{unfinishedToday.length} tugas</strong> belum selesai.
              Tugas tersebut tidak hangus dan akan otomatis terbawa (carry-over)
              ke esok hari.
            </div>
          )}

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <Sparkles className="w-4 h-4" /> Simpan & Tutup Hari (+15 XP)
          </button>
        </form>
      </div>
    </div>
  );
}
