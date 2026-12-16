"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Flag, Cloud, HardDrive, ArrowLeft, CheckCircle2 } from "lucide-react";
import {
  createSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import { useAppData } from "@/context/AppDataContext";

export default function LoginPage() {
  const router = useRouter();
  const { storageMode, userEmail, signOut, showToast } = useAppData();

  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const supabaseReady = isSupabaseConfigured();
  const allowSignup = process.env.NEXT_PUBLIC_ALLOW_SIGNUP !== "false";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setErrorMsg("Kredensial Supabase belum diisi di .env.local.");
      return;
    }

    setBusy(true);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { display_name: displayName || email.split("@")[0] } },
        });
        if (error) throw error;
        showToast("Akun dibuat! Cek email verifikasi atau langsung login.");
        setMode("login");
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        showToast("Login cloud berhasil!");
        router.push("/");
        router.refresh();
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal autentikasi");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F7FB] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-slate-200/80 p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center">
              <Flag className="w-4 h-4 fill-white" />
            </div>
            <div>
              <h1 className="font-extrabold text-lg text-slate-900">RutinFlow</h1>
              <p className="text-xs text-slate-500">Sync Cloud Supabase + Mode Lokal</p>
            </div>
          </div>
          <Link
            href="/"
            className="text-xs font-semibold text-slate-500 hover:text-slate-900 flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Kembali
          </Link>
        </div>

        {/* Status Banner */}
        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs space-y-1">
          <div className="flex items-center gap-2 font-bold text-slate-800">
            {storageMode === "supabase" ? (
              <>
                <Cloud className="w-4 h-4 text-emerald-600" /> Terhubung ke Supabase Cloud
              </>
            ) : (
              <>
                <HardDrive className="w-4 h-4 text-blue-600" /> Berjalan di Mode Lokal (Browser)
              </>
            )}
          </div>
          <p className="text-slate-500 leading-relaxed">
            {storageMode === "supabase"
              ? `Masuk sebagai ${userEmail}. Semua data tersinkronisasi otomatis antara laptop dan HP.`
              : supabaseReady
              ? "Supabase sudah dikonfigurasi. Login untuk mengaktifkan sinkronisasi lintas perangkat."
              : "Isi NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_ANON_KEY di .env.local (atau Vercel) untuk sinkronisasi cloud."}
          </p>
        </div>

        {storageMode === "supabase" ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              Akun pribadi aktif ({userEmail})
            </div>
            <button
              type="button"
              onClick={async () => {
                await signOut();
                router.push("/");
              }}
              className="w-full py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold text-sm cursor-pointer"
            >
              Keluar dari Cloud Sync
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "signup" && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nama Panggilan
                </label>
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Contoh: Budi"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="kamu@email.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={!supabaseReady || busy}
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-semibold text-sm transition cursor-pointer"
            >
              {busy
                ? "Memproses..."
                : mode === "login"
                ? "Masuk ke Cloud Sync"
                : "Buat Akun Pribadi"}
            </button>

            {supabaseReady && allowSignup && (
              <button
                type="button"
                onClick={() =>
                  setMode((m) => (m === "login" ? "signup" : "login"))
                }
                className="w-full text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
              >
                {mode === "login"
                  ? "Belum punya akun? Daftar akun pribadi"
                  : "Sudah punya akun? Masuk"}
              </button>
            )}

            <div className="pt-2 border-t border-slate-100 text-center">
              <Link
                href="/"
                className="inline-block text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                Lanjutkan langsung pakai Mode Lokal →
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
