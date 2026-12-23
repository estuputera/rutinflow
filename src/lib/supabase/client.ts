import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

function getCleanEnv(): { url: string; key: string } | null {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const rawKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "";
  if (!rawUrl || !rawKey) return null;
  // Strip accidental trailing slash or quotes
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
    return createBrowserClient(env.url, env.key);
  }
  if (!browserClientSingleton) {
    browserClientSingleton = createBrowserClient(env.url, env.key);
  }
  return browserClientSingleton;
}
