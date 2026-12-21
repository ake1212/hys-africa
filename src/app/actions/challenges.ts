"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, requireViewer } from "@/lib/auth";
import { buildableStages, DEFAULT_TIE_BREAK, fromLocalInput, isTrackSlug, type Stage } from "@/lib/challenges";
import type { FormState } from "@/lib/form";
import type { TablesUpdate } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { isValidDate, str } from "@/lib/validation";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function uuid(formData: FormData, key: string) {
  const v = str(formData, key);
  if (!UUID.test(v)) throw new Error(`Invalid ${key}`);
  return v;
}

// Database messages are written for people; strip Postgres' own wording.
function friendly(message: string, published = false) {
  if (message.startsWith("Not ready to publish: ")) {
    const list = message.slice("Not ready to publish: ".length);
    return published
      ? `This challenge is live, so it must stay complete. Fix: ${list}.`
      : `Not ready to publish yet. Fix: ${list}.`;
  }
  if (message.includes("violates check constraint")) return "One of the values is too long or out of range.";
  if (message.includes("row-level security") || message === "Not allowed") return "You can't change this challenge.";
  return message;
}

// ---- Create ------------------------------------------------------------------

export async function createChallenge(_prev: FormState, formData: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  if (!viewer.isAdmin && viewer.organises.length === 0) return { error: "You can't create challenges." };

  const values = {
    title: str(formData, "title"),
    track_slug: str(formData, "track_slug"),
    stage: str(formData, "stage"),
    organisation_id: str(formData, "organisation_id"),
  };
  if (!viewer.isAdmin) values.stage = "qualifier";

  const fieldErrors: Record<string, string> = {};
  if (values.title.length < 4 || values.title.length > 120) fieldErrors.title = "Use 4 to 120 characters.";
  if (!isTrackSlug(values.track_slug)) fieldErrors.track_slug = "Choose a track.";
  if (!buildableStages.includes(values.stage as Stage)) fieldErrors.stage = "Choose a stage.";
  if (values.organisation_id && !UUID.test(values.organisation_id)) fieldErrors.organisation_id = "Choose an organisation.";
  if (values.stage === "qualifier" && !values.organisation_id) fieldErrors.organisation_id = "A qualifier belongs to an organisation.";
  if (!viewer.isAdmin && !viewer.organises.some((o) => o.id === values.organisation_id))
    fieldErrors.organisation_id = "Choose one of your organisations.";
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };

  const stage = values.stage as Stage;
  const orgName = viewer.organises.find((o) => o.id === values.organisation_id)?.name;
  const supabase = await createClient();
  const { data: season } = await supabase
    .from("seasons")
    .select("id")
    .eq("is_active", true)
    .order("starts_on", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data, error } = await supabase
    .from("challenges")
    .insert({
      title: values.title,
      track_slug: values.track_slug,
      stage,
      entry_mode: stage === "regional" || stage === "national" ? "team" : "individual",
      organisation_id: values.organisation_id || null,
      season_id: season?.id ?? null,
      tie_break: DEFAULT_TIE_BREAK,
      eligibility:
        stage === "qualifier"
          ? `Open to members of ${orgName ?? "the organisation"} aged 18–35.`
          : "Open to registered participants in Kenya aged 18–35.",
    })
    .select("id")
    .single();
  if (error) return { error: friendly(error.message), values };
  redirect(`/studio/${data.id}`);
}

// ---- Edit --------------------------------------------------------------------

const TEXT_LIMITS = {
  title: 120,
  summary: 300,
  problem: 6000,
  community: 3000,
  background: 6000,
  limitations: 3000,
  materials: 3000,
  expected_submission: 3000,
  time_limit: 500,
  safety: 3000,
  resources: 3000,
  opportunities: 3000,
  eligibility: 2000,
  tie_break: 1000,
  rewards: 2000,
} as const;

const DATE_FIELDS = ["registration_opens_at", "registration_closes_at", "submission_deadline", "results_at"] as const;

function optionalInt(raw: string, min: number, max: number): number | null | undefined {
  if (raw === "") return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= min && n <= max ? n : undefined;
}

