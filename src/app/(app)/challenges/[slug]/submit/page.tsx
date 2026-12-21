import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";
import { startSubmission } from "@/app/actions/submissions";
import { RichText } from "@/components/rich-text";
import { StateAction } from "@/components/state-action";
import { SubmissionView } from "@/components/submission-view";
import { Card } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { fmtLong, timeLeft } from "@/lib/challenges";
import { currentFiles, loadVersion, loadVersions, parseLinks } from "@/lib/submissions";
import { createClient } from "@/lib/supabase/server";
import { requestTime } from "@/lib/time";
import { SubmissionEditor } from "./submission-editor";

export const metadata: Metadata = { title: "Your submission" };

function Status({ tone, children }: { tone: "neutral" | "good" | "warn" | "bad"; children: ReactNode }) {
  const styles = {
    neutral: "bg-paper border-line",
    good: "bg-brand-soft border-brand/20 text-brand-strong",
    warn: "bg-amber-50 border-amber-200 text-amber-900",
    bad: "bg-red-50 border-red-200 text-red-800",
  }[tone];
  return <div className={`space-y-1 rounded-xl border px-4 py-3 text-sm ${styles}`}>{children}</div>;
}

export default async function SubmitPage({ params, searchParams }: PageProps<"/challenges/[slug]/submit">) {
  const { slug } = await params;
  if (!/^[a-z0-9-]{3,64}$/.test(slug)) notFound();
  const sp = await searchParams;
  const vParam = typeof sp.v === "string" && /^\d{1,4}$/.test(sp.v) ? Number(sp.v) : null;

  const viewer = await requireViewer();
  if (viewer.isStaff) redirect(`/challenges/${slug}`);
  const supabase = await createClient();

  const { data: c } = await supabase
    .from("challenges")
    .select("id, slug, title, status, entry_mode, team_min, team_max, submission_deadline, expected_submission, peoples_choice")
    .eq("slug", slug)
    .maybeSingle();
  if (!c) notFound();

  const [{ data: entry }, { data: teams }] = await Promise.all([
    supabase.from("challenge_entries").select("status, team_id").eq("challenge_id", c.id).eq("user_id", viewer.id).maybeSingle(),
    c.entry_mode === "team" ? supabase.rpc("my_teams") : Promise.resolve({ data: [] }),
  ]);
  const registered = entry?.status === "registered";
  const team = (teams ?? []).find((t) => t.challenge_id === c.id) ?? null;

  let subQuery = supabase.from("submissions").select("*").eq("challenge_id", c.id);
  subQuery = team ? subQuery.eq("team_id", team.team_id) : subQuery.eq("user_id", viewer.id);
  const { data: sub } = await subQuery.maybeSingle();

  const now = await requestTime();
  const left = timeLeft(c.submission_deadline, now);
  const open = c.status === "published" && left !== null;
  const canEdit = open && registered && (c.entry_mode === "individual" || !!team);

  const back = (
    <Link href={`/challenges/${c.slug}`} className="text-sm font-semibold text-brand">
      ← {c.title}
    </Link>
  );

  if (!sub) {
    if (!canEdit) redirect(`/challenges/${c.slug}`);
    return (
      <>
        {back}
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Your submission</h1>
        <Card className="space-y-3">
          <p className="text-sm">
            Start a draft now and add to it as you work. It&apos;s saved on the server, so you can continue on any device.
            {team ? " Everyone in your team can edit the same draft." : ""}
          </p>
          <StateAction
            action={startSubmission}
            fields={{ challenge_id: c.id, slug: c.slug }}
            label="Start my submission"
            pendingLabel="Starting…"
          />
        </Card>
      </>
    );
  }

  const [files, versions, roster] = await Promise.all([
    currentFiles(supabase, sub.id),
    loadVersions(supabase, sub.id),
    team ? supabase.rpc("team_roster", { p_team: team.team_id }).then((r) => r.data ?? []) : Promise.resolve([]),
  ]);
  const nameOf = (id: string | null) =>
    id === viewer.id ? "you" : (roster.find((r) => r.user_id === id)?.full_name ?? "a former member");
  const captain = roster.find((r) => r.is_captain);
  const hasChanges = sub.status === "submitted" && sub.submitted_at != null && new Date(sub.updated_at).getTime() > new Date(sub.submitted_at).getTime();
  const teamTooSmall = team != null && c.team_min != null && team.members < c.team_min;

  const shown = vParam ? await loadVersion(supabase, sub.id, vParam) : null;
  const latest = !canEdit && sub.version > 0 ? await loadVersion(supabase, sub.id, sub.version) : null;

  let submitHint: string | null = null;
  if (team && !team.is_captain)
    submitHint = `Only your captain${captain ? `, ${captain.full_name},` : ""} can press Submit. You can edit the draft together.`;
  else if (teamTooSmall)
    submitHint = `Your team needs at least ${c.team_min} members to submit (you have ${team?.members}). Share your team code.`;

  return (
    <>
      {back}
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
          {team ? `${team.name}'s submission` : "Your submission"}
        </h1>
        <p className="text-sm text-muted">
          Deadline: {fmtLong(c.submission_deadline)} (Kenya time){left ? ` · ${left}` : ""}
        </p>
        {c.peoples_choice ? (
          <p className="text-xs text-muted">
            This challenge has a People&apos;s Choice vote: after the deadline, your submitted entry is shown to other
            participants so they can vote.
          </p>
        ) : null}
      </div>

      {sub.version === 0 ? (
        <Status tone={open ? "warn" : "bad"}>
          <p className="font-semibold">{open ? "Not submitted yet" : "Nothing was submitted"}</p>
          {open ? <p>Your draft is saved, but judges only see work after you press Submit.</p> : null}
        </Status>
      ) : hasChanges && open ? (
        <Status tone="warn">
          <p className="font-semibold">Submitted (version {sub.version}), with newer changes</p>
          <p>Judges will see version {sub.version} unless you submit again before the deadline.</p>
        </Status>
      ) : (
        <Status tone="good">
          <p className="font-semibold">✓ Submitted (version {sub.version})</p>
          <p>
            {fmtLong(sub.submitted_at)}.{" "}
            {open ? "You can still change it and submit again before the deadline." : "This is what the judges will see."}
          </p>
        </Status>
      )}

      {shown ? (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <p className="font-semibold">
              Version {shown.version} · submitted {fmtLong(shown.submitted_at)} by {nameOf(shown.submitted_by)}
            </p>
            <Link href={`/challenges/${c.slug}/submit`} className="font-semibold text-brand">
              {canEdit ? "Back to editing" : "Back"}
            </Link>
          </div>
          <SubmissionView title={shown.title} body={shown.body} links={shown.links} files={shown.files} />
        </Card>
      ) : canEdit ? (
        <Card>
          <SubmissionEditor
            submissionId={sub.id}
            challengeId={c.id}
            initial={{ title: sub.title, body: sub.body, links: parseLinks(sub.links) }}
            initialFiles={files}
            canSubmit={(!team || team.is_captain) && !teamTooSmall}
            submitHint={submitHint}
            hasSubmitted={sub.version > 0}
          />
        </Card>
      ) : latest ? (
        <Card>
          <SubmissionView title={latest.title} body={latest.body} links={latest.links} files={latest.files} />
        </Card>
      ) : (
        <Card className="text-sm text-muted">
          {registered ? "Submissions are closed for this challenge." : "You're no longer entered in this challenge."}
        </Card>
      )}

      {c.expected_submission ? (
        <Card className="space-y-2">
          <h2 className="font-display text-base font-bold">What to submit</h2>
          <RichText text={c.expected_submission} className="text-sm leading-relaxed" />
        </Card>
      ) : null}

      {versions.length > 0 && (
        <Card className="space-y-3">
          <h2 className="font-display text-base font-bold">Submitted versions</h2>
          <p className="text-xs text-muted">Every submission is kept. Judges see the latest one.</p>
          <ul className="divide-y divide-line text-sm">
            {versions.map((v) => (
              <li key={v.version} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  <span className="font-semibold">Version {v.version}</span>
                  {v.version === sub.version ? <span className="text-brand"> · latest</span> : null}
                  <span className="text-muted"> · {fmtLong(v.submitted_at)} by {nameOf(v.submitted_by)}</span>
                </span>
                <Link href={`/challenges/${c.slug}/submit?v=${v.version}`} className="font-semibold text-brand">
                  View
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
