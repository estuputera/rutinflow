export type Category = "kerjaan" | "kuliah" | "pribadi";
export type Priority = "low" | "medium" | "high";
export type TimeOfDay = "pagi" | "siang" | "malam" | "any";
export type HabitFrequency = "daily" | "weekly" | "extra";
export type MoodType = "happy" | "loved" | "calm" | "okay" | "tired" | "sad" | "stressed";
export type FocusMode = "pomodoro" | "deep" | "sprint" | "custom";

export interface Profile {
  id: string;
  display_name: string;
  motto: string;
  bedtime_target: string; // "23:00"
  sleep_hours_target: number; // 7.5
  city_id: string; // e.g. "1301" (Jakarta)
  city_name: string;
  xp_total: number;
  coins: number;
  level: number;
  notifications_enabled: boolean;
}

export interface Subtask {
  id: string;
  task_id: string;
  title: string;
  is_completed: boolean;
  sort_order: number;
}

export interface Task {
  id: string;
  goal_id?: string | null;
  title: string;
  description?: string;
  category: Category;
  context_tag?: string; // Nama mata kuliah / proyek
  priority: Priority;
  scheduled_date: string; // YYYY-MM-DD
  scheduled_time?: string; // HH:mm
  due_at?: string | null;
  estimated_minutes: number;
  is_completed: boolean;
  completed_at?: string | null;
  is_extra?: boolean;
  sort_order: number;
  subtasks: Subtask[];
}

export interface Habit {
  id: string;
  goal_id?: string | null;
  title: string;
  icon: string;
  color: string;
  frequency: HabitFrequency;
  time_of_day: TimeOfDay;
  monthly_target: number;
  is_active: boolean;
  sort_order: number;
}

export interface HabitLog {
  id: string;
  habit_id: string;
  log_date: string; // YYYY-MM-DD
  completed: boolean;
}

export interface Goal {
  id: string;
  title: string;
  scope: "weekly" | "monthly";
  category: Category;
  year: number;
  month: number; // 1-12
  week_number?: number | null; // 1-5
  progress_mode: "auto" | "manual";
  manual_progress: number; // 0-100
  is_completed: boolean;
}

export interface TimeBlock {
  id: string;
  task_id?: string | null;
  title: string;
  category: Category;
  is_recurring: boolean;
  day_of_week?: number | null; // 0=Minggu .. 6=Sabtu
  block_date?: string | null; // YYYY-MM-DD
  start_time: string; // HH:mm
  end_time: string; // HH:mm
  color: string;
}

export interface FocusSession {
  id: string;
  task_id?: string | null;
  category: Category;
  started_at: string;
  ended_at: string;
  duration_minutes: number;
  mode: FocusMode;
  completed: boolean;
}

export interface Countdown {
  id: string;
  title: string;
  category: Category;
  target_date: string; // YYYY-MM-DD
  is_pinned: boolean;
}

export interface DailyCheckin {
  id: string;
  checkin_date: string; // YYYY-MM-DD
  mood?: MoodType | null;
  sleep_hours?: number | null;
  evening_note?: string;
  daily_win?: string;
  closed_day: boolean;
}

export interface RewardItem {
  id: string;
  title: string;
  cost: number;
  icon: string;
  description?: string;
  times_redeemed: number;
}

export interface FocusRewardResult {
  xpAwarded: number;
  coinsAwarded: number;
  baseXp: number;
  baseCoins: number;
  comboMultiplier: number;
  sessionNumberToday: number;
  pureFocusBonusXp: number;
  isPureFocus: boolean;
}

export interface FocusBridgePayload {
  isFocusActive: boolean;
  endTime: number | null;
  remainingMinutes: number;
  blockedDomains: string[];
  updatedAt: number;
}

export interface MonthlyReflection {
  id: string;
  year: number;
  month: number; // 1-12
  type: "mood_reflection" | "monthly_learning";
  content: string;
  sort_order: number;
}

export interface XpEvent {
  id: string;
  source_type: string;
  source_id?: string | null;
  xp_delta: number;
  coins_delta: number;
  created_at: string;
}

export interface PrayerTimes {
  date: string;
  city: string;
  imsak: string;
  subuh: string;
  terbit: string;
  dzuhur: string;
  ashar: string;
  maghrib: string;
  isya: string;
}

export interface AppDataState {
  profile: Profile;
  tasks: Task[];
  habits: Habit[];
  habitLogs: HabitLog[];
  goals: Goal[];
  timeBlocks: TimeBlock[];
  focusSessions: FocusSession[];
  countdowns: Countdown[];
  dailyCheckins: DailyCheckin[];
  monthlyReflections: MonthlyReflection[];
  xpEvents: XpEvent[];
}