// Saves only the fields present in the form, so locked (disabled) fields are
// left untouched.
export async function saveChallenge(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const id = uuid(formData, "id");
  const patch: TablesUpdate<"challenges"> = {};
  const fieldErrors: Record<string, string> = {};

  for (const [key, max] of Object.entries(TEXT_LIMITS)) {
    if (!formData.has(key)) continue;
    const v = str(formData, key);
    if (v.length > max) fieldErrors[key] = `Keep this under ${max} characters.`;
    else (patch as Record<string, string>)[key] = v;
  }
  if (formData.has("title") && (patch.title ?? "").length < 4) fieldErrors.title = "Use 4 to 120 characters.";

  if (formData.has("track_slug")) {
    const v = str(formData, "track_slug");
    if (isTrackSlug(v)) patch.track_slug = v;
    else fieldErrors.track_slug = "Choose a track.";
  }
  if (formData.has("stage")) {
    const v = str(formData, "stage") as Stage;
    if (buildableStages.includes(v)) patch.stage = v;
    else fieldErrors.stage = "Choose a stage.";
  }
  if (formData.has("entry_mode")) {
    const v = str(formData, "entry_mode");
    if (v === "individual" || v === "team") patch.entry_mode = v;
    else fieldErrors.entry_mode = "Choose individual or team.";
  }
  if (formData.has("season_id")) {
    const v = str(formData, "season_id");
    if (v === "" || UUID.test(v)) patch.season_id = v || null;
    else fieldErrors.season_id = "Choose a season.";
  }
  if (formData.has("organisation_id")) {
    const v = str(formData, "organisation_id");
    if (v === "" || UUID.test(v)) patch.organisation_id = v || null;
    else fieldErrors.organisation_id = "Choose an organisation.";
  }

  const ints: [keyof TablesUpdate<"challenges">, number, number, string][] = [
    ["min_age", 18, 35, "Use an age from 18 to 35."],
    ["max_age", 18, 35, "Use an age from 18 to 35."],
    ["max_entries", 1, 100000, "Use a whole number, or leave it blank for no limit."],
    ["advance_quota", 1, 10000, "Use a whole number of 1 or more."],
    ["team_min", 2, 5, "Use 2 to 5."],
    ["team_max", 2, 5, "Use 2 to 5."],
  ];
  for (const [key, min, max, msg] of ints) {
    if (!formData.has(key)) continue;
    const v = optionalInt(str(formData, key), min, max);
    if (v === undefined || ((key === "min_age" || key === "max_age") && v === null)) fieldErrors[key] = msg;
    else (patch as Record<string, number | null>)[key] = v;
  }
  // Checkboxes send nothing when unticked, so the form marks when they are present.
  if (formData.has("rules_present")) {
    patch.requires_advancement = formData.has("requires_advancement");
    patch.peoples_choice = formData.has("peoples_choice");
    const days = optionalInt(str(formData, "appeal_days"), 0, 30);
    if (days == null) fieldErrors.appeal_days = "Use 0 to 30 days.";
    else patch.appeal_days = days;
  }
  if (patch.min_age != null && patch.max_age != null && patch.max_age < patch.min_age)
    fieldErrors.max_age = "Must be the same as or above the minimum age.";
  if (patch.team_min != null && patch.team_max != null && patch.team_max < patch.team_min)
    fieldErrors.team_max = "Must be the same as or above the smallest team size.";

  for (const key of DATE_FIELDS) {
    if (!formData.has(key)) continue;
    const v = fromLocalInput(str(formData, key));
    if (v === undefined) fieldErrors[key] = "Enter a date and time.";
    else patch[key] = v;
  }

  if (Object.keys(fieldErrors).length) return { error: "Check the highlighted fields.", fieldErrors };

  const supabase = await createClient();
  const { data, error } = await supabase.from("challenges").update(patch).eq("id", id).select("status");
  if (error) return { error: friendly(error.message, true) };
  if (!data?.length) return { error: "You can't change this challenge." };
  refresh();
  return { ok: "Saved." };
}

