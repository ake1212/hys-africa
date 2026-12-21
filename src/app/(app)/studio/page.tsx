import { requestTime } from "@/lib/time";
import type { Metadata } from "next";
import { ChallengeCard, challengeSummaryColumns, type ChallengeSummary } from "@/components/challenge-card";
import { ButtonLink } from "@/components/ui";
import { requireStudio } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Challenge studio" };

export default async function StudioPage() {
  const viewer = await requireStudio();
  const supabase = await createClient();

  let query = supabase
    .from("challenges")
    .select(challengeSummaryColumns)
    .order("updated_at", { ascending: false })
    .limit(200);
  if (!viewer.isAdmin) query = query.in("organisation_id", viewer.organises.map((o) => o.id));
  const { data } = await query;
  const challenges = (data ?? []) as ChallengeSummary[];

  const { data: counts } = challenges.length
    ? await supabase.rpc("challenge_entry_counts", { p_challenges: challenges.map((c) => c.id) })
    : { data: [] };
  const countOf = new Map((counts ?? []).map((r) => [r.challenge_id, r.registered]));
  const now = await requestTime();

  const groups = [
    { title: "Drafts", items: challenges.filter((c) => c.status === "draft") },
    { title: "Published", items: challenges.filter((c) => c.status === "published") },
    { title: "Cancelled", items: challenges.filter((c) => c.status === "cancelled") },
  ];

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Challenge studio</h1>
          <p className="text-sm text-muted">
            {viewer.isAdmin
              ? "Build, publish and manage every challenge in the league."
              : "Build and run qualifiers for your organisation."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {viewer.isAdmin && (
            <ButtonLink href="/studio/seasons" variant="secondary">Seasons</ButtonLink>
          )}
          <ButtonLink href="/studio/new">New challenge</ButtonLink>
        </div>
      </div>

      {challenges.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line p-6 text-sm text-muted">
          No challenges yet. Start one with <strong>New challenge</strong>
          {viewer.isAdmin ? "." : ", or open a published league challenge and use it as a template."}
        </p>
      ) : (
        groups
          .filter((g) => g.items.length)
          .map((g) => (
            <section key={g.title} className="space-y-3">
              <h2 className="font-display text-lg font-bold">
                {g.title} <span className="text-sm font-normal text-muted">({g.items.length})</span>
              </h2>
              <ul className="space-y-3">
                {g.items.map((c) => (
                  <li key={c.id}>
                    <ChallengeCard
                      c={c}
                      href={`/studio/${c.id}`}
                      now={now}
                      aside={
                        c.status !== "draft" ? (
                          <span className="text-xs text-muted">{countOf.get(c.id) ?? 0} registered</span>
                        ) : null
                      }
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))
      )}
    </>
  );
}
