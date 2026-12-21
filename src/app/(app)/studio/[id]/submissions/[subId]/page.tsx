import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SubmissionView } from "@/components/submission-view";
import { Card } from "@/components/ui";
import { requireStudio } from "@/lib/auth";
import { fmtLong } from "@/lib/challenges";
import { loadVersion, loadVersions } from "@/lib/submissions";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Submission" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function StudioSubmissionPage({
  params,
  searchParams,
}: PageProps<"/studio/[id]/submissions/[subId]">) {
  const { id, subId } = await params;
  if (!UUID.test(id) || !UUID.test(subId)) notFound();
  const sp = await searchParams;
  await requireStudio();
  const supabase = await createClient();

  const [{ data: c }, { data: list }] = await Promise.all([
    supabase.from("challenges").select("id, title").eq("id", id).maybeSingle(),
    supabase.rpc("challenge_submissions", { p_challenge: id }),
  ]);
  const entry = (list ?? []).find((s) => s.submission_id === subId);
  if (!c || !entry) notFound();

  const wanted = typeof sp.v === "string" && /^\d{1,4}$/.test(sp.v) ? Number(sp.v) : entry.version;
  const [shown, versions, roster] = await Promise.all([
    loadVersion(supabase, subId, wanted),
    loadVersions(supabase, subId),
    entry.team_id
      ? supabase.rpc("team_roster", { p_team: entry.team_id }).then((r) => r.data ?? [])
      : Promise.resolve([]),
  ]);
  if (!shown) notFound();
  const nameOf = (uid: string | null) =>
    entry.team_id ? (roster.find((r) => r.user_id === uid)?.full_name ?? "a former member") : entry.entrant_name;

  return (
    <>
      <Link href={`/studio/${id}`} className="text-sm font-semibold text-brand">← {c.title}</Link>
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{entry.entrant_name}</h1>
        <p className="text-sm text-muted">
          {entry.team_id ? `Team of ${roster.length}: ${roster.map((r) => r.full_name).join(", ") || "no current members"}` : "Individual entry"}
          {!entry.active ? " · withdrawn" : ""}
        </p>
      </div>

      <Card className="space-y-4">
        <p className="text-sm font-semibold">
          Version {shown.version}
          {shown.version === entry.version ? " (latest)" : ""} · submitted {fmtLong(shown.submitted_at)} by{" "}
          {nameOf(shown.submitted_by)}
        </p>
        <SubmissionView title={shown.title} body={shown.body} links={shown.links} files={shown.files} />
      </Card>

      {versions.length > 1 && (
        <Card className="space-y-2">
          <h2 className="font-display text-base font-bold">All versions</h2>
          <ul className="divide-y divide-line text-sm">
            {versions.map((v) => (
              <li key={v.version} className="flex items-center justify-between gap-2 py-2">
                <span>
                  Version {v.version} <span className="text-muted">· {fmtLong(v.submitted_at)}</span>
                </span>
                {v.version === shown.version ? (
                  <span className="text-xs text-muted">Showing</span>
                ) : (
                  <Link href={`/studio/${id}/submissions/${subId}?v=${v.version}`} className="font-semibold text-brand">
                    View
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
