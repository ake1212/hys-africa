import { requestTime } from "@/lib/time";
import type { Metadata } from "next";
import Link from "next/link";
import { tracks } from "@/config/brand";
import { ButtonLink, Card, TrackBar } from "@/components/ui";
import { ChallengeCard, challengeSummaryColumns, type ChallengeSummary } from "@/components/challenge-card";
import { challengePhase, ordinal } from "@/lib/challenges";
import { createClient } from "@/lib/supabase/server";
import { firstName, requireViewer, type Viewer } from "@/lib/auth";

export const metadata: Metadata = { title: "Home" };

function StaffHome({ viewer }: { viewer: Viewer }) {
  const hasRole = viewer.isAdmin || viewer.isJudge || viewer.organises.length > 0;
  return (
    <>
      <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Hello, {firstName(viewer)}</h1>
      {!hasRole ? (
        <Card className="space-y-2 bg-accent-soft">
          <p className="font-display text-lg font-bold">Your staff account is ready</p>
          <p className="text-sm text-muted">
            A league admin will give you a judge or organiser role. You&apos;ll see your tools
            here as soon as they do.
          </p>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {(viewer.isAdmin || viewer.organises.length > 0) && (
            <Card className="space-y-2">
              <p className="font-display text-lg font-bold">Challenge studio</p>
              <p className="text-sm text-muted">
                {viewer.isAdmin ? "Build, publish and manage challenges." : "Build and run qualifiers for your organisation."}
              </p>
              <ButtonLink href="/studio" variant="secondary">Open studio</ButtonLink>
            </Card>
          )}
          {viewer.isAdmin && (
            <Card className="space-y-2">
              <p className="font-display text-lg font-bold">Admin</p>
              <p className="text-sm text-muted">Manage people, roles and organisations.</p>
              <ButtonLink href="/admin" variant="secondary">Open admin</ButtonLink>
            </Card>
          )}
          {viewer.organises.map((o) => (
            <Card key={o.id} className="space-y-2">
              <p className="font-display text-lg font-bold">{o.name}</p>
              <p className="text-sm text-muted">See your members and share your join code.</p>
              <ButtonLink href={`/organiser/${o.id}`} variant="secondary">Open organisation</ButtonLink>
            </Card>
          ))}
          {viewer.isJudge && (
            <Card className="space-y-2">
              <p className="font-display text-lg font-bold">Judging</p>
              <p className="text-sm text-muted">Score the entries assigned to you and leave feedback.</p>
              <ButtonLink href="/judging" variant="secondary">Open judging</ButtonLink>
            </Card>
          )}
        </div>
      )}
    </>
  );
}

