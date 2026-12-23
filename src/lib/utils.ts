import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Category, MoodType, Priority } from "@/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const MONTHS_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

export const DAYS_SHORT_ID = ["Mg", "Sn", "Sl", "Rb", "Km", "Jm", "Sb"];
export const DAYS_FULL_ID = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

export function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function isoTimestampToLocalDate(ts: string | null | undefined): string {
  if (!ts) return "";
  // Plain YYYY-MM-DD date string — keep as-is
  if (/^\d{4}-\d{2}-\d{2}$/.test(ts)) return ts;
  const parsed = new Date(ts);
  if (Number.isNaN(parsed.getTime())) return ts.slice(0, 10);
  return formatDateISO(parsed);
}

export function getTodayISO(): string {
  return formatDateISO(new Date());
}

export function parseDateISO(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDaysISO(iso: string, days: number): string {
  const d = parseDateISO(iso);
  d.setDate(d.getDate() + days);
  return formatDateISO(d);
}

export function daysDiff(fromISO: string, toISO: string): number {
  const a = parseDateISO(fromISO);
  const b = parseDateISO(toISO);
  const ms = b.getTime() - a.getTime();
  return Math.round(ms / (1000 * 60 * 60 * 24));
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function getWeekOfMonth(day: number): number {
  return Math.min(5, Math.ceil(day / 7));
}

export function formatDateLongID(iso: string): string {
  const d = parseDateISO(iso);
  return `${DAYS_FULL_ID[d.getDay()]}, ${d.getDate()} ${MONTHS_ID[d.getMonth()]}`;
}

export function getGreetingID(hour: number): {
  greeting: string;
  period: "pagi" | "siang" | "sore" | "malam";
} {
  if (hour >= 4 && hour < 11) return { greeting: "Pagi", period: "pagi" };
  if (hour >= 11 && hour < 15) return { greeting: "Siang", period: "siang" };
  if (hour >= 15 && hour < 18) return { greeting: "Sore", period: "sore" };
  return { greeting: "Malam", period: "malam" };
}

export function getTimeUntilBedtime(bedtime: string): string {
  const now = new Date();
  const [bh, bm] = bedtime.split(":").map(Number);
  const target = new Date(now);
  target.setHours(bh || 23, bm || 0, 0, 0);
  if (target.getTime() <= now.getTime()) {
    target.setDate(target.getDate() + 1);
  }
  const diffMin = Math.max(0, Math.round((target.getTime() - now.getTime()) / 60000));
  const h = Math.floor(diffMin / 60);
  const m = diffMin % 60;
  if (h === 0) return `${m} m lagi sampai tidur`;
  if (m === 0) return `${h} jam lagi sampai tidur`;
  return `${h} j ${m} m lagi sampai tidur`;
}

export const CATEGORY_META: Record<
  Category,
  { label: string; bg: string; text: string; border: string; hex: string }
> = {
  kerjaan: {
    label: "Kerjaan",
    bg: "bg-blue-50",
    text: "text-blue-700",
    border: "border-blue-200",
    hex: "#2563EB",
  },
  kuliah: {
    label: "Kuliah",
    bg: "bg-violet-50",
    text: "text-violet-700",
    border: "border-violet-200",
    hex: "#7C3AED",
  },
  pribadi: {
    label: "Pribadi",
    bg: "bg-emerald-50",
    text: "text-emerald-700",
    border: "border-emerald-200",
    hex: "#10B981",
  },
};

export const PRIORITY_META: Record<
  Priority,
  { label: string; badge: string; xp: number }
> = {
  high: { label: "Tinggi", badge: "bg-rose-50 text-rose-700 border-rose-200", xp: 35 },
  medium: { label: "Sedang", badge: "bg-amber-50 text-amber-700 border-amber-200", xp: 25 },
  low: { label: "Rendah", badge: "bg-slate-100 text-slate-600 border-slate-200", xp: 15 },
};

export const MOOD_META: Record<
  MoodType,
  { label: string; emoji: string; color: string; bg: string }
> = {
  happy: { label: "Happy", emoji: "😄", color: "#8ECAE6", bg: "#E3F4FC" },
  loved: { label: "Loved", emoji: "🥰", color: "#F4A6B8", bg: "#FDE8EE" },
  calm: { label: "Calm", emoji: "😌", color: "#98D8AA", bg: "#E7F7EC" },
  okay: { label: "Okay", emoji: "🙂", color: "#F5D782", bg: "#FDF6DC" },
  tired: { label: "Tired", emoji: "🥱", color: "#F5B98E", bg: "#FDEEE3" },
  sad: { label: "Sad", emoji: "😢", color: "#C5B4E3", bg: "#F1ECFA" },
  stressed: { label: "Stressed", emoji: "😫", color: "#F28B82", bg: "#FDE8E6" },
};

export const WEEK_PASTEL_COLORS = [
  { name: "WEEK 1", hex: "#F2A7B8", light: "#FDF1F4", dark: "#C96A81" },
  { name: "WEEK 2", hex: "#F5B98E", light: "#FEF4EC", dark: "#CE7F47" },
  { name: "WEEK 3", hex: "#EED47B", light: "#FDF9E7", dark: "#BC9B2D" },
  { name: "WEEK 4", hex: "#9EC2E6", light: "#EEF5FC", dark: "#4F86BE" },
  { name: "WEEK 5", hex: "#BFC5CE", light: "#F3F4F6", dark: "#6B7280" },
];

export function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  // RFC 4122 UUID v4 fallback (valid for PostgreSQL UUID columns even on HTTP LAN)
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
