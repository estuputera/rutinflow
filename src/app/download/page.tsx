"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  Laptop,
  Monitor,
  Smartphone,
  Sparkles,
  Terminal,
  Zap,
} from "lucide-react";
import { usePwaInstall, type DesktopOS } from "@/components/pwa/PwaInstallPrompt";

interface ReleaseAsset {
  name: string;
  browser_download_url: string;
  size: number;
}

interface LatestRelease {
  tag_name: string;
  html_url: string;
  assets: ReleaseAsset[];
}

const GITHUB_REPO = "estuputera/rutinflow";
const RELEASES_URL = `https://github.com/${GITHUB_REPO}/releases`;
const ACTIONS_URL = `https://github.com/${GITHUB_REPO}/actions`;

function formatBytes(bytes: number): string {
  if (!bytes) return "";
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

function getOsLabel(os: DesktopOS, isIos: boolean, isAndroid: boolean): string {
  if (isIos) return "iPhone / iPad (iOS)";
  if (isAndroid) return "Android";
  if (os === "windows") return "Windows Desktop";
  if (os === "mac") return "macOS Desktop";
  if (os === "linux") return "Linux Desktop";
  return "Desktop / Browser";
}

export default function DownloadPage() {
  const {
    canInstall,
    isInstalled,
    isIos,
    isAndroid,
    isDesktop,
    desktopOS,
    triggerInstall,
  } = usePwaInstall();

  const [release, setRelease] = useState<LatestRelease | null>(null);
  const [releaseChecked, setReleaseChecked] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: LatestRelease | null) => {
        if (active && data && Array.isArray(data.assets)) {
          setRelease(data);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setReleaseChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  function findAsset(ext: string): ReleaseAsset | undefined {
    return release?.assets.find((a) => a.name.toLowerCase().endsWith(ext));
  }

  const detectedPlatform = getOsLabel(desktopOS, isIos, isAndroid);

  const platforms = [
    {
      id: "windows",
      name: "Windows",
      ext: ".exe",
      subtitle: "Windows 10 / 11 (64-bit)",
      asset: findAsset(".exe"),
      recommended: desktopOS === "windows",
      badge: "Desktop",
    },
    {
      id: "mac",
      name: "macOS",
      ext: ".dmg",
      subtitle: "Apple Silicon & Intel",
      asset: findAsset(".dmg"),
      recommended: desktopOS === "mac",
      badge: "Desktop",
    },
    {
      id: "linux",
      name: "Linux",
      ext: ".AppImage",
      subtitle: "Ubuntu, Fedora, Arch, dll.",
      asset: findAsset(".appimage"),
      recommended: desktopOS === "linux",
      badge: "Desktop",
    },
    {
      id: "android",
      name: "Android",
      ext: ".apk",
      subtitle: "Android 8.0+ (APK)",
      asset: findAsset(".apk"),
      recommended: isAndroid,
      badge: "Mobile",
    },
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <Link
            href="/pengaturan"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Pengaturan
          </Link>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Download &amp; Install RutinFlow
          </h1>
          <p className="text-sm text-slate-500">
            Pasang RutinFlow di Desktop (Windows, macOS, Linux) atau HP agar
            terbuka cepat seperti aplikasi native.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white border border-slate-200/80 text-xs font-semibold text-slate-700 self-start sm:self-auto shadow-xs">
          {isDesktop ? (
            <Monitor className="w-4 h-4 text-blue-600" />
          ) : (
            <Smartphone className="w-4 h-4 text-blue-600" />
          )}
          <span>Perangkat terdeteksi: {detectedPlatform}</span>
        </div>
      </div>

      {/* Section 1: Instant Desktop & Mobile PWA Install */}
      <section className="rounded-3xl bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-700 text-white p-6 shadow-md space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 text-[11px] font-bold">
              <Zap className="w-3.5 h-3.5" /> Rekomendasi — Instan &amp; Auto-Update
            </span>
            <h2 className="text-lg sm:text-xl font-extrabold">
              Install Langsung di {isDesktop ? "Desktop" : "Perangkat Anda"} (PWA)
            </h2>
            <p className="text-xs sm:text-sm text-blue-100 max-w-xl">
              Membuka RutinFlow di jendela aplikasi sendiri tanpa address bar
              browser, bisa di-pin ke Taskbar / Dock / Start Menu, dan selalu
              sinkron dengan Supabase Cloud.
            </p>
          </div>

          {isInstalled ? (
            <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-emerald-500/20 border border-emerald-300/40 text-white text-xs font-bold shrink-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-300" />
              Sudah Ter-install
            </div>
          ) : canInstall ? (
            <button
              type="button"
              onClick={triggerInstall}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-white text-blue-700 hover:bg-blue-50 text-sm font-extrabold shadow-sm cursor-pointer shrink-0 transition active:scale-[0.98]"
            >
              <Download className="w-4 h-4" />
              Install Sekarang
            </button>
          ) : null}
        </div>

        {!isInstalled && !canInstall && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            <div className="rounded-2xl bg-white/10 border border-white/15 p-4 text-xs space-y-1.5">
              <p className="font-bold flex items-center gap-1.5 text-white">
                <Laptop className="w-4 h-4" /> Desktop (Chrome / Edge / Brave)
              </p>
              <p className="text-blue-100">
                1. Klik ikon <strong>Install (⊕ / layar dengan panah)</strong> di
                sebelah kanan address bar browser.
              </p>
              <p className="text-blue-100">
                2. Atau klik menu <strong>⋮ → Simpan dan bagikan → Install RutinFlow</strong>.
              </p>
              <p className="text-blue-100">
                3. Centang <em>Pin ke Taskbar / Start Menu</em> agar mudah dibuka.
              </p>
            </div>

            <div className="rounded-2xl bg-white/10 border border-white/15 p-4 text-xs space-y-1.5">
              <p className="font-bold flex items-center gap-1.5 text-white">
                <Smartphone className="w-4 h-4" /> HP (Android Chrome &amp; iPhone Safari)
              </p>
              <p className="text-blue-100">
                • <strong>Android:</strong> Buka di Chrome → ketuk <strong>⋮</strong>{" "}
                → <strong>Install app / Tambahkan ke layar utama</strong>.
              </p>
              <p className="text-blue-100">
                • <strong>iPhone/iPad:</strong> Buka di Safari → ketuk{" "}
                <strong>Bagikan (Share ⬆️)</strong> →{" "}
                <strong>Tambah ke Layar Utama</strong>.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Section 2: Native Desktop & Android Installers */}
      <section className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="font-bold text-slate-900 text-base flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              Download Installer Desktop &amp; Android
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {release
                ? `Rilis terbaru tersedia: ${release.tag_name}`
                : releaseChecked
                  ? "Installer native tersedia melalui GitHub Releases / Actions."
                  : "Memeriksa rilis terbaru..."}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={RELEASES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
            >
              GitHub Releases <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <a
              href={ACTIONS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
            >
              Build Artifacts <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {platforms.map((item) => (
            <div
              key={item.id}
              className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition ${
                item.recommended
                  ? "border-blue-300 bg-blue-50/40"
                  : "border-slate-200/80 bg-slate-50/50"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-slate-900 text-sm">
                      {item.name} ({item.ext})
                    </h3>
                    {item.recommended && (
                      <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold">
                        Perangkat Anda
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {item.subtitle}
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-[10px] font-semibold text-slate-600">
                  {item.badge}
                </span>
              </div>

              {item.asset ? (
                <a
                  href={item.asset.browser_download_url}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download {item.ext}
                  {item.asset.size ? ` (${formatBytes(item.asset.size)})` : ""}
                </a>
              ) : (
                <a
                  href={release ? release.html_url : ACTIONS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-bold transition"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Unduh dari GitHub {release ? "Release" : "Actions"}
                </a>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Section 3: Build Desktop Lokal (Developer) */}
      <section className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs space-y-3">
        <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
          <Terminal className="w-4 h-4 text-slate-700" />
          Build Installer Desktop Secara Lokal (Opsional)
        </h2>
        <p className="text-xs text-slate-600">
          Jika Anda menjalankan repository ini secara lokal dan ingin membuat file
          installer desktop (`.exe` / `.dmg` / `.AppImage`) sendiri:
        </p>
        <div className="rounded-2xl bg-slate-900 text-slate-100 p-3.5 text-xs font-mono overflow-x-auto space-y-1">
          <p className="text-slate-400"># Jalankan mode desktop Electron</p>
          <p>npm run desktop:dev</p>
          <p className="text-slate-400 pt-1">
            # Build installer desktop (.exe / .dmg / .AppImage)
          </p>
          <p>npm run desktop:build</p>
        </div>
      </section>
    </div>
  );
}
