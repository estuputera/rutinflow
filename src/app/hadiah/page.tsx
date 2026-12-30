"use client";

import React, { useState } from "react";
import {
  Coins,
  Gift,
  Plus,
  Shield,
  ShieldCheck,
  Trash2,
  Flame,
} from "lucide-react";
import { useAppData } from "@/context/AppDataContext";
import { useEnhancements } from "@/context/EnhancementsContext";
import { cn } from "@/lib/utils";

const ICON_OPTIONS = ["🎁", "☕", "🎬", "🍜", "🎮", "📚", "🎧", "🌴"];

export default function HadiahPage() {
  const { state } = useAppData();
  const {
    globalStreak,
    streakShields,
    maxStreakShields,
    streakShieldCost,
    buyStreakShield,
    rewards,
    addReward,
    deleteReward,
    redeemReward,
  } = useEnhancements();

  const [title, setTitle] = useState("");
  const [cost, setCost] = useState("100");
  const [icon, setIcon] = useState("🎁");
  const [description, setDescription] = useState("");
  const [busyShield, setBusyShield] = useState(false);

  const coins = state.profile.coins;
  const shieldFull = streakShields >= maxStreakShields;
  const canAffordShield = coins >= streakShieldCost && !shieldFull;

  async function handleBuyShield() {
    if (busyShield || !canAffordShield) return;
    setBusyShield(true);
    try {
      await buyStreakShield();
    } finally {
      setBusyShield(false);
    }
  }

  function handleAddReward(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    addReward({
      title: title.trim(),
      cost: Number(cost) || 50,
      icon,
      description: description.trim(),
    });
    setTitle("");
    setDescription("");
    setCost("100");
  }

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Gift className="w-6 h-6 text-amber-500" /> Toko Hadiah Pribadi
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Tukarkan koin hasil konsistensimu dengan Perisai Streak atau hadiah
            pribadi pilihanmu.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-orange-50 dark:bg-orange-950/60 border border-orange-200 dark:border-orange-800/70 text-orange-700 dark:text-orange-300 text-xs font-extrabold">
            <Flame className="w-4 h-4 fill-orange-500 text-orange-500" />
            {globalStreak} hari
          </div>
          <div className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/70 text-amber-800 dark:text-amber-200 text-sm font-extrabold">
            <Coins className="w-4 h-4 text-amber-500" />
            {coins} koin
          </div>
        </div>
      </div>

      {/* Special Featured Item: Perisai Streak (Streak Freeze) */}
      <section className="rounded-3xl bg-gradient-to-br from-sky-600 via-blue-600 to-indigo-700 text-white p-6 shadow-md relative overflow-hidden">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <Shield className="w-8 h-8 text-sky-100" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-[10px] font-extrabold uppercase tracking-wider">
                  Item Spesial
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-400/25 border border-emerald-200/40 text-[11px] font-bold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Inventaris: {streakShields}/{maxStreakShields}
                </span>
              </div>
              <h2 className="text-xl font-extrabold">Perisai Streak</h2>
              <p className="text-xs sm:text-sm text-sky-100 max-w-lg leading-relaxed">
                Otomatis terpakai jika kemarin tidak sempat ada aktivitas agar{" "}
                <strong>Streak Global</strong> kamu tetap hidup. Maksimal
                menyimpan <strong>{maxStreakShields} perisai</strong>.
              </p>
            </div>
          </div>

          <div className="flex flex-col items-stretch sm:items-end gap-2 shrink-0">
            <div className="inline-flex items-center justify-center gap-1.5 text-sm font-extrabold text-amber-200">
              <Coins className="w-4 h-4" /> {streakShieldCost} koin
            </div>
            <button
              type="button"
              disabled={!canAffordShield || busyShield}
              onClick={() => void handleBuyShield()}
              className={cn(
                "px-5 py-2.5 rounded-2xl text-xs font-extrabold shadow-sm transition cursor-pointer disabled:cursor-not-allowed",
                shieldFull
                  ? "bg-emerald-400/30 text-white border border-emerald-200/40"
                  : canAffordShield
                  ? "bg-white text-blue-700 hover:bg-sky-50 active:scale-[0.98]"
                  : "bg-white/20 text-white/70"
              )}
            >
              {shieldFull
                ? "Inventaris Penuh (2/2)"
                : busyShield
                ? "Membeli..."
                : coins < streakShieldCost
                ? `Kurang ${streakShieldCost - coins} koin`
                : "Beli Perisai Streak"}
            </button>
          </div>
        </div>
      </section>

      {/* Add Personal Reward Form */}
      <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3">
        <h2 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2">
          <Plus className="w-4 h-4 text-blue-600" /> Tambah Hadiah Pribadi
        </h2>
        <form
          onSubmit={handleAddReward}
          className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
        >
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Contoh: Beli buku baru / Nongkrong akhir pekan"
            className="md:col-span-4 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm dark:text-slate-100 outline-none focus:border-blue-500"
          />
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Catatan singkat (opsional)"
            className="md:col-span-3 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm dark:text-slate-100 outline-none focus:border-blue-500"
          />
          <input
            type="number"
            min={10}
            max={5000}
            value={cost}
            onChange={(e) => setCost(e.target.value)}
            className="md:col-span-2 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold dark:text-slate-100"
            aria-label="Harga koin"
          />
          <select
            value={icon}
            onChange={(e) => setIcon(e.target.value)}
            className="md:col-span-1 px-2 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            aria-label="Ikon hadiah"
          >
            {ICON_OPTIONS.map((em) => (
              <option key={em} value={em}>
                {em}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="md:col-span-2 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Tambah
          </button>
        </form>
      </section>

      {/* Rewards Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {rewards.map((item) => {
          const affordable = coins >= item.cost;
          return (
            <div
              key={item.id}
              className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="w-11 h-11 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200/70 dark:border-amber-800/60 flex items-center justify-center text-2xl">
                    {item.icon}
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteReward(item.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                    aria-label="Hapus hadiah"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-sm">
                    {item.title}
                  </h3>
                  {item.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      {item.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-600 dark:text-amber-400">
                    <Coins className="w-3.5 h-3.5" /> {item.cost}
                  </span>
                  {item.times_redeemed > 0 && (
                    <p className="text-[10px] text-slate-400 dark:text-slate-500">
                      Ditukar {item.times_redeemed}x
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  disabled={!affordable}
                  onClick={() => void redeemReward(item.id)}
                  className={cn(
                    "px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer disabled:cursor-not-allowed",
                    affordable
                      ? "bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 text-white"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500"
                  )}
                >
                  Tukar
                </button>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
