import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  const timestamp = new Date().toISOString();
  try {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      // Lightweight ping so Supabase free tier stays active
      await supabase.from("profiles").select("id").limit(1);
      return NextResponse.json({ ok: true, mode: "supabase", timestamp });
    }
    return NextResponse.json({ ok: true, mode: "local", timestamp });
  } catch {
    return NextResponse.json({ ok: true, mode: "fallback", timestamp });
  }
}
