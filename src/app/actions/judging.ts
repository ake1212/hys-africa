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

// ---------------------------------------------------------------- panel

export async function addChallengeJudge(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const judge = str(formData, "judge_id");
  if (!UUID.test(judge)) return { error: "Choose a judge." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("add_challenge_judge", {
    p_challenge: uuid(formData, "challenge_id"),
    p_judge: judge,
  });
  if (error) return { error: error.message };
  refresh();
  return { ok: "Judge added to the panel." };
}

export async function removeChallengeJudge(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_challenge_judge", {
    p_challenge: uuid(formData, "challenge_id"),
    p_judge: uuid(formData, "judge_id"),
  });
  if (error) return { error: error.message };
  refresh();
  return {};
}

export async function assignJudges(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const per = Number(str(formData, "per_entry"));
  if (!Number.isInteger(per) || per < 1 || per > 5) return { error: "Choose 1 to 5 judges per entry." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("assign_judges", {
    p_challenge: uuid(formData, "challenge_id"),
    p_per_entry: per,
  });
  if (error) return { error: error.message };
  refresh();
  if (!data) return { ok: "Every entry already has enough judges, or there are no judges left to give." };
  return { ok: `${data} assignment${data === 1 ? "" : "s"} added. Judges see them in their Judging page.` };
}

export async function removeAssignment(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_assignment", { p_assignment: uuid(formData, "assignment_id") });
  if (error) return { error: error.message };
  refresh();
  return {};
}

export async function releaseResults(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("release_results", { p_challenge: uuid(formData, "challenge_id") });
  if (error) return { error: error.message };
  refresh();
  return { ok: `Results released for ${data} entr${data === 1 ? "y" : "ies"}.` };
}

// ---------------------------------------------------------------- judges

export async function declareNoConflict(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const supabase = await createClient();
  const { error } = await supabase.rpc("declare_conflict", {
    p_assignment: uuid(formData, "assignment_id"),
    p_conflict: false,
    p_reason: "",
  });
  if (error) return { error: error.message };
  refresh();
  return {};
}

export async function declareConflict(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const reason = str(formData, "reason");
  if (reason.length < 5 || reason.length > 500) return { error: "Say briefly why (5 to 500 characters)." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("declare_conflict", {
    p_assignment: uuid(formData, "assignment_id"),
    p_conflict: true,
    p_reason: reason,
  });
  if (error) return { error: error.message };
  refresh();
  return { ok: "Thanks. The organisers will give this entry to another judge." };
}

export type ScoreDraft = {
  scores: { criterion_id: number; points: string }[];
  feedback: string;
  flag: string;
  flagNote: string;
};

const FLAGS = ["", "plagiarism", "misrepresentation", "safety", "other"];

// Called from the scoring form with plain values, so typed text is never reset.
export async function saveScores(assignmentId: string, draft: ScoreDraft, finish: boolean): Promise<FormState> {
  await requireViewer();
  if (!UUID.test(assignmentId)) throw new Error("Invalid assignment");
  const scores = (Array.isArray(draft.scores) ? draft.scores : []).slice(0, 20).map((s) => ({
    criterion_id: Number(s?.criterion_id),
    points: String(s?.points ?? "").trim(),
  }));
  if (scores.some((s) => !Number.isInteger(s.criterion_id))) throw new Error("Invalid criterion");
  if (scores.some((s) => s.points && !/^\d{1,3}$/.test(s.points))) return { error: "Use whole numbers for points." };
  const flag = String(draft.flag ?? "");
  if (!FLAGS.includes(flag)) return { error: "Choose a valid concern." };
  const feedback = String(draft.feedback ?? "").trim();
  if (feedback.length > 4000) return { error: "Keep feedback under 4,000 characters." };
  const flagNote = flag ? String(draft.flagNote ?? "").trim() : "";

  const supabase = await createClient();
  const { error } = await supabase.rpc("save_scores", {
    p_assignment: assignmentId,
    p_scores: scores,
    p_feedback: feedback,
    p_flag: flag,
    p_flag_note: flagNote,
    p_submit: finish,
  });
  if (error) return { error: error.message };
  if (finish) {
    refresh();
    return { ok: "Scoring finished. You can still change it until results are released." };
  }
  return { ok: "Draft saved." };
}
