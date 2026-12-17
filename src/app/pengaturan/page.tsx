"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Bell,
  Cloud,
  Database,
  Download,
  RotateCcw,
  Save,
  Upload,
  User,
} from "lucide-react";
import { useAppData } from "@/context/AppDataContext";
import { PwaInstallSettingsCard } from "@/components/pwa/PwaInstallPrompt";

export default function PengaturanPage() {
  const {
    state,
    storageMode,
    userEmail,
    updateProfile,
    exportJsonBackup,
    importJsonBackup,
    resetToSeedData,
    showToast,
  } = useAppData();

  const [displayName, setDisplayName] = useState(state.profile.display_name);
  const [motto, setMotto] = useState(state.profile.motto);
  const [bedtime, setBedtime] = useState(state.profile.bedtime_target);
  const [sleepTarget, setSleepTarget] = useState(state.profile.sleep_hours_target);
  const [notifStatus, setNotifStatus] = useState<string>(() =>
    typeof window !== "undefined" && "Notification" in window
      ? Notification.permission
      : "unsupported"
  );

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    await updateProfile({
      display_name: displayName.trim() || "Kamu",
      motto: motto.trim() || "Langkah kecil setiap hari.",
      bedtime_target: bedtime,
      sleep_hours_target: Number(sleepTarget) || 7.5,
    });
  }

  async function requestNotificationPermission() {
    if (typeof window === "undefined" || !("Notification" in window)) {
      showToast("Browser tidak mendukung Web Notification");
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifStatus(perm);
    if (perm === "granted") {
      new Notification("RutinFlow Aktif!", {
        body: "Pengingat jadwal sholat, tugas, dan sesi fokus siap bekerja.",
      });
      showToast("Notifikasi berhasil diaktifkan");
    }
  }

  function handleDownloadJson() {
    const json = exportJsonBackup();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rutinflow-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Backup JSON berhasil diunduh");
  }

  function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = importJsonBackup(String(reader.result || ""));
      if (!ok) showToast("File JSON tidak valid");
    };
    reader.readAsText(file);
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Pengaturan & Data
        </h1>
        <p className="text-sm text-slate-500">
          Atur profil pribadi, target tidur, notifikasi PWA, serta backup &
          sinkronisasi cloud.
        </p>
      </div>

      {/* General Profile */}
      <section className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs">
        <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2 mb-4">
          <User className="w-4 h-4 text-blue-600" /> Profil & Target Harian
        </h2>
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Nama Panggilan
              </label>
              <input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Target Jam Tidur
              </label>
              <input
                type="time"
                value={bedtime}
                onChange={(e) => setBedtime(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Moto / Sapaan (Muncul di Integrate Sheet)
              </label>
              <input
                value={motto}
                onChange={(e) => setMotto(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Target Durasi Tidur (Jam)
              </label>
              <input
                type="number"
                step={0.5}
                min={5}
                max={10}
                value={sleepTarget}
                onChange={(e) => setSleepTarget(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
          >
            <Save className="w-4 h-4" /> Simpan Perubahan
          </button>
        </form>
      </section>

      {/* PWA Install Card */}
      <PwaInstallSettingsCard />

      {/* Notifications */}
      <section
        id="notifikasi"
        className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs space-y-3"
      >
        <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
          <Bell className="w-4 h-4 text-amber-500" /> Notifikasi Pengingat
        </h2>
        <p className="text-xs text-slate-500">
          Status izin browser saat ini:{" "}
          <strong className="uppercase text-slate-800">{notifStatus}</strong>
        </p>
        <button
          type="button"
          onClick={requestNotificationPermission}
          className="px-4 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold cursor-pointer"
        >
          Aktifkan & Uji Notifikasi Browser / PWA
        </button>
      </section>

      {/* Cloud Sync + Data Backup */}
      <section
        id="backup"
        className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs space-y-4"
      >
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
            <Database className="w-4 h-4 text-emerald-600" /> Data, Sync & Backup
          </h2>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:underline"
          >
            <Cloud className="w-3.5 h-3.5" />
            {storageMode === "supabase"
              ? `Cloud Aktif (${userEmail})`
              : "Hubungkan Supabase Cloud →"}
          </Link>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
          >
            <Download className="w-4 h-4" /> Export Backup JSON
          </button>

          <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-bold cursor-pointer">
            <Upload className="w-4 h-4" /> Import Backup JSON
            <input
              type="file"
              accept="application/json"
              onChange={handleImportFile}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={resetToSeedData}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" /> Reset ke Data Contoh
          </button>
        </div>
      </section>
    </div>
  );
}
