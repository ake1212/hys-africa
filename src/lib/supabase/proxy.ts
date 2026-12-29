import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "./database.types";
import { isSupabaseConfigured, supabaseKey, supabaseUrl } from "./env";

// Signed-in areas. Anyone not signed in is sent to /sign-in.
const PROTECTED = ["/home", "/certificates", "/notifications", "/challenges", "/studio", "/teams", "/judging", "/leaderboards", "/portfolio", "/me", "/onboarding", "/admin", "/organiser", "/suspended"];
// Pages a signed-in person has no reason to see.
const SIGNED_OUT_ONLY = ["/sign-in", "/join", "/forgot-password", "/check-email"];

const matches = (path: string, list: string[]) =>
  list.some((p) => path === p || path.startsWith(`${p}/`));

// Keeps the Supabase session fresh and guards signed-in areas.
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (!isSupabaseConfigured) return response;

  const supabase = createServerClient<Database>(supabaseUrl!, supabaseKey!, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  // Do not put code between createServerClient and getClaims(): it refreshes
  // the token and must run first.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);
  const path = request.nextUrl.pathname;

  const redirectTo = (target: string, keepNext = false) => {
    const url = request.nextUrl.clone();
    url.pathname = target;
    url.search = "";
    if (keepNext) url.searchParams.set("next", path + request.nextUrl.search);
    const res = NextResponse.redirect(url);
    // Carry over any refreshed auth cookies.
    response.cookies.getAll().forEach((c) => res.cookies.set(c));
    return res;
  };

  if (!signedIn && matches(path, PROTECTED)) return redirectTo("/sign-in", true);
  if (signedIn && matches(path, SIGNED_OUT_ONLY)) return redirectTo("/home");

  return response;
}