export async function saveCriteria(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const id = uuid(formData, "id");
  let items: { name: string; description: string; max_points: number }[];
  try {
    const raw = JSON.parse(str(formData, "criteria")) as unknown;
    if (!Array.isArray(raw)) throw new Error();
    items = raw.map((r) => ({
      name: String(r?.name ?? "").trim(),
      description: String(r?.description ?? "").trim(),
      max_points: Number(r?.max_points),
    }));
  } catch {
    return { error: "Something went wrong reading the criteria. Reload and try again." };
  }
  if (items.length < 1 || items.length > 12) return { error: "Use between 1 and 12 criteria." };
  for (const [i, c] of items.entries()) {
    if (c.name.length < 2 || c.name.length > 80) return { error: `Criterion ${i + 1}: give it a name (2 to 80 characters).` };
    if (c.description.length > 400) return { error: `Criterion ${i + 1}: keep the description under 400 characters.` };
    if (!Number.isInteger(c.max_points) || c.max_points < 1 || c.max_points > 100)
      return { error: `Criterion ${i + 1}: points must be a whole number from 1 to 100.` };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_challenge_criteria", { p_challenge: id, p_items: items });
  if (error) return { error: friendly(error.message) };
  refresh();
  const total = items.reduce((s, c) => s + c.max_points, 0);
  return total === 100 ? { ok: "Criteria saved." } : { ok: `Saved. They add up to ${total}; it must be 100 to publish.` };
}

// ---- Status --------------------------------------------------------------------

export async function publishChallenge(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const supabase = await createClient();
  const { error } = await supabase.rpc("publish_challenge", { p_challenge: uuid(formData, "id") });
  if (error) return { error: friendly(error.message) };
  refresh();
  return { ok: "Published. Participants can see it now." };
}

export async function unpublishChallenge(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const supabase = await createClient();
  const { error } = await supabase.rpc("unpublish_challenge", { p_challenge: uuid(formData, "id") });
  if (error) return { error: friendly(error.message) };
  refresh();
  return { ok: "Back to draft. Participants can no longer see it." };
}

export async function cancelChallenge(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const reason = str(formData, "reason");
  if (reason.length < 5 || reason.length > 500)
    return { fieldErrors: { reason: "Give a short reason (5 to 500 characters)." }, values: { reason } };
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_challenge", { p_challenge: uuid(formData, "id"), p_reason: reason });
  if (error) return { error: friendly(error.message), values: { reason } };
  refresh();
  return { ok: "Cancelled." };
}

export async function deleteChallenge(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("challenges")
    .delete()
    .eq("id", uuid(formData, "id"))
    .eq("status", "draft")
    .select("id");
  if (error) return { error: friendly(error.message) };
  if (!data?.length) return { error: "Only drafts can be deleted." };
  redirect("/studio");
}

export async function copyChallenge(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const org = str(formData, "organisation_id");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("copy_challenge", {
    p_challenge: uuid(formData, "id"),
    ...(org ? { p_org: uuid(formData, "organisation_id") } : {}),
  });
  if (error || !data) return { error: friendly(error?.message ?? "We couldn't copy it.") };
  redirect(`/studio/${data}`);
}

// ---- Participants --------------------------------------------------------------

export async function registerForChallenge(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const supabase = await createClient();
  const { error } = await supabase.rpc("register_for_challenge", { p_challenge: uuid(formData, "id") });
  if (error) return { error: friendly(error.message) };
  refresh();
  return { ok: "You're registered. Good luck!" };
}

export async function withdrawFromChallenge(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireViewer();
  const supabase = await createClient();
  const { error } = await supabase.rpc("withdraw_from_challenge", { p_challenge: uuid(formData, "id") });
  if (error) return { error: friendly(error.message) };
  refresh();
  return { ok: "You've withdrawn. You can register again while registration is open." };
}

// ---- Seasons (admins) -------------------------------------------------------------

function seasonValues(formData: FormData) {
  const values = {
    name: str(formData, "name"),
    starts_on: str(formData, "starts_on"),
    ends_on: str(formData, "ends_on"),
  };
  const fieldErrors: Record<string, string> = {};
  if (values.name.length < 2 || values.name.length > 80) fieldErrors.name = "Use 2 to 80 characters.";
  if (!isValidDate(values.starts_on)) fieldErrors.starts_on = "Choose a start date.";
  if (!isValidDate(values.ends_on)) fieldErrors.ends_on = "Choose an end date.";
  else if (values.ends_on < values.starts_on) fieldErrors.ends_on = "Must be on or after the start date.";
  return { values, fieldErrors };
}

export async function createSeason(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const { values, fieldErrors } = seasonValues(formData);
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };
  const supabase = await createClient();
  const { error } = await supabase.from("seasons").insert(values);
  if (error)
    return { error: error.code === "23505" ? "A season with that name already exists." : friendly(error.message), values };
  refresh();
  return { ok: `${values.name} added.` };
}

export async function updateSeason(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const { values, fieldErrors } = seasonValues(formData);
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };
  const supabase = await createClient();
  const { error } = await supabase
    .from("seasons")
    .update({ ...values, is_active: str(formData, "is_active") === "on" })
    .eq("id", uuid(formData, "id"));
  if (error)
    return { error: error.code === "23505" ? "A season with that name already exists." : friendly(error.message), values };
  refresh();
  return { ok: "Saved." };
}
