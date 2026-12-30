"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { User } from "@supabase/supabase-js";
import type {
  AppDataState,
  Countdown,
  DailyCheckin,
  FocusRewardResult,
  FocusSession,
  Goal,
  Habit,
  MonthlyReflection,
  Profile,
  Task,
  TimeBlock,
} from "@/types";
import {
  createSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import { computeLevelInfo, getFocusComboInfo } from "@/lib/gamification";
import {
  generateId,
  getTodayISO,
  PRIORITY_META,
} from "@/lib/utils";

const LEGACY_LOCAL_STORAGE_KEY = "rutinflow_state_v1";

function createEmptyState(userId = "", displayName = "Kamu"): AppDataState {
  return {
    profile: {
      id: userId,
      display_name: displayName,
      motto: "Langkah kecil setiap hari.",
      bedtime_target: "23:00",
      sleep_hours_target: 7.5,
      city_id: "1301",
      city_name: "Kota Jakarta",
      xp_total: 0,
      coins: 0,
      level: 1,
      notifications_enabled: true,
    },
    tasks: [],
    habits: [],
    habitLogs: [],
    goals: [],
    timeBlocks: [],
    focusSessions: [],
    countdowns: [],
    dailyCheckins: [],
    monthlyReflections: [],
    xpEvents: [],
  };
}

interface AppDataContextValue {
  state: AppDataState;
  loading: boolean;
  syncing: boolean;
  isAuthenticated: boolean;
  userEmail: string | null;
  syncError: string | null;
  clearSyncError: () => void;
  refreshCloudData: (silent?: boolean) => Promise<void>;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  // Profile
  updateProfile: (patch: Partial<Profile>) => Promise<void>;
  // Tasks
  addTask: (
    task: Omit<Task, "id" | "is_completed" | "sort_order" | "subtasks"> & {
      subtasks?: { title: string }[];
    }
  ) => Promise<void>;
  updateTask: (id: string, patch: Partial<Task>) => Promise<void>;
  toggleTask: (id: string) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  addSubtask: (taskId: string, title: string) => Promise<void>;
  toggleSubtask: (taskId: string, subtaskId: string) => Promise<void>;
  deleteSubtask: (taskId: string, subtaskId: string) => Promise<void>;
  copyTasksFromDate: (fromDate: string, toDate: string) => Promise<number>;
  // Habits
  addHabit: (
    habit: Omit<Habit, "id" | "is_active" | "sort_order">
  ) => Promise<void>;
  deleteHabit: (id: string) => Promise<void>;
  toggleHabitLog: (habitId: string, logDate: string) => Promise<void>;
  // Goals
  addGoal: (goal: Omit<Goal, "id" | "is_completed">) => Promise<void>;
  updateGoal: (id: string, patch: Partial<Goal>) => Promise<void>;
  toggleGoal: (id: string) => Promise<void>;
  deleteGoal: (id: string) => Promise<void>;
  // Time Blocks
  addTimeBlock: (tb: Omit<TimeBlock, "id">) => Promise<void>;
  deleteTimeBlock: (id: string) => Promise<void>;
  // Focus Sessions
  addFocusSession: (
    session: Omit<FocusSession, "id">,
    options?: { isPureFocus?: boolean }
  ) => Promise<FocusRewardResult | null>;
  // Countdowns
  addCountdown: (cd: Omit<Countdown, "id">) => Promise<void>;
  deleteCountdown: (id: string) => Promise<void>;
  // Checkins & Reflections
  upsertDailyCheckin: (checkin: Omit<DailyCheckin, "id">) => Promise<void>;
  addMonthlyReflection: (
    ref: Omit<MonthlyReflection, "id" | "sort_order">
  ) => Promise<void>;
  deleteMonthlyReflection: (id: string) => Promise<void>;
  // Backup / Auth
  exportJsonBackup: () => string;
  importJsonBackup: (json: string) => Promise<boolean>;
  syncAuthenticatedUser: (user: User) => Promise<void>;
  signOut: () => Promise<void>;
  // UI Helpers
  quickAddOpen: boolean;
  setQuickAddOpen: (v: boolean) => void;
  eveningReviewOpen: boolean;
  setEveningReviewOpen: (v: boolean) => void;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

export function AppDataProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppDataState>(() => createEmptyState());
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [eveningReviewOpen, setEveningReviewOpen] = useState(false);

  const loadedUserRef = useRef<string | null>(null);
  const currentUserRef = useRef<User | null>(null);
  const lastSyncMsRef = useRef<number>(0);

  const clearSyncError = useCallback(() => setSyncError(null), []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  const reportDbError = useCallback(
    (
      error: { message?: string; code?: string } | null | undefined,
      action: string
    ) => {
      if (!error) return false;
      console.error(`[RutinFlow Supabase ${action}]`, error);
      const rawMsg = error.message || "Gagal sinkronisasi database";
      const friendly =
        rawMsg.includes("does not exist") || rawMsg.includes("schema cache")
          ? `Tabel Supabase belum dibuat (${rawMsg}). Jalankan file supabase/migrations/001_initial_schema.sql di SQL Editor Supabase.`
          : `Gagal ${action}: ${rawMsg}`;
      setSyncError(friendly);
      showToast(friendly);
      return true;
    },
    [showToast]
  );

  const clearSessionState = useCallback(() => {
    loadedUserRef.current = null;
    currentUserRef.current = null;
    setUserId(null);
    setUserEmail(null);
    setSyncError(null);
    setState(createEmptyState());
    setLoading(false);
  }, []);

  const loadCloudData = useCallback(
    async (user: User) => {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) return;

      setSyncing(true);
      setUserId(user.id);
      setUserEmail(user.email ?? null);
      loadedUserRef.current = user.id;
      currentUserRef.current = user;
      lastSyncMsRef.current = Date.now();
      setSyncError(null);

      const [
        profRes,
        tasksRes,
        subtasksRes,
        habitsRes,
        logsRes,
        goalsRes,
        tbRes,
        focusRes,
        cdRes,
        checkinsRes,
        reflRes,
      ] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase.from("tasks").select("*").eq("user_id", user.id),
        supabase.from("subtasks").select("*").eq("user_id", user.id),
        supabase.from("habits").select("*").eq("user_id", user.id),
        supabase.from("habit_logs").select("*").eq("user_id", user.id),
        supabase.from("goals").select("*").eq("user_id", user.id),
        supabase.from("time_blocks").select("*").eq("user_id", user.id),
        supabase.from("focus_sessions").select("*").eq("user_id", user.id),
        supabase.from("countdowns").select("*").eq("user_id", user.id),
        supabase.from("daily_checkins").select("*").eq("user_id", user.id),
        supabase
          .from("monthly_reflections")
          .select("*")
          .eq("user_id", user.id),
      ]);

      const firstErr =
        tasksRes.error || habitsRes.error || goalsRes.error || profRes.error;
      if (firstErr) {
        reportDbError(firstErr, "memuat data cloud");
      }

      const defaultDisplayName =
        (user.user_metadata?.display_name as string) ||
        user.email?.split("@")[0] ||
        "Kamu";

      if (!profRes.data && !profRes.error) {
        await supabase.from("profiles").upsert({
          id: user.id,
          display_name: defaultDisplayName,
        });
      }

      const subByTask = new Map<string, Task["subtasks"]>();
      for (const st of subtasksRes.data ?? []) {
        const arr = subByTask.get(st.task_id) ?? [];
        arr.push(st);
        subByTask.set(st.task_id, arr);
      }

      const base = createEmptyState(user.id, defaultDisplayName);
      setState({
        profile: profRes.data
          ? {
              ...base.profile,
              ...profRes.data,
              sleep_hours_target: Number(
                profRes.data.sleep_hours_target ?? base.profile.sleep_hours_target
              ),
              xp_total: Number(profRes.data.xp_total ?? 0),
              coins: Number(profRes.data.coins ?? 0),
              level: Number(profRes.data.level ?? 1),
            }
          : base.profile,
        tasks: (tasksRes.data ?? []).map((t) => ({
          ...t,
          subtasks: (subByTask.get(t.id) ?? []).sort(
            (a, b) => a.sort_order - b.sort_order
          ),
        })),
        habits: habitsRes.data ?? [],
        habitLogs: logsRes.data ?? [],
        goals: goalsRes.data ?? [],
        timeBlocks: tbRes.data ?? [],
        focusSessions: focusRes.data ?? [],
        countdowns: cdRes.data ?? [],
        dailyCheckins: (checkinsRes.data ?? []).map((c) => ({
          ...c,
          sleep_hours:
            c.sleep_hours !== null && c.sleep_hours !== undefined
              ? Number(c.sleep_hours)
              : null,
        })),
        monthlyReflections: reflRes.data ?? [],
        xpEvents: [],
      });
      setLoading(false);
      setSyncing(false);
    },
    [reportDbError]
  );

  const refreshCloudData = useCallback(
    async (silent = false) => {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) return;
      const now = Date.now();
      if (silent && now - lastSyncMsRef.current < 4000) return;

      let user = currentUserRef.current;
      if (!user) {
        const {
          data: { user: fetched },
        } = await supabase.auth.getUser();
        user = fetched;
      }
      if (!user) return;
      await loadCloudData(user);
      if (!silent) {
        showToast("Data cloud disinkronkan");
      }
    },
    [loadCloudData, showToast]
  );

  // Auto-sync otomatis saat kembali ke aplikasi (APK HP / tab browser / koneksi online)
  useEffect(() => {
    if (!userId || typeof window === "undefined") return;

    const handleVisibleOrFocus = () => {
      if (document.visibilityState === "hidden") return;
      void refreshCloudData(true);
    };

    window.addEventListener("focus", handleVisibleOrFocus);
    window.addEventListener("online", handleVisibleOrFocus);
    document.addEventListener("visibilitychange", handleVisibleOrFocus);

    return () => {
      window.removeEventListener("focus", handleVisibleOrFocus);
      window.removeEventListener("online", handleVisibleOrFocus);
      document.removeEventListener("visibilitychange", handleVisibleOrFocus);
    };
  }, [userId, refreshCloudData]);

  useEffect(() => {
    let active = true;

    // Bersihkan sisa data lokal lama agar 100% bersih pakai Supabase
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(LEGACY_LOCAL_STORAGE_KEY);
      } catch {
        // ignore
      }
    }

    const supabase = createSupabaseBrowserClient();
    if (!supabase || !isSupabaseConfigured()) {
      clearSessionState();
      return;
    }

    async function init() {
      if (!supabase) return;
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!active) return;
      if (user) {
        await loadCloudData(user);
      } else {
        clearSessionState();
      }
    }

    init();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (session?.user) {
        if (
          event === "SIGNED_IN" ||
          loadedUserRef.current !== session.user.id
        ) {
          loadCloudData(session.user);
        }
      } else if (event === "SIGNED_OUT") {
        clearSessionState();
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadCloudData, clearSessionState]);

  const awardXp = useCallback(
    async (
      xpDelta: number,
      coinsDelta: number,
      sourceType: string,
      sourceId?: string
    ) => {
      if (!userId) return;
      const nextXp = Math.max(0, state.profile.xp_total + xpDelta);
      const nextCoins = Math.max(0, state.profile.coins + coinsDelta);
      const nextLevel = computeLevelInfo(nextXp).level;

      setState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          xp_total: nextXp,
          coins: nextCoins,
          level: nextLevel,
        },
        xpEvents: [
          {
            id: generateId(),
            source_type: sourceType,
            source_id: sourceId ?? null,
            xp_delta: xpDelta,
            coins_delta: coinsDelta,
            created_at: new Date().toISOString(),
          },
          ...prev.xpEvents.slice(0, 49),
        ],
      }));

      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        await supabase.from("profiles").upsert({
          id: userId,
          display_name: state.profile.display_name,
          xp_total: nextXp,
          coins: nextCoins,
          level: nextLevel,
        });
      }
    },
    [userId, state.profile.xp_total, state.profile.coins, state.profile.display_name]
  );

  const updateProfile = useCallback(
    async (patch: Partial<Profile>) => {
      if (!userId) return;
      setState((prev) => ({
        ...prev,
        profile: { ...prev.profile, ...patch },
      }));
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        const { error } = await supabase
          .from("profiles")
          .upsert({ id: userId, ...patch });
        if (reportDbError(error, "simpan profil")) return;
      }
      showToast("Pengaturan tersimpan");
    },
    [userId, reportDbError, showToast]
  );

  const addTask = useCallback(
    async (
      input: Omit<Task, "id" | "is_completed" | "sort_order" | "subtasks"> & {
        subtasks?: { title: string }[];
      }
    ) => {
      if (!userId) return;
      const id = generateId();
      const subtasks = (input.subtasks ?? [])
        .filter((s) => s.title.trim())
        .map((s, idx) => ({
          id: generateId(),
          task_id: id,
          title: s.title.trim(),
          is_completed: false,
          sort_order: idx,
        }));

      const newTask: Task = {
        ...input,
        id,
        goal_id: input.goal_id || null,
        description: input.description || "",
        context_tag: input.context_tag || "",
        scheduled_time: input.scheduled_time || "",
        due_at: input.due_at || null,
        estimated_minutes: Number(input.estimated_minutes) || 30,
        is_completed: false,
        completed_at: null,
        is_extra: Boolean(input.is_extra),
        sort_order: state.tasks.length,
        subtasks,
      };

      setState((prev) => ({
        ...prev,
        tasks: [newTask, ...prev.tasks],
      }));

      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        const { subtasks: _st, ...dbTask } = newTask;
        const { error } = await supabase
          .from("tasks")
          .insert({ ...dbTask, user_id: userId });
        if (reportDbError(error, "simpan tugas")) {
          setState((prev) => ({
            ...prev,
            tasks: prev.tasks.filter((t) => t.id !== id),
          }));
          return;
        }
        if (subtasks.length > 0) {
          const { error: subErr } = await supabase
            .from("subtasks")
            .insert(subtasks.map((s) => ({ ...s, user_id: userId })));
          if (reportDbError(subErr, "simpan sub-tugas")) return;
        }
      }
      showToast("Tugas berhasil disimpan");
    },
    [state.tasks.length, userId, reportDbError, showToast]
  );

  const updateTask = useCallback(
    async (id: string, patch: Partial<Task>) => {
      if (!userId) return;
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
      }));
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        const { subtasks: _st, ...dbPatch } = patch;
        const { error } = await supabase
          .from("tasks")
          .update(dbPatch)
          .eq("id", id)
          .eq("user_id", userId);
        reportDbError(error, "ubah tugas");
      }
    },
    [userId, reportDbError]
  );

  const toggleTask = useCallback(
    async (id: string) => {
      if (!userId) return;
      const target = state.tasks.find((t) => t.id === id);
      if (!target) return;
      const nextDone = !target.is_completed;
      const completedAt = nextDone ? new Date().toISOString() : null;

      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === id
            ? { ...t, is_completed: nextDone, completed_at: completedAt }
            : t
        ),
      }));

      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        const { error } = await supabase
          .from("tasks")
          .update({ is_completed: nextDone, completed_at: completedAt })
          .eq("id", id)
          .eq("user_id", userId);
        if (reportDbError(error, "update status tugas")) return;
      }

      const xp = PRIORITY_META[target.priority].xp;
      await awardXp(nextDone ? xp : -xp, nextDone ? 10 : -10, "task", id);
      if (nextDone) showToast(`Tugas selesai! +${xp} XP`);
    },
    [state.tasks, userId, reportDbError, awardXp, showToast]
  );

  const deleteTask = useCallback(
    async (id: string) => {
      if (!userId) return;
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== id),
      }));
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        const { error } = await supabase
          .from("tasks")
          .delete()
          .eq("id", id)
          .eq("user_id", userId);
        if (reportDbError(error, "hapus tugas")) return;
      }
      showToast("Tugas dihapus");
    },
    [userId, reportDbError, showToast]
  );

  const addSubtask = useCallback(
    async (taskId: string, title: string) => {
      if (!userId) return;
      const parent = state.tasks.find((t) => t.id === taskId);
      const st = {
        id: generateId(),
        task_id: taskId,
        title: title.trim(),
        is_completed: false,
        sort_order: parent ? parent.subtasks.length + 1 : 1,
      };
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId ? { ...t, subtasks: [...t.subtasks, st] } : t
        ),
      }));
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        const { error } = await supabase
          .from("subtasks")
          .insert({ ...st, user_id: userId });
        reportDbError(error, "simpan sub-tugas");
      }
    },
    [state.tasks, userId, reportDbError]
  );

  const toggleSubtask = useCallback(
    async (taskId: string, subtaskId: string) => {
      if (!userId) return;
      const parent = state.tasks.find((t) => t.id === taskId);
      const target = parent?.subtasks.find((s) => s.id === subtaskId);
      const nextCompleted = !target?.is_completed;

      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => {
          if (t.id !== taskId) return t;
          return {
            ...t,
            subtasks: t.subtasks.map((s) =>
              s.id === subtaskId ? { ...s, is_completed: nextCompleted } : s
            ),
          };
        }),
      }));
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        const { error } = await supabase
          .from("subtasks")
          .update({ is_completed: nextCompleted })
          .eq("id", subtaskId)
          .eq("user_id", userId);
        reportDbError(error, "update sub-tugas");
      }
    },
    [state.tasks, userId, reportDbError]
  );

  const deleteSubtask = useCallback(
    async (taskId: string, subtaskId: string) => {
      if (!userId) return;
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId
            ? { ...t, subtasks: t.subtasks.filter((s) => s.id !== subtaskId) }
            : t
        ),
      }));
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        const { error } = await supabase
          .from("subtasks")
          .delete()
          .eq("id", subtaskId)
          .eq("user_id", userId);
        reportDbError(error, "hapus sub-tugas");
      }
    },
    [userId, reportDbError]
  );

  const copyTasksFromDate = useCallback(
    async (fromDate: string, toDate: string) => {
      if (!userId) return 0;
      const source = state.tasks.filter((t) => t.scheduled_date === fromDate);
      if (source.length === 0) return 0;

      const clones: Task[] = source.map((t, idx) => {
        const newId = generateId();
        return {
          id: newId,
          goal_id: t.goal_id || null,
          title: t.title,
          description: t.description || "",
          category: t.category,
          context_tag: t.context_tag || "",
          priority: t.priority,
          scheduled_date: toDate,
          scheduled_time: t.scheduled_time || "",
          due_at: t.due_at || null,
          estimated_minutes: t.estimated_minutes || 30,
          is_completed: false,
          completed_at: null,
          is_extra: Boolean(t.is_extra),
          sort_order: state.tasks.length + idx,
          subtasks: t.subtasks.map((s, sIdx) => ({
            id: generateId(),
            task_id: newId,
            title: s.title,
            is_completed: false,
            sort_order: sIdx + 1,
          })),
        };
      });

      setState((prev) => ({
        ...prev,
        tasks: [...clones, ...prev.tasks],
      }));

      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        for (const c of clones) {
          const { subtasks: sts, ...dbTask } = c;
          const { error } = await supabase
            .from("tasks")
            .insert({ ...dbTask, user_id: userId });
          if (reportDbError(error, "salin tugas")) return 0;
          if (sts.length > 0) {
            await supabase
              .from("subtasks")
              .insert(sts.map((s) => ({ ...s, user_id: userId })));
          }
        }
      }

      showToast(`${clones.length} tugas disalin ke ${toDate}`);
      return clones.length;
    },
    [state.tasks, userId, reportDbError, showToast]
  );

  const addHabit = useCallback(
    async (input: Omit<Habit, "id" | "is_active" | "sort_order">) => {
      if (!userId) return;
      const id = generateId();
      const newHabit: Habit = {
        ...input,
        id,
        goal_id: input.goal_id || null,
        is_active: true,
        sort_order: state.habits.length + 1,
      };
      setState((prev) => ({
        ...prev,
        habits: [...prev.habits, newHabit],
      }));
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        const { error } = await supabase
          .from("habits")
          .insert({ ...newHabit, user_id: userId });
        if (reportDbError(error, "simpan habit")) {
          setState((prev) => ({
            ...prev,
            habits: prev.habits.filter((h) => h.id !== id),
          }));
          return;
        }
      }
      showToast("Habit baru disimpan");
    },
    [state.habits.length, userId, reportDbError, showToast]
  );

  const deleteHabit = useCallback(
    async (id: string) => {
      if (!userId) return;
      setState((prev) => ({
        ...prev,
        habits: prev.habits.filter((h) => h.id !== id),
        habitLogs: prev.habitLogs.filter((l) => l.habit_id !== id),
      }));
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        const { error } = await supabase
          .from("habits")
          .delete()
          .eq("id", id)
          .eq("user_id", userId);
        if (reportDbError(error, "hapus habit")) return;
      }
      showToast("Habit dihapus");
    },
    [userId, reportDbError, showToast]
  );

  const toggleHabitLog = useCallback(
    async (habitId: string, logDate: string) => {
      if (!userId) return;
      const existing = state.habitLogs.find(
        (l) => l.habit_id === habitId && l.log_date === logDate
      );
      const willBeDone = !existing?.completed;

      if (existing) {
        setState((prev) => ({
          ...prev,
          habitLogs: willBeDone
            ? prev.habitLogs.map((l) =>
                l.id === existing.id ? { ...l, completed: true } : l
              )
            : prev.habitLogs.filter((l) => l.id !== existing.id),
        }));
      } else {
        const newLog = {
          id: generateId(),
          habit_id: habitId,
          log_date: logDate,
          completed: true,
        };
        setState((prev) => ({
          ...prev,
          habitLogs: [...prev.habitLogs, newLog],
        }));
      }

      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        if (willBeDone) {
          const { error } = await supabase.from("habit_logs").upsert(
            {
              habit_id: habitId,
              user_id: userId,
              log_date: logDate,
              completed: true,
            },
            { onConflict: "habit_id,log_date" }
          );
          if (reportDbError(error, "simpan centang habit")) return;
        } else {
          const { error } = await supabase
            .from("habit_logs")
            .delete()
            .eq("habit_id", habitId)
            .eq("log_date", logDate)
            .eq("user_id", userId);
          if (reportDbError(error, "hapus centang habit")) return;
        }
      }

      await awardXp(willBeDone ? 10 : -10, willBeDone ? 5 : -5, "habit", habitId);
    },
    [state.habitLogs, userId, reportDbError, awardXp]
  );

  const addGoal = useCallback(
    async (input: Omit<Goal, "id" | "is_completed">) => {
      if (!userId) return;
      const id = generateId();
      const newGoal: Goal = {
        ...input,
        id,
        week_number: input.scope === "weekly" ? input.week_number || 1 : null,
        is_completed: input.manual_progress >= 100,
      };
      setState((prev) => ({
        ...prev,
        goals: [newGoal, ...prev.goals],
      }));
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        const { error } = await supabase
          .from("goals")
          .insert({ ...newGoal, user_id: userId });
        if (reportDbError(error, "simpan goal")) {
          setState((prev) => ({
            ...prev,
            goals: prev.goals.filter((g) => g.id !== id),
          }));
          return;
        }
      }
      showToast("Goal disimpan");
    },
    [userId, reportDbError, showToast]
  );

  const updateGoal = useCallback(
    async (id: string, patch: Partial<Goal>) => {
      if (!userId) return;
      setState((prev) => ({
        ...prev,
        goals: prev.goals.map((g) => (g.id === id ? { ...g, ...patch } : g)),
      }));
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        const { error } = await supabase
          .from("goals")
          .update(patch)
          .eq("id", id)
          .eq("user_id", userId);
        reportDbError(error, "update goal");
      }
    },
    [userId, reportDbError]
  );

  const toggleGoal = useCallback(
    async (id: string) => {
      const target = state.goals.find((g) => g.id === id);
      if (!target) return;
      const nextDone = !target.is_completed;
      await updateGoal(id, {
        is_completed: nextDone,
        manual_progress: nextDone ? 100 : 0,
      });
      await awardXp(nextDone ? 40 : -40, nextDone ? 20 : -20, "goal", id);
      if (nextDone) showToast("Goal tercapai! +40 XP");
    },
    [state.goals, updateGoal, awardXp, showToast]
  );

  const deleteGoal = useCallback(
    async (id: string) => {
      if (!userId) return;
      setState((prev) => ({
        ...prev,
        goals: prev.goals.filter((g) => g.id !== id),
      }));
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        const { error } = await supabase
          .from("goals")
          .delete()
          .eq("id", id)
          .eq("user_id", userId);
        if (reportDbError(error, "hapus goal")) return;
      }
      showToast("Goal dihapus");
    },
    [userId, reportDbError, showToast]
  );

  const addTimeBlock = useCallback(
    async (tb: Omit<TimeBlock, "id">) => {
      if (!userId) return;
      const id = generateId();
      const newTb: TimeBlock = {
        ...tb,
        id,
        task_id: tb.task_id || null,
        block_date: tb.is_recurring ? null : tb.block_date || null,
        day_of_week: tb.is_recurring ? tb.day_of_week ?? 1 : null,
      };
      setState((prev) => ({
        ...prev,
        timeBlocks: [...prev.timeBlocks, newTb],
      }));
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        const { error } = await supabase
          .from("time_blocks")
          .insert({ ...newTb, user_id: userId });
        if (reportDbError(error, "simpan jadwal")) {
          setState((prev) => ({
            ...prev,
            timeBlocks: prev.timeBlocks.filter((x) => x.id !== id),
          }));
          return;
        }
      }
      showToast("Blok jadwal disimpan");
    },
    [userId, reportDbError, showToast]
  );

  const deleteTimeBlock = useCallback(
    async (id: string) => {
      if (!userId) return;
      setState((prev) => ({
        ...prev,
        timeBlocks: prev.timeBlocks.filter((tb) => tb.id !== id),
      }));
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        const { error } = await supabase
          .from("time_blocks")
          .delete()
          .eq("id", id)
          .eq("user_id", userId);
        reportDbError(error, "hapus jadwal");
      }
    },
    [userId, reportDbError]
  );

  const addFocusSession = useCallback(
    async (
      session: Omit<FocusSession, "id">,
      options?: { isPureFocus?: boolean }
    ): Promise<FocusRewardResult | null> => {
      if (!userId) return null;
      const isPureFocus = Boolean(options?.isPureFocus);
      const todayISO = getTodayISO();
      const comboInfo = getFocusComboInfo(state.focusSessions, todayISO);

      const id = generateId();
      const newFs: FocusSession = {
        ...session,
        id,
        task_id: session.task_id || null,
      };
      setState((prev) => ({
        ...prev,
        focusSessions: [newFs, ...prev.focusSessions],
      }));
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        const { error } = await supabase
          .from("focus_sessions")
          .insert({ ...newFs, user_id: userId });
        if (reportDbError(error, "simpan sesi fokus")) return null;
      }

      const baseXp = Math.max(15, Math.round(session.duration_minutes * 0.8));
      const baseCoins = 20;
      const comboXp = Math.round(baseXp * comboInfo.multiplier);
      const coinsAwarded = Math.round(baseCoins * comboInfo.multiplier);
      const pureFocusBonusXp = isPureFocus ? Math.round(comboXp * 0.25) : 0;
      const xpAwarded = comboXp + pureFocusBonusXp;

      await awardXp(xpAwarded, coinsAwarded, "focus", newFs.id);

      const parts: string[] = [
        `Sesi #${comboInfo.currentSessionNumber} (${session.duration_minutes}m) selesai! +${xpAwarded} XP, +${coinsAwarded} koin`,
      ];
      if (comboInfo.multiplier > 1) {
        parts.push(`Combo ${comboInfo.multiplier}x`);
      }
      if (isPureFocus && pureFocusBonusXp > 0) {
        parts.push(`Fokus Murni +${pureFocusBonusXp} XP`);
      }
      showToast(parts.join(" · "));

      return {
        xpAwarded,
        coinsAwarded,
        baseXp,
        baseCoins,
        comboMultiplier: comboInfo.multiplier,
        sessionNumberToday: comboInfo.currentSessionNumber,
        pureFocusBonusXp,
        isPureFocus,
      };
    },
    [userId, state.focusSessions, reportDbError, awardXp, showToast]
  );

  const addCountdown = useCallback(
    async (cd: Omit<Countdown, "id">) => {
      if (!userId) return;
      const id = generateId();
      const newCd: Countdown = { ...cd, id };
      setState((prev) => ({
        ...prev,
        countdowns: [...prev.countdowns, newCd],
      }));
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        const { error } = await supabase
          .from("countdowns")
          .insert({ ...newCd, user_id: userId });
        if (reportDbError(error, "simpan countdown")) {
          setState((prev) => ({
            ...prev,
            countdowns: prev.countdowns.filter((c) => c.id !== id),
          }));
          return;
        }
      }
      showToast("Hitung mundur disimpan");
    },
    [userId, reportDbError, showToast]
  );

  const deleteCountdown = useCallback(
    async (id: string) => {
      if (!userId) return;
      setState((prev) => ({
        ...prev,
        countdowns: prev.countdowns.filter((c) => c.id !== id),
      }));
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        const { error } = await supabase
          .from("countdowns")
          .delete()
          .eq("id", id)
          .eq("user_id", userId);
        reportDbError(error, "hapus countdown");
      }
    },
    [userId, reportDbError]
  );

  const upsertDailyCheckin = useCallback(
    async (checkin: Omit<DailyCheckin, "id">) => {
      if (!userId) return;
      const existing = state.dailyCheckins.find(
        (c) => c.checkin_date === checkin.checkin_date
      );
      const isFirstClose = checkin.closed_day && !existing?.closed_day;

      if (existing) {
        setState((prev) => ({
          ...prev,
          dailyCheckins: prev.dailyCheckins.map((c) =>
            c.id === existing.id ? { ...c, ...checkin } : c
          ),
        }));
      } else {
        setState((prev) => ({
          ...prev,
          dailyCheckins: [
            ...prev.dailyCheckins,
            { ...checkin, id: generateId() },
          ],
        }));
      }

      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        const { error } = await supabase.from("daily_checkins").upsert(
          {
            ...checkin,
            user_id: userId,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id,checkin_date" }
        );
        if (reportDbError(error, "simpan mood & tidur")) return;
      }

      if (isFirstClose) {
        await awardXp(15, 10, "evening_review", checkin.checkin_date);
        showToast("Hari ditutup dengan baik! +15 XP");
      } else {
        showToast("Check-in mood & tidur disimpan");
      }
    },
    [state.dailyCheckins, userId, reportDbError, awardXp, showToast]
  );

  const addMonthlyReflection = useCallback(
    async (ref: Omit<MonthlyReflection, "id" | "sort_order">) => {
      if (!userId) return;
      const id = generateId();
      const newRef: MonthlyReflection = {
        ...ref,
        id,
        sort_order: state.monthlyReflections.length + 1,
      };
      setState((prev) => ({
        ...prev,
        monthlyReflections: [...prev.monthlyReflections, newRef],
      }));
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        const { error } = await supabase
          .from("monthly_reflections")
          .insert({ ...newRef, user_id: userId });
        if (reportDbError(error, "simpan refleksi")) {
          setState((prev) => ({
            ...prev,
            monthlyReflections: prev.monthlyReflections.filter(
              (r) => r.id !== id
            ),
          }));
          return;
        }
      }
      showToast("Catatan refleksi disimpan");
    },
    [state.monthlyReflections.length, userId, reportDbError, showToast]
  );

  const deleteMonthlyReflection = useCallback(
    async (id: string) => {
      if (!userId) return;
      setState((prev) => ({
        ...prev,
        monthlyReflections: prev.monthlyReflections.filter((r) => r.id !== id),
      }));
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        const { error } = await supabase
          .from("monthly_reflections")
          .delete()
          .eq("id", id)
          .eq("user_id", userId);
        reportDbError(error, "hapus refleksi");
      }
    },
    [userId, reportDbError]
  );

  const exportJsonBackup = useCallback(() => {
    return JSON.stringify(state, null, 2);
  }, [state]);

  const importJsonBackup = useCallback(
    async (json: string): Promise<boolean> => {
      if (!userId) return false;
      const supabase = createSupabaseBrowserClient();
      if (!supabase) return false;

      try {
        const parsed = JSON.parse(json) as AppDataState;
        if (!parsed.profile || !Array.isArray(parsed.tasks)) return false;

        // Remap IDs to fresh valid UUIDs and import into Supabase cleanly
        const goalIdMap = new Map<string, string>();
        const goalsToInsert = (parsed.goals ?? []).map((g) => {
          const newId = generateId();
          goalIdMap.set(g.id, newId);
          return {
            id: newId,
            user_id: userId,
            title: g.title,
            scope: g.scope,
            category: g.category,
            year: g.year,
            month: g.month,
            week_number: g.scope === "weekly" ? g.week_number || 1 : null,
            progress_mode: g.progress_mode || "auto",
            manual_progress: g.manual_progress || 0,
            is_completed: Boolean(g.is_completed),
          };
        });
        if (goalsToInsert.length > 0) {
          const { error } = await supabase.from("goals").insert(goalsToInsert);
          if (reportDbError(error, "import goals")) return false;
        }

        const taskIdMap = new Map<string, string>();
        const tasksToInsert = (parsed.tasks ?? []).map((t, idx) => {
          const newId = generateId();
          taskIdMap.set(t.id, newId);
          return {
            id: newId,
            user_id: userId,
            goal_id: t.goal_id ? goalIdMap.get(t.goal_id) ?? null : null,
            title: t.title,
            description: t.description || "",
            category: t.category,
            context_tag: t.context_tag || "",
            priority: t.priority || "medium",
            scheduled_date: t.scheduled_date,
            scheduled_time: t.scheduled_time || "",
            due_at: t.due_at || null,
            estimated_minutes: t.estimated_minutes || 30,
            is_completed: Boolean(t.is_completed),
            completed_at: t.completed_at || null,
            is_extra: Boolean(t.is_extra),
            sort_order: idx,
          };
        });
        if (tasksToInsert.length > 0) {
          const { error } = await supabase.from("tasks").insert(tasksToInsert);
          if (reportDbError(error, "import tugas")) return false;
        }

        const habitIdMap = new Map<string, string>();
        const habitsToInsert = (parsed.habits ?? []).map((h, idx) => {
          const newId = generateId();
          habitIdMap.set(h.id, newId);
          return {
            id: newId,
            user_id: userId,
            goal_id: h.goal_id ? goalIdMap.get(h.goal_id) ?? null : null,
            title: h.title,
            icon: h.icon || "sparkles",
            color: h.color || "#16A34A",
            frequency: h.frequency || "daily",
            time_of_day: h.time_of_day || "pagi",
            monthly_target: h.monthly_target || 25,
            is_active: h.is_active !== false,
            sort_order: idx + 1,
          };
        });
        if (habitsToInsert.length > 0) {
          const { error } = await supabase.from("habits").insert(habitsToInsert);
          if (reportDbError(error, "import habits")) return false;
        }

        const logsToInsert = (parsed.habitLogs ?? [])
          .filter((l) => habitIdMap.has(l.habit_id))
          .map((l) => ({
            habit_id: habitIdMap.get(l.habit_id)!,
            user_id: userId,
            log_date: l.log_date,
            completed: Boolean(l.completed),
          }));
        if (logsToInsert.length > 0) {
          await supabase
            .from("habit_logs")
            .upsert(logsToInsert, { onConflict: "habit_id,log_date" });
        }

        // Import subtasks
        const subtasksToInsert = (parsed.tasks ?? []).flatMap((t) => {
          const mappedTaskId = taskIdMap.get(t.id);
          if (!mappedTaskId) return [];
          return (t.subtasks ?? []).map((st, idx) => ({
            id: generateId(),
            task_id: mappedTaskId,
            user_id: userId,
            title: st.title,
            is_completed: Boolean(st.is_completed),
            sort_order: st.sort_order ?? idx + 1,
          }));
        });
        if (subtasksToInsert.length > 0) {
          await supabase.from("subtasks").insert(subtasksToInsert);
        }

        // Import time blocks
        const blocksToInsert = (parsed.timeBlocks ?? []).map((tb) => ({
          id: generateId(),
          user_id: userId,
          task_id: tb.task_id ? taskIdMap.get(tb.task_id) ?? null : null,
          title: tb.title,
          category: tb.category || "kerjaan",
          is_recurring: Boolean(tb.is_recurring),
          day_of_week: tb.is_recurring ? tb.day_of_week ?? 1 : null,
          block_date: tb.is_recurring ? null : tb.block_date || null,
          start_time: tb.start_time,
          end_time: tb.end_time,
          color: tb.color || "#2563EB",
        }));
        if (blocksToInsert.length > 0) {
          await supabase.from("time_blocks").insert(blocksToInsert);
        }

        // Import focus sessions
        const focusToInsert = (parsed.focusSessions ?? []).map((fs) => ({
          id: generateId(),
          user_id: userId,
          task_id: fs.task_id ? taskIdMap.get(fs.task_id) ?? null : null,
          category: fs.category || "kerjaan",
          started_at: fs.started_at,
          ended_at: fs.ended_at || fs.started_at,
          duration_minutes: Number(fs.duration_minutes) || 25,
          mode: fs.mode || "pomodoro",
          completed: fs.completed !== false,
        }));
        if (focusToInsert.length > 0) {
          await supabase.from("focus_sessions").insert(focusToInsert);
        }

        // Import countdowns
        const countdownsToInsert = (parsed.countdowns ?? []).map((cd) => ({
          id: generateId(),
          user_id: userId,
          title: cd.title,
          category: cd.category || "kuliah",
          target_date: cd.target_date,
          is_pinned: Boolean(cd.is_pinned),
        }));
        if (countdownsToInsert.length > 0) {
          await supabase.from("countdowns").insert(countdownsToInsert);
        }

        // Import daily checkins
        const checkinsToInsert = (parsed.dailyCheckins ?? []).map((dc) => ({
          user_id: userId,
          checkin_date: dc.checkin_date,
          mood: dc.mood || null,
          sleep_hours:
            dc.sleep_hours !== null && dc.sleep_hours !== undefined
              ? Number(dc.sleep_hours)
              : null,
          evening_note: dc.evening_note || "",
          closed_day: Boolean(dc.closed_day),
        }));
        if (checkinsToInsert.length > 0) {
          await supabase
            .from("daily_checkins")
            .upsert(checkinsToInsert, { onConflict: "user_id,checkin_date" });
        }

        // Import monthly reflections
        const reflToInsert = (parsed.monthlyReflections ?? []).map((r, idx) => ({
          id: generateId(),
          user_id: userId,
          year: r.year,
          month: r.month,
          type: r.type,
          content: r.content,
          sort_order: r.sort_order ?? idx + 1,
        }));
        if (reflToInsert.length > 0) {
          await supabase.from("monthly_reflections").insert(reflToInsert);
        }

        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) await loadCloudData(user);
        showToast("Backup JSON berhasil diimpor ke Supabase");
        return true;
      } catch {
        return false;
      }
    },
    [userId, reportDbError, loadCloudData, showToast]
  );

  const signOut = useCallback(async () => {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    clearSessionState();
    showToast("Berhasil keluar akun");
  }, [clearSessionState, showToast]);

  const value = useMemo<AppDataContextValue>(
    () => ({
      state,
      loading,
      syncing,
      isAuthenticated: Boolean(userId),
      userEmail,
      syncError,
      clearSyncError,
      refreshCloudData,
      toastMessage,
      showToast,
      updateProfile,
      addTask,
      updateTask,
      toggleTask,
      deleteTask,
      addSubtask,
      toggleSubtask,
      deleteSubtask,
      copyTasksFromDate,
      addHabit,
      deleteHabit,
      toggleHabitLog,
      addGoal,
      updateGoal,
      toggleGoal,
      deleteGoal,
      addTimeBlock,
      deleteTimeBlock,
      addFocusSession,
      addCountdown,
      deleteCountdown,
      upsertDailyCheckin,
      addMonthlyReflection,
      deleteMonthlyReflection,
      exportJsonBackup,
      importJsonBackup,
      syncAuthenticatedUser: loadCloudData,
      signOut,
      quickAddOpen,
      setQuickAddOpen,
      eveningReviewOpen,
      setEveningReviewOpen,
    }),
    [
      state,
      loading,
      syncing,
      userId,
      userEmail,
      syncError,
      clearSyncError,
      refreshCloudData,
      toastMessage,
      showToast,
      updateProfile,
      addTask,
      updateTask,
      toggleTask,
      deleteTask,
      addSubtask,
      toggleSubtask,
      deleteSubtask,
      copyTasksFromDate,
      addHabit,
      deleteHabit,
      toggleHabitLog,
      addGoal,
      updateGoal,
      toggleGoal,
      deleteGoal,
      addTimeBlock,
      deleteTimeBlock,
      addFocusSession,
      addCountdown,
      deleteCountdown,
      upsertDailyCheckin,
      addMonthlyReflection,
      deleteMonthlyReflection,
      exportJsonBackup,
      importJsonBackup,
      loadCloudData,
      signOut,
      quickAddOpen,
      eveningReviewOpen,
    ]
  );

  return (
    <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>
  );
}

export function useAppData() {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error("useAppData must be used inside AppDataProvider");
  return ctx;
}
