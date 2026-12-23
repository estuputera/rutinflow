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
import type { Category, FocusMode } from "@/types";
import { useAppData } from "@/context/AppDataContext";
import { CATEGORY_META, generateId } from "@/lib/utils";

const TIMER_STORAGE_KEY = "rutinflow_active_focus_v1";
const DEFAULT_TITLE = "RutinFlow — Manajemen Waktu, Goals, Tugas & Habit";

interface PersistedTimerState {
  sessionId: string;
  mode: FocusMode;
  durationMin: number;
  selectedTaskId: string;
  category: Category;
  running: boolean;
  startedAtISO: string | null;
  endTimeMs: number | null; // Wall-clock target timestamp when running
  pausedRemainingSec: number; // Remaining seconds when paused or idle
}

function defaultPersisted(): PersistedTimerState {
  return {
    sessionId: generateId(),
    mode: "pomodoro",
    durationMin: 25,
    selectedTaskId: "",
    category: "kerjaan",
    running: false,
    startedAtISO: null,
    endTimeMs: null,
    pausedRemainingSec: 25 * 60,
  };
}

function readPersistedTimer(): PersistedTimerState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(TIMER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedTimerState>;
    if (!parsed || typeof parsed.durationMin !== "number") return null;
    return {
      sessionId: parsed.sessionId || generateId(),
      mode: parsed.mode || "pomodoro",
      durationMin: Math.max(1, Math.min(240, parsed.durationMin)),
      selectedTaskId: parsed.selectedTaskId || "",
      category: parsed.category || "kerjaan",
      running: Boolean(parsed.running),
      startedAtISO: parsed.startedAtISO || null,
      endTimeMs: typeof parsed.endTimeMs === "number" ? parsed.endTimeMs : null,
      pausedRemainingSec:
        typeof parsed.pausedRemainingSec === "number"
          ? Math.max(0, parsed.pausedRemainingSec)
          : parsed.durationMin * 60,
    };
  } catch {
    return null;
  }
}

function writePersistedTimer(data: PersistedTimerState) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

function computeSecondsLeft(t: PersistedTimerState, nowMs: number): number {
  if (t.running && t.endTimeMs) {
    return Math.max(0, Math.ceil((t.endTimeMs - nowMs) / 1000));
  }
  return Math.max(0, t.pausedRemainingSec);
}

interface FocusTimerContextValue {
  mode: FocusMode;
  durationMin: number;
  secondsLeft: number;
  running: boolean;
  selectedTaskId: string;
  category: Category;
  selectPreset: (mode: FocusMode, minutes: number) => void;
  setSelectedTaskId: (taskId: string) => void;
  setCategory: (cat: Category) => void;
  toggleRun: () => void;
  resetTimer: () => void;
  completeEarly: () => Promise<void>;
}

const FocusTimerContext = createContext<FocusTimerContextValue | null>(null);

