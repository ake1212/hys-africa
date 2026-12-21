"use server";

import { refresh } from "next/cache";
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

// ---------------------------------------------------------------- advancement

export async function prepareAdvancement(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("prepare_advancement", { p_challenge: uuid(formData, "challenge_id") });
  if (error) return { error: error.message };
  refresh();
  return { ok: `List prepared from the results: ${data} entr${data === 1 ? "y" : "ies"}.` };
}

export async function addToAdvancement(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const submission = str(formData, "submission_id");
  if (!UUID.test(submission)) return { error: "Choose an entry." };
  const note = str(formData, "note");
  if (note.length < 10 || note.length > 500) return { error: "Give a reason (10 to 500 characters)." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("add_to_advancement", {
    p_challenge: uuid(formData, "challenge_id"),
    p_submission: submission,
    p_note: note,
  });
  if (error) return { error: error.message };
  refresh();
  return { ok: "Added to the list." };
}

export async function removeFromAdvancement(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_from_advancement", {
    p_challenge: uuid(formData, "challenge_id"),
    p_submission: uuid(formData, "submission_id"),
    p_note: str(formData, "note"),
  });
  if (error) return { error: error.message };
  refresh();
  return {};
}

export async function publishAdvancement(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("publish_advancement", { p_challenge: uuid(formData, "challenge_id") });
  if (error) return { error: error.message };
  refresh();
  return { ok: `Published. ${data} entr${data === 1 ? "y advances" : "ies advance"}; everyone else joins the Development League.` };
}

// ---------------------------------------------------------------- appeals

const REASONS = ["scoring", "conflict", "process", "other"];

export async function fileAppeal(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const reason = str(formData, "reason");
  if (!REASONS.includes(reason)) return { error: "Choose a reason." };
  const details = str(formData, "details");
  if (details.length < 30 || details.length > 2000)
    return { error: "Explain your appeal in 30 to 2,000 characters.", values: { details, reason } };
  const supabase = await createClient();
  const { error } = await supabase.rpc("file_appeal", {
    p_challenge: uuid(formData, "challenge_id"),
    p_reason: reason,
    p_details: details,
  });
  if (error) return { error: error.message, values: { details, reason } };
  refresh();
  return { ok: "Appeal sent. A league admin will review it and reply here." };
}

export async function decideAppeal(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const decision = str(formData, "decision");
  if (decision !== "upheld" && decision !== "dismissed") return { error: "Choose uphold or dismiss." };
  const response = str(formData, "response");
  if (response.length < 20 || response.length > 2000)
    return { error: "Write a reply to the entrant (20 to 2,000 characters).", values: { response } };
  const supabase = await createClient();
  const { error } = await supabase.rpc("decide_appeal", {
    p_appeal: uuid(formData, "appeal_id"),
    p_upheld: decision === "upheld",
    p_response: response,
  });
  if (error) return { error: error.message, values: { response } };
  refresh();
  return { ok: decision === "upheld" ? "Appeal upheld." : "Appeal dismissed." };
}

// ---------------------------------------------------------------- People's Choice

export async function castVote(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const supabase = await createClient();
  const { error } = await supabase.rpc("cast_vote", {
    p_challenge: uuid(formData, "challenge_id"),
    p_submission: uuid(formData, "submission_id"),
  });
  if (error) return { error: error.message };
  refresh();
  return { ok: "Vote saved. You can change it until voting closes." };
}
