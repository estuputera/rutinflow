import type { AppDataState, FocusSession, HabitLog } from "@/types";
import { addDaysISO, getTodayISO, isoTimestampToLocalDate } from "./utils";

export const STREAK_SHIELD_COST = 150;
export const MAX_STREAK_SHIELDS = 2;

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

/** Mengumpulkan seluruh tanggal lokal (YYYY-MM-DD) yang memiliki aktivitas produktif */
export function getActiveDatesSet(state: AppDataState): Set<string> {
  const active = new Set<string>();

  for (const log of state.habitLogs) {
    if (log.completed && log.log_date) {
      active.add(isoTimestampToLocalDate(log.log_date));
    }
  }
  for (const task of state.tasks) {
    if (task.is_completed) {
      const dateISO = task.completed_at
        ? isoTimestampToLocalDate(task.completed_at)
        : isoTimestampToLocalDate(task.scheduled_date);
      if (dateISO) active.add(dateISO);
    }
  }
  for (const fs of state.focusSessions) {
    if (fs.completed && fs.duration_minutes > 0) {
      const dateISO = isoTimestampToLocalDate(fs.ended_at || fs.started_at);
      if (dateISO) active.add(dateISO);
    }
  }
  for (const dc of state.dailyCheckins) {
    if (dc.checkin_date) {
      active.add(isoTimestampToLocalDate(dc.checkin_date));
    }
  }

  return active;
}

/** Menghitung Streak Global berdasarkan tanggal lokal & tanggal yang dilindungi Perisai Streak */
export function computeGlobalStreak(
  state: AppDataState,
  todayISO: string = getTodayISO(),
  protectedDates: string[] = []
): number {
  const active = getActiveDatesSet(state);
  const protectedSet = new Set(protectedDates);

  const isDayCounted = (iso: string) => active.has(iso) || protectedSet.has(iso);

  let streak = 0;
  let cursor = todayISO;

  if (!isDayCounted(cursor)) {
    cursor = addDaysISO(cursor, -1);
  }
  while (isDayCounted(cursor)) {
    // Hanya tambah streak jika hari tersebut aktif atau dilindungi perisai
    streak += 1;
    cursor = addDaysISO(cursor, -1);
  }
  return streak;
}

export interface FocusComboInfo {
  completedTodayCount: number;
  currentSessionNumber: number; // Sesi berikutnya yang sedang/akan dijalankan
  multiplier: number; // 1 | 1.25 | 1.5
  badgeLabel: string;
}

/** Menghitung Combo / Multiplier sesi fokus pada hari lokal yang sama */
export function getFocusComboInfo(
  focusSessions: FocusSession[],
  todayISO: string = getTodayISO()
): FocusComboInfo {
  const completedTodayCount = focusSessions.filter(
    (f) =>
      f.completed &&
      f.duration_minutes >= 1 &&
      isoTimestampToLocalDate(f.ended_at || f.started_at) === todayISO
  ).length;

  const currentSessionNumber = completedTodayCount + 1;
  let multiplier = 1;
  if (currentSessionNumber === 2) {
    multiplier = 1.25;
  } else if (currentSessionNumber >= 3) {
    multiplier = 1.5;
  }

  const badgeLabel =
    multiplier >= 1.5
      ? "Combo 1.5x Aktif 🔥"
      : multiplier >= 1.25
      ? "Combo 1.25x Aktif ⚡"
      : "Sesi #1 · 1x (Normal)";

  return {
    completedTodayCount,
    currentSessionNumber,
    multiplier,
    badgeLabel,
  };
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
