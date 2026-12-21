import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { castVote } from "@/app/actions/results";
import { StateAction } from "@/components/state-action";
import { SubmissionView } from "@/components/submission-view";
import { Card } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { loadVersion } from "@/lib/submissions";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "People's Choice" };

export default async function VotePage({ params }: PageProps<"/challenges/[slug]/vote">) {
  const { slug } = await params;
  if (!/^[a-z0-9-]{3,64}$/.test(slug)) notFound();
  const viewer = await requireViewer();
  const supabase = await createClient();

  const { data: c } = await supabase
    .from("challenges")
    .select("id, title, slug, peoples_choice, results_released_at, organisation_id")
    .eq("slug", slug)
    .maybeSingle();
  if (!c || !c.peoples_choice) notFound();

  const { data } = await supabase.rpc("peoples_choice_entries", { p_challenge: c.id });
  const entries = data ?? [];
  const versions = await Promise.all(entries.map((e) => loadVersion(supabase, e.submission_id, e.version)));
  const closed = !!c.results_released_at;
  const canVote =
    !closed &&
    !viewer.isStaff &&
    !viewer.profile.is_suspended &&
    (!c.organisation_id || viewer.membership?.organisationId === c.organisation_id);
  const voted = entries.find((e) => e.my_vote);

  return (
    <>
      <Link href={`/challenges/${slug}`} className="text-sm font-semibold text-brand">← {c.title}</Link>
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">People&apos;s Choice</h1>
        <p className="text-sm text-muted">
          {closed
            ? "Voting has closed. See the People's Choice results on the challenge page."
            : canVote
              ? voted
                ? `You voted for ${voted.entrant_name}. You can change your vote until results are released.`
                : "Read the entries and vote for your favourite. One vote each, and not for your own entry."
              : viewer.isStaff
                ? "Staff accounts can't vote. This is how participants see the entries."
                : "Only members of this organisation can vote in its qualifier."}
        </p>
        <p className="text-xs text-muted">
          A separate award from the judges&apos; scores. It doesn&apos;t change anyone&apos;s place or whether they advance.
        </p>
      </div>

      {entries.length === 0 && (
        <Card>
          <p className="text-sm text-muted">There are no entries to vote on yet.</p>
        </Card>
      )}

      <ul className="space-y-4">
        {entries.map((e, i) => {
          const v = versions[i];
          return (
            <li key={e.submission_id}>
              <Card className={`space-y-4 ${e.my_vote ? "border-brand ring-2 ring-brand/20" : ""}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm text-muted">
                    {e.is_team ? `Team ${e.entrant_name}` : e.entrant_name}
                    {e.is_mine ? " · your entry" : ""}
                  </p>
                  {closed && e.votes != null ? (
                    <span className="text-sm font-semibold">
                      {e.votes} vote{e.votes === 1 ? "" : "s"}
                    </span>
                  ) : null}
                </div>
                {v ? (
                  <details>
                    <summary className="cursor-pointer list-none">
                      <span className="block font-display text-xl font-bold">{v.title || "Untitled"}</span>
                      <span className="mt-1 block text-sm font-semibold text-brand">Read the entry</span>
                    </summary>
                    <div className="mt-4 border-t border-line pt-4">
                      <SubmissionView showTitle={false} title={v.title} body={v.body} links={v.links} files={v.files} />
                    </div>
                  </details>
                ) : (
                  <p className="font-display text-xl font-bold">{e.title}</p>
                )}
                {canVote &&
                  (e.my_vote ? (
                    <p className="text-sm font-semibold text-brand-strong">✓ Your vote</p>
                  ) : e.is_mine ? null : (
                    <StateAction
                      action={castVote}
                      fields={{ challenge_id: c.id, submission_id: e.submission_id }}
                      label={voted ? "Move my vote here" : "Vote for this entry"}
                      variant={voted ? "secondary" : "primary"}
                      pendingLabel="Saving…"
                    />
                  ))}
              </Card>
            </li>
          );
        })}
      </ul>
    </>
  );
}
