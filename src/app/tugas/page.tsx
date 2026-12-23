"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Copy,
  Hourglass,
  Plus,
  Trash2,
  Timer,
  CalendarDays,
  ListChecks,
} from "lucide-react";
import { useAppData } from "@/context/AppDataContext";
import {
  addDaysISO,
  CATEGORY_META,
  cn,
  DAYS_SHORT_ID,
  daysDiff,
  formatDateISO,
  getDaysInMonth,
  getTodayISO,
  MONTHS_ID,
  parseDateISO,
  PRIORITY_META,
} from "@/lib/utils";
import type { Category } from "@/types";

export default function TugasPage() {
  const {
    state,
    toggleTask,
    deleteTask,
    updateTask,
    addSubtask,
    toggleSubtask,
    deleteSubtask,
    copyTasksFromDate,
    addCountdown,
    deleteCountdown,
    setQuickAddOpen,
    showToast,
  } = useAppData();

  const todayISO = getTodayISO();
  const [selectedDate, setSelectedDate] = useState(todayISO);
  const [calYear, setCalYear] = useState(new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(new Date().getMonth() + 1);
  const [weeklyView, setWeeklyView] = useState(false);
  const [catFilter, setCatFilter] = useState<"all" | Category>("all");
  const [showCountdownPanel, setShowCountdownPanel] = useState(false);
  const [copySourceDate, setCopySourceDate] = useState(addDaysISO(todayISO, -1));
  const [showCopyBox, setShowCopyBox] = useState(false);
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [newSubtaskText, setNewSubtaskText] = useState("");

  // Quick countdown form
  const [cdTitle, setCdTitle] = useState("");
  const [cdCat, setCdCat] = useState<Category>("kuliah");
  const [cdDate, setCdDate] = useState(addDaysISO(todayISO, 7));

  const sortedCountdowns = useMemo(
    () =>
      state.countdowns
        .map((c) => ({ ...c, diff: daysDiff(todayISO, c.target_date) }))
        .sort((a, b) => a.diff - b.diff),
    [state.countdowns, todayISO]
  );

  const primaryCountdown =
    sortedCountdowns.find((c) => c.diff >= 0) ?? sortedCountdowns[0] ?? null;

  // Overdue carry-over tasks (scheduled < today and not completed)
  const carryOverTasks = useMemo(
    () =>
      state.tasks
        .filter((t) => !t.is_completed && t.scheduled_date < todayISO)
        .filter((t) => (catFilter === "all" ? true : t.category === catFilter)),
    [state.tasks, todayISO, catFilter]
  );

  // Build 7 days agenda starting from selectedDate
  const sevenDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const iso = addDaysISO(selectedDate, i);
      const d = parseDateISO(iso);
      const tasks = state.tasks
        .filter((t) => t.scheduled_date === iso)
        .filter((t) => (catFilter === "all" ? true : t.category === catFilter))
        .sort((a, b) =>
          (a.scheduled_time || "99:99").localeCompare(b.scheduled_time || "99:99")
        );
      return { iso, date: d, tasks };
    });
  }, [selectedDate, state.tasks, catFilter]);

  // Calendar days computation (Mon-Sun grid)
  const calendarCells = useMemo(() => {
    if (weeklyView) {
      const sel = parseDateISO(selectedDate);
      const dow = sel.getDay(); // 0=Sun..6=Sat
      const mondayOffset = dow === 0 ? -6 : 1 - dow;
      return Array.from({ length: 7 }, (_, i) => {
        const iso = addDaysISO(selectedDate, mondayOffset + i);
        const dt = parseDateISO(iso);
        return {
          iso,
          day: dt.getDate(),
          inCurrentMonth: dt.getMonth() + 1 === calMonth,
        };
      });
    }

    const first = new Date(calYear, calMonth - 1, 1);
    const firstDow = first.getDay();
    const padStart = firstDow === 0 ? 6 : firstDow - 1;
    const totalDays = getDaysInMonth(calYear, calMonth);
    const cells: { iso: string; day: number; inCurrentMonth: boolean }[] = [];

    for (let i = padStart; i > 0; i--) {
      const dt = new Date(calYear, calMonth - 1, 1 - i);
      cells.push({
        iso: formatDateISO(dt),
        day: dt.getDate(),
        inCurrentMonth: false,
      });
    }
    for (let d = 1; d <= totalDays; d++) {
      const dt = new Date(calYear, calMonth - 1, d);
      cells.push({
        iso: formatDateISO(dt),
        day: d,
        inCurrentMonth: true,
      });
    }
    while (cells.length % 7 !== 0) {
      const nextIdx = cells.length - (padStart + totalDays) + 1;
      const dt = new Date(calYear, calMonth, nextIdx);
      cells.push({
        iso: formatDateISO(dt),
        day: dt.getDate(),
        inCurrentMonth: false,
      });
    }
    return cells;
  }, [weeklyView, selectedDate, calYear, calMonth]);

  const taskDateSet = useMemo(
    () => new Set(state.tasks.map((t) => t.scheduled_date)),
    [state.tasks]
  );
  const habitDateSet = useMemo(
    () => new Set(state.habitLogs.filter((l) => l.completed).map((l) => l.log_date)),
    [state.habitLogs]
  );
  const cdDateSet = useMemo(
    () => new Set(state.countdowns.map((c) => c.target_date)),
    [state.countdowns]
  );

  function prevMonth() {
    if (calMonth === 1) {
      setCalYear((y) => y - 1);
      setCalMonth(12);
    } else {
      setCalMonth((m) => m - 1);
    }
  }
  function nextMonth() {
    if (calMonth === 12) {
      setCalYear((y) => y + 1);
      setCalMonth(1);
    } else {
      setCalMonth((m) => m + 1);
    }
  }

  async function handleAddCountdown(e: React.FormEvent) {
    e.preventDefault();
    if (!cdTitle.trim()) return;
    await addCountdown({
      title: cdTitle.trim(),
      category: cdCat,
      target_date: cdDate,
      is_pinned: false,
    });
    setCdTitle("");
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Tugas</h1>
          <p className="text-sm text-slate-500">
            Tugas kerjaan, kuliah, dan pribadi hari ini serta 7 hari ke depan.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setQuickAddOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Tugas Baru
        </button>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {(["all", "kerjaan", "kuliah", "pribadi"] as const).map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCatFilter(c)}
            className={cn(
              "px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer border",
              catFilter === c
                ? "bg-blue-600 text-white border-blue-600"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            )}
          >
            {c === "all" ? "Semua Kategori" : CATEGORY_META[c].label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Countdown Card + Calendar (ala Rutin) */}
        <div className="lg:col-span-4 space-y-5">
          {/* Hitung Mundur Card */}
          <section
            id="countdown"
            className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#FEF3C7] via-[#FDE68A]/70 to-[#FCD34D]/50 border border-amber-200 p-5 shadow-xs"
          >
            <div className="flex items-center gap-2.5 mb-2">
              <div className="w-8 h-8 rounded-xl bg-white/90 text-amber-600 flex items-center justify-center shadow-xs">
                <Hourglass className="w-4 h-4" />
              </div>
              <h2 className="font-extrabold text-amber-950 text-base">
                Hitung mundur
              </h2>
            </div>

            {primaryCountdown ? (
              <p className="text-sm text-amber-950/90 mt-1">
                <strong>{primaryCountdown.title}</strong>{" "}
                {primaryCountdown.diff === 0
                  ? "hari ini"
                  : primaryCountdown.diff > 0
                  ? `${primaryCountdown.diff} hari lagi`
                  : `lewat ${Math.abs(primaryCountdown.diff)} hari`}
                {sortedCountdowns.length > 1 && (
                  <span className="text-amber-800">
                    {" "}
                    · +{sortedCountdowns.length - 1} lainnya
                  </span>
                )}
              </p>
            ) : (
              <p className="text-sm text-amber-900/80">
                Belum ada hitung mundur ujian atau deadline.
              </p>
            )}

            <button
              type="button"
              onClick={() => setShowCountdownPanel((v) => !v)}
              className="mt-4 inline-flex items-center gap-1 px-4 py-2 rounded-full bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs transition cursor-pointer"
            >
              {showCountdownPanel ? "Tutup daftar" : "Lihat hitung mundur ›"}
            </button>

            {showCountdownPanel && (
              <div className="mt-4 pt-4 border-t border-amber-300/60 space-y-3">
                <div className="space-y-2">
                  {sortedCountdowns.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between bg-white/85 rounded-xl px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-800">{c.title}</p>
                        <p className="text-slate-500">
                          {c.target_date} ·{" "}
                          <span className="font-semibold text-amber-700">
                            {c.diff >= 0 ? `H-${c.diff}` : `H+${Math.abs(c.diff)}`}
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteCountdown(c.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleAddCountdown} className="space-y-2">
                  <input
                    value={cdTitle}
                    onChange={(e) => setCdTitle(e.target.value)}
                    placeholder="Tambah event (mis. Sidang / UAS)"
                    className="w-full px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-xs"
                  />
                  <div className="flex gap-2">
                    <select
                      value={cdCat}
                      onChange={(e) => setCdCat(e.target.value as Category)}
                      className="px-2 py-1.5 rounded-lg bg-white border border-amber-300 text-xs"
                    >
                      <option value="kuliah">Kuliah</option>
                      <option value="kerjaan">Kerjaan</option>
                      <option value="pribadi">Pribadi</option>
                    </select>
                    <input
                      type="date"
                      value={cdDate}
                      onChange={(e) => setCdDate(e.target.value)}
                      className="flex-1 px-2 py-1.5 rounded-lg bg-white border border-amber-300 text-xs"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-lg bg-amber-700 text-white text-xs font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </form>
              </div>
            )}
          </section>

          {/* Interactive Calendar Card (ala Rutin) */}
          <section className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-extrabold text-slate-900 text-base">
                {MONTHS_ID[calMonth - 1]} {calYear}
              </h3>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={prevMonth}
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={nextMonth}
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 text-center text-[11px] font-bold text-slate-400 mb-2">
              {["Sn", "Sl", "Rb", "Km", "Jm", "Sb", "Mg"].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-y-2 text-center">
              {calendarCells.map((cell) => {
                const isSelected = cell.iso === selectedDate;
                const isToday = cell.iso === todayISO;
                const hasTask = taskDateSet.has(cell.iso);
                const hasHabit = habitDateSet.has(cell.iso);
                const hasCd = cdDateSet.has(cell.iso);
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => {
                      setSelectedDate(cell.iso);
                      const dt = parseDateISO(cell.iso);
                      setCalYear(dt.getFullYear());
                      setCalMonth(dt.getMonth() + 1);
                    }}
                    className="flex flex-col items-center justify-center py-0.5 cursor-pointer group"
                  >
                    <span
                      className={cn(
                        "w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold transition",
                        isSelected
                          ? "bg-blue-600 text-white shadow-sm"
                          : isToday
                          ? "bg-blue-50 text-blue-700 font-bold"
                          : cell.inCurrentMonth
                          ? "text-slate-700 group-hover:bg-slate-100"
                          : "text-slate-300"
                      )}
                    >
                      {cell.day}
                    </span>
                    <div className="flex items-center gap-0.5 h-2 mt-0.5">
                      {hasTask && <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />}
                      {hasHabit && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />}
                      {hasCd && <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />}
                    </div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setWeeklyView((v) => !v)}
              className="mt-4 w-full py-1.5 text-xs font-bold text-blue-600 hover:bg-blue-50 rounded-xl flex items-center justify-center gap-1 cursor-pointer"
            >
              {weeklyView ? (
                <>
                  Tampilkan sebulan <ChevronDown className="w-3.5 h-3.5" />
                </>
              ) : (
                <>
                  Tampilkan seminggu <ChevronUp className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </section>
        </div>

        {/* Right Column: Carry-Over + 7 Hari Ke Depan Agenda */}
        <div className="lg:col-span-8 space-y-5">
          {/* Auto Carry-Over Panel */}
          {carryOverTasks.length > 0 && (
            <section className="bg-rose-50/70 rounded-3xl border border-rose-200/80 p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-rose-700">
                  Terbawa Otomatis (Belum Selesai Sebelumnya) ·{" "}
                  {carryOverTasks.length}
                </h3>
              </div>
              <div className="space-y-2">
                {carryOverTasks.map((task) => (
                  <div
                    key={task.id}
                    className="bg-white rounded-2xl px-4 py-3 border border-rose-100 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-800 truncate">
                        {task.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        Jadwal asal: {task.scheduled_date} ·{" "}
                        {CATEGORY_META[task.category].label}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          updateTask(task.id, { scheduled_date: todayISO })
                        }
                        className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100 cursor-pointer"
                      >
                        Pindah ke Hari Ini
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleTask(task.id)}
                        className="w-7 h-7 rounded-full border-2 border-slate-300 hover:border-blue-600 flex items-center justify-center cursor-pointer"
                      >
                        <Check className="w-4 h-4 text-slate-400" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 7 HARI KE DEPAN Card */}
          <section className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-blue-600" />
                <h2 className="text-xs font-extrabold tracking-wider uppercase text-slate-600">
                  7 HARI KE DEPAN (MULAI {selectedDate})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowCopyBox((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:underline cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" /> Salin dari hari lain
              </button>
            </div>

            {showCopyBox && (
              <div className="mt-3 p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-blue-900">
                  Salin semua tugas dari tanggal:
                </span>
                <input
                  type="date"
                  value={copySourceDate}
                  onChange={(e) => setCopySourceDate(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-white border border-blue-200"
                />
                <span className="text-blue-900">ke {selectedDate}</span>
                <button
                  type="button"
                  onClick={async () => {
                    const copied = await copyTasksFromDate(copySourceDate, selectedDate);
                    if (copied === 0) {
                      showToast(`Tidak ada tugas pada tanggal ${copySourceDate}`);
                    } else {
                      setShowCopyBox(false);
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-bold cursor-pointer"
                >
                  Salin
                </button>
              </div>
            )}

            <div className="divide-y divide-slate-100 mt-2">
              {sevenDays.map(({ iso, date, tasks }) => {
                const isToday = iso === todayISO;
                const isTomorrow = iso === addDaysISO(todayISO, 1);
                return (
                  <div key={iso} className="py-4 flex gap-4 sm:gap-6 items-start">
                    {/* Left Date Badge */}
                    <div className="w-12 shrink-0 text-center">
                      <p className="text-[10px] font-extrabold uppercase text-slate-400">
                        {DAYS_SHORT_ID[date.getDay()]}
                      </p>
                      <p
                        className={cn(
                          "text-xl font-extrabold leading-tight",
                          isToday ? "text-blue-600" : "text-slate-800"
                        )}
                      >
                        {date.getDate()}
                      </p>
                      {isToday && (
                        <p className="text-[10px] font-bold text-blue-600">
                          hari ini
                        </p>
                      )}
                      {isTomorrow && (
                        <p className="text-[10px] font-bold text-slate-400">
                          besok
                        </p>
                      )}
                    </div>

                    {/* Right Task Rows */}
                    <div className="flex-1 min-w-0 space-y-2.5">
                      {tasks.length === 0 ? (
                        <p className="text-xs text-slate-400 pt-2">
                          Belum ada tugas dijadwalkan
                        </p>
                      ) : (
                        tasks.map((task) => {
                          const cat = CATEGORY_META[task.category];
                          const pri = PRIORITY_META[task.priority];
                          const expanded = expandedTaskId === task.id;
                          return (
                            <div
                              key={task.id}
                              className="rounded-2xl bg-slate-50/70 hover:bg-slate-50 border border-slate-100 p-3 transition"
                            >
                              <div className="flex items-start gap-3">
                                <div className="w-11 text-xs font-semibold text-slate-400 pt-0.5 shrink-0">
                                  {task.scheduled_time || "—"}
                                </div>
                                <div
                                  className="w-1 self-stretch rounded-full shrink-0"
                                  style={{ backgroundColor: cat.hex }}
                                />
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <p
                                      className={cn(
                                        "text-sm font-semibold",
                                        task.is_completed
                                          ? "line-through text-slate-400"
                                          : "text-slate-800"
                                      )}
                                    >
                                      {task.title}
                                    </p>
                                    <span
                                      className={cn(
                                        "px-2 py-0.5 rounded-full text-[10px] font-bold border",
                                        cat.bg,
                                        cat.text,
                                        cat.border
                                      )}
                                    >
                                      {cat.label}
                                    </span>
                                    <span
                                      className={cn(
                                        "px-2 py-0.5 rounded-full text-[10px] font-semibold border",
                                        pri.badge
                                      )}
                                    >
                                      {pri.label}
                                    </span>
                                    {task.context_tag && (
                                      <span className="text-[11px] text-slate-500">
                                        #{task.context_tag}
                                      </span>
                                    )}
                                  </div>

                                  <div className="mt-1.5 flex items-center gap-3 text-[11px] text-slate-500">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedTaskId(
                                          expanded ? null : task.id
                                        )
                                      }
                                      className="inline-flex items-center gap-1 hover:text-blue-600 font-semibold cursor-pointer"
                                    >
                                      <ListChecks className="w-3.5 h-3.5" />
                                      Sub-tugas (
                                      {
                                        task.subtasks.filter((s) => s.is_completed)
                                          .length
                                      }
                                      /{task.subtasks.length})
                                    </button>
                                    <Link
                                      href={`/fokus?taskId=${task.id}`}
                                      className="inline-flex items-center gap-1 hover:text-indigo-600 font-semibold"
                                    >
                                      <Timer className="w-3.5 h-3.5" /> Fokus
                                    </Link>
                                    <button
                                      type="button"
                                      onClick={() => deleteTask(task.id)}
                                      className="inline-flex items-center gap-1 hover:text-rose-600 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" /> Hapus
                                    </button>
                                  </div>

                                  {/* Subtasks Drawer */}
                                  {expanded && (
                                    <div className="mt-3 pt-2.5 border-t border-slate-200/70 space-y-1.5">
                                      {task.subtasks.map((st) => (
                                        <div
                                          key={st.id}
                                          className="flex items-center justify-between gap-2 text-xs"
                                        >
                                          <label className="flex items-center gap-2 cursor-pointer">
                                            <input
                                              type="checkbox"
                                              checked={st.is_completed}
                                              onChange={() =>
                                                toggleSubtask(task.id, st.id)
                                              }
                                              className="accent-blue-600"
                                            />
                                            <span
                                              className={cn(
                                                st.is_completed &&
                                                  "line-through text-slate-400"
                                              )}
                                            >
                                              {st.title}
                                            </span>
                                          </label>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              deleteSubtask(task.id, st.id)
                                            }
                                            className="text-slate-400 hover:text-rose-600 cursor-pointer"
                                          >
                                            ×
                                          </button>
                                        </div>
                                      ))}
                                      <form
                                        onSubmit={async (e) => {
                                          e.preventDefault();
                                          if (!newSubtaskText.trim()) return;
                                          await addSubtask(
                                            task.id,
                                            newSubtaskText
                                          );
                                          setNewSubtaskText("");
                                        }}
                                        className="flex gap-1.5 pt-1"
                                      >
                                        <input
                                          value={newSubtaskText}
                                          onChange={(e) =>
                                            setNewSubtaskText(e.target.value)
                                          }
                                          placeholder="Tambah langkah kecil..."
                                          className="flex-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs"
                                        />
                                        <button
                                          type="submit"
                                          className="px-2.5 py-1 rounded-lg bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                                        >
                                          +
                                        </button>
                                      </form>
                                    </div>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  onClick={() => toggleTask(task.id)}
                                  aria-label="Selesaikan tugas"
                                  className={cn(
                                    "w-7 h-7 rounded-full flex items-center justify-center border-2 shrink-0 transition cursor-pointer",
                                    task.is_completed
                                      ? "bg-emerald-600 border-emerald-600 text-white"
                                      : "border-slate-300 hover:border-blue-600 text-transparent"
                                  )}
                                >
                                  <Check className="w-4 h-4 stroke-[3]" />
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <p className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-400">
              Tugas yang belum dicentang tidak hangus: otomatis ikut terbawa ke
              hari ini sampai selesai, dijadwalkan ulang, atau dihapus.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
