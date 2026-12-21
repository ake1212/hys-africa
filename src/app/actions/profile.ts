"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { genderLabels, occupationLabels, skillOptions, tracks } from "@/config/brand";
import { requireViewer } from "@/lib/auth";
import type { FormState } from "@/lib/form";
import type { Enums, Database } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { str } from "@/lib/validation";

type ProfileUpdate = Database["public"]["Tables"]["profiles"]["Update"];

const trackKeys = new Set<string>(tracks.map((t) => t.slug));
const skillKeys = new Set<string>(skillOptions.map((s) => s.key));

function readProfileForm(formData: FormData, isStaff: boolean) {
  const values: Record<string, string> = {
    preferred_name: str(formData, "preferred_name"),
    county_code: str(formData, "county_code"),
    gender: str(formData, "gender"),
    occupation: str(formData, "occupation"),
  };
  const interests = formData.getAll("interests").filter((v): v is string => typeof v === "string" && trackKeys.has(v));
  const skills = formData.getAll("skills").filter((v): v is string => typeof v === "string" && skillKeys.has(v));

  values.interests = interests.join(",");
  values.skills = skills.join(",");

  const fieldErrors: Record<string, string> = {};
  const county = Number(values.county_code);
  if (!Number.isInteger(county) || county < 1 || county > 47) fieldErrors.county_code = "Choose your county.";
  if (values.preferred_name.length > 40) fieldErrors.preferred_name = "Keep it under 40 characters.";
  if (!isStaff) {
    if (!(values.occupation in occupationLabels)) fieldErrors.occupation = "Choose what you're doing now.";
    if (interests.length === 0) fieldErrors.interests = "Pick at least one track.";
    if (skills.length === 0) fieldErrors.skills = "Pick at least one thing you're good at.";
  }
  if (values.gender && !(values.gender in genderLabels)) fieldErrors.gender = "Choose an option.";

  const update: ProfileUpdate = {
    preferred_name: values.preferred_name || null,
    county_code: county,
    gender: (values.gender || null) as Enums<"gender"> | null,
  };
  if (!isStaff) {
    update.occupation = values.occupation as Enums<"occupation">;
    update.interests = interests;
    update.skills = skills;
  }
  return { values, fieldErrors, update };
}

export async function completeOnboarding(_prev: FormState, formData: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const { values, fieldErrors, update } = readProfileForm(formData, viewer.isStaff);
  const code = str(formData, "join_code").toUpperCase();
  if (code && !/^[A-Z0-9]{6}$/.test(code)) fieldErrors.join_code = "Join codes are 6 letters and numbers.";
  if (Object.keys(fieldErrors).length) return { fieldErrors, values: { ...values, join_code: code } };

  const supabase = await createClient();
  if (code) {
    const { error } = await supabase.rpc("join_organisation", { p_code: code });
    if (error) {
      return {
        fieldErrors: { join_code: "We couldn't find that join code. Check it with your organiser, or leave it blank for now." },
        values: { ...values, join_code: code },
      };
    }
  }
  const { error } = await supabase
    .from("profiles")
    .update({ ...update, onboarded_at: new Date().toISOString() })
    .eq("id", viewer.id);
  if (error) return { error: "We couldn't save your details. Please try again.", values };

  redirect("/home?welcome=1");
}

export async function updateProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const { values, fieldErrors, update } = readProfileForm(formData, viewer.isStaff);
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update(update).eq("id", viewer.id);
  if (error) return { error: "We couldn't save your changes. Please try again.", values };
  refresh();
  return { ok: "Saved." };
}

export async function joinOrganisation(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const code = str(formData, "join_code").toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) {
    return { fieldErrors: { join_code: "Join codes are 6 letters and numbers." }, values: { join_code: code } };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("join_organisation", { p_code: code });
  if (error) {
    return { fieldErrors: { join_code: "We couldn't find that join code. Check it with your organiser." }, values: { join_code: code } };
  }
  refresh();
  return { ok: "You've joined." };
}

export async function leaveOrganisation() {
  await requireViewer();
  const supabase = await createClient();
  await supabase.rpc("leave_organisation");
  refresh();
}
