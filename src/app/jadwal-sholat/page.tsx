"use client";

import React, { useEffect, useState } from "react";
import { MapPin, MoonStar, Clock, RefreshCw } from "lucide-react";
import { useAppData } from "@/context/AppDataContext";
import type { PrayerTimes } from "@/types";
import { cn, formatDateLongID, getTodayISO } from "@/lib/utils";
import {
  fetchTodayPrayerTimes,
  getNextPrayerInfo,
  PRAYER_CITIES,
} from "@/lib/prayerTimes";

export default function JadwalSholatPage() {
  const { state, updateProfile } = useAppData();
  const [cityId, setCityId] = useState(state.profile.city_id || "1301");
  const [times, setTimes] = useState<PrayerTimes | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (state.profile.city_id) {
      setCityId(state.profile.city_id);
    }
  }, [state.profile.city_id]);

  const todayISO = getTodayISO();

  async function fetchSchedule(targetCityId: string) {
    setLoading(true);
    try {
      const result = await fetchTodayPrayerTimes(targetCityId, todayISO);
      setTimes(result);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void fetchSchedule(cityId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cityId]);

  const nextPrayerInfo = getNextPrayerInfo(times);
  const nextPrayer = nextPrayerInfo?.name ?? null;

  const rows = times
    ? [
        { name: "Imsak", time: times.imsak, main: false },
        { name: "Subuh", time: times.subuh, main: true },
        { name: "Terbit", time: times.terbit, main: false },
        { name: "Dzuhur", time: times.dzuhur, main: true },
        { name: "Ashar", time: times.ashar, main: true },
        { name: "Maghrib", time: times.maghrib, main: true },
        { name: "Isya", time: times.isya, main: true },
      ]
    : [];

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Jadwal Sholat
          </h1>
          <p className="text-sm text-slate-500">
            {formatDateLongID(todayISO)} · Sumber data Kemenag RI (MyQuran API)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-emerald-600" />
          <select
            value={cityId}
            onChange={(e) => {
              const id = e.target.value;
              setCityId(id);
              const found = PRAYER_CITIES.find((c) => c.id === id);
              if (found) {
                updateProfile({ city_id: found.id, city_name: found.name });
              }
            }}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold dark:text-slate-100"
          >
            {PRAYER_CITIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Hero Card */}
      <div className="rounded-3xl bg-gradient-to-br from-emerald-700 via-teal-700 to-slate-900 text-white p-6 shadow-md flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-emerald-200 uppercase tracking-wider">
            Waktu Sholat Berikutnya
          </p>
          <h2 className="text-3xl font-extrabold mt-1">
            {nextPrayer || "—"}
          </h2>
          <p className="text-xs text-emerald-100/90 mt-1">
            {times?.city || state.profile.city_name}
          </p>
        </div>
        <div className="w-14 h-14 rounded-2xl bg-white/15 flex items-center justify-center">
          <MoonStar className="w-7 h-7 text-amber-300" />
        </div>
      </div>

      {/* Schedule Grid */}
      <section className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
            <Clock className="w-4 h-4 text-emerald-600" /> Jadwal Hari Ini
          </h3>
          <button
            type="button"
            onClick={() => fetchSchedule(cityId)}
            className="text-xs font-semibold text-slate-500 hover:text-slate-900 flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className={cn("w-3.5 h-3.5", loading && "animate-spin")} />{" "}
            Muat ulang
          </button>
        </div>

        {loading && !times ? (
          <p className="py-8 text-center text-sm text-slate-400">
            Mengambil jadwal sholat...
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {rows.map((r) => {
              const isNext = r.name === nextPrayer;
              return (
                <div
                  key={r.name}
                  className={cn(
                    "py-3.5 px-3 flex items-center justify-between rounded-xl",
                    isNext && "bg-emerald-50 border border-emerald-200"
                  )}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={cn(
                        "w-2 h-2 rounded-full",
                        isNext
                          ? "bg-emerald-600"
                          : r.main
                          ? "bg-slate-400"
                          : "bg-slate-200"
                      )}
                    />
                    <span
                      className={cn(
                        "text-sm",
                        isNext
                          ? "font-extrabold text-emerald-900"
                          : r.main
                          ? "font-bold text-slate-800"
                          : "font-medium text-slate-500"
                      )}
                    >
                      {r.name}
                    </span>
                    {isNext && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                        Berikutnya
                      </span>
                    )}
                  </div>
                  <span
                    className={cn(
                      "text-base font-extrabold tabular-nums",
                      isNext ? "text-emerald-800" : "text-slate-800"
                    )}
                  >
                    {r.time}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
