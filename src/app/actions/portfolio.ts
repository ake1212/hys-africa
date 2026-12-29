"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireViewer } from "@/lib/auth";
import type { FormState } from "@/lib/form";
import { isCertificateCode, normaliseCode } from "@/lib/portfolio";
import { createClient } from "@/lib/supabase/server";
import { str } from "@/lib/validation";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function updatePortfolio(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const bio = str(formData, "bio");
  if (bio.length > 300) return { error: "Keep your introduction to 300 characters.", values: { bio } };
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_portfolio", {
    p_public: formData.get("is_public") === "on",
    p_bio: bio,
    p_show_scores: formData.get("show_scores") === "on",
    p_show_feedback: formData.get("show_feedback") === "on",
  });
  if (error) return { error: error.message, values: { bio } };
  refresh();
  return { ok: formData.get("is_public") === "on" ? "Saved. Your share link is on." : "Saved. Your portfolio is private." };
}

export async function resetPortfolioLink(): Promise<FormState> {
  await requireViewer();
  const supabase = await createClient();
  const { error } = await supabase.rpc("reset_portfolio_link");
  if (error) return { error: error.message };
  refresh();
  return { ok: "New link made. The old link no longer works." };
}

export async function setPortfolioHidden(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const challenge = str(formData, "challenge_id");
  if (!UUID.test(challenge)) return { error: "Something went wrong. Reload the page and try again." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_portfolio_hidden", {
    p_challenge: challenge,
    p_hidden: formData.get("hidden") === "1",
  });
  if (error) return { error: error.message };
  refresh();
  return {};
}

// Anyone can look up a code; this just sends them to its page.
export async function lookUpCertificate(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = str(formData, "code");
  const code = normaliseCode(raw);
  if (!isCertificateCode(code))
    return { error: "Enter the 10-letter code printed on the certificate, for example ABCDE-23456.", values: { code: raw } };
  redirect(`/verify/${code}`);
}

export async function revokeCertificate(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const code = normaliseCode(str(formData, "code"));
  const reason = str(formData, "reason");
  if (reason.length < 10 || reason.length > 500)
    return { error: "Give a reason (10 to 500 characters).", values: { reason } };
  const supabase = await createClient();
  const { error } = await supabase.rpc("revoke_certificate", { p_code: code, p_reason: reason });
  if (error) return { error: error.message, values: { reason } };
  refresh();
  return { ok: "Certificate revoked." };
}
