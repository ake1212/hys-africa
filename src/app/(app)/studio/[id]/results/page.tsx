import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prepareAdvancement, publishAdvancement } from "@/app/actions/results";
import { StateAction } from "@/components/state-action";
import { Card } from "@/components/ui";
import { requireStudio } from "@/lib/auth";
import { appealReasonLabels, fmtLong } from "@/lib/challenges";
import { createClient } from "@/lib/supabase/server";
import { requestTime } from "@/lib/time";
import { AddToListForm, DecideAppealForm, RemoveFromListForm } from "./results-forms";

export const metadata: Metadata = { title: "Results and advancement" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const pts = (n: number) => Number(n).toFixed(1);

const sourceChip = {
  quota: { label: "Within quota", cls: "bg-brand-soft text-brand-strong" },
  tie: { label: "Tied at the cut-off", cls: "bg-accent-soft text-ink" },
  added: { label: "Added by hand", cls: "bg-amber-50 text-amber-900" },
} as const;

const statusChip = {
  open: "bg-amber-50 text-amber-900",
  upheld: "bg-brand-soft text-brand-strong",
  dismissed: "bg-surface text-muted ring-1 ring-line",
} as const;

export default async function StudioResultsPage({ params }: PageProps<"/studio/[id]/results">) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const viewer = await requireStudio();
  const supabase = await createClient();

  const { data: c } = await supabase
    .from("challenges")
    .select("id, title, slug, stage, organisation_id, advance_quota, appeal_days, results_released_at, advancement_published_at")
    .eq("id", id)
    .maybeSingle();
  if (!c) notFound();
  if (!viewer.isAdmin && !viewer.organises.some((o) => o.id === c.organisation_id)) notFound();

  if (!c.results_released_at)
    return (
      <>
        <Link href={`/studio/${id}`} className="text-sm font-semibold text-brand">← {c.title}</Link>
        <Card className="space-y-2">
          <h1 className="font-display text-xl font-bold">Results aren&apos;t released yet</h1>
          <p className="text-sm text-muted">
            Appeals and the advancement list start once results are released from the{" "}
            <Link href={`/studio/${id}/judging`} className="font-semibold text-brand">Judging page</Link>.
          </p>
        </Card>
      </>
    );

  const [resultsRes, listRes, appealsRes] = await Promise.all([
    supabase.from("challenge_results").select("submission_id, place, total, entrant_name, is_team").eq("challenge_id", id).order("place"),
    supabase.rpc("advancement_list", { p_challenge: id }),
    supabase.rpc("challenge_appeals", { p_challenge: id }),
  ]);
  const results = resultsRes.data ?? [];
  const list = listRes.data ?? [];
  const appeals = appealsRes.data ?? [];

  const now = await requestTime();
  const windowEnds = new Date(c.results_released_at).getTime() + c.appeal_days * 86_400_000;
  const windowOpen = c.appeal_days > 0 && now < windowEnds;
  const openAppeals = appeals.filter((a) => a.status === "open").length;
  const published = !!c.advancement_published_at;
  const onList = new Set(list.map((l) => l.submission_id));
  const notOnList = results.filter((r) => !onList.has(r.submission_id));
  const blockers = [
    windowOpen ? `the appeal window is open until ${fmtLong(new Date(windowEnds).toISOString())}` : null,
    openAppeals ? `${openAppeals} appeal${openAppeals === 1 ? " is" : "s are"} waiting for a decision` : null,
  ].filter(Boolean);
  const nextStage = c.stage === "national" ? "winners" : "the next stage";

  return (
    <>
      <div className="space-y-1">
        <Link href={`/studio/${id}`} className="text-sm font-semibold text-brand">← {c.title}</Link>
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Appeals and advancement</h1>
        <p className="text-sm text-muted">
          Results released {fmtLong(c.results_released_at)}.{" "}
          {c.appeal_days === 0
            ? "This challenge doesn't take appeals."
            : windowOpen
              ? `Entrants can appeal until ${fmtLong(new Date(windowEnds).toISOString())}.`
              : "The appeal window has closed."}
        </p>
      </div>

      <Card className="space-y-3">
        <h2 className="font-display text-lg font-bold">
          Appeals <span className="text-sm font-normal text-muted">({appeals.length})</span>
        </h2>
        {appeals.length ? (
          <ul className="space-y-3">
            {appeals.map((a) => (
              <li key={a.appeal_id} className="space-y-2 rounded-xl p-4 ring-1 ring-line">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">
                      {a.entrant_name}{" "}
                      <span className="text-sm font-normal text-muted">
                        · placed {a.place} with {pts(a.total)}
                      </span>
                    </p>
                    <p className="text-xs text-muted">
                      {appealReasonLabels[a.reason]} · filed by {a.filed_by_name ?? "a former member"} on {fmtLong(a.created_at)}
                    </p>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${statusChip[a.status]}`}>{a.status}</span>
                </div>
                <p className="whitespace-pre-line text-sm">{a.details}</p>
                {a.status !== "open" ? (
                  <div className="rounded-lg bg-paper p-3 text-sm">
                    <p className="text-xs font-semibold text-muted">
                      Reply from {a.decided_by_name ?? "an admin"}, {fmtLong(a.decided_at)}
                    </p>
                    <p className="whitespace-pre-line">{a.response}</p>
                    {a.status === "upheld" && !a.on_list && !published && c.advance_quota != null ? (
                      <p className="mt-2 text-xs text-amber-800">
                        Upheld but not on the advancement list. Add the entry below if the appeal changes whether they advance.
                      </p>
                    ) : null}
                  </div>
                ) : viewer.isAdmin ? (
                  <DecideAppealForm appealId={a.appeal_id} />
                ) : (
                  <p className="text-xs text-muted">Waiting for a league admin to decide.</p>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">No appeals{windowOpen ? " yet" : ""}.</p>
        )}
      </Card>

      <Card className="space-y-4">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-bold">Advancement list</h2>
          <p className="text-sm text-muted">
            {c.advance_quota == null
              ? "This challenge has no advancement quota."
              : published
                ? `Published ${fmtLong(c.advancement_published_at)}. ${list.length} advance to ${nextStage}; ${notOnList.length} joined the Development League.`
                : `The top ${c.advance_quota} advance to ${nextStage}. Entries tied at the cut-off all go through. Everyone else joins the Development League with recommended next challenges.`}
          </p>
        </div>

        {c.advance_quota != null && !published && (
          <StateAction
            action={prepareAdvancement}
            fields={{ challenge_id: id }}
            label={list.length ? "Refresh from results" : "Prepare from results"}
            variant="secondary"
            pendingLabel="Preparing…"
            confirmText={list.length ? "Rebuild the list from the results? Entries you added by hand are kept." : undefined}
          />
        )}

        {list.length > 0 && (
          <ol className="divide-y divide-line text-sm">
            {list.map((l) => (
              <li key={l.submission_id} className="flex flex-wrap items-start justify-between gap-3 py-2">
                <span className="flex items-start gap-3">
                  <span className="w-8 shrink-0 text-center font-display text-lg font-bold">{l.place ?? "–"}</span>
                  <span>
                    <span className="font-medium">{l.entrant_name}</span>
                    <span className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-semibold ${sourceChip[l.source].cls}`}>
                      {sourceChip[l.source].label}
                    </span>
                    {l.note ? <span className="block text-xs text-muted">{l.note}</span> : null}
                  </span>
                </span>
                {!published && <RemoveFromListForm challengeId={id} submissionId={l.submission_id} earned={l.source !== "added"} />}
              </li>
            ))}
          </ol>
        )}

        {c.advance_quota != null && !published && (
          <>
            <AddToListForm
              challengeId={id}
              options={notOnList.map((r) => ({
                submission_id: r.submission_id,
                label: `${r.place}. ${r.entrant_name}${r.is_team ? " (team)" : ""} · ${pts(r.total)}`,
              }))}
            />
            <div className="space-y-2 border-t border-line pt-4">
              <h3 className="font-semibold">Publish the list</h3>
              {viewer.isAdmin ? (
                <>
                  {blockers.length ? (
                    <p className="text-sm text-amber-800">Not yet: {blockers.join(", and ")}.</p>
                  ) : (
                    <p className="text-sm text-muted">
                      Entrants see whether they advanced. The list locks after publishing, and anyone on it can enter
                      later-stage challenges in this track that are only for people who advanced.
                    </p>
                  )}
                  <StateAction
                    action={publishAdvancement}
                    fields={{ challenge_id: id }}
                    label="Publish advancement list"
                    pendingLabel="Publishing…"
                    disabled={blockers.length > 0}
                    confirmText={`Publish the list of ${list.length}? It can't be changed afterwards.`}
                  />
                </>
              ) : (
                <p className="text-sm text-muted">A league admin reviews and publishes the list once appeals are settled.</p>
              )}
            </div>
          </>
        )}
      </Card>
    </>
  );
}