export function FocusTimerProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { loading, isAuthenticated, addFocusSession, showToast } = useAppData();

  const [timer, setTimer] = useState<PersistedTimerState>(() => defaultPersisted());
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [hydrated, setHydrated] = useState(false);

  const completedIdsRef = useRef<Set<string>>(new Set());

  // Hydrate persisted timer immediately on client mount (survives reboot / tab close / APK restart)
  useEffect(() => {
    const saved = readPersistedTimer();
    if (saved) {
      setTimer(saved);
    }
    setNowMs(Date.now());
    setHydrated(true);
  }, []);

  // Sync across multiple browser tabs on Desktop
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onStorage = (e: StorageEvent) => {
      if (e.key !== TIMER_STORAGE_KEY) return;
      const saved = readPersistedTimer();
      if (saved) {
        setTimer(saved);
        setNowMs(Date.now());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const persistAndSet = useCallback((next: PersistedTimerState) => {
    writePersistedTimer(next);
    setTimer(next);
    setNowMs(Date.now());
  }, []);

  const finishSession = useCallback(
    async (
      current: PersistedTimerState,
      actualMinutes: number,
      finishedWhileAway: boolean
    ) => {
      if (completedIdsRef.current.has(current.sessionId)) return;
      completedIdsRef.current.add(current.sessionId);

      // Immediately persist reset state BEFORE async DB call so other tabs/reloads never double-log
      const resetNext: PersistedTimerState = {
        ...current,
        sessionId: generateId(),
        running: false,
        startedAtISO: null,
        endTimeMs: null,
        pausedRemainingSec: current.durationMin * 60,
      };
      persistAndSet(resetNext);

      const safeMins = Math.max(1, actualMinutes);
      const endedAt =
        finishedWhileAway && current.endTimeMs
          ? new Date(current.endTimeMs).toISOString()
          : new Date().toISOString();

      await addFocusSession({
        task_id: current.selectedTaskId || null,
        category: current.category,
        started_at: current.startedAtISO || endedAt,
        ended_at: endedAt,
        duration_minutes: safeMins,
        mode: current.mode,
        completed: true,
      });

      if (finishedWhileAway) {
        showToast(
          `Sesi fokus ${safeMins} menit selesai saat aplikasi tertutup! Data tersimpan.`
        );
      }

      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        try {
          new Notification("RutinFlow — Sesi Fokus Selesai!", {
            body: `Hebat! Kamu menyelesaikan ${safeMins} menit fokus (${CATEGORY_META[current.category].label}).`,
          });
        } catch {
          // Ignore in mobile WebView
        }
      }
    },
    [addFocusSession, persistAndSet, showToast]
  );

  // Tick every 500ms while running + re-check immediately when screen/tab wakes up
  useEffect(() => {
    if (!hydrated || !timer.running || !timer.endTimeMs) return;

    const checkTick = () => {
      const currentNow = Date.now();
      setNowMs(currentNow);
      if (timer.endTimeMs && currentNow >= timer.endTimeMs) {
        if (!loading && isAuthenticated) {
          const finishedWhileAway = currentNow - timer.endTimeMs > 5000;
          void finishSession(timer, timer.durationMin, finishedWhileAway);
        }
      }
    };

    checkTick();
    const id = window.setInterval(checkTick, 500);
    window.addEventListener("focus", checkTick);
    document.addEventListener("visibilitychange", checkTick);

    return () => {
      window.clearInterval(id);
      window.removeEventListener("focus", checkTick);
      document.removeEventListener("visibilitychange", checkTick);
    };
  }, [hydrated, timer, loading, isAuthenticated, finishSession]);

  const secondsLeft = computeSecondsLeft(timer, nowMs);

  // Update Desktop browser tab title while running
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (timer.running && secondsLeft > 0) {
      const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
      const ss = String(secondsLeft % 60).padStart(2, "0");
      document.title = `${mm}:${ss} — RutinFlow Fokus`;
    } else {
      document.title = DEFAULT_TITLE;
    }
    return () => {
      if (typeof document !== "undefined") {
        document.title = DEFAULT_TITLE;
      }
    };
  }, [timer.running, secondsLeft]);

  const selectPreset = useCallback(
    (mode: FocusMode, minutes: number) => {
      const safeMin = Math.max(1, Math.min(240, Math.round(minutes)));
      persistAndSet({
        ...timer,
        sessionId: generateId(),
        mode,
        durationMin: safeMin,
        running: false,
        startedAtISO: null,
        endTimeMs: null,
        pausedRemainingSec: safeMin * 60,
      });
    },
    [timer, persistAndSet]
  );

  const setSelectedTaskId = useCallback(
    (taskId: string) => {
      persistAndSet({ ...timer, selectedTaskId: taskId });
    },
    [timer, persistAndSet]
  );

  const setCategory = useCallback(
    (category: Category) => {
      persistAndSet({ ...timer, category });
    },
    [timer, persistAndSet]
  );

  const toggleRun = useCallback(() => {
    const now = Date.now();
    if (timer.running) {
      // Pause: freeze exact remaining seconds
      const remaining = computeSecondsLeft(timer, now);
      persistAndSet({
        ...timer,
        running: false,
        endTimeMs: null,
        pausedRemainingSec: remaining,
      });
    } else {
      const startSec =
        timer.pausedRemainingSec <= 0
          ? timer.durationMin * 60
          : timer.pausedRemainingSec;
      persistAndSet({
        ...timer,
        running: true,
        startedAtISO: timer.startedAtISO || new Date(now).toISOString(),
        endTimeMs: now + startSec * 1000,
        pausedRemainingSec: startSec,
      });
    }
  }, [timer, persistAndSet]);

  const resetTimer = useCallback(() => {
    persistAndSet({
      ...timer,
      sessionId: generateId(),
      running: false,
      startedAtISO: null,
      endTimeMs: null,
      pausedRemainingSec: timer.durationMin * 60,
    });
  }, [timer, persistAndSet]);

  const completeEarly = useCallback(async () => {
    const now = Date.now();
    const rem = computeSecondsLeft(timer, now);
    const elapsedSec = timer.durationMin * 60 - rem;
    const doneMins = Math.max(
      1,
      elapsedSec >= 30 ? Math.round(elapsedSec / 60) : timer.durationMin
    );
    await finishSession(timer, doneMins, false);
  }, [timer, finishSession]);

  const value = useMemo<FocusTimerContextValue>(
    () => ({
      mode: timer.mode,
      durationMin: timer.durationMin,
      secondsLeft,
      running: timer.running,
      selectedTaskId: timer.selectedTaskId,
      category: timer.category,
      selectPreset,
      setSelectedTaskId,
      setCategory,
      toggleRun,
      resetTimer,
      completeEarly,
    }),
    [
      timer.mode,
      timer.durationMin,
      secondsLeft,
      timer.running,
      timer.selectedTaskId,
      timer.category,
      selectPreset,
      setSelectedTaskId,
      setCategory,
      toggleRun,
      resetTimer,
      completeEarly,
    ]
  );

  return (
    <FocusTimerContext.Provider value={value}>
      {children}
    </FocusTimerContext.Provider>
  );
}

export function useFocusTimer() {
  const ctx = useContext(FocusTimerContext);
  if (!ctx) {
    throw new Error("useFocusTimer must be used inside FocusTimerProvider");
  }
  return ctx;
}
