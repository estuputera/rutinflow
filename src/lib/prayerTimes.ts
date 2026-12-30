import type { PrayerTimes } from "@/types";
import { getTodayISO } from "@/lib/utils";

export const PRAYER_CITIES = [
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

export const FALLBACK_PRAYER_SCHEDULE = {
  imsak: "04:10",
  subuh: "04:20",
  terbit: "05:38",
  dzuhur: "11:55",
  ashar: "15:18",
  maghrib: "18:05",
  isya: "19:19",
};

const CACHE_KEY_PREFIX = "rutinflow_prayer_cache_";

export async function fetchTodayPrayerTimes(
  cityId: string,
  dateISO: string = getTodayISO()
): Promise<PrayerTimes> {
  const safeCityId = cityId || "1301";
  const cacheKey = `${CACHE_KEY_PREFIX}${safeCityId}_${dateISO}`;

  if (typeof window !== "undefined") {
    try {
      const cached = window.localStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached) as PrayerTimes;
        if (parsed && parsed.subuh && parsed.date === dateISO) {
          return parsed;
        }
      }
    } catch {
      // ignore cache errors
    }
  }

  const [year, month, day] = dateISO.split("-");
  try {
    const url = `https://api.myquran.com/v2/sholat/jadwal/${encodeURIComponent(
      safeCityId
    )}/${year}/${month}/${day}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error("MyQuran API error");
    const json = await res.json();
    const jadwal = json?.data?.jadwal;
    if (!jadwal) throw new Error("Invalid schedule payload");

    const result: PrayerTimes = {
      date: dateISO,
      city: json?.data?.lokasi || "Indonesia",
      imsak: jadwal.imsak,
      subuh: jadwal.subuh,
      terbit: jadwal.terbit,
      dzuhur: jadwal.dzuhur,
      ashar: jadwal.ashar,
      maghrib: jadwal.maghrib,
      isya: jadwal.isya,
    };

    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(cacheKey, JSON.stringify(result));
      } catch {
        // ignore quota
      }
    }
    return result;
  } catch {
    const fallbackCity =
      PRAYER_CITIES.find((c) => c.id === safeCityId)?.name ||
      "Estimasi Waktu Lokal";
    return {
      date: dateISO,
      city: `${fallbackCity} (Offline)`,
      ...FALLBACK_PRAYER_SCHEDULE,
    };
  }
}

export interface NextPrayerInfo {
  name: string;
  time: string;
  targetMs: number;
  minutesRemaining: number;
  secondsRemaining: number;
}

export function getNextPrayerInfo(
  times: PrayerTimes | null,
  now: Date = new Date()
): NextPrayerInfo | null {
  if (!times) return null;
  const list = [
    { key: "Subuh", val: times.subuh },
    { key: "Dzuhur", val: times.dzuhur },
    { key: "Ashar", val: times.ashar },
    { key: "Maghrib", val: times.maghrib },
    { key: "Isya", val: times.isya },
  ];

  const nowMs = now.getTime();
  for (const item of list) {
    const [h, m] = item.val.split(":").map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) continue;
    const target = new Date(now);
    target.setHours(h, m, 0, 0);
    const diffMs = target.getTime() - nowMs;
    if (diffMs > 0) {
      return {
        name: item.key,
        time: item.val,
        targetMs: target.getTime(),
        minutesRemaining: Math.ceil(diffMs / 60000),
        secondsRemaining: Math.ceil(diffMs / 1000),
      };
    }
  }

  // Fallback to tomorrow's Subuh
  const [sh, sm] = times.subuh.split(":").map(Number);
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(sh || 4, sm || 20, 0, 0);
  const diffMs = Math.max(0, tomorrow.getTime() - nowMs);
  return {
    name: "Subuh",
    time: times.subuh,
    targetMs: tomorrow.getTime(),
    minutesRemaining: Math.ceil(diffMs / 60000),
    secondsRemaining: Math.ceil(diffMs / 1000),
  };
}

export function playSoftChime(): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5 soft harmonic chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const startAt = ctx.currentTime + idx * 0.18;
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.exponentialRampToValueAtTime(0.08, startAt + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.9);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startAt);
      osc.stop(startAt + 0.95);
    });
    setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 2200);
  } catch {
    // Ignore audio context errors when autoplay blocked
  }
}
