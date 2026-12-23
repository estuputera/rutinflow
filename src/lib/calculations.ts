import type {
  AppDataState,
  Category,
  Goal,
  Habit,
  MoodType,
  Task,
} from "@/types";
import { getDaysInMonth, getWeekOfMonth, isoTimestampToLocalDate } from "./utils";
import { computeBestHabitStreakInMonth } from "./gamification";

export interface DailyBarItem {
  day: number;
  dateISO: string;
  weekIndex: number; // 0..4
  doneCount: number;
  totalHabits: number;
  pct: number;
  mood: MoodType | null;
  sleepHours: number | null;
  dominantCategory: Category | null;
  focusMinutes: number;
}

export interface HabitProgressRow {
  habit: Habit;
  goal: number;
  done: number;
  pct: number;
  bestStreak: number;
  dailyChecks: boolean[]; // length = daysInMonth
}

export interface WeeklySection {
  weekNumber: number; // 1..5
  items: {
    id: string;
    title: string;
    category: Category;
    completed: boolean;
    source: "goal" | "task" | "habit";
  }[];
  doneCount: number;
  totalCount: number;
  pct: number;
}

export interface MonthlySheetReport {
  year: number;
  month: number; // 1..12
  daysInMonth: number;
  // Header KPIs
  dailyHabitsDone: number;
  dailyHabitsTotalGoal: number;
  dailyHabitsPct: number;
  weeklyDone: number;
  weeklyTotal: number;
  weeklyPct: number;
  monthlyDone: number;
  monthlyTotal: number;
  monthlyPct: number;
  // Mood & Summary
  moodOfTheMonth: { mood: MoodType; count: number } | null;
  bestOverallStreak: number;
  perfectDaysCount: number;
  avgSleepHours: number;
  totalFocusHours: number;
  // Charts & Grids
  dailyBars: DailyBarItem[];
  habitRows: HabitProgressRow[];
  topHabits: HabitProgressRow[];
  weekProgressPct: number[]; // length 5
  bestWeekNumber: number;
  bestWeekPct: number;
  // Overviews
  moodCounts: Record<MoodType, number>;
  moodTotalLogged: number;
  categoryCounts: Record<Category, number>;
  categoryMinutes: Record<Category, number>;
  categoryTotalMinutes: number;
  // Bottom Sections
  weeklySections: WeeklySection[];
  extraItems: {
    id: string;
    title: string;
    category: Category;
    completed: boolean;
  }[];
  extraPct: number;
  monthlyGoals: {
    goal: Goal;
    pct: number;
    completed: boolean;
  }[];
  moodReflections: string[];
  monthlyLearnings: string[];
}

export function computeGoalProgress(
  goal: Goal,
  tasks: Task[],
  habits: Habit[],
  habitLogs: AppDataState["habitLogs"]
): { pct: number; completed: boolean } {
  if (goal.is_completed) return { pct: 100, completed: true };
  if (goal.progress_mode === "manual") {
    return {
      pct: goal.manual_progress,
      completed: goal.manual_progress >= 100,
    };
  }
  const linkedTasks = tasks.filter((t) => t.goal_id === goal.id);
  const linkedHabits = habits.filter((h) => h.goal_id === goal.id);
  if (linkedTasks.length === 0 && linkedHabits.length === 0) {
    return { pct: goal.manual_progress, completed: goal.is_completed };
  }

  let totalScore = 0;
  let units = 0;
  for (const t of linkedTasks) {
    units += 1;
    totalScore += t.is_completed ? 100 : 0;
  }
  const ym = `${goal.year}-${String(goal.month).padStart(2, "0")}`;
  for (const h of linkedHabits) {
    units += 1;
    const done = habitLogs.filter(
      (l) => l.habit_id === h.id && l.completed && l.log_date.startsWith(ym)
    ).length;
    totalScore += Math.min(100, Math.round((done / Math.max(1, h.monthly_target)) * 100));
  }
  const pct = units > 0 ? Math.round(totalScore / units) : 0;
  return { pct, completed: pct >= 100 };
}

