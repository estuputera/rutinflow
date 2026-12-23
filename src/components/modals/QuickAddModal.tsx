"use client";

import React, { useEffect, useState } from "react";
import { X, CheckSquare, Leaf, Target, Hourglass, Clock } from "lucide-react";
import { useAppData } from "@/context/AppDataContext";
import type { Category, Priority, TimeOfDay } from "@/types";
import { cn, getTodayISO, getWeekOfMonth } from "@/lib/utils";

type AddTab = "task" | "habit" | "goal" | "timeblock" | "countdown";

export function QuickAddModal() {
  const {
    quickAddOpen,
    setQuickAddOpen,
    state,
    addTask,
    addHabit,
    addGoal,
    addTimeBlock,
    addCountdown,
    showToast,
  } = useAppData();

  const [tab, setTab] = useState<AddTab>("task");

  // Task fields
  const [taskTitle, setTaskTitle] = useState("");
  const [taskCategory, setTaskCategory] = useState<Category>("kerjaan");
  const [taskTag, setTaskTag] = useState("");
  const [taskPriority, setTaskPriority] = useState<Priority>("medium");
  const [taskDate, setTaskDate] = useState(getTodayISO());
  const [taskTime, setTaskTime] = useState("");
  const [taskMinutes, setTaskMinutes] = useState(30);
  const [taskGoalId, setTaskGoalId] = useState("");
  const [taskSubtasksRaw, setTaskSubtasksRaw] = useState("");

  // Habit fields
  const [habitTitle, setHabitTitle] = useState("");
  const [habitColor, setHabitColor] = useState("#16A34A");
  const [habitTimeOfDay, setHabitTimeOfDay] = useState<TimeOfDay>("pagi");
  const [habitTarget, setHabitTarget] = useState(25);

  // Goal fields
  const [goalTitle, setGoalTitle] = useState("");
  const [goalScope, setGoalScope] = useState<"weekly" | "monthly">("weekly");
  const [goalCategory, setGoalCategory] = useState<Category>("kuliah");
  const [goalWeek, setGoalWeek] = useState(() =>
    getWeekOfMonth(new Date().getDate())
  );

  // TimeBlock fields
  const [tbTitle, setTbTitle] = useState("");
  const [tbCategory, setTbCategory] = useState<Category>("kuliah");
  const [tbStart, setTbStart] = useState("09:00");
  const [tbEnd, setTbEnd] = useState("11:00");
  const [tbRecurring, setTbRecurring] = useState(true);
  const [tbDayOfWeek, setTbDayOfWeek] = useState(new Date().getDay());

  // Countdown fields
  const [cdTitle, setCdTitle] = useState("");
  const [cdCategory, setCdCategory] = useState<Category>("kuliah");
  const [cdDate, setCdDate] = useState(getTodayISO());

  // Refresh default tanggal saat modal dibuka (menghindari tanggal lama bila app dibiarkan lewat tengah malam)
  useEffect(() => {
    if (!quickAddOpen) return;
    const today = getTodayISO();
    const d = new Date();
    setTaskDate(today);
    setCdDate(today);
    setGoalWeek(getWeekOfMonth(d.getDate()));
    setTbDayOfWeek(d.getDay());
  }, [quickAddOpen]);

  if (!quickAddOpen) return null;

  const now = new Date();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (tab === "task" && taskTitle.trim()) {
      const subtasks = taskSubtasksRaw
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean)
        .map((title) => ({ title }));
      await addTask({
        title: taskTitle.trim(),
        category: taskCategory,
        context_tag: taskTag.trim(),
        priority: taskPriority,
        scheduled_date: taskDate,
        scheduled_time: taskTime,
        estimated_minutes: Number(taskMinutes) || 30,
        goal_id: taskGoalId || null,
        subtasks,
      });
      setTaskTitle("");
      setTaskTag("");
      setTaskTime("");
      setTaskGoalId("");
      setTaskSubtasksRaw("");
      setQuickAddOpen(false);
    } else if (tab === "habit" && habitTitle.trim()) {
      await addHabit({
        title: habitTitle.trim(),
        icon: "sparkles",
        color: habitColor,
        frequency: "daily",
        time_of_day: habitTimeOfDay,
        monthly_target: Number(habitTarget) || 25,
      });
      setHabitTitle("");
      setQuickAddOpen(false);
    } else if (tab === "goal" && goalTitle.trim()) {
      await addGoal({
        title: goalTitle.trim(),
        scope: goalScope,
        category: goalCategory,
        year: now.getFullYear(),
        month: now.getMonth() + 1,
        week_number: goalScope === "weekly" ? goalWeek : null,
        progress_mode: "auto",
        manual_progress: 0,
      });
      setGoalTitle("");
      setQuickAddOpen(false);
    } else if (tab === "timeblock" && tbTitle.trim()) {
      if (tbEnd <= tbStart) {
        showToast("Jam selesai harus lebih besar dari jam mulai");
        return;
      }
      await addTimeBlock({
        title: tbTitle.trim(),
        category: tbCategory,
        is_recurring: tbRecurring,
        day_of_week: tbRecurring ? tbDayOfWeek : null,
        block_date: tbRecurring ? null : getTodayISO(),
        start_time: tbStart,
        end_time: tbEnd,
        color:
          tbCategory === "kerjaan"
            ? "#2563EB"
            : tbCategory === "kuliah"
            ? "#7C3AED"
            : "#10B981",
      });
      setTbTitle("");
      setQuickAddOpen(false);
    } else if (tab === "countdown" && cdTitle.trim()) {
      await addCountdown({
        title: cdTitle.trim(),
        category: cdCategory,
        target_date: cdDate,
        is_pinned: true,
      });
      setCdTitle("");
      setQuickAddOpen(false);
    }
  }

  return (
    <div className="no-print fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="font-bold text-slate-900 text-base">Tambah Baru</h2>
          <button
            type="button"
            onClick={() => setQuickAddOpen(false)}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Pills */}
        <div className="px-5 pt-3 flex gap-1.5 overflow-x-auto pb-2">
          {[
            { id: "task", label: "Tugas", icon: CheckSquare },
            { id: "habit", label: "Habit", icon: Leaf },
            { id: "goal", label: "Goal", icon: Target },
            { id: "timeblock", label: "Jadwal", icon: Clock },
            { id: "countdown", label: "Countdown", icon: Hourglass },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as AddTab)}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 transition cursor-pointer",
                  tab === item.id
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {tab === "task" && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Judul Tugas
                </label>
                <input
                  required
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="Contoh: Kerjakan makalah / Kirim laporan sprint"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-blue-500 outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Kategori
                  </label>
                  <select
                    value={taskCategory}
                    onChange={(e) => setTaskCategory(e.target.value as Category)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="kerjaan">Kerjaan</option>
                    <option value="kuliah">Kuliah</option>
                    <option value="pribadi">Pribadi</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Prioritas
                  </label>
                  <select
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value as Priority)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="high">Tinggi (+35 XP)</option>
                    <option value="medium">Sedang (+25 XP)</option>
                    <option value="low">Rendah (+15 XP)</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Mata Kuliah / Proyek (Opsional)
                  </label>
                  <input
                    value={taskTag}
                    onChange={(e) => setTaskTag(e.target.value)}
                    placeholder="Mis. Basis Data / Klien A"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Estimasi (menit)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={480}
                    value={taskMinutes}
                    onChange={(e) => setTaskMinutes(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Tanggal
                  </label>
                  <input
                    type="date"
                    value={taskDate}
                    onChange={(e) => setTaskDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Jam (Opsional)
                  </label>
                  <input
                    type="time"
                    value={taskTime}
                    onChange={(e) => setTaskTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Hubungkan ke Goal (Opsional)
                </label>
                <select
                  value={taskGoalId}
                  onChange={(e) => setTaskGoalId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="">Tidak dihubungkan</option>
                  {state.goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      [{g.scope === "monthly" ? "Bulanan" : `W${g.week_number}`}] {g.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Sub-tugas (1 baris per langkah, opsional)
                </label>
                <textarea
                  rows={2}
                  value={taskSubtasksRaw}
                  onChange={(e) => setTaskSubtasksRaw(e.target.value)}
                  placeholder={"Buat outline\nReview referensi"}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </>
          )}

          {tab === "habit" && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nama Habit
                </label>
                <input
                  required
                  value={habitTitle}
                  onChange={(e) => setHabitTitle(e.target.value)}
                  placeholder="Contoh: Baca jurnal 10 halaman / Push up 20x"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Waktu Rutin
                  </label>
                  <select
                    value={habitTimeOfDay}
                    onChange={(e) => setHabitTimeOfDay(e.target.value as TimeOfDay)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="pagi">Pagi</option>
                    <option value="siang">Siang</option>
                    <option value="malam">Malam</option>
                    <option value="any">Kapan Saja</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Target Hari / Bulan
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={habitTarget}
                    onChange={(e) => setHabitTarget(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Warna Lingkaran
                </label>
                <div className="flex gap-2">
                  {[
                    "#16A34A",
                    "#2563EB",
                    "#EA580C",
                    "#EAB308",
                    "#9333EA",
                    "#0D9488",
                    "#E11D48",
                  ].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setHabitColor(c)}
                      className={cn(
                        "w-8 h-8 rounded-full transition cursor-pointer",
                        habitColor === c && "ring-2 ring-offset-2 ring-slate-800"
                      )}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === "goal" && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Target / Goal
                </label>
                <input
                  required
                  value={goalTitle}
                  onChange={(e) => setGoalTitle(e.target.value)}
                  placeholder="Contoh: Selesaikan Bab 2 Skripsi / Rilis fitur dashboard"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Periode
                  </label>
                  <select
                    value={goalScope}
                    onChange={(e) =>
                      setGoalScope(e.target.value as "weekly" | "monthly")
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="weekly">Mingguan (Week 1–5)</option>
                    <option value="monthly">Bulanan</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Kategori
                  </label>
                  <select
                    value={goalCategory}
                    onChange={(e) => setGoalCategory(e.target.value as Category)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="kerjaan">Kerjaan</option>
                    <option value="kuliah">Kuliah</option>
                    <option value="pribadi">Pribadi</option>
                  </select>
                </div>
              </div>
              {goalScope === "weekly" && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Minggu ke- (di bulan ini)
                  </label>
                  <select
                    value={goalWeek}
                    onChange={(e) => setGoalWeek(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    {[1, 2, 3, 4, 5].map((w) => (
                      <option key={w} value={w}>
                        Week {w}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </>
          )}

          {tab === "timeblock" && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nama Blok Jadwal
                </label>
                <input
                  required
                  value={tbTitle}
                  onChange={(e) => setTbTitle(e.target.value)}
                  placeholder="Contoh: Kuliah Basis Data / Deep Work Kerjaan"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Kategori
                  </label>
                  <select
                    value={tbCategory}
                    onChange={(e) => setTbCategory(e.target.value as Category)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="kerjaan">Kerjaan</option>
                    <option value="kuliah">Kuliah</option>
                    <option value="pribadi">Pribadi</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Hari
                  </label>
                  <select
                    value={tbDayOfWeek}
                    onChange={(e) => setTbDayOfWeek(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value={1}>Senin</option>
                    <option value={2}>Selasa</option>
                    <option value={3}>Rabu</option>
                    <option value={4}>Kamis</option>
                    <option value={5}>Jumat</option>
                    <option value={6}>Sabtu</option>
                    <option value={0}>Minggu</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Mulai
                  </label>
                  <input
                    type="time"
                    value={tbStart}
                    onChange={(e) => setTbStart(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Selesai
                  </label>
                  <input
                    type="time"
                    value={tbEnd}
                    onChange={(e) => setTbEnd(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={tbRecurring}
                  onChange={(e) => setTbRecurring(e.target.checked)}
                />
                Ulangi setiap minggu (Template jadwal kuliah/kerja)
              </label>
            </>
          )}

          {tab === "countdown" && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nama Event / Deadline
                </label>
                <input
                  required
                  value={cdTitle}
                  onChange={(e) => setCdTitle(e.target.value)}
                  placeholder="Contoh: UAS Algoritma / Deadline Proyek"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Kategori
                  </label>
                  <select
                    value={cdCategory}
                    onChange={(e) => setCdCategory(e.target.value as Category)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="kuliah">Kuliah</option>
                    <option value="kerjaan">Kerjaan</option>
                    <option value="pribadi">Pribadi</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Tanggal Target
                  </label>
                  <input
                    type="date"
                    value={cdDate}
                    onChange={(e) => setCdDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>
            </>
          )}

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setQuickAddOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white shadow-sm cursor-pointer"
            >
              Simpan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
