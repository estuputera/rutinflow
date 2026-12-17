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
  FocusSession,
  Goal,
  Habit,
  MonthlyReflection,
  Profile,
  Task,
  TimeBlock,
} from "@/types";
import { createSeedData } from "@/lib/seedData";
import {
  createSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import { computeLevelInfo } from "@/lib/gamification";
import { generateId, PRIORITY_META } from "@/lib/utils";

const LOCAL_STORAGE_KEY = "rutinflow_state_v1";

interface AppDataContextValue {
  state: AppDataState;
  loading: boolean;
  storageMode: "local" | "supabase";
  userEmail: string | null;
  syncError: string | null;
  clearSyncError: () => void;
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
  addFocusSession: (session: Omit<FocusSession, "id">) => Promise<void>;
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
  importJsonBackup: (json: string) => boolean;
  resetToSeedData: () => void;
  signOut: () => Promise<void>;
  // UI Helpers
  quickAddOpen: boolean;
  setQuickAddOpen: (v: boolean) => void;
  eveningReviewOpen: boolean;
  setEveningReviewOpen: (v: boolean) => void;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

export function AppDataProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppDataState>(() => createSeedData());
  const [loading, setLoading] = useState(true);
  const [storageMode, setStorageMode] = useState<"local" | "supabase">("local");
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [eveningReviewOpen, setEveningReviewOpen] = useState(false);

  const loadedUserRef = useRef<string | null>(null);

  const clearSyncError = useCallback(() => setSyncError(null), []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  const reportDbError = useCallback(
    (error: { message?: string; code?: string } | null | undefined, action: string) => {
      if (!error) return false;
      console.error(`[RutinFlow Supabase ${action}]`, error);
      const rawMsg = error.message || "Gagal sinkronisasi database";
      const friendly = rawMsg.includes("does not exist") || rawMsg.includes("schema cache")
        ? `Tabel Supabase belum dibuat (${rawMsg}). Jalankan file supabase/migrations/001_initial_schema.sql di SQL Editor Supabase.`
        : `Gagal ${action}: ${rawMsg}`;
      setSyncError(friendly);
      showToast(friendly);
      return true;
    },
    [showToast]
  );

  const persistLocal = useCallback((next: AppDataState) => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const updateState = useCallback(
    (updater: (prev: AppDataState) => AppDataState) => {
      setState((prev) => {
        const next = updater(prev);
        if (storageMode === "local") {
          persistLocal(next);
        }
        return next;
      });
    },
    [storageMode, persistLocal]
  );

  const loadLocalData = useCallback(() => {
    loadedUserRef.current = null;
    setStorageMode("local");
    setUserId(null);
    setUserEmail(null);
    setSyncError(null);
    if (typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as AppDataState;
          if (parsed && parsed.profile && Array.isArray(parsed.tasks)) {
            setState(parsed);
            setLoading(false);
            return;
          }
        }
        const seed = createSeedData();
        window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(seed));
        setState(seed);
      } catch {
        setState(createSeedData());
      }
    }
    setLoading(false);
  }, []);

  const loadCloudData = useCallback(
    async (user: User) => {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) return;

      setStorageMode("supabase");
      setUserId(user.id);
      setUserEmail(user.email ?? null);
      loadedUserRef.current = user.id;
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
        supabase.from("monthly_reflections").select("*").eq("user_id", user.id),
      ]);

      // Check if schema is missing or RLS blocked
      const firstErr =
        tasksRes.error || habitsRes.error || goalsRes.error || profRes.error;
      if (firstErr) {
        reportDbError(firstErr, "memuat data cloud");
      }

      const defaultDisplayName =
        (user.user_metadata?.display_name as string) ||
        user.email?.split("@")[0] ||
        "Kamu";

      // Ensure profile row exists in Supabase (in case user signed up before SQL trigger)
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

      const seed = createSeedData();
      setState({
        profile: profRes.data
          ? { ...seed.profile, ...profRes.data }
          : {
              ...seed.profile,
              id: user.id,
              display_name: defaultDisplayName,
              xp_total: 0,
              coins: 0,
              level: 1,
            },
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
        dailyCheckins: checkinsRes.data ?? [],
        monthlyReflections: reflRes.data ?? [],
        xpEvents: [],
      });
      setLoading(false);
    },
    [reportDbError]
  );

  // Initial load + realtime auth state listener (fixes losing data right after /login!)
  useEffect(() => {
    let active = true;
    const supabase = createSupabaseBrowserClient();

    async function init() {
      if (supabase && isSupabaseConfigured()) {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!active) return;
        if (user) {
          await loadCloudData(user);
          return;
        }
      }
      if (active) loadLocalData();
    }

    init();

    if (supabase && isSupabaseConfigured()) {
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
          loadLocalData();
        }
      });

      return () => {
        active = false;
        subscription.unsubscribe();
      };
    }

    return () => {
      active = false;
    };
  }, [loadCloudData, loadLocalData]);

  const awardXp = useCallback(
    async (
      xpDelta: number,
      coinsDelta: number,
      sourceType: string,
      sourceId?: string
    ) => {
      const nextXp = Math.max(0, state.profile.xp_total + xpDelta);
      const nextCoins = Math.max(0, state.profile.coins + coinsDelta);
      const nextLevel = computeLevelInfo(nextXp).level;

      updateState((prev) => ({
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

      if (storageMode === "supabase" && userId) {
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
      }
    },
    [storageMode, userId, state.profile.xp_total, state.profile.coins, state.profile.display_name, updateState]
  );

  const updateProfile = useCallback(
    async (patch: Partial<Profile>) => {
      updateState((prev) => ({
        ...prev,
        profile: { ...prev.profile, ...patch },
      }));
      if (storageMode === "supabase" && userId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          const { error } = await supabase
            .from("profiles")
            .upsert({ id: userId, ...patch });
          if (reportDbError(error, "simpan profil")) return;
        }
      }
      showToast("Pengaturan tersimpan");
    },
    [storageMode, userId, updateState, reportDbError, showToast]
  );

  const addTask = useCallback(
    async (
      input: Omit<Task, "id" | "is_completed" | "sort_order" | "subtasks"> & {
        subtasks?: { title: string }[];
      }
    ) => {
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

      updateState((prev) => ({
        ...prev,
        tasks: [newTask, ...prev.tasks],
      }));

      if (storageMode === "supabase" && userId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          const { subtasks: _st, ...dbTask } = newTask;
          const { error } = await supabase
            .from("tasks")
            .insert({ ...dbTask, user_id: userId });
          if (reportDbError(error, "simpan tugas")) {
            // Rollback optimistic add if cloud write failed
            updateState((prev) => ({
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
      }
      showToast("Tugas berhasil disimpan");
    },
    [state.tasks.length, storageMode, userId, updateState, reportDbError, showToast]
  );

  const updateTask = useCallback(
    async (id: string, patch: Partial<Task>) => {
      updateState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
      }));
      if (storageMode === "supabase" && userId) {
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
      }
    },
    [storageMode, userId, updateState, reportDbError]
  );

  const toggleTask = useCallback(
    async (id: string) => {
      const target = state.tasks.find((t) => t.id === id);
      if (!target) return;
      const nextDone = !target.is_completed;
      const completedAt = nextDone ? new Date().toISOString() : null;

      updateState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === id
            ? { ...t, is_completed: nextDone, completed_at: completedAt }
            : t
        ),
      }));

      if (storageMode === "supabase" && userId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          const { error } = await supabase
            .from("tasks")
            .update({ is_completed: nextDone, completed_at: completedAt })
            .eq("id", id)
            .eq("user_id", userId);
          if (reportDbError(error, "update status tugas")) return;
        }
      }

      const xp = PRIORITY_META[target.priority].xp;
      await awardXp(nextDone ? xp : -xp, nextDone ? 10 : -10, "task", id);
      if (nextDone) showToast(`Tugas selesai! +${xp} XP`);
    },
    [state.tasks, storageMode, userId, updateState, reportDbError, awardXp, showToast]
  );

  const deleteTask = useCallback(
    async (id: string) => {
      updateState((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== id),
      }));
      if (storageMode === "supabase" && userId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          const { error } = await supabase
            .from("tasks")
            .delete()
            .eq("id", id)
            .eq("user_id", userId);
          if (reportDbError(error, "hapus tugas")) return;
        }
      }
      showToast("Tugas dihapus");
    },
    [storageMode, userId, updateState, reportDbError, showToast]
  );

  const addSubtask = useCallback(
    async (taskId: string, title: string) => {
      const parent = state.tasks.find((t) => t.id === taskId);
      const st = {
        id: generateId(),
        task_id: taskId,
        title: title.trim(),
        is_completed: false,
        sort_order: parent ? parent.subtasks.length + 1 : 1,
      };
      updateState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId ? { ...t, subtasks: [...t.subtasks, st] } : t
        ),
      }));
      if (storageMode === "supabase" && userId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          const { error } = await supabase
            .from("subtasks")
            .insert({ ...st, user_id: userId });
          reportDbError(error, "simpan sub-tugas");
        }
      }
    },
    [state.tasks, storageMode, userId, updateState, reportDbError]
  );

  const toggleSubtask = useCallback(
    async (taskId: string, subtaskId: string) => {
      const parent = state.tasks.find((t) => t.id === taskId);
      const target = parent?.subtasks.find((s) => s.id === subtaskId);
      const nextCompleted = !target?.is_completed;

      updateState((prev) => ({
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
      if (storageMode === "supabase" && userId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          const { error } = await supabase
            .from("subtasks")
            .update({ is_completed: nextCompleted })
            .eq("id", subtaskId)
            .eq("user_id", userId);
          reportDbError(error, "update sub-tugas");
        }
      }
    },
    [state.tasks, storageMode, userId, updateState, reportDbError]
  );

  const deleteSubtask = useCallback(
    async (taskId: string, subtaskId: string) => {
      updateState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId
            ? { ...t, subtasks: t.subtasks.filter((s) => s.id !== subtaskId) }
            : t
        ),
      }));
      if (storageMode === "supabase" && userId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          const { error } = await supabase
            .from("subtasks")
            .delete()
            .eq("id", subtaskId)
            .eq("user_id", userId);
          reportDbError(error, "hapus sub-tugas");
        }
      }
    },
    [storageMode, userId, updateState, reportDbError]
  );

  const copyTasksFromDate = useCallback(
    async (fromDate: string, toDate: string) => {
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

      updateState((prev) => ({
        ...prev,
        tasks: [...clones, ...prev.tasks],
      }));

      if (storageMode === "supabase" && userId) {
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
      }

      showToast(`${clones.length} tugas disalin ke ${toDate}`);
      return clones.length;
    },
    [state.tasks, storageMode, userId, updateState, reportDbError, showToast]
  );

  const addHabit = useCallback(
    async (input: Omit<Habit, "id" | "is_active" | "sort_order">) => {
      const id = generateId();
      const newHabit: Habit = {
        ...input,
        id,
        goal_id: input.goal_id || null,
        is_active: true,
        sort_order: state.habits.length + 1,
      };
      updateState((prev) => ({
        ...prev,
        habits: [...prev.habits, newHabit],
      }));
      if (storageMode === "supabase" && userId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          const { error } = await supabase
            .from("habits")
            .insert({ ...newHabit, user_id: userId });
          if (reportDbError(error, "simpan habit")) {
            updateState((prev) => ({
              ...prev,
              habits: prev.habits.filter((h) => h.id !== id),
            }));
            return;
          }
        }
      }
      showToast("Habit baru disimpan");
    },
    [state.habits.length, storageMode, userId, updateState, reportDbError, showToast]
  );

  const deleteHabit = useCallback(
    async (id: string) => {
      updateState((prev) => ({
        ...prev,
        habits: prev.habits.filter((h) => h.id !== id),
        habitLogs: prev.habitLogs.filter((l) => l.habit_id !== id),
      }));
      if (storageMode === "supabase" && userId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          const { error } = await supabase
            .from("habits")
            .delete()
            .eq("id", id)
            .eq("user_id", userId);
          if (reportDbError(error, "hapus habit")) return;
        }
      }
      showToast("Habit dihapus");
    },
    [storageMode, userId, updateState, reportDbError, showToast]
  );

  const toggleHabitLog = useCallback(
    async (habitId: string, logDate: string) => {
      const existing = state.habitLogs.find(
        (l) => l.habit_id === habitId && l.log_date === logDate
      );
      const willBeDone = !existing?.completed;

      if (existing) {
        updateState((prev) => ({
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
        updateState((prev) => ({
          ...prev,
          habitLogs: [...prev.habitLogs, newLog],
        }));
      }

      if (storageMode === "supabase" && userId) {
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
      }

      await awardXp(willBeDone ? 10 : -10, willBeDone ? 5 : -5, "habit", habitId);
    },
    [state.habitLogs, storageMode, userId, updateState, reportDbError, awardXp]
  );

  const addGoal = useCallback(
    async (input: Omit<Goal, "id" | "is_completed">) => {
      const id = generateId();
      const newGoal: Goal = {
        ...input,
        id,
        week_number: input.scope === "weekly" ? input.week_number || 1 : null,
        is_completed: input.manual_progress >= 100,
      };
      updateState((prev) => ({
        ...prev,
        goals: [newGoal, ...prev.goals],
      }));
      if (storageMode === "supabase" && userId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          const { error } = await supabase
            .from("goals")
            .insert({ ...newGoal, user_id: userId });
          if (reportDbError(error, "simpan goal")) {
            updateState((prev) => ({
              ...prev,
              goals: prev.goals.filter((g) => g.id !== id),
            }));
            return;
          }
        }
      }
      showToast("Goal disimpan");
    },
    [storageMode, userId, updateState, reportDbError, showToast]
  );

  const updateGoal = useCallback(
    async (id: string, patch: Partial<Goal>) => {
      updateState((prev) => ({
        ...prev,
        goals: prev.goals.map((g) => (g.id === id ? { ...g, ...patch } : g)),
      }));
      if (storageMode === "supabase" && userId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          const { error } = await supabase
            .from("goals")
            .update(patch)
            .eq("id", id)
            .eq("user_id", userId);
          reportDbError(error, "update goal");
        }
      }
    },
    [storageMode, userId, updateState, reportDbError]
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
      updateState((prev) => ({
        ...prev,
        goals: prev.goals.filter((g) => g.id !== id),
      }));
      if (storageMode === "supabase" && userId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          const { error } = await supabase
            .from("goals")
            .delete()
            .eq("id", id)
            .eq("user_id", userId);
          if (reportDbError(error, "hapus goal")) return;
        }
      }
      showToast("Goal dihapus");
    },
    [storageMode, userId, updateState, reportDbError, showToast]
  );

  const addTimeBlock = useCallback(
    async (tb: Omit<TimeBlock, "id">) => {
      const id = generateId();
      const newTb: TimeBlock = {
        ...tb,
        id,
        task_id: tb.task_id || null,
        block_date: tb.is_recurring ? null : tb.block_date || null,
        day_of_week: tb.is_recurring ? (tb.day_of_week ?? 1) : null,
      };
      updateState((prev) => ({
        ...prev,
        timeBlocks: [...prev.timeBlocks, newTb],
      }));
      if (storageMode === "supabase" && userId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          const { error } = await supabase
            .from("time_blocks")
            .insert({ ...newTb, user_id: userId });
          if (reportDbError(error, "simpan jadwal")) {
            updateState((prev) => ({
              ...prev,
              timeBlocks: prev.timeBlocks.filter((x) => x.id !== id),
            }));
            return;
          }
        }
      }
      showToast("Blok jadwal disimpan");
    },
    [storageMode, userId, updateState, reportDbError, showToast]
  );

  const deleteTimeBlock = useCallback(
    async (id: string) => {
      updateState((prev) => ({
        ...prev,
        timeBlocks: prev.timeBlocks.filter((tb) => tb.id !== id),
      }));
      if (storageMode === "supabase" && userId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          const { error } = await supabase
            .from("time_blocks")
            .delete()
            .eq("id", id)
            .eq("user_id", userId);
          reportDbError(error, "hapus jadwal");
        }
      }
    },
    [storageMode, userId, updateState, reportDbError]
  );

  const addFocusSession = useCallback(
    async (session: Omit<FocusSession, "id">) => {
      const id = generateId();
      const newFs: FocusSession = {
        ...session,
        id,
        task_id: session.task_id || null,
      };
      updateState((prev) => ({
        ...prev,
        focusSessions: [newFs, ...prev.focusSessions],
      }));
      if (storageMode === "supabase" && userId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          const { error } = await supabase
            .from("focus_sessions")
            .insert({ ...newFs, user_id: userId });
          if (reportDbError(error, "simpan sesi fokus")) return;
        }
      }
      const xp = Math.max(15, Math.round(session.duration_minutes * 0.8));
      await awardXp(xp, 20, "focus", newFs.id);
      showToast(`Sesi fokus ${session.duration_minutes} menit tercatat! +${xp} XP`);
    },
    [storageMode, userId, updateState, reportDbError, awardXp, showToast]
  );

  const addCountdown = useCallback(
    async (cd: Omit<Countdown, "id">) => {
      const id = generateId();
      const newCd: Countdown = { ...cd, id };
      updateState((prev) => ({
        ...prev,
        countdowns: [...prev.countdowns, newCd],
      }));
      if (storageMode === "supabase" && userId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          const { error } = await supabase
            .from("countdowns")
            .insert({ ...newCd, user_id: userId });
          if (reportDbError(error, "simpan countdown")) {
            updateState((prev) => ({
              ...prev,
              countdowns: prev.countdowns.filter((c) => c.id !== id),
            }));
            return;
          }
        }
      }
      showToast("Hitung mundur disimpan");
    },
    [storageMode, userId, updateState, reportDbError, showToast]
  );

  const deleteCountdown = useCallback(
    async (id: string) => {
      updateState((prev) => ({
        ...prev,
        countdowns: prev.countdowns.filter((c) => c.id !== id),
      }));
      if (storageMode === "supabase" && userId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          const { error } = await supabase
            .from("countdowns")
            .delete()
            .eq("id", id)
            .eq("user_id", userId);
          reportDbError(error, "hapus countdown");
        }
      }
    },
    [storageMode, userId, updateState, reportDbError]
  );

  const upsertDailyCheckin = useCallback(
    async (checkin: Omit<DailyCheckin, "id">) => {
      const existing = state.dailyCheckins.find(
        (c) => c.checkin_date === checkin.checkin_date
      );
      const isFirstClose = checkin.closed_day && !existing?.closed_day;

      if (existing) {
        updateState((prev) => ({
          ...prev,
          dailyCheckins: prev.dailyCheckins.map((c) =>
            c.id === existing.id ? { ...c, ...checkin } : c
          ),
        }));
      } else {
        updateState((prev) => ({
          ...prev,
          dailyCheckins: [
            ...prev.dailyCheckins,
            { ...checkin, id: generateId() },
          ],
        }));
      }

      if (storageMode === "supabase" && userId) {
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
      }

      if (isFirstClose) {
        await awardXp(15, 10, "evening_review", checkin.checkin_date);
        showToast("Hari ditutup dengan baik! +15 XP");
      } else {
        showToast("Check-in mood & tidur disimpan");
      }
    },
    [state.dailyCheckins, storageMode, userId, updateState, reportDbError, awardXp, showToast]
  );

  const addMonthlyReflection = useCallback(
    async (ref: Omit<MonthlyReflection, "id" | "sort_order">) => {
      const id = generateId();
      const newRef: MonthlyReflection = {
        ...ref,
        id,
        sort_order: state.monthlyReflections.length + 1,
      };
      updateState((prev) => ({
        ...prev,
        monthlyReflections: [...prev.monthlyReflections, newRef],
      }));
      if (storageMode === "supabase" && userId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          const { error } = await supabase
            .from("monthly_reflections")
            .insert({ ...newRef, user_id: userId });
          if (reportDbError(error, "simpan refleksi")) {
            updateState((prev) => ({
              ...prev,
              monthlyReflections: prev.monthlyReflections.filter(
                (r) => r.id !== id
              ),
            }));
            return;
          }
        }
      }
      showToast("Catatan refleksi disimpan");
    },
    [state.monthlyReflections.length, storageMode, userId, updateState, reportDbError, showToast]
  );

  const deleteMonthlyReflection = useCallback(
    async (id: string) => {
      updateState((prev) => ({
        ...prev,
        monthlyReflections: prev.monthlyReflections.filter((r) => r.id !== id),
      }));
      if (storageMode === "supabase" && userId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          const { error } = await supabase
            .from("monthly_reflections")
            .delete()
            .eq("id", id)
            .eq("user_id", userId);
          reportDbError(error, "hapus refleksi");
        }
      }
    },
    [storageMode, userId, updateState, reportDbError]
  );

  const exportJsonBackup = useCallback(() => {
    return JSON.stringify(state, null, 2);
  }, [state]);

  const importJsonBackup = useCallback(
    (json: string) => {
      try {
        const parsed = JSON.parse(json) as AppDataState;
        if (!parsed.profile || !Array.isArray(parsed.tasks)) return false;
        setState(parsed);
        persistLocal(parsed);
        showToast("Data backup berhasil dipulihkan");
        return true;
      } catch {
        return false;
      }
    },
    [persistLocal, showToast]
  );

  const resetToSeedData = useCallback(() => {
    const seed = createSeedData();
    setState(seed);
    persistLocal(seed);
    showToast("Data contoh berhasil dimuat ulang");
  }, [persistLocal, showToast]);

  const signOut = useCallback(async () => {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    loadLocalData();
    showToast("Berhasil keluar akun");
  }, [loadLocalData, showToast]);

  const value = useMemo<AppDataContextValue>(
    () => ({
      state,
      loading,
      storageMode,
      userEmail,
      syncError,
      clearSyncError,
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
      resetToSeedData,
      signOut,
      quickAddOpen,
      setQuickAddOpen,
      eveningReviewOpen,
      setEveningReviewOpen,
    }),
    [
      state,
      loading,
      storageMode,
      userEmail,
      syncError,
      clearSyncError,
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
      resetToSeedData,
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
