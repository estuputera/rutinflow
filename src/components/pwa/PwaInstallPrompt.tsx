"use client";

import React, { useEffect, useState } from "react";
import { Download, Smartphone, Share, X, CheckCircle2 } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const DISMISS_KEY = "rutinflow_pwa_banner_dismissed_v1";

// Shared global reference so both the floating banner and /pengaturan card can trigger install
let deferredPromptGlobal: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((fn) => fn());
}

export function usePwaInstall() {
  const [canInstall, setCanInstall] = useState(Boolean(deferredPromptGlobal));
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Register Service Worker
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    // Detect standalone installed mode
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(standalone);

    // Detect iOS Safari
    const ua = window.navigator.userAgent;
    const iosDevice = /iPad|iPhone|iPod/.test(ua);
    setIsIos(iosDevice && !standalone);

    const onSync = () => setCanInstall(Boolean(deferredPromptGlobal));
    listeners.add(onSync);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      deferredPromptGlobal = e as BeforeInstallPromptEvent;
      notifyListeners();
    };

    const onAppInstalled = () => {
      deferredPromptGlobal = null;
      setIsInstalled(true);
      notifyListeners();
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);

    return () => {
      listeners.delete(onSync);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  async function triggerInstall(): Promise<boolean> {
    if (!deferredPromptGlobal) return false;
    await deferredPromptGlobal.prompt();
    const { outcome } = await deferredPromptGlobal.userChoice;
    if (outcome === "accepted") {
      deferredPromptGlobal = null;
      setIsInstalled(true);
      notifyListeners();
      return true;
    }
    return false;
  }

  return { canInstall, isInstalled, isIos, triggerInstall };
}

export function PwaInstallBanner() {
  const { canInstall, isInstalled, isIos, triggerInstall } = usePwaInstall();
  const [dismissed, setDismissed] = useState(true);
  const [showIosGuide, setShowIosGuide] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const wasDismissed = window.localStorage.getItem(DISMISS_KEY) === "1";
    setDismissed(wasDismissed);
  }, []);

  if (isInstalled || dismissed || (!canInstall && !isIos)) return null;

  function handleDismiss() {
    setDismissed(true);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(DISMISS_KEY, "1");
    }
  }

  return (
    <div className="no-print mb-4 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-4 py-3 shadow-md flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-extrabold leading-tight">
              Install RutinFlow di HP
            </p>
            <p className="text-[11px] text-blue-100 leading-snug">
              Buka layar penuh seperti aplikasi asli langsung dari Home Screen.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {canInstall ? (
            <button
              type="button"
              onClick={triggerInstall}
              className="px-3.5 py-1.5 rounded-full bg-white text-blue-700 hover:bg-blue-50 text-xs font-extrabold flex items-center gap-1 shadow-xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Install
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowIosGuide((v) => !v)}
              className="px-3 py-1.5 rounded-full bg-white text-blue-700 text-xs font-extrabold cursor-pointer"
            >
              Cara Install
            </button>
          )}
          <button
            type="button"
            onClick={handleDismiss}
            className="p-1 rounded-lg hover:bg-white/15 text-blue-100 cursor-pointer"
            aria-label="Tutup banner install"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {isIos && showIosGuide && (
        <div className="bg-white/15 rounded-xl p-2.5 text-[11px] text-white space-y-1">
          <p className="font-bold flex items-center gap-1">
            <Share className="w-3.5 h-3.5" /> Cara install di iPhone (Safari):
          </p>
          <p>1. Ketuk tombol <strong>Bagikan (Share)</strong> di bagian bawah Safari.</p>
          <p>2. Pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong> → ketuk <strong>Tambah</strong>.</p>
        </div>
      )}
    </div>
  );
}

export function PwaInstallSettingsCard() {
  const { canInstall, isInstalled, isIos, triggerInstall } = usePwaInstall();

  return (
    <section
      id="install-hp"
      className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs space-y-3"
    >
      <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
        <Smartphone className="w-4 h-4 text-blue-600" /> Install Aplikasi di HP (PWA)
      </h2>

      {isInstalled ? (
        <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          RutinFlow sudah ter-install sebagai aplikasi di perangkat ini!
        </div>
      ) : canInstall ? (
        <div className="space-y-2.5">
          <p className="text-xs text-slate-600">
            Klik tombol di bawah untuk memasang ikon <strong>RutinFlow</strong>{" "}
            langsung ke layar utama HP tanpa browser bar.
          </p>
          <button
            type="button"
            onClick={triggerInstall}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs cursor-pointer"
          >
            <Download className="w-4 h-4" /> Install RutinFlow di HP Sekarang
          </button>
        </div>
      ) : isIos ? (
        <div className="text-xs text-slate-600 space-y-1.5 bg-slate-50 rounded-xl p-3.5 border border-slate-200/70">
          <p className="font-bold text-slate-800">Panduan iPhone / iPad (Safari):</p>
          <p>1. Buka link web ini di browser <strong>Safari</strong>.</p>
          <p>2. Ketuk ikon <strong>Bagikan (Share ⬆️)</strong> di bar bawah.</p>
          <p>3. Pilih <strong>Tambah ke Layar Utama (Add to Home Screen)</strong> → <strong>Tambah</strong>.</p>
        </div>
      ) : (
        <div className="text-xs text-slate-600 space-y-1.5 bg-slate-50 rounded-xl p-3.5 border border-slate-200/70">
          <p className="font-bold text-slate-800">Panduan Android (Chrome / Edge):</p>
          <p>1. Buka URL Vercel Anda lewat <strong>Google Chrome</strong> di HP Android.</p>
          <p>2. Ketuk menu <strong>⋮ (titik tiga)</strong> di pojok kanan atas.</p>
          <p>3. Pilih <strong>Install app / Tambahkan ke layar utama</strong> → <strong>Install</strong>.</p>
        </div>
      )}
    </section>
  );
}
