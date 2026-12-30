"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  Clock,
  Flame,
  Hourglass,
  Moon,
  Plus,
  Sparkles,
  Timer,
  ChevronRight,
  Flag,
  Coins,
  FileSpreadsheet,
  Shield,
  Award,
} from "lucide-react";
import { useAppData } from "@/context/AppDataContext";
import { useEnhancements } from "@/context/EnhancementsContext";
import {
  CATEGORY_META,
  cn,
  daysDiff,
  formatDateLongID,
  getGreetingID,
  getTimeUntilBedtime,
  getTodayISO,
  MOOD_META,
} from "@/lib/utils";
import {
  computeHabitStreak,
  computeLevelInfo,
  getDailyQuests,
} from "@/lib/gamification";
import type { Category, MoodType, TimeOfDay } from "@/types";

const QUICK_MOODS: MoodType[] = [
  "happy",
  "loved",
  "calm",
  "okay",
  "tired",
  "sad",
  "stressed",
];

export default function TodayPage() {
  const {
    state,
    toggleTask,
    toggleHabitLog,
    upsertDailyCheckin,
    setQuickAddOpen,
    setEveningReviewOpen,
  } = useAppData();

  const {
    globalStreak,
    streakShields,
    getDailyWin,
    saveDailyWin,
  } = useEnhancements();

  const [catFilter, setCatFilter] = useState<"all" | Category>("all");
  const [questIdx, setQuestIdx] = useState(0);
  const [winDraft, setWinDraft] = useState("");
  const [editingWin, setEditingWin] = useState(false);

  const now = new Date();
  const todayISO = getTodayISO();
  const { greeting, period } = getGreetingID(now.getHours());
  const levelInfo = computeLevelInfo(state.profile.xp_total);
  const quests = useMemo(() => getDailyQuests(state, todayISO), [state, todayISO]);
  const activeQuest = quests[questIdx % quests.length];

  // Tasks for today + incomplete carry-over from previous days
  const todayTasks = useMemo(() => {
    return state.tasks
      .filter((t) => {
        const isToday = t.scheduled_date === todayISO;
        const isCarryOver = !t.is_completed && t.scheduled_date < todayISO;
        return isToday || isCarryOver;
      })
      .filter((t) => (catFilter === "all" ? true : t.category === catFilter))
      .sort((a, b) => {
        if (a.is_completed !== b.is_completed) return a.is_completed ? 1 : -1;
        return (a.scheduled_time || "99:99").localeCompare(
          b.scheduled_time || "99:99"
        );
      });
  }, [state.tasks, todayISO, catFilter]);

  const doneTaskCount = todayTasks.filter((t) => t.is_completed).length;

  // Daily habits grouped by time of day
  const dailyHabits = useMemo(
    () =>
      state.habits
        .filter((h) => h.is_active && h.frequency === "daily")
        .sort((a, b) => a.sort_order - b.sort_order),
    [state.habits]
  );

  const todayHabitSet = useMemo(
    () =>
      new Set(
        state.habitLogs
          .filter((l) => l.log_date === todayISO && l.completed)
          .map((l) => l.habit_id)
      ),
    [state.habitLogs, todayISO]
  );

  const doneHabitCount = dailyHabits.filter((h) => todayHabitSet.has(h.id)).length;

  // Nearest upcoming countdown
  const nearestCountdown = useMemo(() => {
    const upcoming = state.countdowns
      .map((c) => ({ ...c, diff: daysDiff(todayISO, c.target_date) }))
      .filter((c) => c.diff >= 0)
      .sort((a, b) => a.diff - b.diff);
    return upcoming[0] ?? null;
  }, [state.countdowns, todayISO]);

  // Today's time blocks
  const todayDow = now.getDay();
  const todayBlocks = useMemo(
    () =>
      state.timeBlocks
        .filter(
          (tb) =>
            (tb.is_recurring && tb.day_of_week === todayDow) ||
            tb.block_date === todayISO
        )
        .sort((a, b) => a.start_time.localeCompare(b.start_time)),
    [state.timeBlocks, todayDow, todayISO]
  );

  const todayCheckin = state.dailyCheckins.find(
    (c) => c.checkin_date === todayISO
  );
  const savedDailyWin = getDailyWin(todayISO);

  async function handleQuickMoodTap(mood: MoodType) {
    await upsertDailyCheckin({
      checkin_date: todayISO,
      mood,
      sleep_hours: todayCheckin?.sleep_hours ?? null,
      evening_note: savedDailyWin || todayCheckin?.evening_note || "",
      closed_day: todayCheckin?.closed_day ?? false,
    });
  }

  async function handleSaveDailyWin(e: React.FormEvent) {
    e.preventDefault();
    await saveDailyWin(todayISO, winDraft);
    setEditingWin(false);
  }

  const heroGradient =
    period === "malam"
      ? "from-[#0F172A] via-[#1E3A5F] to-[#3B6998]"
      : period === "sore"
      ? "from-[#1E293B] via-[#3B4C8A] to-[#D97757]"
      : "from-[#1D4ED8] via-[#2563EB] to-[#38BDF8]";

  const groups: { key: TimeOfDay; label: string }[] = [
    { key: "pagi", label: "PAGI" },
    { key: "siang", label: "SIANG" },
    { key: "malam", label: "MALAM" },
    { key: "any", label: "KAPAN SAJA" },
  ];

  return (
    <div className="space-y-5">
      {/* Main 2-column responsive layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Primary Column */}
        <div className="xl:col-span-8 space-y-4">
          {/* Dynamic Hero Banner (ala Rutin) */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-xs border border-slate-200/70 dark:border-slate-800 overflow-hidden">
            <div
              className={cn(
                "relative bg-gradient-to-br text-white p-6 pb-8 overflow-hidden",
                heroGradient
              )}
            >
              {/* Decorative mountain + flag silhouette */}
              <svg
                viewBox="0 0 400 130"
                className="absolute bottom-0 right-0 w-72 sm:w-88 opacity-40 pointer-events-none"
                preserveAspectRatio="none"
              >
                <path
                  d="M0 130 L90 78 L175 105 L270 55 L400 100 L400 130 Z"
                  fill="#0B132B"
                />
                <path
                  d="M140 130 L260 66 L350 96 L400 84 L400 130 Z"
                  fill="#1C2541"
                />
                <rect x="256" y="28" width="5" height="44" rx="2" fill="#60A5FA" />
                <path d="M261 30 L296 40 L261 52 Z" fill="#60A5FA" />
              </svg>

              <div className="relative z-10 flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-blue-100">
                    {greeting}, {state.profile.display_name}.
                  </p>
                  <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5">
                    {formatDateLongID(todayISO)}
                  </h1>
                  <p className="text-xs sm:text-sm text-blue-100/90 mt-2 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    {getTimeUntilBedtime(state.profile.bedtime_target)}
                  </p>

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEveningReviewOpen(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md text-xs font-semibold text-white border border-white/20 transition cursor-pointer"
                    >
                      <Moon className="w-3.5 h-3.5" />
                      {todayCheckin?.closed_day ? "Edit Tutup Hari" : "Tutup hari"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuickAddOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white text-blue-700 hover:bg-blue-50 text-xs font-bold shadow-xs transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Tambah Cepat
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Gamification Bar */}
            <div className="px-5 py-4 flex items-center gap-4">
              <div className="-mt-10 relative z-10 w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-700 text-white border-4 border-white dark:border-slate-900 shadow-md flex flex-col items-center justify-center shrink-0">
                <span className="text-[9px] font-bold tracking-wider uppercase opacity-80 leading-none">
                  LV
                </span>
                <span className="text-xl font-extrabold leading-tight">
                  {levelInfo.level}
                </span>
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base leading-tight">
                      {levelInfo.title}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {levelInfo.tier} · {levelInfo.currentXpInLevel} /{" "}
                      {levelInfo.xpNeededForNext} XP
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Link
                      href="/hadiah"
                      title="Streak Global & Perisai Streak"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-orange-50 dark:bg-orange-950/60 border border-orange-200 dark:border-orange-800/70 text-orange-700 dark:text-orange-300 text-xs font-extrabold"
                    >
                      <Flame className="w-3.5 h-3.5 text-orange-500 fill-orange-500" />
                      {globalStreak}
                      <span className="w-px h-3 bg-orange-200 dark:bg-orange-800" />
                      <Shield className="w-3.5 h-3.5 text-sky-500 fill-sky-500/20" />
                      <span className="text-sky-700 dark:text-sky-300">
                        {streakShields}
                      </span>
                    </Link>
                    <Link
                      href="/hadiah"
                      title="Buka Toko Hadiah"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/70 text-amber-700 dark:text-amber-300 text-xs font-bold"
                    >
                      <Coins className="w-3.5 h-3.5 text-amber-500" />
                      {state.profile.coins}
                    </Link>
                  </div>
                </div>
                <div className="mt-2 h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-blue-600 to-indigo-500 rounded-full transition-all duration-500"
                    style={{ width: `${Math.max(4, levelInfo.progressPct)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Countdown + Daily Quest Strips */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {nearestCountdown && (
              <Link
                href="/tugas#countdown"
                className="flex items-center justify-between px-4 py-3 rounded-2xl bg-amber-50/90 hover:bg-amber-100/80 border border-amber-200/80 transition"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Hourglass className="w-4 h-4 text-amber-600 shrink-0" />
                  <span className="text-sm font-bold text-slate-800 truncate">
                    {nearestCountdown.title}
                  </span>
                </div>
                <span className="text-xs font-bold text-amber-700 shrink-0 flex items-center gap-0.5">
                  {nearestCountdown.diff === 0
                    ? "hari ini"
                    : nearestCountdown.diff === 1
                    ? "besok"
                    : `${nearestCountdown.diff} hari lagi`}
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </Link>
            )}

            {activeQuest && (
              <button
                type="button"
                onClick={() => setQuestIdx((i) => i + 1)}
                className="flex items-center justify-between px-4 py-3 rounded-2xl bg-gradient-to-r from-rose-50 via-white to-violet-50 hover:from-rose-100/70 border border-violet-200/70 transition text-left cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-gradient-to-r from-rose-400 to-violet-500 text-white text-[10px] font-extrabold shrink-0">
                    <Flag className="w-2.5 h-2.5" /> HARIAN
                  </span>
                  <span className="text-sm font-semibold text-slate-800 truncate">
                    {activeQuest.label}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-xs font-bold text-amber-600">
                    {activeQuest.completed ? "✓" : `+${activeQuest.rewardCoins}`}
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </div>
              </button>
            )}
          </div>

          {/* TUGAS HARI INI Card */}
          <section className="bg-white dark:bg-slate-900 rounded-3xl shadow-xs border border-slate-200/70 dark:border-slate-800 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-blue-600" />
                <h2 className="text-xs font-extrabold tracking-wider uppercase text-slate-700">
                  TUGAS HARI INI
                </h2>
                <span className="text-xs font-bold text-slate-400">
                  {doneTaskCount}/{todayTasks.length}
                </span>
              </div>

              <div className="flex items-center gap-1">
                {(["all", "kerjaan", "kuliah", "pribadi"] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCatFilter(c)}
                    className={cn(
                      "px-2.5 py-1 rounded-full text-[11px] font-semibold transition cursor-pointer",
                      catFilter === c
                        ? "bg-blue-600 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    )}
                  >
                    {c === "all" ? "Semua" : CATEGORY_META[c].label}
                  </button>
                ))}
              </div>
            </div>

            {todayTasks.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-400">
                Belum ada tugas untuk kategori ini hari ini.{" "}
                <button
                  type="button"
                  onClick={() => setQuickAddOpen(true)}
                  className="text-blue-600 font-semibold hover:underline cursor-pointer"
                >
                  Tambah tugas
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {todayTasks.map((task, idx) => {
                  const isCarryOver =
                    !task.is_completed && task.scheduled_date < todayISO;
                  const cat = CATEGORY_META[task.category];
                  return (
                    <div
                      key={task.id}
                      className="py-3 flex items-center gap-3 group"
                    >
                      <span className="w-6 h-6 rounded-lg bg-amber-50 text-amber-700 font-bold text-xs flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p
                            className={cn(
                              "text-sm font-semibold truncate",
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
                          {task.context_tag && (
                            <span className="text-[11px] text-slate-400 font-medium">
                              · {task.context_tag}
                            </span>
                          )}
                          {isCarryOver && (
                            <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-600 text-[10px] font-bold">
                              Terbawa
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 mt-0.5 text-xs text-slate-400">
                          {task.scheduled_time && (
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" /> {task.scheduled_time}
                            </span>
                          )}
                          {task.subtasks.length > 0 && (
                            <span>
                              Sub-tugas:{" "}
                              {task.subtasks.filter((s) => s.is_completed).length}/
                              {task.subtasks.length}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {!task.is_completed && (
                          <Link
                            href={`/fokus?taskId=${task.id}`}
                            title="Mulai Timer Fokus untuk tugas ini"
                            className="p-2 rounded-full text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition"
                          >
                            <Timer className="w-4 h-4" />
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleTask(task.id)}
                          aria-label="Centang tugas"
                          className={cn(
                            "w-7 h-7 rounded-full flex items-center justify-center border-2 transition cursor-pointer",
                            task.is_completed
                              ? "bg-blue-600 border-blue-600 text-white"
                              : "border-slate-300 hover:border-blue-500 text-transparent"
                          )}
                        >
                          <Check className="w-4 h-4 stroke-[3]" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* HABIT HARI INI Card */}
          <section className="bg-white dark:bg-slate-900 rounded-3xl shadow-xs border border-slate-200/70 dark:border-slate-800 p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-600" />
                <h2 className="text-xs font-extrabold tracking-wider uppercase text-slate-700">
                  HABIT HARI INI
                </h2>
              </div>
              <span className="text-xs font-bold text-slate-500">
                {doneHabitCount}/{dailyHabits.length}
              </span>
            </div>

            {/* Segmented Progress Bar */}
            {dailyHabits.length > 0 && (
              <div
                className="grid gap-1 mb-5"
                style={{
                  gridTemplateColumns: `repeat(${dailyHabits.length}, minmax(0, 1fr))`,
                }}
              >
                {dailyHabits.map((h) => (
                  <div
                    key={h.id}
                    className={cn(
                      "h-1.5 rounded-full transition-colors",
                      todayHabitSet.has(h.id) ? "bg-emerald-500" : "bg-slate-100"
                    )}
                  />
                ))}
              </div>
            )}

            {dailyHabits.length === 0 ? (
              <div className="py-6 text-center text-sm text-slate-400">
                Belum ada habit harian.{" "}
                <button
                  type="button"
                  onClick={() => setQuickAddOpen(true)}
                  className="text-emerald-700 font-semibold hover:underline cursor-pointer"
                >
                  Tambah habit pertama
                </button>
              </div>
            ) : (
              <div className="space-y-4">
              {groups.map((grp) => {
                const items = dailyHabits.filter((h) => h.time_of_day === grp.key);
                if (items.length === 0) return null;
                return (
                  <div key={grp.key}>
                    <p className="text-[11px] font-bold text-slate-400 tracking-wider uppercase mb-2">
                      {grp.label}
                    </p>
                    <div className="space-y-2">
                      {items.map((habit) => {
                        const done = todayHabitSet.has(habit.id);
                        const streak = computeHabitStreak(
                          habit.id,
                          state.habitLogs,
                          todayISO
                        );
                        return (
                          <div
                            key={habit.id}
                            onClick={() => toggleHabitLog(habit.id, todayISO)}
                            className={cn(
                              "flex items-center justify-between p-3 rounded-2xl border transition cursor-pointer",
                              done
                                ? "bg-emerald-50/50 border-emerald-200/80"
                                : "bg-slate-50/70 border-slate-100 hover:bg-slate-100/70"
                            )}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className="w-3 h-3 rounded-full shrink-0"
                                style={{ backgroundColor: habit.color }}
                              />
                              <span
                                className={cn(
                                  "text-sm font-semibold truncate",
                                  done
                                    ? "text-emerald-900 line-through opacity-75"
                                    : "text-slate-800"
                                )}
                              >
                                {habit.title}
                              </span>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-500">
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
                              <span
                                className="w-7 h-7 rounded-full flex items-center justify-center border-2 transition"
                                style={{
                                  backgroundColor: done ? habit.color : "transparent",
                                  borderColor: done ? habit.color : "#CBD5E1",
                                  color: done ? "#FFFFFF" : "transparent",
                                }}
                              >
                                <Check className="w-4 h-4 stroke-[3]" />
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
              </div>
            )}
          </section>
        </div>

        {/* Right Companion Column */}
        <div className="xl:col-span-4 space-y-4">
          {/* Mood 1-Tap & Daily Win Log Card */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-xs border border-slate-200/70 dark:border-slate-800 p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Mood &amp; Kemenangan Kecil
              </h3>
              <button
                type="button"
                onClick={() => setEveningReviewOpen(true)}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                {todayCheckin?.sleep_hours ? `Tidur ${todayCheckin.sleep_hours}j` : "Set Tidur"}
              </button>
            </div>

            {/* 1-Tap Mood Row */}
            <div className="grid grid-cols-7 gap-1">
              {QUICK_MOODS.map((m) => {
                const meta = MOOD_META[m];
                const active = todayCheckin?.mood === m;
                return (
                  <button
                    key={m}
                    type="button"
                    title={meta.label}
                    onClick={() => void handleQuickMoodTap(m)}
                    className={cn(
                      "flex flex-col items-center justify-center py-1.5 rounded-xl border transition cursor-pointer",
                      active
                        ? "border-blue-500 bg-blue-50 dark:bg-blue-950/60 scale-105 shadow-xs"
                        : "border-transparent hover:bg-slate-100 dark:hover:bg-slate-800"
                    )}
                  >
                    <span className="text-lg leading-none">{meta.emoji}</span>
                  </button>
                );
              })}
            </div>

            {todayCheckin?.mood && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                Mood hari ini:{" "}
                <strong className="text-slate-800 dark:text-slate-200">
                  {MOOD_META[todayCheckin.mood].label}
                </strong>
              </p>
            )}

            {/* Daily Win Log (1 catatan per hari lokal, bisa diedit) */}
            <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                <Award className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Catatan Kemenangan Kecil</span>
              </div>

              {savedDailyWin && !editingWin ? (
                <button
                  type="button"
                  onClick={() => {
                    setWinDraft(savedDailyWin);
                    setEditingWin(true);
                  }}
                  title="Klik untuk mengedit catatan hari ini"
                  className="w-full text-left px-3.5 py-2.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/60 text-xs text-emerald-900 dark:text-emerald-100 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 transition cursor-pointer"
                >
                  <p className="font-semibold leading-relaxed">
                    ✨ {savedDailyWin}
                  </p>
                  <p className="text-[10px] text-emerald-700/75 dark:text-emerald-400 mt-1">
                    Ketuk untuk mengedit ({todayISO})
                  </p>
                </button>
              ) : (
                <form onSubmit={(e) => void handleSaveDailyWin(e)} className="flex gap-2">
                  <input
                    value={winDraft}
                    onChange={(e) => setWinDraft(e.target.value)}
                    placeholder="1 hal kecil yang berhasil kamu lakukan hari ini?"
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-emerald-500"
                  />
                  <button
                    type="submit"
                    className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0 cursor-pointer"
                  >
                    Simpan
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Today's Time Blocking */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-xs border border-slate-200/70 dark:border-slate-800 p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                Jadwal & Time Block
              </h3>
              <Link
                href="/jadwal"
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                Atur Jadwal →
              </Link>
            </div>
            {todayBlocks.length === 0 ? (
              <p className="text-xs text-slate-400 py-3">
                Belum ada blok jadwal hari ini.
              </p>
            ) : (
              <div className="space-y-2.5">
                {todayBlocks.map((tb) => {
                  const cat = CATEGORY_META[tb.category];
                  return (
                    <div
                      key={tb.id}
                      className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-100"
                    >
                      <div
                        className="w-1 self-stretch rounded-full shrink-0"
                        style={{ backgroundColor: tb.color || cat.hex }}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-800 truncate">
                          {tb.title}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {tb.start_time} – {tb.end_time} · {cat.label}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Direct CTA to Integrated Sheet Report */}
          <div className="bg-gradient-to-br from-rose-50 via-amber-50/70 to-sky-50 rounded-3xl border border-rose-200/70 p-5">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-white shadow-xs flex items-center justify-center text-rose-500 shrink-0">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  Rapor Integrate Sheet
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Seluruh habit, tugas kerjaan/kuliah, goals, mood, tidur & fokus
                  otomatis tergabung ke laporan 1 halaman siap export PDF/PNG &
                  Excel.
                </p>
                <Link
                  href="/rapor"
                  className="inline-flex items-center gap-1.5 mt-3 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition"
                >
                  Buka Rapor & Export →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
