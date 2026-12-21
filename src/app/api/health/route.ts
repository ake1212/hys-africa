import { connection } from "next/server";
import { isSupabaseConfigured, supabaseKey, supabaseUrl } from "@/lib/supabase/env";

// Simple health check: is the app up, and can it reach Supabase?
// Returns no user data.
export async function GET() {
  await connection(); // always run at request time, never prerendered

  if (!isSupabaseConfigured) {
    return Response.json({ app: "ok", database: "not configured" }, { status: 503 });
  }

  const started = Date.now();
  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/health`, {
      headers: { apikey: supabaseKey! },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    return Response.json(
      {
        app: "ok",
        database: res.ok ? "ok" : `error ${res.status}`,
        latencyMs: Date.now() - started,
      },
      { status: res.ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json({ app: "ok", database: "unreachable" }, { status: 503 });
  }
}
