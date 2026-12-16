"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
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
  upsertDailyCheckin: (
    checkin: Omit<DailyCheckin, "id">
  ) => Promise<void>;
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
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [eveningReviewOpen, setEveningReviewOpen] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3000);
  }, []);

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

  // Load initial data (Supabase if logged in, otherwise LocalStorage)
  useEffect(() => {
    let active = true;

    async function init() {
      const supabase = createSupabaseBrowserClient();
      if (supabase && isSupabaseConfigured()) {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (user && active) {
          setStorageMode("supabase");
          setUserId(user.id);
          setUserEmail(user.email ?? null);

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
            supabase.from("profiles").select("*").eq("id", user.id).single(),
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

          const subByTask = new Map<string, Task["subtasks"]>();
          for (const st of subtasksRes.data ?? []) {
            const arr = subByTask.get(st.task_id) ?? [];
            arr.push(st);
            subByTask.set(st.task_id, arr);
          }

          const seed = createSeedData();
          if (active) {
            setState({
              profile: profRes.data
                ? { ...seed.profile, ...profRes.data }
                : { ...seed.profile, id: user.id, display_name: user.email?.split("@")[0] || "Kamu" },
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
          }
          return;
        }
      }

      // Local mode fallback
      if (typeof window !== "undefined") {
        try {
          const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as AppDataState;
            if (parsed && parsed.profile && Array.isArray(parsed.tasks)) {
              if (active) setState(parsed);
            }
          } else {
            const seed = createSeedData();
            window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(seed));
            if (active) setState(seed);
          }
        } catch {
          if (active) setState(createSeedData());
        }
      }
      if (active) setLoading(false);
    }

    init();
    return () => {
      active = false;
    };
  }, []);

  const awardXp = useCallback(
    async (xpDelta: number, coinsDelta: number, sourceType: string, sourceId?: string) => {
      let nextXp = 0;
      let nextCoins = 0;
      let nextLevel = 1;

      updateState((prev) => {
        nextXp = Math.max(0, prev.profile.xp_total + xpDelta);
        nextCoins = Math.max(0, prev.profile.coins + coinsDelta);
        nextLevel = computeLevelInfo(nextXp).level;
        return {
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
        };
      });

      if (storageMode === "supabase" && userId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          await supabase
            .from("profiles")
            .update({ xp_total: nextXp, coins: nextCoins, level: nextLevel })
            .eq("id", userId);
        }
      }
    },
    [storageMode, userId, updateState]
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
          await supabase.from("profiles").update(patch).eq("id", userId);
        }
      }
      showToast("Pengaturan tersimpan");
    },
    [storageMode, userId, updateState, showToast]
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
        is_completed: false,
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
          await supabase.from("tasks").insert({ ...dbTask, user_id: userId });
          if (subtasks.length > 0) {
            await supabase
              .from("subtasks")
              .insert(subtasks.map((s) => ({ ...s, user_id: userId })));
          }
        }
      }
      showToast("Tugas berhasil ditambahkan");
    },
    [state.tasks.length, storageMode, userId, updateState, showToast]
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
          await supabase
            .from("tasks")
            .update(dbPatch)
            .eq("id", id)
            .eq("user_id", userId);
        }
      }
    },
    [storageMode, userId, updateState]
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
          await supabase
            .from("tasks")
            .update({ is_completed: nextDone, completed_at: completedAt })
            .eq("id", id)
            .eq("user_id", userId);
        }
      }

      const xp = PRIORITY_META[target.priority].xp;
      await awardXp(nextDone ? xp : -xp, nextDone ? 10 : -10, "task", id);
      if (nextDone) showToast(`Tugas selesai! +${xp} XP`);
    },
    [state.tasks, storageMode, userId, updateState, awardXp, showToast]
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
          await supabase.from("tasks").delete().eq("id", id).eq("user_id", userId);
        }
      }
      showToast("Tugas dihapus");
    },
    [storageMode, userId, updateState, showToast]
  );

  const addSubtask = useCallback(
    async (taskId: string, title: string) => {
      const st = {
        id: generateId(),
        task_id: taskId,
        title: title.trim(),
        is_completed: false,
        sort_order: Date.now(),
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
          await supabase.from("subtasks").insert({ ...st, user_id: userId });
        }
      }
    },
    [storageMode, userId, updateState]
  );

  const toggleSubtask = useCallback(
    async (taskId: string, subtaskId: string) => {
      let nextCompleted = false;
      updateState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => {
          if (t.id !== taskId) return t;
          return {
            ...t,
            subtasks: t.subtasks.map((s) => {
              if (s.id !== subtaskId) return s;
              nextCompleted = !s.is_completed;
              return { ...s, is_completed: nextCompleted };
            }),
          };
        }),
      }));
      if (storageMode === "supabase" && userId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          await supabase
            .from("subtasks")
            .update({ is_completed: nextCompleted })
            .eq("id", subtaskId)
            .eq("user_id", userId);
        }
      }
    },
    [storageMode, userId, updateState]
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
          await supabase
            .from("subtasks")
            .delete()
            .eq("id", subtaskId)
            .eq("user_id", userId);
        }
      }
    },
    [storageMode, userId, updateState]
  );

  const copyTasksFromDate = useCallback(
    async (fromDate: string, toDate: string) => {
      const source = state.tasks.filter((t) => t.scheduled_date === fromDate);
      if (source.length === 0) return 0;

      const clones: Task[] = source.map((t, idx) => {
        const newId = generateId();
        return {
          ...t,
          id: newId,
          scheduled_date: toDate,
          is_completed: false,
          completed_at: null,
          sort_order: state.tasks.length + idx,
          subtasks: t.subtasks.map((s) => ({
            ...s,
            id: generateId(),
            task_id: newId,
            is_completed: false,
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
            await supabase.from("tasks").insert({ ...dbTask, user_id: userId });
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
    [state.tasks, storageMode, userId, updateState, showToast]
  );

  const addHabit = useCallback(
    async (input: Omit<Habit, "id" | "is_active" | "sort_order">) => {
      const newHabit: Habit = {
        ...input,
        id: generateId(),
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
          await supabase.from("habits").insert({ ...newHabit, user_id: userId });
        }
      }
      showToast("Habit baru ditambahkan");
    },
    [state.habits.length, storageMode, userId, updateState, showToast]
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
          await supabase.from("habits").delete().eq("id", id).eq("user_id", userId);
        }
      }
      showToast("Habit dihapus");
    },
    [storageMode, userId, updateState, showToast]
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
            await supabase.from("habit_logs").upsert(
              {
                habit_id: habitId,
                user_id: userId,
                log_date: logDate,
                completed: true,
              },
              { onConflict: "habit_id,log_date" }
            );
          } else {
            await supabase
              .from("habit_logs")
              .delete()
              .eq("habit_id", habitId)
              .eq("log_date", logDate)
              .eq("user_id", userId);
          }
        }
      }

      await awardXp(willBeDone ? 10 : -10, willBeDone ? 5 : -5, "habit", habitId);
    },
    [state.habitLogs, storageMode, userId, updateState, awardXp]
  );

  const addGoal = useCallback(
    async (input: Omit<Goal, "id" | "is_completed">) => {
      const newGoal: Goal = {
        ...input,
        id: generateId(),
        is_completed: input.manual_progress >= 100,
      };
      updateState((prev) => ({
        ...prev,
        goals: [newGoal, ...prev.goals],
      }));
      if (storageMode === "supabase" && userId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          await supabase.from("goals").insert({ ...newGoal, user_id: userId });
        }
      }
      showToast("Goal ditambahkan");
    },
    [storageMode, userId, updateState, showToast]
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
          await supabase
            .from("goals")
            .update(patch)
            .eq("id", id)
            .eq("user_id", userId);
        }
      }
    },
    [storageMode, userId, updateState]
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
          await supabase.from("goals").delete().eq("id", id).eq("user_id", userId);
        }
      }
      showToast("Goal dihapus");
    },
    [storageMode, userId, updateState, showToast]
  );

  const addTimeBlock = useCallback(
    async (tb: Omit<TimeBlock, "id">) => {
      const newTb: TimeBlock = { ...tb, id: generateId() };
      updateState((prev) => ({
        ...prev,
        timeBlocks: [...prev.timeBlocks, newTb],
      }));
      if (storageMode === "supabase" && userId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          await supabase.from("time_blocks").insert({ ...newTb, user_id: userId });
        }
      }
      showToast("Blok jadwal disimpan");
    },
    [storageMode, userId, updateState, showToast]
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
          await supabase
            .from("time_blocks")
            .delete()
            .eq("id", id)
            .eq("user_id", userId);
        }
      }
    },
    [storageMode, userId, updateState]
  );

  const addFocusSession = useCallback(
    async (session: Omit<FocusSession, "id">) => {
      const newFs: FocusSession = { ...session, id: generateId() };
      updateState((prev) => ({
        ...prev,
        focusSessions: [newFs, ...prev.focusSessions],
      }));
      if (storageMode === "supabase" && userId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          await supabase
            .from("focus_sessions")
            .insert({ ...newFs, user_id: userId });
        }
      }
      const xp = Math.max(15, Math.round(session.duration_minutes * 0.8));
      await awardXp(xp, 20, "focus", newFs.id);
      showToast(`Sesi fokus ${session.duration_minutes} menit tercatat! +${xp} XP`);
    },
    [storageMode, userId, updateState, awardXp, showToast]
  );

  const addCountdown = useCallback(
    async (cd: Omit<Countdown, "id">) => {
      const newCd: Countdown = { ...cd, id: generateId() };
      updateState((prev) => ({
        ...prev,
        countdowns: [...prev.countdowns, newCd],
      }));
      if (storageMode === "supabase" && userId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          await supabase.from("countdowns").insert({ ...newCd, user_id: userId });
        }
      }
      showToast("Hitung mundur ditambahkan");
    },
    [storageMode, userId, updateState, showToast]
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
          await supabase
            .from("countdowns")
            .delete()
            .eq("id", id)
            .eq("user_id", userId);
        }
      }
    },
    [storageMode, userId, updateState]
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
          await supabase.from("daily_checkins").upsert(
            { ...checkin, user_id: userId, updated_at: new Date().toISOString() },
            { onConflict: "user_id,checkin_date" }
          );
        }
      }

      if (isFirstClose) {
        await awardXp(15, 10, "evening_review", checkin.checkin_date);
        showToast("Hari ditutup dengan baik! +15 XP");
      } else {
        showToast("Check-in mood & tidur disimpan");
      }
    },
    [state.dailyCheckins, storageMode, userId, updateState, awardXp, showToast]
  );

  const addMonthlyReflection = useCallback(
    async (ref: Omit<MonthlyReflection, "id" | "sort_order">) => {
      const newRef: MonthlyReflection = {
        ...ref,
        id: generateId(),
        sort_order: state.monthlyReflections.length + 1,
      };
      updateState((prev) => ({
        ...prev,
        monthlyReflections: [...prev.monthlyReflections, newRef],
      }));
      if (storageMode === "supabase" && userId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          await supabase
            .from("monthly_reflections")
            .insert({ ...newRef, user_id: userId });
        }
      }
      showToast("Catatan refleksi ditambahkan");
    },
    [state.monthlyReflections.length, storageMode, userId, updateState, showToast]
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
          await supabase
            .from("monthly_reflections")
            .delete()
            .eq("id", id)
            .eq("user_id", userId);
        }
      }
    },
    [storageMode, userId, updateState]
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
    setUserId(null);
    setUserEmail(null);
    setStorageMode("local");
    showToast("Berhasil keluar akun");
  }, [showToast]);

  const value = useMemo<AppDataContextValue>(
    () => ({
      state,
      loading,
      storageMode,
      userEmail,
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