export function computeMonthlySheetReport(
  state: AppDataState,
  year: number,
  month: number
): MonthlySheetReport {
  const daysInMonth = getDaysInMonth(year, month);
  const ym = `${year}-${String(month).padStart(2, "0")}`;

  const dailyHabits = state.habits
    .filter((h) => h.is_active && h.frequency === "daily")
    .sort((a, b) => a.sort_order - b.sort_order);

  const monthLogs = state.habitLogs.filter(
    (l) => l.completed && l.log_date.startsWith(ym)
  );
  const logLookup = new Set(monthLogs.map((l) => `${l.habit_id}:${l.log_date}`));

  const checkinMap = new Map(
    state.dailyCheckins
      .filter((c) => c.checkin_date.startsWith(ym))
      .map((c) => [c.checkin_date, c])
  );

  const monthTasks = state.tasks.filter((t) => t.scheduled_date.startsWith(ym));
  const monthFocus = state.focusSessions.filter(
    (f) => f.completed && isoTimestampToLocalDate(f.started_at).startsWith(ym)
  );

  // Build habit rows
  const habitRows: HabitProgressRow[] = dailyHabits.map((habit) => {
    const dailyChecks: boolean[] = [];
    let done = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${ym}-${String(d).padStart(2, "0")}`;
      const checked = logLookup.has(`${habit.id}:${iso}`);
      dailyChecks.push(checked);
      if (checked) done += 1;
    }
    const goal = Math.max(1, Math.min(daysInMonth, habit.monthly_target));
    const pct = Math.round((done / goal) * 100);
    const bestStreak = computeBestHabitStreakInMonth(
      habit.id,
      state.habitLogs,
      year,
      month,
      daysInMonth
    );
    return { habit, goal, done, pct, bestStreak, dailyChecks };
  });

  const dailyHabitsDone = habitRows.reduce((s, r) => s + r.done, 0);
  const dailyHabitsTotalGoal = habitRows.reduce((s, r) => s + r.goal, 0);
  const dailyHabitsPct =
    dailyHabitsTotalGoal > 0
      ? Math.min(100, Math.round((dailyHabitsDone / dailyHabitsTotalGoal) * 100))
      : 0;

  const topHabits = [...habitRows]
    .sort((a, b) => b.pct - a.pct || b.done - a.done)
    .slice(0, 4);

  const bestOverallStreak = habitRows.reduce(
    (max, r) => Math.max(max, r.bestStreak),
    0
  );

  // Daily bars & strips
  const moodCounts: Record<MoodType, number> = {
    happy: 0,
    loved: 0,
    calm: 0,
    okay: 0,
    tired: 0,
    sad: 0,
    stressed: 0,
  };
  const categoryCounts: Record<Category, number> = {
    kerjaan: 0,
    kuliah: 0,
    pribadi: 0,
  };
  const categoryMinutes: Record<Category, number> = {
    kerjaan: 0,
    kuliah: 0,
    pribadi: 0,
  };

  let sleepSum = 0;
  let sleepDays = 0;
  let perfectDaysCount = 0;

  const dailyBars: DailyBarItem[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const dateISO = `${ym}-${String(d).padStart(2, "0")}`;
    const doneCount = habitRows.filter((r) => r.dailyChecks[d - 1]).length;
    const totalHabits = habitRows.length;
    const pct = totalHabits > 0 ? Math.round((doneCount / totalHabits) * 100) : 0;
    if (totalHabits > 0 && doneCount === totalHabits) perfectDaysCount += 1;

    const checkin = checkinMap.get(dateISO);
    const mood = checkin?.mood ?? null;
    if (mood) moodCounts[mood] += 1;

    const rawSleep = checkin?.sleep_hours;
    const parsedSleep =
      rawSleep !== null && rawSleep !== undefined && rawSleep !== ("" as unknown)
        ? Number(rawSleep)
        : NaN;
    const sleepHours =
      !Number.isNaN(parsedSleep) && parsedSleep > 0 ? parsedSleep : null;
    if (sleepHours !== null) {
      sleepSum += sleepHours;
      sleepDays += 1;
    }

    const dayFocus = monthFocus.filter(
      (f) => isoTimestampToLocalDate(f.started_at) === dateISO
    );
    const dayTasks = monthTasks.filter(
      (t) => t.scheduled_date === dateISO && t.is_completed
    );

    const catDayScore: Record<Category, number> = {
      kerjaan: 0,
      kuliah: 0,
      pribadi: 0,
    };
    let focusMinutes = 0;
    for (const f of dayFocus) {
      focusMinutes += f.duration_minutes;
      catDayScore[f.category] += f.duration_minutes;
    }
    for (const t of dayTasks) {
      catDayScore[t.category] += Math.max(20, t.estimated_minutes);
    }

    let dominantCategory: Category | null = null;
    let maxScore = 0;
    for (const c of ["kerjaan", "kuliah", "pribadi"] as Category[]) {
      if (catDayScore[c] > maxScore) {
        maxScore = catDayScore[c];
        dominantCategory = c;
      }
    }
    if (dominantCategory !== null) {
      categoryCounts[dominantCategory] += 1;
    }

    dailyBars.push({
      day: d,
      dateISO,
      weekIndex: getWeekOfMonth(d) - 1,
      doneCount,
      totalHabits,
      pct,
      mood,
      sleepHours,
      dominantCategory,
      focusMinutes,
    });
  }

  for (const f of monthFocus) {
    categoryMinutes[f.category] += f.duration_minutes;
  }
  for (const t of monthTasks.filter((t) => t.is_completed)) {
    categoryMinutes[t.category] += t.estimated_minutes;
  }
  const categoryTotalMinutes =
    categoryMinutes.kerjaan + categoryMinutes.kuliah + categoryMinutes.pribadi;
  const totalFocusHours =
    Math.round(
      (monthFocus.reduce((s, f) => s + f.duration_minutes, 0) / 60) * 10
    ) / 10;

  // Week progress pct
  const weekProgressPct = [0, 1, 2, 3, 4].map((wIdx) => {
    const days = dailyBars.filter((b) => b.weekIndex === wIdx);
    if (days.length === 0 || habitRows.length === 0) return 0;
    const totalDone = days.reduce((s, b) => s + b.doneCount, 0);
    const totalPossible = days.length * habitRows.length;
    return Math.round((totalDone / totalPossible) * 100);
  });

  let bestWeekNumber = 1;
  let bestWeekPct = -1;
  weekProgressPct.forEach((pct, idx) => {
    if (pct > bestWeekPct) {
      bestWeekPct = pct;
      bestWeekNumber = idx + 1;
    }
  });

  // Mood of the month
  let moodOfTheMonth: { mood: MoodType; count: number } | null = null;
  let moodTotalLogged = 0;
  (Object.keys(moodCounts) as MoodType[]).forEach((m) => {
    moodTotalLogged += moodCounts[m];
    if (moodCounts[m] > (moodOfTheMonth?.count ?? 0)) {
      moodOfTheMonth = { mood: m, count: moodCounts[m] };
    }
  });

  // Weekly goals + key weekly tasks (Week 1..5)
  const weeklyGoalsAll = state.goals.filter(
    (g) => g.scope === "weekly" && g.year === year && g.month === month
  );

  const weeklySections: WeeklySection[] = [1, 2, 3, 4, 5].map((wk) => {
    const gItems = weeklyGoalsAll
      .filter((g) => (g.week_number || 1) === wk)
      .map((g) => {
        const p = computeGoalProgress(g, state.tasks, state.habits, state.habitLogs);
        return {
          id: g.id,
          title: g.title,
          category: g.category,
          completed: p.completed,
          source: "goal" as const,
        };
      });

    // Include key non-extra high/medium tasks in that week if needed to enrich the list
    const wkTasks = monthTasks
      .filter(
        (t) =>
          !t.is_extra &&
          getWeekOfMonth(Number(t.scheduled_date.slice(8, 10))) === wk &&
          !gItems.some((gi) => gi.title === t.title)
      )
      .slice(0, Math.max(0, 6 - gItems.length))
      .map((t) => ({
        id: t.id,
        title: t.title,
        category: t.category,
        completed: t.is_completed,
        source: "task" as const,
      }));

    const items = [...gItems, ...wkTasks];
    const doneCount = items.filter((i) => i.completed).length;
    const totalCount = items.length;
    const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
    return { weekNumber: wk, items, doneCount, totalCount, pct };
  });

  const extraItems = [
    ...monthTasks
      .filter((t) => t.is_extra)
      .map((t) => ({
        id: t.id,
        title: t.title,
        category: t.category,
        completed: t.is_completed,
      })),
    ...state.habits
      .filter((h) => h.frequency === "extra" && h.is_active)
      .map((h) => ({
        id: h.id,
        title: h.title,
        category: "pribadi" as Category,
        completed: monthLogs.some((l) => l.habit_id === h.id),
      })),
  ];
  const extraDone = extraItems.filter((e) => e.completed).length;
  const extraPct =
    extraItems.length > 0 ? Math.round((extraDone / extraItems.length) * 100) : 0;

  const weeklyDone =
    weeklySections.reduce((s, w) => s + w.doneCount, 0) + extraDone;
  const weeklyTotal =
    weeklySections.reduce((s, w) => s + w.totalCount, 0) + extraItems.length;
  const weeklyPct =
    weeklyTotal > 0 ? Math.round((weeklyDone / weeklyTotal) * 100) : 0;

  // Monthly goals
  const monthlyGoals = state.goals
    .filter((g) => g.scope === "monthly" && g.year === year && g.month === month)
    .map((goal) => {
      const p = computeGoalProgress(goal, state.tasks, state.habits, state.habitLogs);
      return { goal, pct: p.pct, completed: p.completed };
    });

  const monthlyDone = monthlyGoals.filter((m) => m.completed).length;
  const monthlyTotal = monthlyGoals.length;
  const monthlyPct =
    monthlyTotal > 0 ? Math.round((monthlyDone / monthlyTotal) * 100) : 0;

  const moodReflections = state.monthlyReflections
    .filter((r) => r.year === year && r.month === month && r.type === "mood_reflection")
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((r) => r.content);

  const monthlyLearnings = state.monthlyReflections
    .filter((r) => r.year === year && r.month === month && r.type === "monthly_learning")
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((r) => r.content);

  return {
    year,
    month,
    daysInMonth,
    dailyHabitsDone,
    dailyHabitsTotalGoal,
    dailyHabitsPct,
    weeklyDone,
    weeklyTotal,
    weeklyPct,
    monthlyDone,
    monthlyTotal,
    monthlyPct,
    moodOfTheMonth,
    bestOverallStreak,
    perfectDaysCount,
    avgSleepHours: sleepDays > 0 ? Math.round((sleepSum / sleepDays) * 10) / 10 : 0,
    totalFocusHours,
    dailyBars,
    habitRows,
    topHabits,
    weekProgressPct,
    bestWeekNumber,
    bestWeekPct: Math.max(0, bestWeekPct),
    moodCounts,
    moodTotalLogged,
    categoryCounts,
    categoryMinutes,
    categoryTotalMinutes,
    weeklySections,
    extraItems,
    extraPct,
    monthlyGoals,
    moodReflections,
    monthlyLearnings,
  };
}
