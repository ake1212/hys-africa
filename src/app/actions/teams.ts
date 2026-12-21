"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireViewer } from "@/lib/auth";
import type { FormState } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";
import { str } from "@/lib/validation";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function uuid(formData: FormData, key: string) {
  const v = str(formData, key);
  if (!UUID.test(v)) throw new Error(`Invalid ${key}`);
  return v;
}

function teamName(formData: FormData) {
  return str(formData, "name").replace(/\s+/g, " ");
}

export async function createTeam(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const name = teamName(formData);
  if (name.length < 2 || name.length > 60)
    return { fieldErrors: { name: "Give your team a name (2 to 60 characters)." }, values: { name } };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_team", { p_challenge: uuid(formData, "challenge_id"), p_name: name });
  if (error || !data) return { error: error?.message ?? "We couldn't create the team.", values: { name } };
  redirect(`/teams/${data}?new=1`);
}

export async function joinTeam(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const code = str(formData, "code").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!/^[A-Z2-9]{6}$/.test(code))
    return { fieldErrors: { code: "Team codes have 6 letters and numbers." }, values: { code } };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("join_team", { p_code: code });
  if (error || !data) return { error: error?.message ?? "We couldn't join the team.", values: { code } };
  redirect(`/teams/${data}`);
}

export async function leaveTeam(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const supabase = await createClient();
  const { error } = await supabase.rpc("leave_team", { p_team: uuid(formData, "team_id") });
  if (error) return { error: error.message };
  redirect("/teams?left=1");
}

export async function removeTeamMember(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_team_member", {
    p_team: uuid(formData, "team_id"),
    p_user: uuid(formData, "user_id"),
  });
  if (error) return { error: error.message };
  refresh();
  return { ok: "Removed from the team." };
}

export async function makeTeamCaptain(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const supabase = await createClient();
  const { error } = await supabase.rpc("make_team_captain", {
    p_team: uuid(formData, "team_id"),
    p_user: uuid(formData, "user_id"),
  });
  if (error) return { error: error.message };
  refresh();
  return { ok: "Captain changed." };
}

export async function renameTeam(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const name = teamName(formData);
  if (name.length < 2 || name.length > 60)
    return { fieldErrors: { name: "Use 2 to 60 characters." }, values: { name } };
  const supabase = await createClient();
  const { error } = await supabase.rpc("rename_team", { p_team: uuid(formData, "team_id"), p_name: name });
  if (error) return { error: error.message, values: { name } };
  refresh();
  return { ok: "Team renamed.", values: { name } };
}

export async function newTeamCode(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const supabase = await createClient();
  const { error } = await supabase.rpc("new_team_code", { p_team: uuid(formData, "team_id") });
  if (error) return { error: error.message };
  refresh();
  return { ok: "New code ready. The old one no longer works." };
}
