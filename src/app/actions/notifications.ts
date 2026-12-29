"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireViewer } from "@/lib/auth";
import type { FormState } from "@/lib/form";
import { safeNext } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import { str } from "@/lib/validation";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function markAllNotificationsRead(): Promise<FormState> {
  await requireViewer();
  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_notifications_read", {});
  if (error) return { error: error.message };
  refresh();
  return {};
}

// Marks one notification read and follows its link.
export async function openNotification(formData: FormData) {
  await requireViewer();
  const id = str(formData, "id");
  if (!UUID.test(id)) redirect("/notifications");
  const supabase = await createClient();
  const { data } = await supabase.rpc("open_notification", { p_id: id });
  redirect(safeNext(data, "/notifications"));
}

// Accepts 07XX…, 01XX…, 7XX…, 254… or +254… and returns +254XXXXXXXXX.
function kenyanNumber(raw: string): string | null | undefined {
  const digits = raw.replace(/[\s\-().]/g, "");
  if (!digits) return null;
  const m = digits.match(/^(?:\+?254|0)?([17]\d{8})$/);
  return m ? `+254${m[1]}` : undefined;
}

export async function updateNotificationSettings(_prev: FormState, formData: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const supabase = await createClient();
  const rawNumber = str(formData, "whatsapp_number");
  let whatsapp = formData.get("whatsapp_opt_in") === "on";
  let number = kenyanNumber(rawNumber);
  if (formData.get("has_whatsapp") !== "1") {
    // WhatsApp isn't offered right now: keep whatever was saved before.
    const { data } = await supabase
      .from("notification_settings")
      .select("whatsapp_opt_in, whatsapp_number")
      .eq("user_id", viewer.id)
      .maybeSingle();
    whatsapp = data?.whatsapp_opt_in ?? false;
    number = data?.whatsapp_number ?? null;
  } else if (number === undefined) {
    return { error: "Enter a Kenyan mobile number, for example 0712 345 678.", values: { whatsapp_number: rawNumber } };
  }
  const { error } = await supabase.rpc("update_notification_settings", {
    p_results: formData.get("email_results") === "on",
    p_judging: formData.get("email_judging") === "on",
    p_teams: formData.get("email_teams") === "on",
    p_reminders: formData.get("email_reminders") === "on",
    p_whatsapp: whatsapp,
    p_whatsapp_number: number ?? null,
  });
  if (error) return { error: error.message, values: { whatsapp_number: rawNumber } };
  refresh();
  return { ok: "Saved." };
}
