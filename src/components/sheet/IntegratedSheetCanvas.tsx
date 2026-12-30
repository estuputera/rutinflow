"use client";

import React from "react";
import type { MonthlySheetReport } from "@/lib/calculations";
import type { Category, MoodType, Profile } from "@/types";
import {
  CATEGORY_META,
  DAYS_SHORT_ID,
  MONTHS_ID,
  MOOD_META,
  WEEK_PASTEL_COLORS,
} from "@/lib/utils";

interface Props {
  report: MonthlySheetReport;
  profile: Profile;
  dailyWins?: { date: string; text: string }[];
}

function DonutSvg({
  pct,
  color,
  track = "#F1F5F9",
  size = 64,
  stroke = 9,
  label,
}: {
  pct: number;
  color: string;
  track?: string;
  size?: number;
  stroke?: number;
  label?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, pct));
  const offset = c - (clamped / 100) * c;
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <span className="absolute text-[11px] font-extrabold text-slate-700">
        {label ?? `${clamped}%`}
      </span>
    </div>
  );
}

function MultiDonutSvg({
  segments,
  centerEmoji,
  size = 92,
}: {
  segments: { value: number; color: string }[];
  centerEmoji: string;
  size?: number;
}) {
  const stroke = 14;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const total = segments.reduce((s, x) => s + x.value, 0);
  let acc = 0;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#F1F5F9" strokeWidth={stroke} />
        {total > 0 &&
          segments
            .filter((s) => s.value > 0)
            .map((seg, i) => {
              const frac = seg.value / total;
              const len = frac * c;
              const offset = -acc * c;
              acc += frac;
              return (
                <circle
                  key={i}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={stroke}
                  strokeDasharray={`${len} ${c - len}`}
                  strokeDashoffset={offset}
                />
              );
            })}
      </svg>
      <span className="absolute text-xl">{centerEmoji}</span>
    </div>
  );
}

function PlantBloomSvg({ pct }: { pct: number }) {
  const stage = pct >= 85 ? 4 : pct >= 60 ? 3 : pct >= 35 ? 2 : 1;
  return (
    <svg viewBox="0 0 120 76" className="w-28 h-16 mx-auto">
      {/* Soil mound */}
      <ellipse cx="60" cy="68" rx="34" ry="7" fill="#C49A6C" />
      <ellipse cx="60" cy="66" rx="26" ry="5" fill="#A67C52" />
      {/* Stem */}
      <path
        d={stage >= 3 ? "M60 66 L60 22" : "M60 66 L60 36"}
        stroke="#2E9E6B"
        strokeWidth="4"
        strokeLinecap="round"
      />
      {/* Leaves */}
      <ellipse cx="50" cy="48" rx="10" ry="5" transform="rotate(-25 50 48)" fill="#52C48A" />
      <ellipse cx="70" cy="48" rx="10" ry="5" transform="rotate(25 70 48)" fill="#3FB37A" />
      {stage >= 2 && (
        <>
          <ellipse cx="47" cy="34" rx="11" ry="5.5" transform="rotate(-30 47 34)" fill="#6AD49C" />
          <ellipse cx="73" cy="34" rx="11" ry="5.5" transform="rotate(30 73 34)" fill="#49BC82" />
        </>
      )}
      {stage >= 3 && <circle cx="60" cy="20" r="9" fill="#34A874" />}
      {stage >= 4 && (
        <>
          <circle cx="52" cy="22" r="7" fill="#52C48A" />
          <circle cx="68" cy="22" r="7" fill="#52C48A" />
          <circle cx="60" cy="13" r="4" fill="#F4A6B8" />
        </>
      )}
    </svg>
  );
}

const CAT_EMOJI: Record<Category, string> = {
  kerjaan: "💼",
  kuliah: "🎓",
  pribadi: "🌿",
};

