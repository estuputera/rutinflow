import type { AppDataState, HabitLog } from "@/types";
import { addDaysISO, getTodayISO, isoTimestampToLocalDate } from "./utils";

export interface LevelInfo {
  level: number;
  title: string;
  tier: string;
  currentXpInLevel: number;
  xpNeededForNext: number;
  progressPct: number;
}

const RANKS = [
  { minLevel: 1, title: "Perintis Rutin", tier: "Bendera Hijau" },
  { minLevel: 3, title: "Penjaga Ritme", tier: "Bendera Teal" },
  { minLevel: 5, title: "Kapten Harian", tier: "Bendera Biru" },
  { minLevel: 8, title: "Arsitek Waktu", tier: "Bendera Ungu" },
  { minLevel: 12, title: "Master Konsistensi", tier: "Bendera Emas" },
];

export function computeLevelInfo(xpTotal: number): LevelInfo {
  let level = 1;
  let remaining = Math.max(0, xpTotal);
  let needed = 200;

  while (remaining >= needed) {
    remaining -= needed;
    level += 1;
    needed = 200 + (level - 1) * 100;
  }

  let rank = RANKS[0];
  for (const r of RANKS) {
    if (level >= r.minLevel) rank = r;
  }

  return {
    level,
    title: rank.title,
    tier: rank.tier,
    currentXpInLevel: remaining,
    xpNeededForNext: needed,
    progressPct: Math.min(100, Math.round((remaining / needed) * 100)),
  };
}

export function computeHabitStreak(
  habitId: string,
  logs: HabitLog[],
  refDateISO: string = getTodayISO()
): number {
  const doneSet = new Set(
    logs.filter((l) => l.habit_id === habitId && l.completed).map((l) => l.log_date)
  );
  let streak = 0;
  let cursor = refDateISO;

  if (!doneSet.has(cursor)) {
    cursor = addDaysISO(cursor, -1);
  }
  while (doneSet.has(cursor)) {
    streak += 1;
    cursor = addDaysISO(cursor, -1);
  }
  return streak;
}

export function computeBestHabitStreakInMonth(
  habitId: string,
  logs: HabitLog[],
  year: number,
  month: number,
  daysInMonth: number
): number {
  const ym = `${year}-${String(month).padStart(2, "0")}`;
  const doneDays = new Set(
    logs
      .filter((l) => l.habit_id === habitId && l.completed && l.log_date.startsWith(ym))
      .map((l) => Number(l.log_date.slice(8, 10)))
  );
  let best = 0;
  let cur = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    if (doneDays.has(d)) {
      cur += 1;
      if (cur > best) best = cur;
    } else {
      cur = 0;
    }
  }
  return best;
}

export interface DailyQuest {
  id: string;
  label: string;
  rewardCoins: number;
  current: number;
  target: number;
  completed: boolean;
}

export function getDailyQuests(state: AppDataState, todayISO: string): DailyQuest[] {
  const focusMinutesToday = state.focusSessions
    .filter((f) => f.completed && isoTimestampToLocalDate(f.started_at) === todayISO)
    .reduce((acc, f) => acc + f.duration_minutes, 0);

  const habitsDoneToday = state.habitLogs.filter(
    (l) => l.log_date === todayISO && l.completed
  ).length;

  const tasksDoneToday = state.tasks.filter(
    (t) =>
      t.is_completed &&
      ((t.completed_at && isoTimestampToLocalDate(t.completed_at) === todayISO) ||
        t.scheduled_date === todayISO)
  ).length;

  return [
    {
      id: "quest-focus",
      label: "Fokus 25 menit",
      rewardCoins: 20,
      current: Math.min(25, focusMinutesToday),
      target: 25,
      completed: focusMinutesToday >= 25,
    },
    {
      id: "quest-habits",
      label: "Selesaikan 4 habit hari ini",
      rewardCoins: 25,
      current: Math.min(4, habitsDoneToday),
      target: 4,
      completed: habitsDoneToday >= 4,
    },
    {
      id: "quest-tasks",
      label: "Tuntaskan 2 tugas prioritas",
      rewardCoins: 30,
      current: Math.min(2, tasksDoneToday),
      target: 2,
      completed: tasksDoneToday >= 2,
    },
  ];
}
