import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Enums, Tables } from "@/lib/supabase/database.types";

export type Viewer = {
  id: string;
  email: string;
  profile: Tables<"profiles">;
  roles: Enums<"staff_role">[];
  isAdmin: boolean;
  isJudge: boolean;
  isStaff: boolean;
  membership: { organisationId: string; name: string } | null;
  organises: { id: string; name: string }[];
};

// The signed-in person, loaded once per request. Reads cookies, so callers
// must sit inside a <Suspense> boundary (or a Server Action).
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (!claims?.sub) return null;
  const userId = claims.sub;

  const [profileRes, rolesRes, membersRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", userId),
    supabase
      .from("organisation_members")
      .select("role, organisation_id, organisations(name)")
      .eq("user_id", userId),
  ]);

  const profile = profileRes.data;
  if (!profile) return null;

  const roles = (rolesRes.data ?? []).map((r) => r.role);
  const memberships = membersRes.data ?? [];
  const member = memberships.find((m) => m.role === "member");

  return {
    id: userId,
    email: typeof claims.email === "string" ? claims.email : "",
    profile,
    roles,
    isAdmin: roles.includes("admin"),
    isJudge: roles.includes("judge"),
    isStaff: profile.account_type === "staff",
    membership: member
      ? { organisationId: member.organisation_id, name: member.organisations?.name ?? "" }
      : null,
    organises: memberships
      .filter((m) => m.role === "organiser")
      .map((m) => ({ id: m.organisation_id, name: m.organisations?.name ?? "" })),
  };
});

export async function requireViewer(): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect("/sign-in");
  if (viewer.profile.is_suspended) redirect("/suspended");
  return viewer;
}

export async function requireAdmin(): Promise<Viewer> {
  const viewer = await requireViewer();
  if (!viewer.isAdmin) redirect("/home");
  return viewer;
}

export async function requireOrganiserOf(orgId: string): Promise<Viewer> {
  const viewer = await requireViewer();
  if (!viewer.isAdmin && !viewer.organises.some((o) => o.id === orgId)) redirect("/home");
  return viewer;
}

// Admins and organisers build challenges in the studio.
export async function requireStudio(): Promise<Viewer> {
  const viewer = await requireViewer();
  if (!viewer.isAdmin && viewer.organises.length === 0) redirect("/home");
  return viewer;
}

export function firstName(viewer: Viewer) {
  return viewer.profile.preferred_name || viewer.profile.full_name.split(" ")[0];
}

export function initials(viewer: Viewer) {
  return viewer.profile.full_name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}
