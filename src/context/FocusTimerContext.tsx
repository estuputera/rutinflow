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
import type {
  Category,
  FocusBridgePayload,
  FocusMode,
  FocusRewardResult,
  PrayerTimes,
} from "@/types";
import { useAppData } from "@/context/AppDataContext";
import { getFocusComboInfo, type FocusComboInfo } from "@/lib/gamification";
import {
  fetchTodayPrayerTimes,
  getNextPrayerInfo,
  playSoftChime,
  type NextPrayerInfo,
} from "@/lib/prayerTimes";
import { CATEGORY_META, generateId, getTodayISO } from "@/lib/utils";

const TIMER_STORAGE_KEY = "rutinflow_active_focus_v1";
const FOCUS_SETTINGS_KEY = "rutinflow_focus_settings_v1";
export const FOCUS_BRIDGE_STORAGE_KEY = "rutinflow_focus_bridge";
export const FOCUS_BRIDGE_EVENT = "rutinflow:focus-bridge";
const DEFAULT_TITLE = "RutinFlow — Manajemen Waktu, Goals, Tugas & Habit";

export const DEFAULT_BLOCKED_DOMAINS = [
  "youtube.com",
  "instagram.com",
  "tiktok.com",
  "x.com",
];

declare global {
  interface Window {
    __RUTINFLOW_FOCUS_BRIDGE__?: FocusBridgePayload;
  }
}

interface PersistedTimerState {
  sessionId: string;
  mode: FocusMode;
  durationMin: number;
  selectedTaskId: string;
  category: Category;
  running: boolean;
  startedAtISO: string | null;
  endTimeMs: number | null;
  pausedRemainingSec: number;
  sessionPureFocus: boolean; // Locked when a session starts
}

interface FocusSettings {
  prayerReminderEnabled: boolean;
  prayerSoundEnabled: boolean;
  pureFocusEnabled: boolean;
  blockedDomains: string[];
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
    sessionPureFocus: false,
  };
}

function defaultSettings(): FocusSettings {
  return {
    prayerReminderEnabled: false,
    prayerSoundEnabled: true,
    pureFocusEnabled: false,
    blockedDomains: [...DEFAULT_BLOCKED_DOMAINS],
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
      sessionPureFocus: Boolean(parsed.sessionPureFocus),
    };
  } catch {
    return null;
  }
}

