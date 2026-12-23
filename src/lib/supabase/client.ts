import { createClient, type SupabaseClient } from "@supabase/supabase-js";

function getCleanEnv(): { url: string; key: string } | null {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const rawKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "";
  if (!rawUrl || !rawKey) return null;
  // Hapus tanda kutip atau garis miring berlebih di akhir URL
  const url = rawUrl.replace(/^["']|["']$/g, "").replace(/\/+$/, "");
  const key = rawKey.replace(/^["']|["']$/g, "");
  if (!url || !key) return null;
  return { url, key };
}

export function isSupabaseConfigured(): boolean {
  return getCleanEnv() !== null;
}

let browserClientSingleton: SupabaseClient | null = null;

export function createSupabaseBrowserClient(): SupabaseClient | null {
  const env = getCleanEnv();
  if (!env) return null;
  if (typeof window === "undefined") {
    return createClient(env.url, env.key, {
      auth: { persistSession: false },
    });
  }
  if (!browserClientSingleton) {
    browserClientSingleton = createClient(env.url, env.key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: "rutinflow-supabase-auth",
      },
    });
  }
  return browserClientSingleton;
}
