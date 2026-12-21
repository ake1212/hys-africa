import "server-only";
import { cacheLife } from "next/cache";
import { createClient as createPlainClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { requireSupabaseEnv } from "@/lib/supabase/env";

// Public reference data, readable without signing in, so it can be cached
// on the server and shared by everyone.
export async function getCounties() {
  "use cache";
  cacheLife("days");
  const { url, key } = requireSupabaseEnv();
  const supabase = createPlainClient<Database>(url, key, { auth: { persistSession: false } });
  const { data, error } = await supabase.from("counties").select("code, name, region").order("name");
  if (error) throw new Error(`Could not load counties: ${error.message}`);
  return data;
}
