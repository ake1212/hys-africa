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

export type SubmissionDraft = {
  title: string;
  body: string;
  links: { url: string; label: string }[];
};

export async function startSubmission(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const slug = str(formData, "slug");
  if (!/^[a-z0-9-]{3,64}$/.test(slug)) throw new Error("Invalid slug");
  const supabase = await createClient();
  const { error } = await supabase.rpc("start_submission", { p_challenge: uuid(formData, "challenge_id") });
  if (error) return { error: error.message };
  redirect(`/challenges/${slug}/submit`);
}

function checkDraft(d: SubmissionDraft): string | null {
  if (d.title.length > 120) return "Keep the title under 120 characters.";
  if (d.body.length > 10000) return "Keep the description under 10,000 characters.";
  if (d.links.length > 10) return "Add up to 10 links.";
  for (const l of d.links) {
    if (!l.url) continue;
    if (!/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(l.url) || l.url.length > 500)
      return `This link doesn't look right: ${l.url.slice(0, 80)}. Links start with https://`;
    if (l.label.length > 80) return "Keep link names under 80 characters.";
  }
  return null;
}

// Called from the editor with plain values (not a form), so typed text is
// never reset by a form action.
export async function saveSubmission(submissionId: string, draft: SubmissionDraft): Promise<FormState> {
  await requireViewer();
  if (!UUID.test(submissionId)) throw new Error("Invalid submission");
  const clean: SubmissionDraft = {
    title: String(draft.title ?? "").trim(),
    body: String(draft.body ?? "").trim(),
    links: (Array.isArray(draft.links) ? draft.links : [])
      .map((l) => ({ url: String(l?.url ?? "").trim(), label: String(l?.label ?? "").trim() }))
      .filter((l) => l.url),
  };
  const problem = checkDraft(clean);
  if (problem) return { error: problem };
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_submission", {
    p_submission: submissionId,
    p_title: clean.title,
    p_body: clean.body,
    p_links: clean.links,
  });
  if (error) return { error: error.message };
  return { ok: "Draft saved." };
}

export async function submitSubmission(submissionId: string, draft: SubmissionDraft): Promise<FormState> {
  const saved = await saveSubmission(submissionId, draft);
  if (saved.error) return saved;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("submit_submission", { p_submission: submissionId });
  if (error) return { error: error.message };
  refresh();
  return {
    ok:
      data === 1
        ? "Submitted! You can still make changes and submit again before the deadline."
        : `Submitted again (version ${data}). Judges will see this latest version.`,
  };
}
