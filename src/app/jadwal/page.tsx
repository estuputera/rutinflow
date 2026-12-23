"use client";

import React, { useMemo, useState } from "react";
import { Clock, Plus, Trash2, Calendar } from "lucide-react";
import { useAppData } from "@/context/AppDataContext";
import {
  addDaysISO,
  CATEGORY_META,
  cn,
  DAYS_FULL_ID,
  getTodayISO,
} from "@/lib/utils";
import type { Category } from "@/types";

function timeToMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export default function JadwalPage() {
  const { state, addTimeBlock, deleteTimeBlock, showToast } = useAppData();
  const [selectedDay, setSelectedDay] = useState<number>(new Date().getDay());

  // Form
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<Category>("kuliah");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("11:00");
  const [isRecurring, setIsRecurring] = useState(true);

  const todayISO = getTodayISO();
  const todayDow = new Date().getDay();
  const selectedDayTargetISO = useMemo(() => {
    const delta = (selectedDay - todayDow + 7) % 7;
    return addDaysISO(todayISO, delta);
  }, [selectedDay, todayDow, todayISO]);

  const dayBlocks = useMemo(() => {
    return state.timeBlocks
      .filter(
        (tb) =>
          (tb.is_recurring && tb.day_of_week === selectedDay) ||
          (!tb.is_recurring && tb.block_date === selectedDayTargetISO)
      )
      .sort((a, b) => a.start_time.localeCompare(b.start_time));
  }, [state.timeBlocks, selectedDay, selectedDayTargetISO]);

  // Summary hours by category for selected day
  const hoursByCat = useMemo(() => {
    const totals: Record<Category, number> = {
      kerjaan: 0,
      kuliah: 0,
      pribadi: 0,
    };
    for (const tb of dayBlocks) {
      const diff = Math.max(
        0,
        timeToMinutes(tb.end_time) - timeToMinutes(tb.start_time)
      );
      totals[tb.category] += diff / 60;
    }
    return totals;
  }, [dayBlocks]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    if (timeToMinutes(endTime) <= timeToMinutes(startTime)) {
      showToast("Jam selesai harus lebih besar dari jam mulai");
      return;
    }
    await addTimeBlock({
      title: title.trim(),
      category,
      is_recurring: isRecurring,
      day_of_week: isRecurring ? selectedDay : null,
      block_date: isRecurring ? null : selectedDayTargetISO,
      start_time: startTime,
      end_time: endTime,
      color: CATEGORY_META[category].hex,
    });
    setTitle("");
  }

  const dayOrder = [1, 2, 3, 4, 5, 6, 0]; // Senin..Minggu

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Jadwal & Time Blocking
        </h1>
        <p className="text-sm text-slate-500">
          Susun blok waktu harian & template jadwal mingguan untuk menyeimbangkan
          jam kerja dan kuliah.
        </p>
      </div>

      {/* Category Hours KPIs */}
      <div className="grid grid-cols-3 gap-3">
        {(["kerjaan", "kuliah", "pribadi"] as Category[]).map((cat) => {
          const meta = CATEGORY_META[cat];
          return (
            <div
              key={cat}
              className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs"
            >
              <span
                className={cn(
                  "inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border",
                  meta.bg,
                  meta.text,
                  meta.border
                )}
              >
                {meta.label}
              </span>
              <p className="text-2xl font-extrabold text-slate-900 mt-2">
                {hoursByCat[cat].toFixed(1)}{" "}
                <span className="text-xs font-semibold text-slate-400">jam</span>
              </p>
            </div>
          );
        })}
      </div>

      {/* Day Selector */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {dayOrder.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setSelectedDay(d)}
            className={cn(
              "px-4 py-2 rounded-full text-xs font-bold shrink-0 transition cursor-pointer border",
              selectedDay === d
                ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            )}
          >
            {DAYS_FULL_ID[d]}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Timeline List */}
        <section className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900 flex items-center gap-2 text-sm">
              <Calendar className="w-4 h-4 text-blue-600" />
              Blok Waktu — {DAYS_FULL_ID[selectedDay]}
            </h2>
            <span className="text-xs font-semibold text-slate-400">
              {dayBlocks.length} blok
            </span>
          </div>

          {dayBlocks.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              Belum ada blok waktu di hari {DAYS_FULL_ID[selectedDay]}. Tambahkan
              jadwal kuliah atau jam kerja di sebelah kanan.
            </div>
          ) : (
            <div className="space-y-3">
              {dayBlocks.map((tb) => {
                const meta = CATEGORY_META[tb.category];
                const mins = Math.max(
                  0,
                  timeToMinutes(tb.end_time) - timeToMinutes(tb.start_time)
                );
                return (
                  <div
                    key={tb.id}
                    className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-100"
                  >
                    <div className="w-24 shrink-0 text-right">
                      <p className="text-sm font-extrabold text-slate-800">
                        {tb.start_time}
                      </p>
                      <p className="text-xs text-slate-400">s/d {tb.end_time}</p>
                    </div>
                    <div
                      className="w-1.5 self-stretch rounded-full shrink-0"
                      style={{ backgroundColor: tb.color || meta.hex }}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-slate-900 text-sm truncate">
                        {tb.title}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded-full text-[10px] font-bold border",
                            meta.bg,
                            meta.text,
                            meta.border
                          )}
                        >
                          {meta.label}
                        </span>
                        <span className="text-xs text-slate-400">
                          {(mins / 60).toFixed(1)} jam ·{" "}
                          {tb.is_recurring ? "Mingguan" : "Khusus hari ini"}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteTimeBlock(tb.id)}
                      className="p-2 text-slate-400 hover:text-rose-600 cursor-pointer"
                      aria-label="Hapus blok"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Add Time Block Form */}
        <section className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs">
          <h2 className="font-bold text-slate-900 text-sm mb-4 flex items-center gap-2">
            <Clock className="w-4 h-4 text-blue-600" /> Tambah Blok Waktu (
            {DAYS_FULL_ID[selectedDay]})
          </h2>
          <form onSubmit={handleAdd} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Nama Aktivitas / Mata Kuliah
              </label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Kuliah Jaringan Komputer / Deep Work Kantor"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Kategori
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(["kerjaan", "kuliah", "pribadi"] as Category[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCategory(c)}
                    className={cn(
                      "py-2 rounded-xl text-xs font-bold border transition cursor-pointer",
                      category === c
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-slate-50 text-slate-600 border-slate-200"
                    )}
                  >
                    {CATEGORY_META[c].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Jam Mulai
                </label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Jam Selesai
                </label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="accent-blue-600"
              />
              Ulangi setiap hari {DAYS_FULL_ID[selectedDay]}
            </label>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Simpan Blok Jadwal
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
