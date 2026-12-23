"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Flag,
  Cloud,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Eye,
  EyeOff,
} from "lucide-react";
import {
  createSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import { useAppData } from "@/context/AppDataContext";

function formatAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "Email atau password salah. Pastikan tidak ada typo atau huruf besar/kecil yang keliru.";
  }
  if (lower.includes("email not confirmed")) {
    return "Email belum dikonfirmasi di Supabase. Konfirmasi lewat email atau Supabase Dashboard -> Authentication -> Users.";
  }
  if (lower.includes("user already registered")) {
    return "Email ini sudah terdaftar. Silakan pindah ke mode Masuk.";
  }
  if (lower.includes("failed to fetch") || lower.includes("network")) {
    return "Gagal terhubung ke server Supabase. Periksa koneksi internet atau cek apakah project Supabase sedang pause.";
  }
  return message;
}

export default function LoginPage() {
  const router = useRouter();
  const {
    isAuthenticated,
    userEmail,
    syncAuthenticatedUser,
    signOut,
    showToast,
  } = useAppData();

  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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
      setErrorMsg(
        "Variabel NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_ANON_KEY belum diatur."
      );
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    setBusy(true);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: {
              display_name: displayName.trim() || cleanEmail.split("@")[0],
            },
          },
        });
        if (error) throw error;
        showToast("Akun dibuat! Silakan masuk dengan akun Anda.");
        setMode("login");
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) throw error;
        if (data.user) {
          await syncAuthenticatedUser(data.user);
        }
        showToast("Login Supabase berhasil!");
        router.replace("/");
        router.refresh();
      }
    } catch (err: unknown) {
      const raw = err instanceof Error ? err.message : "Gagal autentikasi";
      setErrorMsg(formatAuthError(raw));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F7FB] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-slate-200/80 p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm">
            <Flag className="w-5 h-5 fill-white" />
          </div>
          <div>
            <h1 className="font-extrabold text-xl text-slate-900">RutinFlow</h1>
            <p className="text-xs text-slate-500">
              Manajemen Waktu, Goals, Tugas &amp; Habit — 100% Cloud Supabase
            </p>
          </div>
        </div>

        {!supabaseReady && (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <span>
              Kredensial Supabase (<code>NEXT_PUBLIC_SUPABASE_URL</code> &amp;{" "}
              <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>) belum dikonfigurasi di
              Environment Variables.
            </span>
          </div>
        )}

        {isAuthenticated ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2.5 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <div className="min-w-0">
                <p className="font-bold">Terhubung ke Supabase Cloud</p>
                <p className="text-xs truncate">{userEmail}</p>
              </div>
            </div>
            <Link
              href="/"
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm flex items-center justify-center gap-1.5"
            >
              Buka Dashboard <ArrowRight className="w-4 h-4" />
            </Link>
            <button
              type="button"
              onClick={async () => {
                await signOut();
              }}
              className="w-full py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold text-sm cursor-pointer"
            >
              Keluar Akun
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-100 rounded-xl px-3.5 py-2.5">
              <Cloud className="w-4 h-4 shrink-0" />
              Masuk dengan akun Supabase (sinkron otomatis di Web, HP &amp; Desktop)
            </div>

            {mode === "signup" && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nama Panggilan
                </label>
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Contoh: Estu"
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
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@anda.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-200 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="Tampilkan password"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 leading-relaxed">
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
                ? "Masuk"
                : "Daftar Akun"}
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
          </form>
        )}
      </div>
    </div>
  );
}
