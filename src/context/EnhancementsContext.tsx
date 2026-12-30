"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { RewardItem } from "@/types";
import { useAppData } from "@/context/AppDataContext";
import {
  computeGlobalStreak,
  getActiveDatesSet,
  MAX_STREAK_SHIELDS,
  STREAK_SHIELD_COST,
} from "@/lib/gamification";
import { addDaysISO, generateId, getTodayISO } from "@/lib/utils";

const THEME_STORAGE_KEY = "rutinflow_theme_v1";
const ENHANCE_STORAGE_PREFIX = "rutinflow_enhancements_v1_";

export type ThemeMode = "light" | "dark";

interface StoredEnhancements {
  streakShields: number;
  protectedDates: string[]; // Local YYYY-MM-DD dates protected by a shield
  lastShieldCheckDate: string; // Local YYYY-MM-DD when rollover was last checked
  rewards: RewardItem[];
  dailyWins: Record<string, string>; // Local YYYY-MM-DD -> win text
}

const DEFAULT_REWARDS: RewardItem[] = [
  {
    id: "rw-coffee",
    title: "Kopi / Minuman Favorit",
    cost: 60,
    icon: "☕",
    description: "Self-reward ringan setelah target harian beres.",
    times_redeemed: 0,
  },
  {
    id: "rw-movie",
    title: "Nonton 1 Episode / Film Santai",
    cost: 100,
    icon: "🎬",
    description: "Waktu hiburan bebas rasa bersalah.",
    times_redeemed: 0,
  },
  {
    id: "rw-snack",
    title: "Jajan / Cemilan Enak",
    cost: 120,
    icon: "🍜",
    description: "Apresiasi kecil untuk konsistensi minggu ini.",
    times_redeemed: 0,
  },
];

function createDefaultEnhancements(): StoredEnhancements {
  return {
    streakShields: 0,
    protectedDates: [],
    lastShieldCheckDate: "",
    rewards: DEFAULT_REWARDS,
    dailyWins: {},
  };
}

function getStorageKey(userEmail: string | null): string {
  const safe = (userEmail || "default").replace(/[^a-zA-Z0-9._-]/g, "_");
  return `${ENHANCE_STORAGE_PREFIX}${safe}`;
}

function readEnhancements(key: string): StoredEnhancements {
  if (typeof window === "undefined") return createDefaultEnhancements();
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return createDefaultEnhancements();
    const parsed = JSON.parse(raw) as Partial<StoredEnhancements>;
    return {
      streakShields: Math.max(
        0,
        Math.min(MAX_STREAK_SHIELDS, Number(parsed.streakShields ?? 0))
      ),
      protectedDates: Array.isArray(parsed.protectedDates)
        ? parsed.protectedDates.filter((d) => typeof d === "string")
        : [],
      lastShieldCheckDate:
        typeof parsed.lastShieldCheckDate === "string"
          ? parsed.lastShieldCheckDate
          : "",
      rewards: Array.isArray(parsed.rewards) ? parsed.rewards : DEFAULT_REWARDS,
      dailyWins:
        parsed.dailyWins && typeof parsed.dailyWins === "object"
          ? (parsed.dailyWins as Record<string, string>)
          : {},
    };
  } catch {
    return createDefaultEnhancements();
  }
}

function writeEnhancements(key: string, data: StoredEnhancements) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

interface EnhancementsContextValue {
  theme: ThemeMode;
  toggleTheme: () => void;
  setTheme: (mode: ThemeMode) => void;
  // Streak & Shield
  globalStreak: number;
  streakShields: number;
  maxStreakShields: number;
  streakShieldCost: number;
  protectedDates: string[];
  shieldBannerVisible: boolean;
  dismissShieldBanner: () => void;
  buyStreakShield: () => Promise<boolean>;
  // Reward Shop
  rewards: RewardItem[];
  addReward: (input: {
    title: string;
    cost: number;
    icon: string;
    description?: string;
  }) => void;
  deleteReward: (id: string) => void;
  redeemReward: (id: string) => Promise<boolean>;
  // Daily Win Log
  dailyWins: Record<string, string>;
  getDailyWin: (dateISO: string) => string;
  saveDailyWin: (dateISO: string, text: string) => Promise<void>;
}

const EnhancementsContext = createContext<EnhancementsContextValue | null>(null);

