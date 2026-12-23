"use client";

import React, { useMemo, useState } from "react";
import { Check, Plus, Target, Trash2, Sparkles, BookOpen } from "lucide-react";
import { useAppData } from "@/context/AppDataContext";
import {
  CATEGORY_META,
  cn,
  getWeekOfMonth,
  MONTHS_ID,
  WEEK_PASTEL_COLORS,
} from "@/lib/utils";
import { computeGoalProgress } from "@/lib/calculations";
import type { Category } from "@/types";

export default function GoalsPage() {
  const {
    state,
    addGoal,
    toggleGoal,
    deleteGoal,
    addMonthlyReflection,
    deleteMonthlyReflection,
  } = useAppData();

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);

  // Quick Goal Form
  const [title, setTitle] = useState("");
  const [scope, setScope] = useState<"weekly" | "monthly">("monthly");
  const [category, setCategory] = useState<Category>("kuliah");
  const [weekNumber, setWeekNumber] = useState(getWeekOfMonth(now.getDate()));

  // Reflection Form
  const [moodNote, setMoodNote] = useState("");
  const [learningNote, setLearningNote] = useState("");

  const monthlyGoals = useMemo(
    () =>
      state.goals
        .filter((g) => g.scope === "monthly" && g.year === year && g.month === month)
        .map((g) => ({
          goal: g,
          progress: computeGoalProgress(g, state.tasks, state.habits, state.habitLogs),
        })),
    [state.goals, state.tasks, state.habits, state.habitLogs, year, month]
  );

  const weeklyGoalsByWeek = useMemo(() => {
    return [1, 2, 3, 4, 5].map((wk) => ({
      week: wk,
      items: state.goals
        .filter(
          (g) =>
            g.scope === "weekly" &&
            g.year === year &&
            g.month === month &&
            (g.week_number || 1) === wk
        )
        .map((g) => ({
          goal: g,
          progress: computeGoalProgress(g, state.tasks, state.habits, state.habitLogs),
        })),
    }));
  }, [state.goals, state.tasks, state.habits, state.habitLogs, year, month]);

  const moodReflections = state.monthlyReflections.filter(
    (r) => r.year === year && r.month === month && r.type === "mood_reflection"
  );
  const monthlyLearnings = state.monthlyReflections.filter(
    (r) => r.year === year && r.month === month && r.type === "monthly_learning"
  );

  async function handleAddGoal(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await addGoal({
      title: title.trim(),
      scope,
      category,
      year,
      month,
      week_number: scope === "weekly" ? weekNumber : null,
      progress_mode: "auto",
      manual_progress: 0,
    });
    setTitle("");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Goals & Refleksi
          </h1>
          <p className="text-sm text-slate-500">
            Target mingguan & bulanan yang otomatis terintegrasi ke laporan
            Integrate Sheet.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold"
          >
            {MONTHS_ID.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold"
          >
            {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map(
              (y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              )
            )}
          </select>
        </div>
      </div>

      {/* Add Goal Bar */}
      <form
        onSubmit={handleAddGoal}
        className="bg-white rounded-3xl border border-slate-200/80 p-4 shadow-xs grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
      >
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Tulis target baru (kerjaan, kuliah, atau pribadi)..."
          className="md:col-span-5 px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-blue-500"
        />
        <select
          value={scope}
          onChange={(e) => setScope(e.target.value as "weekly" | "monthly")}
          className="md:col-span-2 px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold bg-white"
        >
          <option value="monthly">Bulanan</option>
          <option value="weekly">Mingguan</option>
        </select>
        {scope === "weekly" && (
          <select
            value={weekNumber}
            onChange={(e) => setWeekNumber(Number(e.target.value))}
            className="md:col-span-1 px-2 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold bg-white"
          >
            {[1, 2, 3, 4, 5].map((w) => (
              <option key={w} value={w}>
                W{w}
              </option>
            ))}
          </select>
        )}
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as Category)}
          className={cn(
            scope === "weekly" ? "md:col-span-2" : "md:col-span-3",
            "px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold bg-white"
          )}
        >
          <option value="kerjaan">Kerjaan</option>
          <option value="kuliah">Kuliah</option>
          <option value="pribadi">Pribadi</option>
        </select>
        <button
          type="submit"
          className="md:col-span-2 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Tambah Goal
        </button>
      </form>

      {/* Monthly Goals */}
      <section className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
            <Target className="w-4 h-4 text-blue-600" />
            Target Bulanan — {MONTHS_ID[month - 1]} {year}
          </h2>
          <span className="text-xs font-bold text-slate-500">
            {monthlyGoals.filter((m) => m.progress.completed).length}/
            {monthlyGoals.length} tercapai
          </span>
        </div>

        {monthlyGoals.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">
            Belum ada target bulanan di bulan ini.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {monthlyGoals.map(({ goal, progress }) => {
              const cat = CATEGORY_META[goal.category];
              return (
                <div
                  key={goal.id}
                  className="p-4 rounded-2xl border border-slate-100 bg-slate-50/70 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => toggleGoal(goal.id)}
                        className={cn(
                          "mt-0.5 w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 cursor-pointer transition",
                          progress.completed
                            ? "bg-emerald-600 border-emerald-600 text-white"
                            : "border-slate-300 bg-white text-transparent"
                        )}
                      >
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </button>
                      <div className="min-w-0">
                        <p
                          className={cn(
                            "text-sm font-bold",
                            progress.completed
                              ? "line-through text-slate-400"
                              : "text-slate-800"
                          )}
                        >
                          {goal.title}
                        </p>
                        <span
                          className={cn(
                            "inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold border",
                            cat.bg,
                            cat.text,
                            cat.border
                          )}
                        >
                          {cat.label}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => deleteGoal(goal.id)}
                      className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] font-semibold text-slate-500 mb-1">
                      <span>Progres</span>
                      <span>{progress.pct}%</span>
                    </div>
                    <div className="h-2 bg-slate-200/80 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-600 rounded-full transition-all"
                        style={{ width: `${progress.pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Weekly Goals (Week 1 - 5 Pastel Columns) */}
      <section className="space-y-3">
        <h2 className="font-extrabold text-slate-900 text-sm">
          Target Mingguan (Week 1 – Week 5)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {weeklyGoalsByWeek.map(({ week, items }) => {
            const palette = WEEK_PASTEL_COLORS[week - 1];
            return (
              <div
                key={week}
                className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs flex flex-col"
              >
                <div
                  className="px-3.5 py-2 text-xs font-extrabold tracking-wider text-slate-800 flex items-center justify-between"
                  style={{ backgroundColor: palette.hex }}
                >
                  <span>WEEK {week}</span>
                  <span>
                    {items.filter((i) => i.progress.completed).length}/{items.length}
                  </span>
                </div>
                <div className="p-3 space-y-2 flex-1">
                  {items.length === 0 ? (
                    <p className="text-[11px] text-slate-400 italic py-2">
                      Belum ada target
                    </p>
                  ) : (
                    items.map(({ goal, progress }) => (
                      <div
                        key={goal.id}
                        className="flex items-start justify-between gap-2 text-xs group"
                      >
                        <button
                          type="button"
                          onClick={() => toggleGoal(goal.id)}
                          className="flex items-start gap-2 text-left cursor-pointer"
                        >
                          <span
                            className={cn(
                              "mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0",
                              progress.completed
                                ? "bg-slate-800 border-slate-800 text-white"
                                : "border-slate-300"
                            )}
                          >
                            {progress.completed && <Check className="w-3 h-3" />}
                          </span>
                          <span
                            className={cn(
                              "leading-snug",
                              progress.completed
                                ? "line-through text-slate-400"
                                : "text-slate-700 font-medium"
                            )}
                          >
                            {goal.title}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteGoal(goal.id)}
                          className="opacity-100 lg:opacity-0 lg:group-hover:opacity-100 text-slate-400 hover:text-rose-500 cursor-pointer"
                          title="Hapus goal"
                        >
                          ×
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Reflections (Synced to Integrate Sheet) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs space-y-3">
          <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-rose-500" /> Mood Reflection (Bulan Ini)
          </h3>
          <div className="space-y-2">
            {moodReflections.map((r) => (
              <div
                key={r.id}
                className="flex items-start justify-between gap-2 p-2.5 rounded-xl bg-rose-50/50 text-xs text-slate-700"
              >
                <span>🌱 {r.content}</span>
                <button
                  type="button"
                  onClick={() => deleteMonthlyReflection(r.id)}
                  className="text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!moodNote.trim()) return;
              await addMonthlyReflection({
                year,
                month,
                type: "mood_reflection",
                content: moodNote.trim(),
              });
              setMoodNote("");
            }}
            className="flex gap-2"
          >
            <input
              value={moodNote}
              onChange={(e) => setMoodNote(e.target.value)}
              placeholder="Tambah catatan pola mood / tidur..."
              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
            >
              Simpan
            </button>
          </form>
        </section>

        <section className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs space-y-3">
          <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-emerald-600" /> Monthly Learning
          </h3>
          <div className="space-y-2">
            {monthlyLearnings.map((r) => (
              <div
                key={r.id}
                className="flex items-start justify-between gap-2 p-2.5 rounded-xl bg-emerald-50/50 text-xs text-slate-700"
              >
                <span>🌿 {r.content}</span>
                <button
                  type="button"
                  onClick={() => deleteMonthlyReflection(r.id)}
                  className="text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!learningNote.trim()) return;
              await addMonthlyReflection({
                year,
                month,
                type: "monthly_learning",
                content: learningNote.trim(),
              });
              setLearningNote("");
            }}
            className="flex gap-2"
          >
            <input
              value={learningNote}
              onChange={(e) => setLearningNote(e.target.value)}
              placeholder="Tambah pembelajaran utama bulan ini..."
              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
            >
              Simpan
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
