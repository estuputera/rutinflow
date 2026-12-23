"use client";

import React, { useEffect, useState } from "react";
import { MapPin, MoonStar, Clock, RefreshCw } from "lucide-react";
import { useAppData } from "@/context/AppDataContext";
import type { PrayerTimes } from "@/types";
import { cn, formatDateLongID, getTodayISO } from "@/lib/utils";

const CITIES = [
  { id: "1301", name: "Kota Jakarta" },
  { id: "1219", name: "Kota Bandung" },
  { id: "1638", name: "Kota Surabaya" },
  { id: "1505", name: "Kota Yogyakarta" },
  { id: "1433", name: "Kota Semarang" },
  { id: "1225", name: "Kota Depok" },
  { id: "1221", name: "Kota Bekasi" },
  { id: "1222", name: "Kota Bogor" },
  { id: "1107", name: "Kota Tangerang" },
  { id: "1634", name: "Kota Malang" },
  { id: "0228", name: "Kota Medan" },
  { id: "2622", name: "Kota Makassar" },
  { id: "1709", name: "Kota Denpasar" },
  { id: "0816", name: "Kota Palembang" },
  { id: "2309", name: "Kota Balikpapan" },
];

function getNextPrayer(times: PrayerTimes | null): string | null {
  if (!times) return null;
  const now = new Date();
  const curMin = now.getHours() * 60 + now.getMinutes();
  const list = [
    { key: "Subuh", val: times.subuh },
    { key: "Dzuhur", val: times.dzuhur },
    { key: "Ashar", val: times.ashar },
    { key: "Maghrib", val: times.maghrib },
    { key: "Isya", val: times.isya },
  ];
  for (const item of list) {
    const [h, m] = item.val.split(":").map(Number);
    if (h * 60 + m > curMin) return item.key;
  }
  return "Subuh";
}

const FALLBACK_SCHEDULE = {
  imsak: "04:10",
  subuh: "04:20",
  terbit: "05:38",
  dzuhur: "11:55",
  ashar: "15:18",
  maghrib: "18:05",
  isya: "19:19",
};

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
    const [year, month, day] = todayISO.split("-");
    try {
      const url = `https://api.myquran.com/v2/sholat/jadwal/${encodeURIComponent(
        targetCityId
      )}/${year}/${month}/${day}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("MyQuran API error");
      const json = await res.json();
      const jadwal = json?.data?.jadwal;
      if (!jadwal) throw new Error("Invalid schedule payload");

      setTimes({
        date: todayISO,
        city: json?.data?.lokasi || "Indonesia",
        imsak: jadwal.imsak,
        subuh: jadwal.subuh,
        terbit: jadwal.terbit,
        dzuhur: jadwal.dzuhur,
        ashar: jadwal.ashar,
        maghrib: jadwal.maghrib,
        isya: jadwal.isya,
      });
    } catch {
      const fallbackCity =
        CITIES.find((c) => c.id === targetCityId)?.name ||
        "Estimasi Waktu Lokal";
      setTimes({
        date: todayISO,
        city: `${fallbackCity} (Offline)`,
        ...FALLBACK_SCHEDULE,
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchSchedule(cityId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cityId]);

  const nextPrayer = getNextPrayer(times);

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
              const found = CITIES.find((c) => c.id === id);
              if (found) {
                updateProfile({ city_id: found.id, city_name: found.name });
              }
            }}
            className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold"
          >
            {CITIES.map((c) => (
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
