import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SubmissionView } from "@/components/submission-view";
import { Card } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { fmtLong } from "@/lib/challenges";
import { loadVersion } from "@/lib/submissions";
import { createClient } from "@/lib/supabase/server";
import { ConflictForm, ScoreForm } from "./judge-forms";

export const metadata: Metadata = { title: "Score an entry" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AssignmentPage({ params }: PageProps<"/judging/[assignmentId]">) {
  const { assignmentId } = await params;
  if (!UUID.test(assignmentId)) notFound();
  const viewer = await requireViewer();
  if (!viewer.isJudge) redirect("/home");
  const supabase = await createClient();

  const [{ data: a }, { data: ctxRows }] = await Promise.all([
    supabase
      .from("judge_assignments")
      .select("id, judge_id, status, no_conflict_at, conflict_reason, feedback, flag, flag_note, scored_at")
      .eq("id", assignmentId)
      .maybeSingle(),
    supabase.rpc("assignment_context", { p_assignment: assignmentId }),
  ]);
  const ctx = ctxRows?.[0];
  if (!a || a.judge_id !== viewer.id || !ctx) notFound();

  const [{ data: criteria }, { data: scores }, shown] = await Promise.all([
    supabase
      .from("challenge_criteria")
      .select("id, name, description, max_points")
      .eq("challenge_id", ctx.challenge_id)
      .order("position"),
    supabase.from("judge_scores").select("criterion_id, points").eq("assignment_id", assignmentId),
    a.no_conflict_at ? loadVersion(supabase, ctx.submission_id, ctx.version) : Promise.resolve(null),
  ]);
  const locked = ctx.results_released;

  return (
    <>
      <Link href="/judging" className="text-sm font-semibold text-brand">← Judging</Link>
      <div className="space-y-1">
        <p className="text-sm text-muted">{ctx.challenge_title}</p>
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
          {ctx.is_team ? `Team ${ctx.entrant_name}` : ctx.entrant_name}
        </h1>
      </div>

      <Card className="space-y-3">
        <h2 className="font-display text-lg font-bold">1. Conflict of interest</h2>
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted">{ctx.is_team ? "Team members" : "Participant"}</dt>
            <dd className="font-medium">{ctx.members || "No current members"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Organisation</dt>
            <dd className="font-medium">{ctx.organisations || "None"}</dd>
          </div>
        </dl>
        {a.status === "conflict" ? (
          <p className="rounded-xl bg-surface px-4 py-3 text-sm ring-1 ring-line">
            You declared a conflict: <span className="italic">{a.conflict_reason}</span>. The organisers will give this
            entry to another judge.
          </p>
        ) : a.no_conflict_at ? (
          <p className="text-sm text-brand-strong">✓ You confirmed you have no conflict with this entry.</p>
        ) : locked ? (
          <p className="text-sm text-muted">Results are released, so judging is closed.</p>
        ) : (
          <ConflictForm assignmentId={a.id} />
        )}
      </Card>

      {shown && a.status !== "conflict" && (
        <>
          <Card className="space-y-4">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold">2. The entry</h2>
              <p className="text-xs text-muted">
                Version {shown.version}, submitted {fmtLong(shown.submitted_at)}. You score this version even if the
                entrant changed it later.
              </p>
            </div>
            <SubmissionView title={shown.title} body={shown.body} links={shown.links} files={shown.files} />
          </Card>

          <Card className="space-y-4">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold">3. Your scores</h2>
              {locked ? (
                <p className="text-sm text-muted">Results are released, so these scores are locked.</p>
              ) : a.status === "scored" ? (
                <p className="text-sm text-brand-strong">
                  ✓ Finished {fmtLong(a.scored_at)}. You can still change it until results are released.
                </p>
              ) : (
                <p className="text-sm text-muted">Save a draft at any time. Finish when every criterion has a score.</p>
              )}
            </div>
            <ScoreForm
              assignmentId={a.id}
              criteria={criteria ?? []}
              initial={{
                scores: (criteria ?? []).map((k) => ({
                  criterion_id: k.id,
                  points: String(scores?.find((s) => s.criterion_id === k.id)?.points ?? ""),
                })),
                feedback: a.feedback,
                flag: a.flag ?? "",
                flagNote: a.flag_note,
              }}
              finished={a.status === "scored"}
              locked={locked}
            />
          </Card>
        </>
      )}
      {!shown && a.no_conflict_at && a.status !== "conflict" && (
        <Card>
          <p className="text-sm text-muted">This entry couldn&apos;t be loaded. Refresh the page, or ask the organisers.</p>
        </Card>
      )}
    </>
  );
}
