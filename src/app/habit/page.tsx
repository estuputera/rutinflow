"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Plus,
  Trash2,
} from "lucide-react";
import { useAppData } from "@/context/AppDataContext";
import {
  addDaysISO,
  cn,
  DAYS_SHORT_ID,
  getTodayISO,
  MONTHS_ID,
  parseDateISO,
} from "@/lib/utils";
import { computeHabitStreak } from "@/lib/gamification";

export default function HabitPage() {
  const { state, toggleHabitLog, deleteHabit, setQuickAddOpen } = useAppData();

  const todayISO = getTodayISO();
  const [windowOffsetDays, setWindowOffsetDays] = useState(0);

  // Build 28-day rolling window ending at todayISO + offset (matches multi-month Rutin grid!)
  const days = useMemo(() => {
    const endISO = addDaysISO(todayISO, windowOffsetDays);
    return Array.from({ length: 28 }, (_, i) => {
      const iso = addDaysISO(endISO, i - 27);
      const dt = parseDateISO(iso);
      return {
        iso,
        day: dt.getDate(),
        dow: dt.getDay(),
        month: dt.getMonth(),
        year: dt.getFullYear(),
      };
    });
  }, [todayISO, windowOffsetDays]);

  const monthSpans = useMemo(() => {
    const spans: { label: string; count: number }[] = [];
    for (const d of days) {
      const label = MONTHS_ID[d.month];
      if (spans.length === 0 || spans[spans.length - 1].label !== label) {
        spans.push({ label, count: 1 });
      } else {
        spans[spans.length - 1].count += 1;
      }
    }
    return spans;
  }, [days]);

  const logSet = useMemo(
    () =>
      new Set(
        state.habitLogs
          .filter((l) => l.completed)
          .map((l) => `${l.habit_id}:${l.log_date}`)
      ),
    [state.habitLogs]
  );

  const activeHabits = useMemo(
    () =>
      state.habits
        .filter((h) => h.is_active)
        .sort((a, b) => a.sort_order - b.sort_order),
    [state.habits]
  );

  const currentYM = todayISO.slice(0, 7);
  const firstDay = days[0];
  const lastDay = days[days.length - 1];
  const rangeTitle =
    firstDay.month === lastDay.month
      ? `${MONTHS_ID[firstDay.month]} ${firstDay.year}`
      : `${MONTHS_ID[firstDay.month]} – ${MONTHS_ID[lastDay.month]} ${lastDay.year}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Habit</h1>
          <p className="text-sm text-slate-500">
            Klik lingkaran tanggal mana saja untuk menandai kebiasaan harianmu.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setWindowOffsetDays((d) => d - 14)}
            className="p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
            title="Geser 2 minggu ke belakang"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setWindowOffsetDays(0)}
            className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
          >
            Hari Ini
          </button>
          <button
            type="button"
            onClick={() => setWindowOffsetDays((d) => Math.min(0, d + 14))}
            disabled={windowOffsetDays >= 0}
            className="p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-40 text-slate-600 cursor-pointer"
            title="Geser maju"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Multi-Month Habit Grid Card (ala Rutin) */}
      <section className="bg-white rounded-3xl border border-emerald-200/70 shadow-xs p-5 overflow-hidden">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-extrabold text-slate-900 text-base">
            {rangeTitle}
          </h2>
          <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
            {activeHabits.length} habit aktif
          </span>
        </div>

        <div className="overflow-x-auto pb-2">
          <table className="w-full border-collapse min-w-[920px]">
            <thead>
              {/* Month span row */}
              <tr>
                <th className="w-60 text-left pb-1" />
                {monthSpans.map((sp, i) => (
                  <th
                    key={`${sp.label}-${i}`}
                    colSpan={sp.count}
                    className="text-left text-xs font-bold text-slate-600 pb-1.5 pl-1"
                  >
                    {sp.label}
                  </th>
                ))}
              </tr>
              {/* Day + Date row */}
              <tr>
                <th className="text-left text-[11px] font-semibold text-slate-400 pb-3">
                  Kebiasaan & Streak
                </th>
                {days.map((d) => {
                  const isToday = d.iso === todayISO;
                  return (
                    <th
                      key={d.iso}
                      className={cn(
                        "text-center pb-3 px-0.5",
                        isToday && "bg-blue-50/70 rounded-t-xl"
                      )}
                    >
                      <div className="text-[10px] font-semibold text-slate-400">
                        {DAYS_SHORT_ID[d.dow]}
                      </div>
                      <div
                        className={cn(
                          "mt-0.5 mx-auto w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold",
                          isToday
                            ? "bg-blue-600 text-white"
                            : "text-slate-700"
                        )}
                      >
                        {d.day}
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activeHabits.length === 0 && (
                <tr>
                  <td
                    colSpan={days.length + 1}
                    className="py-10 text-center text-sm text-slate-400"
                  >
                    Belum ada habit aktif. Klik tombol <strong>+ Habit baru</strong> di bawah untuk memulai.
                  </td>
                </tr>
              )}
              {activeHabits.map((habit) => {
                const streak = computeHabitStreak(
                  habit.id,
                  state.habitLogs,
                  todayISO
                );
                const monthDone = state.habitLogs.filter(
                  (l) =>
                    l.habit_id === habit.id &&
                    l.completed &&
                    l.log_date.startsWith(currentYM)
                ).length;

                return (
                  <tr key={habit.id} className="group hover:bg-slate-50/60">
                    <td className="py-3 pr-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
                            style={{ backgroundColor: `${habit.color}20` }}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: habit.color }}
                            />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-800 truncate">
                              {habit.title}
                            </p>
                            <p className="text-[10px] text-slate-400">
                              {monthDone} hari bulan ini · target{" "}
                              {habit.monthly_target}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="inline-flex items-center gap-0.5 text-xs font-extrabold text-slate-700">
                            <Flame
                              className={cn(
                                "w-3.5 h-3.5",
                                streak >= 30
                                  ? "text-sky-500 fill-sky-500"
                                  : streak > 0
                                  ? "text-orange-500 fill-orange-500"
                                  : "text-slate-300"
                              )}
                            />
                            {streak}
                          </span>
                          <button
                            type="button"
                            onClick={() => deleteHabit(habit.id)}
                            className="opacity-100 lg:opacity-0 lg:group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-600 transition cursor-pointer"
                            title="Hapus habit"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </td>

                    {days.map((d) => {
                      const done = logSet.has(`${habit.id}:${d.iso}`);
                      const isToday = d.iso === todayISO;
                      return (
                        <td
                          key={d.iso}
                          className={cn(
                            "text-center py-2 px-0.5",
                            isToday && "bg-blue-50/70"
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => toggleHabitLog(habit.id, d.iso)}
                            aria-label={`${habit.title} ${d.iso}`}
                            className={cn(
                              "w-6 h-6 rounded-full mx-auto flex items-center justify-center transition cursor-pointer active:scale-90",
                              isToday && !done && "ring-2 ring-slate-300"
                            )}
                            style={{
                              backgroundColor: done
                                ? habit.color
                                : `${habit.color}18`,
                              color: done ? "#FFFFFF" : "transparent",
                            }}
                          >
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* + Habit Baru CTA Button (persis gaya Rutin) */}
      <button
        type="button"
        onClick={() => setQuickAddOpen(true)}
        className="w-full py-3.5 rounded-2xl bg-emerald-50 hover:bg-emerald-100/80 border border-emerald-300 text-emerald-800 font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
      >
        <Plus className="w-4 h-4" /> Habit baru ({activeHabits.length} dari 15)
      </button>
    </div>
  );
}
