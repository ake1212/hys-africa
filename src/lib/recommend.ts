import "server-only";
import { challengeSummaryColumns, type ChallengeSummary } from "@/components/challenge-card";
import type { Viewer } from "@/lib/auth";
import { challengePhase, stageOrder } from "@/lib/challenges";
import type { createClient } from "@/lib/supabase/server";
import { ageOn } from "@/lib/validation";

type Client = Awaited<ReturnType<typeof createClient>>;

// Open challenges the viewer can enter now, best matches first: the given
// track, then their interests, then earlier stages.
export async function recommendedChallenges(
  supabase: Client,
  viewer: Viewer,
  now: number,
  opts: { track?: string; limit?: number } = {},
): Promise<ChallengeSummary[]> {
  const org = viewer.membership?.organisationId;
  let q = supabase
    .from("challenges")
    .select(`${challengeSummaryColumns}, season_id, min_age, max_age, requires_advancement`)
    .eq("status", "published")
    .order("registration_closes_at", { ascending: true })
    .limit(60);
  q = org ? q.or(`organisation_id.is.null,organisation_id.eq.${org}`) : q.is("organisation_id", null);
  const [{ data }, { data: entries }, { data: advanced }] = await Promise.all([
    q,
    supabase.from("challenge_entries").select("challenge_id").eq("user_id", viewer.id).eq("status", "registered"),
    supabase.rpc("my_advancements"),
  ]);
  const entered = new Set((entries ?? []).map((e) => e.challenge_id));
  const age = viewer.profile.date_of_birth ? ageOn(viewer.profile.date_of_birth) : null;
  const interests = new Set<string>(viewer.profile.interests);
  const qualifies = (c: { track_slug: string; season_id: string | null; stage: ChallengeSummary["stage"] }) =>
    (advanced ?? []).some(
      (a) => a.track_slug === c.track_slug && a.season_id === c.season_id && stageOrder[a.stage] < stageOrder[c.stage],
    );

  const score = (c: ChallengeSummary) =>
    (opts.track && c.track_slug === opts.track ? 0 : interests.has(c.track_slug) ? 10 : 20) + stageOrder[c.stage];

  return (data ?? [])
    .filter(
      (c) =>
        challengePhase(c, now) === "open" &&
        !entered.has(c.id) &&
        age != null &&
        age >= c.min_age &&
        age <= c.max_age &&
        (!c.requires_advancement || qualifies(c)),
    )
    .sort((a, b) => score(a) - score(b))
    .slice(0, opts.limit ?? 3);
}
