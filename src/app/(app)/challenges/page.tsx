import { requestTime } from "@/lib/time";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ChallengeCard, challengeSummaryColumns, type ChallengeSummary } from "@/components/challenge-card";
import { TrackDot } from "@/components/ui";
import { tracks } from "@/config/brand";
import { requireViewer } from "@/lib/auth";
import { challengePhase, isTrackSlug, type Phase } from "@/lib/challenges";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Challenges" };

const sections: { phase: Phase; title: string; empty?: string }[] = [
  { phase: "open", title: "Open for registration", empty: "Nothing open right now. Check back soon." },
  { phase: "upcoming", title: "Coming up" },
  { phase: "in_progress", title: "Under way" },
  { phase: "closed", title: "Being judged" },
  { phase: "results", title: "Results" },
];

export default async function ChallengesPage({ searchParams }: PageProps<"/challenges">) {
  const viewer = await requireViewer();
  const { track: trackParam } = await searchParams;
  const track = typeof trackParam === "string" && isTrackSlug(trackParam) ? trackParam : null;

  const supabase = await createClient();
  let query = supabase
    .from("challenges")
    .select(challengeSummaryColumns)
    .eq("status", "published")
    .order("registration_opens_at", { ascending: true })
    .limit(300);
  if (track) query = query.eq("track_slug", track);
  // Participants see league-wide challenges and their own organisation's qualifiers.
  if (!viewer.isStaff) {
    const org = viewer.membership?.organisationId;
    query = org ? query.or(`organisation_id.is.null,organisation_id.eq.${org}`) : query.is("organisation_id", null);
  }

  const [{ data }, { data: entries }] = await Promise.all([
    query,
    supabase.from("challenge_entries").select("challenge_id").eq("user_id", viewer.id).eq("status", "registered"),
  ]);
  const challenges = (data ?? []) as ChallengeSummary[];
  const mine = new Set((entries ?? []).map((e) => e.challenge_id));
  const now = await requestTime();

  const byPhase = new Map<Phase, ChallengeSummary[]>();
  for (const c of challenges) {
    const p = challengePhase(c, now);
    byPhase.set(p, [...(byPhase.get(p) ?? []), c]);
  }
  // Most recently finished first, and only a handful.
  byPhase.set("results", (byPhase.get("results") ?? []).reverse().slice(0, 10));

  const chip = (href: string, active: boolean, children: ReactNode) => (
    <Link
      key={href}
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-medium ${
        active ? "bg-ink text-white" : "border border-line bg-surface"
      }`}
    >
      {children}
    </Link>
  );

  return (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Challenges</h1>
        <Link href="/leaderboards" className="text-sm font-semibold text-brand">Leaderboards →</Link>
      </div>

      <nav aria-label="Filter by track" className="flex gap-2 overflow-x-auto pb-1">
        {chip("/challenges", !track, "All")}
        {tracks.map((t) =>
          chip(`/challenges?track=${t.slug}`, track === t.slug, (
            <>
              <TrackDot slug={t.slug} /> {t.short}
            </>
          )),
        )}
      </nav>

      {sections.map(({ phase, title, empty }) => {
        const items = byPhase.get(phase) ?? [];
        if (!items.length && !empty) return null;
        return (
          <section key={phase} className="space-y-3">
            <h2 className="font-display text-lg font-bold">{title}</h2>
            {items.length ? (
              <ul className="space-y-3">
                {items.map((c) => (
                  <li key={c.id}>
                    <ChallengeCard
                      c={c}
                      href={`/challenges/${c.slug}`}
                      now={now}
                      aside={
                        mine.has(c.id) ? (
                          <span className="rounded-full bg-brand px-2.5 py-1 text-xs font-semibold text-white">✓ You&apos;re in</span>
                        ) : null
                      }
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-2xl border border-dashed border-line p-5 text-sm text-muted">{empty}</p>
            )}
          </section>
        );
      })}
    </>
  );
}