function readFocusSettings(): FocusSettings {
  if (typeof window === "undefined") return defaultSettings();
  try {
    const raw = window.localStorage.getItem(FOCUS_SETTINGS_KEY);
    if (!raw) return defaultSettings();
    const parsed = JSON.parse(raw) as Partial<FocusSettings>;
    return {
      prayerReminderEnabled: Boolean(parsed.prayerReminderEnabled),
      prayerSoundEnabled: parsed.prayerSoundEnabled !== false,
      pureFocusEnabled: Boolean(parsed.pureFocusEnabled),
      blockedDomains:
        Array.isArray(parsed.blockedDomains) && parsed.blockedDomains.length > 0
          ? parsed.blockedDomains
              .map((d) => String(d).trim().toLowerCase())
              .filter(Boolean)
          : [...DEFAULT_BLOCKED_DOMAINS],
    };
  } catch {
    return defaultSettings();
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

function writeFocusSettings(settings: FocusSettings) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(FOCUS_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

function normalizeDomain(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split("/")[0]
    .trim();
}

function broadcastFocusBridge(payload: FocusBridgePayload) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      FOCUS_BRIDGE_STORAGE_KEY,
      JSON.stringify(payload)
    );
  } catch {
    // ignore
  }
  window.__RUTINFLOW_FOCUS_BRIDGE__ = payload;
  window.dispatchEvent(
    new CustomEvent<FocusBridgePayload>(FOCUS_BRIDGE_EVENT, {
      detail: payload,
    })
  );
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
  isSessionPureFocus: boolean;
  selectedTaskId: string;
  category: Category;
  comboInfo: FocusComboInfo;
  lastReward: FocusRewardResult | null;
  dismissLastReward: () => void;
  // Prayer integration
  prayerReminderEnabled: boolean;
  prayerSoundEnabled: boolean;
  setPrayerReminderEnabled: (enabled: boolean) => void;
  setPrayerSoundEnabled: (enabled: boolean) => void;
  prayerAlert: NextPrayerInfo | null;
  dismissPrayerAlert: () => void;
  pauseForPrayer: () => void;
  nextPrayer: NextPrayerInfo | null;
  // Focus Bridge (Pure Focus)
  pureFocusEnabled: boolean;
  setPureFocusEnabled: (enabled: boolean) => void;
  blockedDomains: string[];
  addBlockedDomain: (domain: string) => boolean;
  removeBlockedDomain: (domain: string) => void;
  bridgePayload: FocusBridgePayload;
  // Controls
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
  const { state, loading, isAuthenticated, addFocusSession, showToast } =
    useAppData();

  const [timer, setTimer] = useState<PersistedTimerState>(() =>
    defaultPersisted()
  );
  const [settings, setSettings] = useState<FocusSettings>(() =>
    defaultSettings()
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [hydrated, setHydrated] = useState(false);
  const [lastReward, setLastReward] = useState<FocusRewardResult | null>(null);
  const [prayerTimes, setPrayerTimes] = useState<PrayerTimes | null>(null);
  const [dismissedPrayerKey, setDismissedPrayerKey] = useState<string | null>(
    null
  );

  const completedIdsRef = useRef<Set<string>>(new Set());
  const chimePlayedKeyRef = useRef<string | null>(null);

  // Hydrate persisted timer & settings on mount
  useEffect(() => {
    const saved = readPersistedTimer();
    if (saved) setTimer(saved);
    const savedSettings = readFocusSettings();
    setSettings(savedSettings);
    setNowMs(Date.now());
    setHydrated(true);
  }, []);

  // Load prayer times from shared module (/jadwal-sholat source)
  useEffect(() => {
    let active = true;
    const cityId = state.profile.city_id || "1301";
    const todayISO = getTodayISO();
    void fetchTodayPrayerTimes(cityId, todayISO).then((res) => {
      if (active) setPrayerTimes(res);
    });
    return () => {
      active = false;
    };
  }, [state.profile.city_id]);

  // Sync across multiple browser tabs on Desktop
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onStorage = (e: StorageEvent) => {
      if (e.key === TIMER_STORAGE_KEY) {
        const saved = readPersistedTimer();
        if (saved) {
          setTimer(saved);
          setNowMs(Date.now());
        }
      } else if (e.key === FOCUS_SETTINGS_KEY) {
        setSettings(readFocusSettings());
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

  const updateSettings = useCallback(
    (updater: (prev: FocusSettings) => FocusSettings) => {
      setSettings((prev) => {
        const next = updater(prev);
        writeFocusSettings(next);
        return next;
      });
    },
    []
  );

  const finishSession = useCallback(
    async (
      current: PersistedTimerState,
      actualMinutes: number,
      finishedWhileAway: boolean
    ) => {
      if (completedIdsRef.current.has(current.sessionId)) return;
      completedIdsRef.current.add(current.sessionId);

      const usedPureFocus = Boolean(
        current.sessionPureFocus || settings.pureFocusEnabled
      );

      // Immediately persist reset state BEFORE async DB call so other tabs/reloads never double-log
      const resetNext: PersistedTimerState = {
        ...current,
        sessionId: generateId(),
        running: false,
        startedAtISO: null,
        endTimeMs: null,
        pausedRemainingSec: current.durationMin * 60,
        sessionPureFocus: false,
      };
      persistAndSet(resetNext);

      const safeMins = Math.max(1, actualMinutes);
      const endedAt =
        finishedWhileAway && current.endTimeMs
          ? new Date(current.endTimeMs).toISOString()
          : new Date().toISOString();

      const reward = await addFocusSession(
        {
          task_id: current.selectedTaskId || null,
          category: current.category,
          started_at: current.startedAtISO || endedAt,
          ended_at: endedAt,
          duration_minutes: safeMins,
          mode: current.mode,
          completed: true,
        },
        { isPureFocus: usedPureFocus }
      );

      if (reward) {
        setLastReward(reward);
      }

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
    [addFocusSession, persistAndSet, settings.pureFocusEnabled, showToast]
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

  // Keep local prayer clock ticking once per 30s even when idle so nextPrayer stays fresh
  useEffect(() => {
    if (!hydrated || timer.running) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, [hydrated, timer.running]);

  const secondsLeft = computeSecondsLeft(timer, nowMs);
  const isSessionPureFocus = timer.running
    ? timer.sessionPureFocus
    : settings.pureFocusEnabled;

  // Broadcast Focus Bridge state to localStorage + window + CustomEvent
  const bridgePayload = useMemo<FocusBridgePayload>(() => {
    const active = Boolean(timer.running && timer.sessionPureFocus && secondsLeft > 0);
    return {
      isFocusActive: active,
      endTime: active ? timer.endTimeMs : null,
      remainingMinutes: active ? Math.max(0, Math.ceil(secondsLeft / 60)) : 0,
      blockedDomains: settings.blockedDomains,
      updatedAt: nowMs,
    };
  }, [
    timer.running,
    timer.sessionPureFocus,
    timer.endTimeMs,
    secondsLeft,
    settings.blockedDomains,
    nowMs,
  ]);

  useEffect(() => {
    if (!hydrated) return;
    broadcastFocusBridge(bridgePayload);
  }, [hydrated, bridgePayload]);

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

  // Next Prayer & 5-Minute Pre-Adzan Alert
  const nextPrayer = useMemo(
    () => getNextPrayerInfo(prayerTimes, new Date(nowMs)),
    [prayerTimes, nowMs]
  );

  const prayerAlertKey = nextPrayer
    ? `${getTodayISO()}_${nextPrayer.name}_${nextPrayer.time}`
    : null;

  const isWithin5MinAdzan = Boolean(
    timer.running &&
      settings.prayerReminderEnabled &&
      nextPrayer &&
      nextPrayer.secondsRemaining > 0 &&
      nextPrayer.secondsRemaining <= 5 * 60
  );

  const prayerAlert =
    isWithin5MinAdzan && prayerAlertKey !== dismissedPrayerKey
      ? nextPrayer
      : null;

  // Trigger optional soft chime once per prayer alert window
  useEffect(() => {
    if (
      prayerAlert &&
      prayerAlertKey &&
      settings.prayerSoundEnabled &&
      chimePlayedKeyRef.current !== prayerAlertKey
    ) {
      chimePlayedKeyRef.current = prayerAlertKey;
      playSoftChime();
    }
  }, [prayerAlert, prayerAlertKey, settings.prayerSoundEnabled]);

  const comboInfo = useMemo(
    () => getFocusComboInfo(state.focusSessions, getTodayISO()),
    [state.focusSessions]
  );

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
        sessionPureFocus: false,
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
        sessionPureFocus: settings.pureFocusEnabled,
      });
    }
  }, [timer, settings.pureFocusEnabled, persistAndSet]);

  const pauseForPrayer = useCallback(() => {
    if (!timer.running) return;
    const remaining = computeSecondsLeft(timer, Date.now());
    persistAndSet({
      ...timer,
      running: false,
      endTimeMs: null,
      pausedRemainingSec: remaining,
    });
    if (prayerAlertKey) setDismissedPrayerKey(prayerAlertKey);
    showToast("Timer dijeda untuk persiapan sholat. Lanjutkan kapan saja.");
  }, [timer, prayerAlertKey, persistAndSet, showToast]);

  const resetTimer = useCallback(() => {
    persistAndSet({
      ...timer,
      sessionId: generateId(),
      running: false,
      startedAtISO: null,
      endTimeMs: null,
      pausedRemainingSec: timer.durationMin * 60,
      sessionPureFocus: false,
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

  const addBlockedDomain = useCallback(
    (rawDomain: string): boolean => {
      const clean = normalizeDomain(rawDomain);
      if (!clean || !clean.includes(".")) return false;
      if (settings.blockedDomains.includes(clean)) return false;
      updateSettings((prev) => ({
        ...prev,
        blockedDomains: [...prev.blockedDomains, clean],
      }));
      return true;
    },
    [settings.blockedDomains, updateSettings]
  );

  const removeBlockedDomain = useCallback(
    (domain: string) => {
      updateSettings((prev) => ({
        ...prev,
        blockedDomains: prev.blockedDomains.filter((d) => d !== domain),
      }));
    },
    [updateSettings]
  );

  const value = useMemo<FocusTimerContextValue>(
    () => ({
      mode: timer.mode,
      durationMin: timer.durationMin,
      secondsLeft,
      running: timer.running,
      isSessionPureFocus,
      selectedTaskId: timer.selectedTaskId,
      category: timer.category,
      comboInfo,
      lastReward,
      dismissLastReward: () => setLastReward(null),
      prayerReminderEnabled: settings.prayerReminderEnabled,
      prayerSoundEnabled: settings.prayerSoundEnabled,
      setPrayerReminderEnabled: (enabled) =>
        updateSettings((prev) => ({ ...prev, prayerReminderEnabled: enabled })),
      setPrayerSoundEnabled: (enabled) =>
        updateSettings((prev) => ({ ...prev, prayerSoundEnabled: enabled })),
      prayerAlert,
      dismissPrayerAlert: () => {
        if (prayerAlertKey) setDismissedPrayerKey(prayerAlertKey);
      },
      pauseForPrayer,
      nextPrayer,
      pureFocusEnabled: settings.pureFocusEnabled,
      setPureFocusEnabled: (enabled) => {
        updateSettings((prev) => ({ ...prev, pureFocusEnabled: enabled }));
        if (timer.running) {
          persistAndSet({ ...timer, sessionPureFocus: enabled });
        }
      },
      blockedDomains: settings.blockedDomains,
      addBlockedDomain,
      removeBlockedDomain,
      bridgePayload,
      selectPreset,
      setSelectedTaskId,
      setCategory,
      toggleRun,
      resetTimer,
      completeEarly,
    }),
    [
      timer,
      secondsLeft,
      isSessionPureFocus,
      comboInfo,
      lastReward,
      settings,
      prayerAlert,
      prayerAlertKey,
      pauseForPrayer,
      nextPrayer,
      bridgePayload,
      addBlockedDomain,
      removeBlockedDomain,
      selectPreset,
      setSelectedTaskId,
      setCategory,
      toggleRun,
      resetTimer,
      completeEarly,
      updateSettings,
      persistAndSet,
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