export const IntegratedSheetCanvas = React.forwardRef<HTMLDivElement, Props>(
  function IntegratedSheetCanvas({ report, profile, dailyWins = [] }, ref) {
    const monthName = MONTHS_ID[report.month - 1];
    const monthShort = monthName.slice(0, 3).toUpperCase();
    const monthNum = String(report.month).padStart(2, "0");

    // Precompute week column spans for days 1..daysInMonth
    const weekGroups = [0, 1, 2, 3, 4]
      .map((wIdx) => {
        const start = wIdx * 7 + 1;
        const end = Math.min(report.daysInMonth, (wIdx + 1) * 7);
        const days: number[] = [];
        for (let d = start; d <= end; d++) days.push(d);
        return { wIdx, days, palette: WEEK_PASTEL_COLORS[wIdx] };
      })
      .filter((g) => g.days.length > 0);

    const moodOrder: MoodType[] = [
      "happy",
      "loved",
      "calm",
      "okay",
      "tired",
      "sad",
      "stressed",
    ];
    const catOrder: Category[] = ["kerjaan", "kuliah", "pribadi"];

    const moodSegments = moodOrder.map((m) => ({
      value: report.moodCounts[m],
      color: MOOD_META[m].color,
    }));

    const catSegments = catOrder.map((c) => ({
      value: report.categoryMinutes[c],
      color: CATEGORY_META[c].hex,
    }));

    const bestMoodMeta = report.moodOfTheMonth
      ? MOOD_META[report.moodOfTheMonth.mood]
      : null;

    const monthlyMid = Math.ceil(report.monthlyGoals.length / 2);
    const monthlyLeft = report.monthlyGoals.slice(0, monthlyMid);
    const monthlyRight = report.monthlyGoals.slice(monthlyMid);

    return (
      <div
        ref={ref}
        className="print-only-sheet bg-white text-slate-800 border border-slate-200 rounded-2xl p-5 shadow-sm"
        style={{ width: 1280, minWidth: 1280 }}
      >
        {/* TOP ILLUSTRATED HEADER */}
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
          <div className="flex items-center gap-2 text-lg opacity-90">
            <span className="w-7 h-7 rounded-full bg-[#FDF6DC] flex items-center justify-center text-sm">😄</span>
            <span className="w-7 h-7 rounded-full bg-[#FDE8EE] flex items-center justify-center text-sm">🥰</span>
            <span className="w-7 h-7 rounded-full bg-[#E3F4FC] flex items-center justify-center text-sm">💼</span>
            <span className="w-7 h-7 rounded-full bg-[#F1ECFA] flex items-center justify-center text-sm">🎓</span>
          </div>

          <div className="text-center">
            <div className="flex items-end justify-center gap-3 mb-1">
              {[12, 18, 24, 32, 40].map((h, i) => (
                <div key={i} className="flex flex-col items-center">
                  <div
                    className="rounded-t-full bg-emerald-500"
                    style={{
                      width: 8 + i * 2.5,
                      height: h * 0.6,
                      opacity: 0.65 + i * 0.08,
                    }}
                  />
                  <div className="w-5 h-1 rounded-full bg-amber-700/60" />
                </div>
              ))}
            </div>
            <h1
              className="text-3xl font-extrabold tracking-tight text-emerald-600"
              style={{ fontFamily: "Georgia, serif", fontStyle: "italic" }}
            >
              RutinFlow Tracker Pro
            </h1>
          </div>

          <div className="flex items-center gap-2 text-lg opacity-90">
            <span className="w-7 h-7 rounded-full bg-[#E7F7EC] flex items-center justify-center text-sm">😌</span>
            <span className="w-7 h-7 rounded-full bg-[#FDEEE3] flex items-center justify-center text-sm">🎯</span>
            <span className="w-7 h-7 rounded-full bg-[#EEF5FC] flex items-center justify-center text-sm">⏱️</span>
            <span className="w-7 h-7 rounded-full bg-[#FDF1F4] flex items-center justify-center text-sm">🌿</span>
          </div>
        </div>

        {/* ROW 1: KPI SUMMARY BAND */}
        <div className="grid grid-cols-12 gap-2 mb-3">
          {/* Month Number */}
          <div className="col-span-1 border border-slate-200 rounded-lg overflow-hidden text-center flex flex-col">
            <div className="bg-[#FDF1F4] text-[10px] font-bold text-slate-600 py-1 uppercase">
              {monthShort}
            </div>
            <div className="flex-1 flex items-center justify-center text-2xl font-extrabold text-[#D47A92] py-2">
              {monthNum}
            </div>
          </div>

          {/* Journey Title */}
          <div className="col-span-3 border border-slate-200 rounded-lg overflow-hidden flex flex-col">
            <div className="bg-[#FDF1F4] text-[10px] font-bold text-slate-600 py-1 text-center uppercase tracking-wider">
              MY PRODUCTIVITY JOURNEY
            </div>
            <div className="flex-1 flex flex-col items-center justify-center px-3 py-2 text-center">
              <div className="text-xl font-extrabold text-slate-900">
                {monthName} {report.year}
              </div>
              <p className="text-[10px] text-rose-500 italic mt-0.5 truncate max-w-full">
                Hi, {profile.display_name}! {profile.motto}
              </p>
            </div>
          </div>

          {/* Daily Habits Donut */}
          <div className="col-span-2 border border-slate-200 rounded-lg overflow-hidden flex flex-col">
            <div className="bg-[#FDF1F4] text-[10px] font-bold text-slate-600 py-1 text-center uppercase">
              DAILY HABITS
            </div>
            <div className="flex-1 flex items-center justify-center gap-2.5 p-2">
              <DonutSvg pct={report.dailyHabitsPct} color="#F2A7B8" />
              <div className="text-center">
                <div className="text-sm font-extrabold text-slate-800">
                  {report.dailyHabitsDone}
                </div>
                <div className="text-[9px] text-slate-400">
                  of {report.dailyHabitsTotalGoal} ticks
                </div>
                <span className="inline-block mt-1 px-2 py-0.5 rounded bg-[#FDF1F4] text-[9px] font-bold text-rose-700">
                  {report.dailyHabitsPct >= 70 ? "On track 🌱" : "Keep going"}
                </span>
              </div>
            </div>
          </div>

          {/* Weekly Goals Donut */}
          <div className="col-span-2 border border-slate-200 rounded-lg overflow-hidden flex flex-col">
            <div className="bg-[#EEF5FC] text-[10px] font-bold text-slate-600 py-1 text-center uppercase">
              WEEKLY GOALS & TASKS
            </div>
            <div className="flex-1 flex items-center justify-center gap-2.5 p-2">
              <DonutSvg pct={report.weeklyPct} color="#9EC2E6" />
              <div className="text-center">
                <div className="text-sm font-extrabold text-slate-800">
                  {report.weeklyDone}
                </div>
                <div className="text-[9px] text-slate-400">
                  of {report.weeklyTotal} tasks
                </div>
                <span className="inline-block mt-1 px-2 py-0.5 rounded bg-[#EEF5FC] text-[9px] font-bold text-blue-700">
                  {report.weeklyPct >= 65 ? "On track 🌿" : "In progress"}
                </span>
              </div>
            </div>
          </div>

          {/* Monthly Goals Donut */}
          <div className="col-span-2 border border-slate-200 rounded-lg overflow-hidden flex flex-col">
            <div className="bg-[#FEF4EC] text-[10px] font-bold text-slate-600 py-1 text-center uppercase">
              MONTHLY GOALS
            </div>
            <div className="flex-1 flex items-center justify-center gap-2.5 p-2">
              <DonutSvg pct={report.monthlyPct} color="#F5B98E" />
              <div className="text-center">
                <div className="text-sm font-extrabold text-slate-800">
                  {report.monthlyDone}
                </div>
                <div className="text-[9px] text-slate-400">
                  of {report.monthlyTotal} goals
                </div>
                <span className="inline-block mt-1 px-2 py-0.5 rounded bg-[#FEF4EC] text-[9px] font-bold text-orange-700">
                  {report.monthlyPct >= 60 ? "On track ✨" : "Building"}
                </span>
              </div>
            </div>
          </div>

          {/* Mood + This Month */}
          <div className="col-span-2 border border-slate-200 rounded-lg overflow-hidden flex flex-col">
            <div className="bg-[#FDF1F4] text-[10px] font-bold text-slate-600 py-1 text-center uppercase">
              THIS MONTH
            </div>
            <div className="flex-1 px-2.5 py-1.5 text-[10px] space-y-1 flex flex-col justify-center">
              <div className="flex justify-between">
                <span className="text-slate-500">🔥 Best streak</span>
                <strong className="text-slate-800">{report.bestOverallStreak} d</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">⭐ 100% days</span>
                <strong className="text-slate-800">{report.perfectDaysCount}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">💤 Avg sleep</span>
                <strong className="text-slate-800">{report.avgSleepHours || "-"} h</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">⏱️ Fokus</span>
                <strong className="text-slate-800">{report.totalFocusHours} h</strong>
              </div>
            </div>
          </div>
        </div>

        {/* ROW 2: TOP HABITS + DAILY COMPLETION BAR CHART + TODAY'S BLOOM */}
        <div className="grid grid-cols-12 gap-2 mb-3">
          {/* Top Habits */}
          <div className="col-span-2 border border-slate-200 rounded-lg overflow-hidden flex flex-col">
            <div className="bg-[#FDF1F4] text-[10px] font-bold text-slate-600 py-1 text-center uppercase">
              TOP HABITS
            </div>
            <div className="p-2 space-y-1.5 flex-1">
              {report.topHabits.map((row) => (
                <div
                  key={row.habit.id}
                  className="flex items-center justify-between gap-1 text-[10px] border-b border-slate-100 pb-1 last:border-0"
                >
                  <span className="truncate font-medium text-slate-700">
                    • {row.habit.title}
                  </span>
                  <span className="font-extrabold text-rose-500 shrink-0">
                    {row.pct}%
                  </span>
                </div>
              ))}
              {bestMoodMeta && report.moodOfTheMonth && (
                <div className="mt-2 pt-1.5 border-t border-slate-100 flex items-center gap-2 bg-[#E3F4FC]/60 rounded-lg p-1.5">
                  <span className="text-lg">{bestMoodMeta.emoji}</span>
                  <div className="text-[9px] leading-tight">
                    <div className="font-bold text-slate-800">
                      Mood: {bestMoodMeta.label}
                    </div>
                    <div className="text-slate-500">
                      {report.moodOfTheMonth.count} dari {report.daysInMonth} hari
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Daily Completion Bar Chart (Days 1-31) */}
          <div className="col-span-8 border border-slate-200 rounded-lg p-2 flex flex-col justify-between">
            <div
              className="grid items-end gap-1 h-24 pt-2"
              style={{
                gridTemplateColumns: `repeat(${report.daysInMonth}, minmax(0, 1fr))`,
              }}
            >
              {report.dailyBars.map((bar) => {
                const palette = WEEK_PASTEL_COLORS[bar.weekIndex];
                return (
                  <div
                    key={bar.day}
                    className="h-full flex flex-col justify-end items-center"
                  >
                    <div
                      className="w-full rounded-t-sm transition-all"
                      style={{
                        height: `${Math.max(4, bar.pct)}%`,
                        backgroundColor: palette.hex,
                      }}
                    />
                  </div>
                );
              })}
            </div>

            {/* Day / Count / % / Mini Tree row */}
            <div
              className="grid gap-1 text-center mt-1 pt-1 border-t border-slate-100"
              style={{
                gridTemplateColumns: `repeat(${report.daysInMonth}, minmax(0, 1fr))`,
              }}
            >
              {report.dailyBars.map((bar) => (
                <div key={bar.day} className="leading-tight">
                  <div className="text-[8px] text-slate-400 font-semibold">
                    {bar.day}
                  </div>
                  <div className="text-[8px] font-bold text-slate-700">
                    {bar.doneCount}
                  </div>
                  <div className="text-[7px] text-slate-400">{bar.pct}%</div>
                  <div className="flex justify-center mt-0.5">
                    <div
                      className="rounded-t-full bg-emerald-500"
                      style={{
                        width: 5,
                        height: Math.max(3, Math.round((bar.pct / 100) * 12)),
                        opacity: bar.pct > 0 ? 0.85 : 0.2,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Today's Bloom */}
          <div className="col-span-2 border border-slate-200 rounded-lg overflow-hidden flex flex-col">
            <div className="bg-[#FDF1F4] text-[10px] font-bold text-slate-600 py-1 text-center uppercase">
              TODAY&apos;S BLOOM
            </div>
            <div className="flex-1 flex flex-col items-center justify-center p-2 text-center">
              <PlantBloomSvg pct={report.dailyHabitsPct} />
              <div className="text-[10px] font-extrabold text-rose-500 mt-1">
                THIS MONTH · {report.dailyHabitsPct}%
              </div>
              <p className="text-[9px] text-slate-500 mt-0.5">
                Setiap habit kecil membantu tumbuh.
              </p>
            </div>
          </div>
        </div>

        {/* ROW 3: DAILY HABITS 5-WEEK CHECKBOX GRID + PROGRESS TABLE */}
        <div className="grid grid-cols-12 gap-2 mb-3">
          <div className="col-span-10 border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full border-collapse table-fixed">
              <thead>
                <tr>
                  <th className="w-40 bg-[#FDF1F4] text-[10px] font-extrabold text-slate-700 py-1.5 px-2 text-left border-b border-r border-slate-200">
                    DAILY HABITS
                  </th>
                  {weekGroups.map((wg) => (
                    <th
                      key={wg.wIdx}
                      colSpan={wg.days.length}
                      className="text-[9px] font-extrabold text-slate-700 py-1 border-b border-r border-slate-200 text-center"
                      style={{ backgroundColor: wg.palette.hex }}
                    >
                      {wg.palette.name}
                    </th>
                  ))}
                </tr>
                <tr className="bg-slate-50/70">
                  <th className="border-b border-r border-slate-200 text-[8px] text-slate-400 text-left px-2 py-0.5">
                    Habit
                  </th>
                  {report.dailyBars.map((bar) => {
                    const dt = new Date(report.year, report.month - 1, bar.day);
                    return (
                      <th
                        key={bar.day}
                        className="border-b border-r border-slate-100 text-[7px] font-semibold text-slate-500 py-0.5 text-center"
                      >
                        <div>{DAYS_SHORT_ID[dt.getDay()]}</div>
                        <div className="font-bold text-slate-700">{bar.day}</div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {report.habitRows.map((row) => (
                  <tr key={row.habit.id} className="border-b border-slate-100">
                    <td className="px-2 py-1 text-[10px] font-medium text-slate-700 truncate border-r border-slate-200">
                      <span
                        className="inline-block w-2 h-2 rounded-full mr-1.5"
                        style={{ backgroundColor: row.habit.color }}
                      />
                      {row.habit.title}
                    </td>
                    {row.dailyChecks.map((checked, idx) => {
                      const wIdx = Math.min(4, Math.floor(idx / 7));
                      const pal = WEEK_PASTEL_COLORS[wIdx];
                      return (
                        <td
                          key={idx}
                          className="text-center py-1 border-r border-slate-100/80"
                        >
                          <span
                            className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-[3px] text-[9px] font-extrabold"
                            style={{
                              backgroundColor: checked ? pal.hex : "#FFFFFF",
                              border: `1.5px solid ${pal.hex}`,
                              color: checked ? "#FFFFFF" : "transparent",
                            }}
                          >
                            ✓
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
                {/* Week progress footer */}
                <tr className="bg-slate-50/50">
                  <td className="px-2 py-1.5 text-[9px] font-bold text-slate-500 border-r border-slate-200">
                    Week progress →
                  </td>
                  {weekGroups.map((wg) => {
                    const pct = report.weekProgressPct[wg.wIdx];
                    return (
                      <td
                        key={wg.wIdx}
                        colSpan={wg.days.length}
                        className="px-1.5 py-1 border-r border-slate-200"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="text-[9px] font-bold text-slate-600 w-7">
                            {pct}%
                          </span>
                          <div className="flex-1 h-2.5 bg-slate-100 rounded-sm overflow-hidden">
                            <div
                              className="h-full"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: wg.palette.hex,
                              }}
                            />
                          </div>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              </tbody>
            </table>
          </div>

          {/* Right PROGRESS Table */}
          <div className="col-span-2 border border-slate-200 rounded-lg overflow-hidden flex flex-col">
            <div className="bg-[#FDF1F4] text-[10px] font-extrabold text-slate-700 py-1.5 text-center uppercase border-b border-slate-200">
              PROGRESS
            </div>
            <table className="w-full text-[9px] flex-1">
              <thead>
                <tr className="bg-slate-50 text-slate-500 border-b border-slate-200">
                  <th className="py-1 px-1">GOAL</th>
                  <th className="py-1 px-1">DONE</th>
                  <th className="py-1 px-1">%</th>
                  <th className="py-1 px-1">STR</th>
                  <th className="py-1 px-1 w-14">BAR</th>
                </tr>
              </thead>
              <tbody>
                {report.habitRows.map((row) => (
                  <tr key={row.habit.id} className="border-b border-slate-100">
                    <td className="text-center py-1 text-slate-500">{row.goal}</td>
                    <td className="text-center py-1 font-bold text-slate-800">
                      {row.done}
                    </td>
                    <td className="text-center py-1 font-semibold text-slate-700">
                      {row.pct}%
                    </td>
                    <td className="text-center py-1 font-bold text-orange-600">
                      {row.bestStreak}🔥
                    </td>
                    <td className="px-1 py-1">
                      <div className="h-2.5 bg-slate-100 rounded-xs overflow-hidden">
                        <div
                          className="h-full bg-[#F2A7B8]"
                          style={{ width: `${Math.min(100, row.pct)}%` }}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="bg-[#FDF1F4]/70 text-center py-1 text-[9px] font-bold text-slate-700 border-t border-slate-200">
              🏆 Best week: Week {report.bestWeekNumber} ({report.bestWeekPct}%)
            </div>
          </div>
        </div>

        {/* ROW 4: MOOD, FOCUS CATEGORY & SLEEP STRIP + SLEEP GUIDE */}
        <div className="grid grid-cols-12 gap-2 mb-3">
          <div className="col-span-10 border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full border-collapse table-fixed">
              <thead>
                <tr>
                  <th className="w-40 bg-[#FDF1F4] text-[10px] font-extrabold text-slate-700 py-1 px-2 text-left border-b border-r border-slate-200">
                    MOOD & TIME STRIP
                  </th>
                  {report.dailyBars.map((bar) => (
                    <th
                      key={bar.day}
                      className="text-[8px] font-bold text-slate-700 py-1 border-b border-r border-slate-100 text-center"
                      style={{
                        backgroundColor: WEEK_PASTEL_COLORS[bar.weekIndex].light,
                      }}
                    >
                      {bar.day}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {/* Mood Row */}
                <tr className="border-b border-slate-100">
                  <td className="px-2 py-1 text-[10px] font-bold text-slate-700 border-r border-slate-200">
                    ❤️ Mood
                  </td>
                  {report.dailyBars.map((bar) => (
                    <td key={bar.day} className="text-center py-1 border-r border-slate-100 text-xs">
                      {bar.mood ? MOOD_META[bar.mood].emoji : "·"}
                    </td>
                  ))}
                </tr>
                {/* Dominant Category / Focus Row (replaces Weather) */}
                <tr className="border-b border-slate-100">
                  <td className="px-2 py-1 text-[10px] font-bold text-slate-700 border-r border-slate-200">
                    🎯 Fokus Dominan
                  </td>
                  {report.dailyBars.map((bar) => (
                    <td key={bar.day} className="text-center py-1 border-r border-slate-100 text-[11px]">
                      {bar.dominantCategory ? CAT_EMOJI[bar.dominantCategory] : "·"}
                    </td>
                  ))}
                </tr>
                {/* Sleep Row */}
                <tr>
                  <td className="px-2 py-1 text-[10px] font-bold text-slate-700 border-r border-slate-200">
                    💤 Sleep (hours)
                  </td>
                  {report.dailyBars.map((bar) => {
                    const s = bar.sleepHours;
                    const bg =
                      s === null
                        ? "transparent"
                        : s >= 7
                        ? "#E3F4FC"
                        : s >= 6
                        ? "#FDF6DC"
                        : "#FDE8EE";
                    return (
                      <td
                        key={bar.day}
                        className="text-center py-1 border-r border-slate-100 text-[9px] font-bold text-slate-700"
                        style={{ backgroundColor: bg }}
                      >
                        {s !== null ? s : ""}
                      </td>
                    );
                  })}
                </tr>
              </tbody>
            </table>
          </div>

          {/* Sleep Guide */}
          <div className="col-span-2 border border-slate-200 rounded-lg overflow-hidden flex flex-col">
            <div className="bg-[#FDF1F4] text-[10px] font-extrabold text-slate-700 py-1 text-center uppercase border-b border-slate-200">
              SLEEP GUIDE
            </div>
            <div className="flex-1 grid grid-rows-3 text-[9px]">
              <div className="flex items-center border-b border-slate-100">
                <span className="w-16 bg-[#E3F4FC] h-full flex items-center justify-center font-extrabold text-blue-900">
                  7h+
                </span>
                <span className="px-2 text-slate-600">Ideal fokus & mood</span>
              </div>
              <div className="flex items-center border-b border-slate-100">
                <span className="w-16 bg-[#FDF6DC] h-full flex items-center justify-center font-extrabold text-amber-900">
                  6h
                </span>
                <span className="px-2 text-slate-600">Agak kurang</span>
              </div>
              <div className="flex items-center">
                <span className="w-16 bg-[#FDE8EE] h-full flex items-center justify-center font-extrabold text-rose-900">
                  &lt; 6h
                </span>
                <span className="px-2 text-slate-600">Kurang tidur!</span>
              </div>
            </div>
          </div>
        </div>

        {/* ROW 5: FREQUENCY + MOOD OVERVIEW + TIME/CATEGORY OVERVIEW + MOOD REFLECTION */}
        <div className="grid grid-cols-12 gap-2 mb-3">
          {/* Frequency */}
          <div className="col-span-2 border border-slate-200 rounded-lg overflow-hidden">
            <div className="bg-[#FDF1F4] text-[10px] font-extrabold text-slate-700 py-1 text-center uppercase border-b border-slate-200">
              FREQUENCY
            </div>
            <div className="p-2 grid grid-cols-2 gap-2 text-[9px]">
              <div className="space-y-1">
                <div className="font-bold text-slate-500 text-center">Mood</div>
                {moodOrder.map((m) => (
                  <div key={m} className="flex items-center justify-between px-1">
                    <span>{MOOD_META[m].emoji}</span>
                    <strong className="text-slate-700">{report.moodCounts[m]}</strong>
                  </div>
                ))}
              </div>
              <div className="space-y-1 border-l border-slate-100 pl-2">
                <div className="font-bold text-slate-500 text-center">Fokus</div>
                {catOrder.map((c) => (
                  <div key={c} className="flex items-center justify-between px-1">
                    <span>{CAT_EMOJI[c]}</span>
                    <strong className="text-slate-700">{report.categoryCounts[c]}</strong>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Mood Overview Donut */}
          <div className="col-span-4 border border-slate-200 rounded-lg overflow-hidden flex flex-col">
            <div className="bg-[#FDF1F4] text-[10px] font-extrabold text-slate-700 py-1 text-center uppercase border-b border-slate-200">
              MOOD OVERVIEW
            </div>
            <div className="flex-1 p-3 flex items-center justify-around gap-3">
              <MultiDonutSvg
                segments={moodSegments}
                centerEmoji={bestMoodMeta?.emoji ?? "🙂"}
              />
              <div className="space-y-1 text-[10px] min-w-[140px]">
                {moodOrder.map((m) => {
                  const pct =
                    report.moodTotalLogged > 0
                      ? Math.round(
                          (report.moodCounts[m] / report.moodTotalLogged) * 100
                        )
                      : 0;
                  return (
                    <div key={m} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-slate-600">
                        <span>{MOOD_META[m].emoji}</span> {MOOD_META[m].label}
                      </span>
                      <strong className="text-slate-800">{pct}%</strong>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Time & Task Category Overview Donut (replaces Weather Overview) */}
          <div className="col-span-4 border border-slate-200 rounded-lg overflow-hidden flex flex-col">
            <div className="bg-[#EEF5FC] text-[10px] font-extrabold text-slate-700 py-1 text-center uppercase border-b border-slate-200">
              TIME & TASK OVERVIEW (KERJAAN / KULIAH / PRIBADI)
            </div>
            <div className="flex-1 p-3 flex items-center justify-around gap-3">
              <MultiDonutSvg segments={catSegments} centerEmoji="⏱️" />
              <div className="space-y-2 text-[10px] min-w-[160px]">
                {catOrder.map((c) => {
                  const mins = report.categoryMinutes[c];
                  const pct =
                    report.categoryTotalMinutes > 0
                      ? Math.round((mins / report.categoryTotalMinutes) * 100)
                      : 0;
                  return (
                    <div key={c} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-semibold text-slate-700">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: CATEGORY_META[c].hex }}
                        />
                        {CAT_EMOJI[c]} {CATEGORY_META[c].label}
                      </span>
                      <span className="text-slate-600">
                        <strong>{pct}%</strong> ({(mins / 60).toFixed(1)}j)
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Mood Reflection */}
          <div className="col-span-2 border border-slate-200 rounded-lg overflow-hidden flex flex-col">
            <div className="bg-[#FDF1F4] text-[10px] font-extrabold text-slate-700 py-1 text-center uppercase border-b border-slate-200">
              MOOD REFLECTION
            </div>
            <div className="p-2 space-y-1.5 text-[9px] text-slate-600 flex-1">
              {report.moodReflections.length === 0 ? (
                <p className="italic text-slate-400">Belum ada refleksi.</p>
              ) : (
                report.moodReflections.slice(0, 5).map((line, i) => (
                  <div key={i} className="border-b border-dashed border-slate-200 pb-1">
                    🌱 {line}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* ROW 6: WEEKLY GOALS & KEY TASKS (DONUT + WEEK 1-5 + EXTRA) */}
        <div className="grid grid-cols-12 gap-2 mb-3">
          <div className="col-span-2 border border-slate-200 rounded-lg overflow-hidden flex flex-col">
            <div className="bg-[#EEF5FC] text-[10px] font-extrabold text-slate-700 py-1 text-center uppercase border-b border-slate-200">
              WEEKLY GOALS
            </div>
            <div className="flex-1 flex flex-col items-center justify-center p-2">
              <DonutSvg pct={report.weeklyPct} color="#9EC2E6" size={82} stroke={11} />
              <div className="text-[10px] font-bold text-slate-500 mt-2">
                {report.weeklyDone} / {report.weeklyTotal} selesai
              </div>
            </div>
          </div>

          <div className="col-span-10 grid grid-cols-6 gap-1.5">
            {report.weeklySections.map((ws) => {
              const pal = WEEK_PASTEL_COLORS[ws.weekNumber - 1];
              return (
                <div
                  key={ws.weekNumber}
                  className="border border-slate-200 rounded-lg overflow-hidden flex flex-col"
                >
                  <div
                    className="text-[9px] font-extrabold text-slate-700 py-1 text-center"
                    style={{ backgroundColor: pal.hex }}
                  >
                    WEEK {ws.weekNumber}
                  </div>
                  <div className="p-1.5 space-y-1 flex-1 text-[9px]">
                    {ws.items.slice(0, 6).map((item) => (
                      <div key={item.id} className="flex items-start gap-1 leading-tight">
                        <span
                          className="inline-flex items-center justify-center w-3 h-3 rounded-[2px] text-[8px] font-bold shrink-0 mt-0.5"
                          style={{
                            backgroundColor: item.completed ? pal.hex : "#FFFFFF",
                            border: `1px solid ${pal.hex}`,
                            color: item.completed ? "#FFFFFF" : "transparent",
                          }}
                        >
                          ✓
                        </span>
                        <span
                          className={
                            item.completed
                              ? "line-through text-slate-400 truncate"
                              : "text-slate-700 truncate"
                          }
                        >
                          {CAT_EMOJI[item.category]} {item.title}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="px-1.5 py-1 border-t border-slate-100 flex items-center gap-1">
                    <span className="text-[8px] font-bold text-slate-500">
                      {ws.pct}%
                    </span>
                    <div className="flex-1 h-2 bg-slate-100 rounded-xs overflow-hidden">
                      <div
                        className="h-full"
                        style={{ width: `${ws.pct}%`, backgroundColor: pal.hex }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}

            {/* EXTRA TASKS/HABITS Column */}
            <div className="border border-slate-200 rounded-lg overflow-hidden flex flex-col">
              <div className="bg-[#F2A7B8] text-[9px] font-extrabold text-slate-700 py-1 text-center">
                EXTRA WINS
              </div>
              <div className="p-1.5 space-y-1 flex-1 text-[9px]">
                {report.extraItems.length === 0 ? (
                  <p className="text-slate-400 italic">Belum ada</p>
                ) : (
                  report.extraItems.slice(0, 6).map((item) => (
                    <div key={item.id} className="flex items-start gap-1 leading-tight">
                      <span
                        className="inline-flex items-center justify-center w-3 h-3 rounded-[2px] text-[8px] font-bold shrink-0 mt-0.5"
                        style={{
                          backgroundColor: item.completed ? "#F2A7B8" : "#FFFFFF",
                          border: "1px solid #F2A7B8",
                          color: item.completed ? "#FFFFFF" : "transparent",
                        }}
                      >
                        ✓
                      </span>
                      <span
                        className={
                          item.completed
                            ? "line-through text-slate-400 truncate"
                            : "text-slate-700 truncate"
                        }
                      >
                        {item.title}
                      </span>
                    </div>
                  ))
                )}
              </div>
              <div className="px-1.5 py-1 border-t border-slate-100 flex items-center gap-1">
                <span className="text-[8px] font-bold text-slate-500">
                  {report.extraPct}%
                </span>
                <div className="flex-1 h-2 bg-slate-100 rounded-xs overflow-hidden">
                  <div
                    className="h-full bg-[#F2A7B8]"
                    style={{ width: `${report.extraPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ROW 7: MONTHLY GOALS + MONTHLY LEARNING */}
        <div className="grid grid-cols-12 gap-2">
          <div className="col-span-2 border border-slate-200 rounded-lg overflow-hidden flex flex-col">
            <div className="bg-[#FEF4EC] text-[10px] font-extrabold text-slate-700 py-1 text-center uppercase border-b border-slate-200">
              MONTHLY GOALS
            </div>
            <div className="flex-1 flex flex-col items-center justify-center p-2">
              <DonutSvg pct={report.monthlyPct} color="#F5B98E" size={82} stroke={11} />
              <div className="text-[10px] font-bold text-slate-500 mt-2">
                {report.monthlyDone} / {report.monthlyTotal} tercapai
              </div>
            </div>
          </div>

          <div className="col-span-7 border border-slate-200 rounded-lg overflow-hidden flex flex-col">
            <div className="bg-[#FEF4EC] text-[10px] font-extrabold text-slate-700 py-1 text-center uppercase border-b border-slate-200">
              MONTHLY GOALS (KERJAAN · KULIAH · PRIBADI)
            </div>
            <div className="p-2.5 grid grid-cols-2 gap-x-4 gap-y-1.5 flex-1 text-[10px]">
              {[monthlyLeft, monthlyRight].map((col, cIdx) => (
                <div key={cIdx} className="space-y-1.5">
                  {col.map(({ goal, completed, pct }) => (
                    <div
                      key={goal.id}
                      className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-[3px] text-[9px] font-bold shrink-0"
                          style={{
                            backgroundColor: completed ? "#F5B98E" : "#FFFFFF",
                            border: "1.5px solid #F5B98E",
                            color: completed ? "#FFFFFF" : "transparent",
                          }}
                        >
                          ✓
                        </span>
                        <span
                          className={
                            completed
                              ? "line-through text-slate-400 truncate"
                              : "text-slate-700 font-medium truncate"
                          }
                        >
                          {CAT_EMOJI[goal.category]} {goal.title}
                        </span>
                      </div>
                      <span className="text-[9px] font-bold text-slate-400 shrink-0">
                        {pct}%
                      </span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
            <div className="px-3 py-1.5 border-t border-slate-100 flex items-center gap-2">
              <span className="text-[9px] font-bold text-slate-600">
                {report.monthlyPct}%
              </span>
              <div className="flex-1 h-2.5 bg-slate-100 rounded-xs overflow-hidden">
                <div
                  className="h-full bg-[#F5B98E]"
                  style={{ width: `${report.monthlyPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="col-span-3 border border-slate-200 rounded-lg overflow-hidden flex flex-col">
            <div className="bg-[#E7F7EC] text-[10px] font-extrabold text-slate-700 py-1 text-center uppercase border-b border-slate-200">
              MONTHLY LEARNING
            </div>
            <div className="p-2.5 space-y-1.5 text-[9.5px] text-slate-600 flex-1">
              {report.monthlyLearnings.length === 0 ? (
                <p className="italic text-slate-400">
                  Tambahkan pembelajaran bulan ini di halaman Goals.
                </p>
              ) : (
                report.monthlyLearnings.slice(0, 5).map((line, i) => (
                  <div key={i} className="border-b border-dashed border-slate-200 pb-1">
                    🌿 {line}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* ROW 8: CATATAN KEMENANGAN KECIL (Clean Paper Style for PDF/PNG Print) */}
        {dailyWins.length > 0 && (
          <div className="mt-2 border border-slate-200 rounded-lg overflow-hidden">
            <div className="bg-[#E7F7EC] text-[10px] font-extrabold text-slate-700 py-1 px-3 uppercase border-b border-slate-200 flex items-center justify-between">
              <span>CATATAN KEMENANGAN KECIL ({dailyWins.length})</span>
              <span className="text-[9px] font-semibold text-emerald-700">
                Daily Win Log
              </span>
            </div>
            <div className="p-2.5 grid grid-cols-3 gap-2 bg-white text-[9.5px] text-slate-700">
              {dailyWins.slice(0, 9).map((w) => (
                <div
                  key={w.date}
                  className="border border-slate-100 rounded-md px-2 py-1.5 bg-slate-50/50"
                >
                  <span className="font-extrabold text-emerald-700 mr-1.5">
                    {w.date.slice(8, 10)}/{w.date.slice(5, 7)}:
                  </span>
                  <span>{w.text}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }
);
