import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { releaseResults, removeAssignment, removeChallengeJudge } from "@/app/actions/judging";
import { StateAction } from "@/components/state-action";
import { Card } from "@/components/ui";
import { requireStudio } from "@/lib/auth";
import { fmtLong, fmtShort } from "@/lib/challenges";
import { createClient } from "@/lib/supabase/server";
import { requestTime } from "@/lib/time";
import { AddJudgeForm, AssignForm } from "./judging-forms";

export const metadata: Metadata = { title: "Judging" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const flagLabels: Record<string, string> = {
  plagiarism: "Possible copying",
  misrepresentation: "Claims don't match evidence",
  safety: "Safety or wellbeing",
  other: "Other concern",
};

const pts = (n: number | null | undefined) => (n == null ? "–" : Number(n).toFixed(Number.isInteger(Number(n)) ? 0 : 2));

export default async function StudioJudgingPage({ params }: PageProps<"/studio/[id]/judging">) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const viewer = await requireStudio();
  const supabase = await createClient();

  const { data: c } = await supabase
    .from("challenges")
    .select("id, title, slug, status, organisation_id, submission_deadline, results_at, results_released_at")
    .eq("id", id)
    .maybeSingle();
  if (!c || c.status === "draft") notFound();
  if (!viewer.isAdmin && !viewer.organises.some((o) => o.id === c.organisation_id)) notFound();

  const released = !!c.results_released_at;
  const [judgesRes, panelRes, overviewRes, rankingRes, subsRes, resultsRes] = await Promise.all([
    supabase.rpc("list_judges"),
    supabase.from("challenge_judges").select("judge_id, added_at").eq("challenge_id", id).order("added_at"),
    supabase.rpc("judging_overview", { p_challenge: id }),
    released ? Promise.resolve({ data: [] }) : supabase.rpc("challenge_ranking", { p_challenge: id }),
    supabase.rpc("challenge_submissions", { p_challenge: id }),
    released
      ? supabase.from("challenge_results").select("submission_id, place, total, judges, entrant_name, is_team").eq("challenge_id", id).order("place")
      : Promise.resolve({ data: [] }),
  ]);
  const judges = judgesRes.data ?? [];
  const overview = overviewRes.data ?? [];
  const ranking = rankingRes.data ?? [];
  const results = resultsRes.data ?? [];
  const entries = (subsRes.data ?? []).filter((s) => s.active);
  const nameOf = (uid: string) =>
    judges.find((j) => j.user_id === uid)?.full_name ?? overview.find((o) => o.judge_id === uid)?.judge_name ?? "Former judge";
  const panel = (panelRes.data ?? []).map((p) => ({
    id: p.judge_id,
    name: nameOf(p.judge_id),
    load: overview.filter((o) => o.judge_id === p.judge_id && o.status !== "conflict").length,
    done: overview.filter((o) => o.judge_id === p.judge_id && o.status === "scored").length,
  }));
  const available = judges.filter((j) => !panel.some((p) => p.id === j.user_id));

  const now = await requestTime();
  const judgingOpen = !released && c.status === "published" && !!c.submission_deadline && now >= new Date(c.submission_deadline).getTime();
  const pending = overview.filter((o) => o.status === "assigned").length;
  const conflicts = overview.filter((o) => o.status === "conflict");
  const flags = overview.filter((o) => o.flag);
  const scored = new Set(overview.filter((o) => o.status === "scored").map((o) => o.submission_id));
  const unscored = entries.filter((e) => !scored.has(e.submission_id)).length;

  // Group assignments by entry for the progress table.
  const byEntry = entries.map((e) => ({
    id: e.submission_id,
    name: e.entrant_name,
    rows: overview.filter((o) => o.submission_id === e.submission_id),
  }));

  return (
    <>
      <div className="space-y-1">
        <Link href={`/studio/${id}`} className="text-sm font-semibold text-brand">← {c.title}</Link>
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Judging</h1>
        <p className="text-sm text-muted">
          {released
            ? `Results released ${fmtLong(c.results_released_at)}.`
            : judgingOpen
              ? `${entries.length} entr${entries.length === 1 ? "y" : "ies"} to judge${c.results_at ? ` · results planned ${fmtShort(c.results_at)}` : ""}.`
              : `Judging opens after the submission deadline, ${fmtLong(c.submission_deadline)}. Build the panel now.`}
        </p>
      </div>

      {/* Panel */}
      <Card className="space-y-4">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-bold">Judging panel</h2>
          <p className="text-sm text-muted">
            People with the judge role. An admin gives the role in Admin → People &amp; roles. Removing a judge also removes their
            unfinished assignments; finished scores stay.
          </p>
        </div>
        {panel.length ? (
          <ul className="divide-y divide-line text-sm">
            {panel.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2">
                <span>
                  <span className="font-medium">{p.name}</span>
                  <span className="block text-xs text-muted">
                    {p.load ? `${p.done} of ${p.load} scored` : "No entries yet"}
                  </span>
                </span>
                {!released && (
                  <StateAction
                    action={removeChallengeJudge}
                    fields={{ challenge_id: id, judge_id: p.id }}
                    label="Remove"
                    variant="danger"
                    className="[&_button]:min-h-9 [&_button]:px-3 [&_button]:text-xs"
                    confirmText={`Remove ${p.name} from the panel?`}
                  />
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">No judges yet.</p>
        )}
        {!released && <AddJudgeForm challengeId={id} judges={available} />}
      </Card>

      {judgingOpen && (
        <Card className="space-y-3">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold">Give entries to judges</h2>
            <p className="text-sm text-muted">
              Each entry gets this many judges, spreading the work evenly. Run it again after a conflict or a new
              judge joins; existing assignments are kept. Two or three judges per entry is fairest.
            </p>
          </div>
          <AssignForm challengeId={id} disabled={!panel.length} />
        </Card>
      )}

      {(conflicts.length > 0 || flags.length > 0) && (
        <Card className="space-y-3">
          <h2 className="font-display text-lg font-bold">Needs your attention</h2>
          <ul className="space-y-3 text-sm">
            {conflicts.map((o) => (
              <li key={o.assignment_id} className="rounded-xl bg-surface p-3 ring-1 ring-line">
                <span className="font-semibold">{o.judge_name}</span> declared a conflict with{" "}
                <span className="font-semibold">{o.entrant_name}</span>: <span className="italic">{o.conflict_reason}</span>
                {judgingOpen ? <span className="block text-xs text-muted">Give entries to judges again to fill the gap.</span> : null}
              </li>
            ))}
            {flags.map((o) => (
              <li key={o.assignment_id} className="rounded-xl bg-amber-50 p-3 text-amber-950">
                <span className="font-semibold">{flagLabels[o.flag ?? ""] ?? "Concern"}</span> on{" "}
                <Link href={`/studio/${id}/submissions/${o.submission_id}`} className="font-semibold underline">
                  {o.entrant_name}
                </Link>{" "}
                from {o.judge_name}: {o.flag_note}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {overview.length > 0 && (
        <Card className="space-y-3">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold">Progress</h2>
            <p className="text-sm text-muted">
              {pending ? `${pending} score${pending === 1 ? "" : "s"} still to finish.` : "Every assigned score is finished."}
              {unscored && !released ? ` ${unscored} entr${unscored === 1 ? "y has" : "ies have"} no finished score yet.` : ""}
            </p>
          </div>
          <ul className="divide-y divide-line text-sm">
            {byEntry.map((e) => (
              <li key={e.id} className="space-y-1 py-2">
                <Link href={`/studio/${id}/submissions/${e.id}`} className="font-medium hover:text-brand">{e.name}</Link>
                {e.rows.length ? (
                  <ul className="space-y-1">
                    {e.rows.map((o) => (
                      <li key={o.assignment_id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-muted">
                          {o.judge_name} ·{" "}
                          {o.status === "scored" ? (
                            <span className="font-semibold text-brand-strong">✓ {o.total}</span>
                          ) : o.status === "conflict" ? (
                            "conflict"
                          ) : o.no_conflict ? (
                            o.total != null ? `draft, ${o.total} so far` : "not started"
                          ) : (
                            "not opened"
                          )}
                        </span>
                        {judgingOpen && o.status !== "scored" && (
                          <StateAction
                            action={removeAssignment}
                            fields={{ assignment_id: o.assignment_id }}
                            label="Remove"
                            variant="secondary"
                            className="[&_button]:min-h-8 [&_button]:px-3 [&_button]:text-xs"
                            confirmText={`Take this entry away from ${o.judge_name}?`}
                          />
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-red-700">No judge yet</p>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {!released && ranking.length > 0 && (
        <Card className="space-y-3">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold">Ranking preview</h2>
            <p className="text-sm text-muted">
              Only you can see this. The score is the average of the judges&apos; finished scores, criterion by
              criterion. A big spread means the judges disagreed, so it may be worth a second look.
            </p>
          </div>
          <ol className="divide-y divide-line text-sm">
            {ranking.map((r) => (
              <li key={r.submission_id} className="flex items-center justify-between gap-3 py-2">
                <span className="flex items-center gap-3">
                  <span className="w-8 text-center font-display text-lg font-bold">{r.place}</span>
                  <span>
                    <span className="font-medium">{r.entrant_name}</span>
                    <span className="block text-xs text-muted">
                      {r.judges} judge{r.judges === 1 ? "" : "s"}
                      {r.judges > 1 ? ` · spread ${pts(r.spread)}` : ""}
                      {r.tied ? " · shares the place" : ""}
                    </span>
                  </span>
                </span>
                <span className={`font-display text-lg font-bold ${Number(r.spread) >= 20 ? "text-amber-700" : ""}`}>{pts(r.total)}</span>
              </li>
            ))}
          </ol>
        </Card>
      )}

      {judgingOpen && (
        <Card className="space-y-3">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold">Release results</h2>
            <p className="text-sm text-muted">
              Participants see their place, scores and anonymous feedback, and the leaderboard updates. Scores lock
              after this and it can&apos;t be undone.
            </p>
          </div>
          {pending || unscored ? (
            <p className="text-sm text-amber-800">
              Not ready yet: {pending ? `${pending} unfinished score${pending === 1 ? "" : "s"}` : ""}
              {pending && unscored ? " and " : ""}
              {unscored ? `${unscored} entr${unscored === 1 ? "y" : "ies"} without a finished score` : ""}.
            </p>
          ) : null}
          <StateAction
            action={releaseResults}
            fields={{ challenge_id: id }}
            label="Release results"
            pendingLabel="Releasing…"
            disabled={!entries.length || pending > 0 || unscored > 0}
            confirmText="Release the results now? Scores lock and participants are told straight away."
          />
        </Card>
      )}

      {released && (
        <Card className="space-y-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-display text-lg font-bold">Final results</h2>
            <span className="flex gap-4 text-sm font-semibold">
              <Link href={`/studio/${id}/results`} className="text-brand">Appeals and advancement →</Link>
              <Link href={`/challenges/${c.slug}#results`} className="text-brand">Public view →</Link>
            </span>
          </div>
          <ol className="divide-y divide-line text-sm">
            {results.map((r) => (
              <li key={r.submission_id} className="flex items-center justify-between gap-3 py-2">
                <span className="flex items-center gap-3">
                  <span className="w-8 text-center font-display text-lg font-bold">{r.place}</span>
                  <span className="font-medium">
                    {r.entrant_name}
                    {r.is_team ? <span className="text-muted"> (team)</span> : null}
                  </span>
                </span>
                <span className="font-display text-lg font-bold">{pts(r.total)}</span>
              </li>
            ))}
          </ol>
        </Card>
      )}
    </>
  );
}
