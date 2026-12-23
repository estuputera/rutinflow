import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  const timestamp = new Date().toISOString();
  try {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      await supabase.from("profiles").select("id").limit(1);
      return NextResponse.json({ ok: true, mode: "supabase", timestamp });
    }
    return NextResponse.json(
      { ok: false, mode: "unconfigured", timestamp },
      { status: 503 }
    );
  } catch {
    return NextResponse.json(
      { ok: false, mode: "error", timestamp },
      { status: 503 }
    );
  }
}
