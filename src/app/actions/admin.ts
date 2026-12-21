"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, requireOrganiserOf } from "@/lib/auth";
import type { FormState } from "@/lib/form";
import type { Enums } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { isEmail, str } from "@/lib/validation";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function id(formData: FormData, key: string) {
  const v = str(formData, key);
  if (!UUID.test(v)) throw new Error(`Invalid ${key}`);
  return v;
}

// ---- People -----------------------------------------------------------------

export async function setStaffRole(formData: FormData) {
  await requireAdmin();
  const role = str(formData, "role") as Enums<"staff_role">;
  if (role !== "admin" && role !== "judge") throw new Error("Invalid role");
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_staff_role", {
    p_user: id(formData, "user_id"),
    p_role: role,
    p_grant: str(formData, "grant") === "true",
  });
  if (error) throw new Error(error.message);
  refresh();
}

export async function setSuspended(formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_suspended", {
    p_user: id(formData, "user_id"),
    p_suspended: str(formData, "suspended") === "true",
  });
  if (error) throw new Error(error.message);
  refresh();
}

export async function setAccountType(formData: FormData) {
  await requireAdmin();
  const type = str(formData, "account_type");
  if (type !== "participant" && type !== "staff") throw new Error("Invalid account type");
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_account_type", {
    p_user: id(formData, "user_id"),
    p_type: type,
  });
  if (error) throw new Error(error.message);
  refresh();
}

// ---- Organisations ------------------------------------------------------------

export async function createOrganisation(_prev: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const values = {
    name: str(formData, "name"),
    type: str(formData, "type"),
    county_code: str(formData, "county_code"),
  };
  const fieldErrors: Record<string, string> = {};
  if (values.name.length < 2 || values.name.length > 120) fieldErrors.name = "Enter the organisation's name.";
  if (values.type !== "institution" && values.type !== "community") fieldErrors.type = "Choose a type.";
  const county = Number(values.county_code);
  if (!Number.isInteger(county) || county < 1 || county > 47) fieldErrors.county_code = "Choose a county.";
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organisations")
    .insert({
      name: values.name,
      type: values.type as Enums<"org_type">,
      county_code: county,
      created_by: admin.id,
    })
    .select("id")
    .single();
  if (error) {
    return {
      error: error.code === "23505" ? "An organisation with that name already exists." : "We couldn't create it. Please try again.",
      values,
    };
  }
  redirect(`/admin/organisations/${data.id}`);
}

export async function setOrganisationActive(formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase
    .from("organisations")
    .update({ is_active: str(formData, "active") === "true" })
    .eq("id", id(formData, "organisation_id"));
  if (error) throw new Error(error.message);
  refresh();
}

export async function addOrganiser(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const email = str(formData, "email").toLowerCase();
  if (!isEmail(email)) return { fieldErrors: { email: "Enter a valid email." }, values: { email } };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_add_organiser", {
    p_org: id(formData, "organisation_id"),
    p_email: email,
  });
  if (error) {
    return {
      fieldErrors: {
        email: error.message.includes("No account")
          ? "No account uses that email. Ask them to sign up as Staff or partner first."
          : "We couldn't add them. Please try again.",
      },
      values: { email },
    };
  }
  refresh();
  return { ok: `${email} is now an organiser.` };
}

export async function removeOrganiser(formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_remove_organiser", {
    p_org: id(formData, "organisation_id"),
    p_user: id(formData, "user_id"),
  });
  if (error) throw new Error(error.message);
  refresh();
}

// ---- Shared by organisers and admins -------------------------------------------

export async function regenerateJoinCode(formData: FormData) {
  const orgId = id(formData, "organisation_id");
  await requireOrganiserOf(orgId);
  const supabase = await createClient();
  const { error } = await supabase.rpc("regenerate_join_code", { p_org: orgId });
  if (error) throw new Error(error.message);
  refresh();
}

export async function removeMember(formData: FormData) {
  const orgId = id(formData, "organisation_id");
  await requireOrganiserOf(orgId);
  const supabase = await createClient();
  const { error } = await supabase
    .from("organisation_members")
    .delete()
    .eq("organisation_id", orgId)
    .eq("user_id", id(formData, "user_id"))
    .eq("role", "member");
  if (error) throw new Error(error.message);
  refresh();
}