async function ParticipantHome({ viewer }: { viewer: Viewer }) {
  const myTracks = tracks.filter((t) => viewer.profile.interests.includes(t.slug));
  const supabase = await createClient();
  const org = viewer.membership?.organisationId;
  let openQuery = supabase
    .from("challenges")
    .select(challengeSummaryColumns)
    .eq("status", "published")
    .order("registration_closes_at", { ascending: true })
    .limit(30);
  openQuery = org ? openQuery.or(`organisation_id.is.null,organisation_id.eq.${org}`) : openQuery.is("organisation_id", null);
  const [{ data: openData }, { data: entryData }, { data: subData }, { data: resultData }] = await Promise.all([
    openQuery,
    supabase
      .from("challenge_entries")
      .select(`challenges(${challengeSummaryColumns})`)
      .eq("user_id", viewer.id)
      .eq("status", "registered"),
    // Own and team submissions (row-level security limits it to those).
    supabase.from("submissions").select("challenge_id, version"),
    supabase.rpc("my_results"),
  ]);
  const results = resultData ?? [];
  const best = results.length ? Math.max(...results.map((r) => Number(r.total))) : null;
  const passed = results.filter((r) => r.advanced).length;
  const submitted = new Map((subData ?? []).map((s) => [s.challenge_id, s.version]));
  const now = await requestTime();
  const mineAll = (entryData ?? [])
    .map((e) => e.challenges as ChallengeSummary | null)
    .filter((c): c is ChallengeSummary => !!c);
  const mine = mineAll.filter((c) => {
    const p = challengePhase(c, now);
    return p === "open" || p === "in_progress";
  });
  const mineIds = new Set(mineAll.map((c) => c.id));
  const interest = new Set<string>(viewer.profile.interests);
  const open = ((openData ?? []) as ChallengeSummary[])
    .filter((c) => challengePhase(c, now) === "open" && !mineIds.has(c.id))
    .sort((a, b) => Number(interest.has(b.track_slug)) - Number(interest.has(a.track_slug)))
    .slice(0, 3);
  return (
    <>
      <section className="space-y-1">
        <p className="text-sm text-muted">Habari, {firstName(viewer)} 👋</p>
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Your league so far</h1>
      </section>

      <section className="grid grid-cols-3 gap-3">
        {[
          { label: "Challenges entered", value: String(mineAll.length) },
          { label: "Best score", value: best == null ? "–" : best.toFixed(1) },
          { label: passed === 1 ? "Stage passed" : "Stages passed", value: String(passed) },
        ].map((s) => (
          <Card key={s.label} className="p-4">
            <p className="font-display text-2xl font-bold">{s.value}</p>
            <p className="text-xs text-muted">{s.label}</p>
          </Card>
        ))}
      </section>

      {viewer.membership ? (
        <Card className="flex items-center justify-between gap-3 p-4">
          <div>
            <p className="text-xs font-medium text-muted">Your organisation</p>
            <p className="font-semibold">{viewer.membership.name}</p>
          </div>
          <Link href="/me#organisation" className="text-sm font-semibold text-brand">Change</Link>
        </Card>
      ) : (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-dashed p-4">
          <div>
            <p className="font-semibold">Studying or in a community group?</p>
            <p className="text-sm text-muted">Add their join code to take part in their qualifiers.</p>
          </div>
          <ButtonLink href="/me#organisation" variant="secondary">Add join code</ButtonLink>
        </Card>
      )}


      {mine.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold">Your challenges</h2>
          <ul className="space-y-3">
            {mine.map((c) => (
              <li key={c.id}>
                <ChallengeCard
                  c={c}
                  href={`/challenges/${c.slug}`}
                  now={now}
                  aside={
                    submitted.get(c.id) ? (
                      <span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand-strong">✓ Submitted</span>
                    ) : (
                      <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900">
                        {submitted.has(c.id) ? "Draft, not submitted" : "Not started"}
                      </span>
                    )
                  }
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {results.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold">Recent results</h2>
          <ul className="space-y-2">
            {results.slice(0, 3).map((r) => (
              <li key={r.challenge_id}>
                <Link href={`/challenges/${r.slug}/result`} className="block">
                  <Card className="flex items-center justify-between gap-3 p-4 hover:border-brand">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{r.title}</span>
                      <span className="block text-xs text-muted">
                        {ordinal(r.place)} of {r.entries} · {Number(r.total).toFixed(1)} points
                      </span>
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                        r.advanced ? "bg-brand-soft text-brand-strong" : "bg-surface text-muted ring-1 ring-line"
                      }`}
                    >
                      {r.advance_quota == null
                        ? "Results out"
                        : !r.advancement_published
                          ? "List pending"
                          : r.advanced
                            ? r.stage === "national" ? "Winner" : "Advanced"
                            : "Development League"}
                    </span>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-display text-lg font-bold">Open now</h2>
          <Link href="/challenges" className="text-sm font-semibold text-brand">All challenges →</Link>
        </div>
        {open.length ? (
          <ul className="space-y-3">
            {open.map((c) => (
              <li key={c.id}>
                <ChallengeCard c={c} href={`/challenges/${c.slug}`} now={now} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-dashed border-line p-5 text-sm text-muted">
            No challenges are open for registration right now. New ones are published regularly, so check back soon.
          </p>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-display text-lg font-bold">Your tracks</h2>
          <Link href="/leaderboards" className="text-sm font-semibold text-brand">Leaderboards →</Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {myTracks.map((t) => (
            <Link key={t.slug} href={`/challenges?track=${t.slug}`} className="block">
              <Card className="h-full space-y-2 p-4 hover:border-brand">
                <TrackBar slug={t.slug} />
                <p className="font-semibold leading-snug">{t.name}</p>
                <p className="text-xs text-muted">{t.blurb}</p>
              </Card>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}

export default async function AppHomePage() {
  const viewer = await requireViewer();
  return viewer.isStaff ? <StaffHome viewer={viewer} /> : <ParticipantHome viewer={viewer} />;
}