export function EnhancementsProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const {
    state,
    loading,
    isAuthenticated,
    userEmail,
    updateProfile,
    upsertDailyCheckin,
    showToast,
  } = useAppData();

  const [theme, setThemeState] = useState<ThemeMode>("light");
  const [data, setData] = useState<StoredEnhancements>(() =>
    createDefaultEnhancements()
  );
  const [hydrated, setHydrated] = useState(false);
  const [shieldBannerVisible, setShieldBannerVisible] = useState(false);

  const storageKey = getStorageKey(userEmail);

  // Hydrate theme on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      const preferred: ThemeMode =
        saved === "dark" || saved === "light"
          ? saved
          : window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light";
      setThemeState(preferred);
      document.documentElement.classList.toggle("dark", preferred === "dark");
    } catch {
      // ignore
    }
  }, []);

  const setTheme = useCallback((mode: ThemeMode) => {
    setThemeState(mode);
    if (typeof window !== "undefined") {
      document.documentElement.classList.toggle("dark", mode === "dark");
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, mode);
      } catch {
        // ignore
      }
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark");
  }, [theme, setTheme]);

  // Hydrate user-scoped enhancements
  useEffect(() => {
    if (typeof window === "undefined") return;
    const loaded = readEnhancements(storageKey);
    setData(loaded);
    setHydrated(true);
  }, [storageKey]);

  const persist = useCallback(
    (updater: (prev: StoredEnhancements) => StoredEnhancements) => {
      setData((prev) => {
        const next = updater(prev);
        writeEnhancements(storageKey, next);
        return next;
      });
    },
    [storageKey]
  );

  // Automatic Streak Freeze rollover check on local day change
  useEffect(() => {
    if (!hydrated || loading || !isAuthenticated) return;

    const todayISO = getTodayISO();
    if (data.lastShieldCheckDate === todayISO) return;

    const yesterdayISO = addDaysISO(todayISO, -1);
    const dayBeforeYesterdayISO = addDaysISO(todayISO, -2);
    const activeDates = getActiveDatesSet(state);
    const protectedSet = new Set(data.protectedDates);

    const hadActivityYesterday =
      activeDates.has(yesterdayISO) || protectedSet.has(yesterdayISO);
    const hadPriorStreak =
      activeDates.has(dayBeforeYesterdayISO) ||
      protectedSet.has(dayBeforeYesterdayISO);

    if (!hadActivityYesterday && hadPriorStreak && data.streakShields >= 1) {
      // Automatically spend 1 Streak Freeze shield to keep Global Streak alive
      persist((prev) => ({
        ...prev,
        streakShields: Math.max(0, prev.streakShields - 1),
        protectedDates: Array.from(
          new Set([...prev.protectedDates, yesterdayISO])
        ).slice(-60),
        lastShieldCheckDate: todayISO,
      }));
      setShieldBannerVisible(true);
      showToast("Perisai Streak melindungi streak kamu hari ini!");
    } else {
      persist((prev) => ({
        ...prev,
        lastShieldCheckDate: todayISO,
      }));
    }
  }, [
    hydrated,
    loading,
    isAuthenticated,
    state,
    data.lastShieldCheckDate,
    data.protectedDates,
    data.streakShields,
    persist,
    showToast,
  ]);

  const globalStreak = useMemo(
    () => computeGlobalStreak(state, getTodayISO(), data.protectedDates),
    [state, data.protectedDates]
  );

  const buyStreakShield = useCallback(async (): Promise<boolean> => {
    if (data.streakShields >= MAX_STREAK_SHIELDS) {
      showToast(`Inventaris Perisai Streak sudah penuh (maks ${MAX_STREAK_SHIELDS})`);
      return false;
    }
    if (state.profile.coins < STREAK_SHIELD_COST) {
      showToast(`Koin belum cukup! Butuh ${STREAK_SHIELD_COST} koin.`);
      return false;
    }

    const nextCoins = Math.max(0, state.profile.coins - STREAK_SHIELD_COST);
    await updateProfile({ coins: nextCoins });
    persist((prev) => ({
      ...prev,
      streakShields: Math.min(MAX_STREAK_SHIELDS, prev.streakShields + 1),
    }));
    showToast("Perisai Streak berhasil dibeli! 🛡️");
    return true;
  }, [data.streakShields, state.profile.coins, updateProfile, persist, showToast]);

  const addReward = useCallback(
    (input: { title: string; cost: number; icon: string; description?: string }) => {
      const cleanTitle = input.title.trim();
      if (!cleanTitle) return;
      const newItem: RewardItem = {
        id: generateId(),
        title: cleanTitle,
        cost: Math.max(10, Math.round(Number(input.cost) || 50)),
        icon: input.icon || "🎁",
        description: input.description?.trim() || "",
        times_redeemed: 0,
      };
      persist((prev) => ({
        ...prev,
        rewards: [newItem, ...prev.rewards],
      }));
      showToast("Hadiah baru ditambahkan ke toko");
    },
    [persist, showToast]
  );

  const deleteReward = useCallback(
    (id: string) => {
      persist((prev) => ({
        ...prev,
        rewards: prev.rewards.filter((r) => r.id !== id),
      }));
      showToast("Hadiah dihapus dari toko");
    },
    [persist, showToast]
  );

  const redeemReward = useCallback(
    async (id: string): Promise<boolean> => {
      const item = data.rewards.find((r) => r.id === id);
      if (!item) return false;
      if (state.profile.coins < item.cost) {
        showToast(`Koin belum cukup untuk "${item.title}" (butuh ${item.cost} koin)`);
        return false;
      }

      const nextCoins = Math.max(0, state.profile.coins - item.cost);
      await updateProfile({ coins: nextCoins });
      persist((prev) => ({
        ...prev,
        rewards: prev.rewards.map((r) =>
          r.id === id ? { ...r, times_redeemed: r.times_redeemed + 1 } : r
        ),
      }));
      showToast(`Selamat! "${item.title}" berhasil ditukar 🎉`);
      return true;
    },
    [data.rewards, state.profile.coins, updateProfile, persist, showToast]
  );

  const getDailyWin = useCallback(
    (dateISO: string): string => {
      const localWin = data.dailyWins[dateISO];
      if (localWin && localWin.trim()) return localWin;
      const checkin = state.dailyCheckins.find((c) => c.checkin_date === dateISO);
      return checkin?.evening_note?.trim() || "";
    },
    [data.dailyWins, state.dailyCheckins]
  );

  const saveDailyWin = useCallback(
    async (dateISO: string, text: string) => {
      const trimmed = text.trim();
      persist((prev) => {
        const nextWins = { ...prev.dailyWins };
        if (trimmed) {
          nextWins[dateISO] = trimmed;
        } else {
          delete nextWins[dateISO];
        }
        return { ...prev, dailyWins: nextWins };
      });

      // Also sync into daily_checkins.evening_note when authenticated so it persists to Supabase cloud
      if (isAuthenticated && trimmed) {
        const existing = state.dailyCheckins.find(
          (c) => c.checkin_date === dateISO
        );
        await upsertDailyCheckin({
          checkin_date: dateISO,
          mood: existing?.mood ?? null,
          sleep_hours: existing?.sleep_hours ?? null,
          evening_note: trimmed,
          closed_day: existing?.closed_day ?? false,
        });
      } else {
        showToast("Kemenangan kecil hari ini tersimpan!");
      }
    },
    [persist, isAuthenticated, state.dailyCheckins, upsertDailyCheckin, showToast]
  );

  const value = useMemo<EnhancementsContextValue>(
    () => ({
      theme,
      toggleTheme,
      setTheme,
      globalStreak,
      streakShields: data.streakShields,
      maxStreakShields: MAX_STREAK_SHIELDS,
      streakShieldCost: STREAK_SHIELD_COST,
      protectedDates: data.protectedDates,
      shieldBannerVisible,
      dismissShieldBanner: () => setShieldBannerVisible(false),
      buyStreakShield,
      rewards: data.rewards,
      addReward,
      deleteReward,
      redeemReward,
      dailyWins: data.dailyWins,
      getDailyWin,
      saveDailyWin,
    }),
    [
      theme,
      toggleTheme,
      setTheme,
      globalStreak,
      data.streakShields,
      data.protectedDates,
      shieldBannerVisible,
      buyStreakShield,
      data.rewards,
      addReward,
      deleteReward,
      redeemReward,
      data.dailyWins,
      getDailyWin,
      saveDailyWin,
    ]
  );

  return (
    <EnhancementsContext.Provider value={value}>
      {children}
    </EnhancementsContext.Provider>
  );
}

export function useEnhancements() {
  const ctx = useContext(EnhancementsContext);
  if (!ctx) {
    throw new Error("useEnhancements must be used inside EnhancementsProvider");
  }
  return ctx;
}
