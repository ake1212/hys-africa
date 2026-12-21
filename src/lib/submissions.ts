import "server-only";
import type { Json } from "@/lib/supabase/database.types";
import type { createClient } from "@/lib/supabase/server";

export type SubmissionLink = { url: string; label: string };

export type SubmissionFile = {
  id: string;
  kind: "photo" | "pdf";
  name: string;
  path: string;
  size_bytes: number;
  url: string | null;
};

export type SubmissionVersion = {
  version: number;
  title: string;
  body: string;
  links: SubmissionLink[];
  files: SubmissionFile[];
  submitted_at: string;
  submitted_by: string | null;
};

type Client = Awaited<ReturnType<typeof createClient>>;

export const SIGNED_URL_SECONDS = 60 * 60;

export function parseLinks(value: Json): SubmissionLink[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((v) => {
    if (!v || typeof v !== "object" || Array.isArray(v)) return [];
    const url = typeof v.url === "string" ? v.url : "";
    const label = typeof v.label === "string" ? v.label : "";
    return /^https?:\/\//i.test(url) ? [{ url, label }] : [];
  });
}

// Adds short-lived links to files in the private bucket. Storage rules decide
// who may read them; a file the viewer can't read gets url: null.
export async function signFiles(
  supabase: Client,
  rows: Omit<SubmissionFile, "url">[],
): Promise<SubmissionFile[]> {
  if (!rows.length) return [];
  const { data } = await supabase.storage
    .from("submissions")
    .createSignedUrls(rows.map((r) => r.path), SIGNED_URL_SECONDS);
  const byPath = new Map((data ?? []).map((d) => [d.path, d.error ? null : d.signedUrl]));
  return rows.map((r) => ({ ...r, url: byPath.get(r.path) ?? null }));
}

const fileColumns = "id, kind, name, path, size_bytes";

export async function currentFiles(supabase: Client, submissionId: string) {
  const { data } = await supabase
    .from("submission_files")
    .select(fileColumns)
    .eq("submission_id", submissionId)
    .is("removed_at", null)
    .order("created_at");
  return signFiles(supabase, data ?? []);
}

export async function loadVersions(supabase: Client, submissionId: string) {
  const { data } = await supabase
    .from("submission_versions")
    .select("version, submitted_at, submitted_by")
    .eq("submission_id", submissionId)
    .order("version", { ascending: false });
  return data ?? [];
}

export async function loadVersion(
  supabase: Client,
  submissionId: string,
  version: number,
): Promise<SubmissionVersion | null> {
  const { data: v } = await supabase
    .from("submission_versions")
    .select("version, title, body, links, file_ids, submitted_at, submitted_by")
    .eq("submission_id", submissionId)
    .eq("version", version)
    .maybeSingle();
  if (!v) return null;
  const { data: rows } = v.file_ids.length
    ? await supabase.from("submission_files").select(fileColumns).in("id", v.file_ids)
    : { data: [] };
  const order = new Map(v.file_ids.map((id, i) => [id, i]));
  const sorted = (rows ?? []).sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  return {
    version: v.version,
    title: v.title,
    body: v.body,
    links: parseLinks(v.links),
    files: await signFiles(supabase, sorted),
    submitted_at: v.submitted_at,
    submitted_by: v.submitted_by,
  };
}
