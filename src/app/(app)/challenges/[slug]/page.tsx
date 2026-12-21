import { requestTime } from "@/lib/time";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { copyChallenge, registerForChallenge, withdrawFromChallenge } from "@/app/actions/challenges";
import { PhaseChip } from "@/components/challenge-card";
import { RichText } from "@/components/rich-text";
import { StateAction } from "@/components/state-action";
import { CreateTeamForm, JoinTeamForm } from "@/components/team-forms";
import { ButtonLink, Card, TrackBar } from "@/components/ui";
import type { TrackSlug } from "@/config/brand";
import { requireViewer, type Viewer } from "@/lib/auth";
import { challengePhase, entryModeLabels, fmtLong, medal, ordinal, stageLabels, trackOf } from "@/lib/challenges";
import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/lib/supabase/database.types";
import { ageOn } from "@/lib/validation";

export const metadata: Metadata = { title: "Challenge" };

type Challenge = Tables<"challenges"> & {
  organisations: { name: string } | null;
  seasons: { name: string } | null;
};

function Block({ title, text }: { title: string; text: string }) {
  if (!text.trim()) return null;
  return (
    <section className="space-y-1.5">
      <h2 className="font-display text-base font-bold">{title}</h2>
      <RichText text={text} className="text-sm leading-relaxed text-ink/90" />
    </section>
  );
}

function Notice({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "good" | "bad" }) {
  const styles = {
    neutral: "bg-paper border-line text-ink",
    good: "bg-brand-soft border-brand/20 text-brand-strong",
    bad: "bg-red-50 border-red-200 text-red-800",
  }[tone];
  return <div className={`rounded-xl border px-4 py-3 text-sm ${styles}`}>{children}</div>;
}

type MyTeam = { team_id: string; name: string; members: number; is_captain: boolean };
type MySubmission = { status: "draft" | "submitted"; version: number } | null;

function SubmissionStatus({ sub, open }: { sub: MySubmission; open: boolean }) {
  if (sub?.version) return <>✓ Submitted (version {sub.version}).{open ? " You can still update it." : ""}</>;
  if (sub) return <>Draft started, not submitted yet.</>;
  return <>Not started yet.</>;
}

// What a participant can do here, and why not when they can't.
function EntryPanel({
  c,
  viewer,
  now,
  registered,
  count,
  team,
  sub,
}: {
  c: Challenge;
  viewer: Viewer;
  now: number;
  registered: boolean;
  count: number;
  team: MyTeam | null;
  sub: MySubmission;
}) {
  const phase = challengePhase(c, now);
  const full = c.max_entries != null && count >= c.max_entries;
  const canSubmitNow = phase === "open" || phase === "in_progress";

  if (c.status === "cancelled")
    return <Notice tone="bad">This challenge was cancelled. {c.cancel_reason}</Notice>;
  if (c.status === "draft") return <Notice>Draft preview: participants can&apos;t see this yet.</Notice>;
  if (viewer.isStaff) return <Notice>Staff accounts can&apos;t enter challenges.</Notice>;

  if (registered && team)
    return (
      <div className="space-y-3">
        <Notice tone="good">
          <p>
            <strong>✓ You&apos;re in team {team.name}</strong> ({team.members} of {c.team_max}
            {team.is_captain ? ", you're the captain" : ""}).
          </p>
          <p className="mt-1">
            <SubmissionStatus sub={sub} open={canSubmitNow} />{" "}
            {canSubmitNow ? `Deadline: ${fmtLong(c.submission_deadline)}.` : ""}
          </p>
        </Notice>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href={`/challenges/${c.slug}/submit`}>{canSubmitNow ? "Team submission" : "View submission"}</ButtonLink>
          <ButtonLink href={`/teams/${team.team_id}`} variant="secondary">Team page</ButtonLink>
        </div>
      </div>
    );

  if (registered)
    return (
      <div className="space-y-3">
        <Notice tone="good">
          <p>
            <strong>✓ You&apos;re registered.</strong>{" "}
            {canSubmitNow ? `Submit your work before ${fmtLong(c.submission_deadline)}.` : ""}
          </p>
          <p className="mt-1">
            <SubmissionStatus sub={sub} open={canSubmitNow} />
          </p>
          {phase === "closed" && sub?.version ? (
            <p className="mt-1">Judges are scoring the entries. Results expected {fmtLong(c.results_at)}.</p>
          ) : null}
        </Notice>
        {canSubmitNow || sub?.version ? (
          <ButtonLink href={`/challenges/${c.slug}/submit`}>
            {!canSubmitNow ? "View submission" : sub ? "Continue my submission" : "Start my submission"}
          </ButtonLink>
        ) : null}
        {canSubmitNow ? (
          <StateAction
            action={withdrawFromChallenge}
            fields={{ id: c.id }}
            label="Withdraw"
            variant="danger"
            confirmText="Withdraw from this challenge? Your draft is kept if you register again."
          />
        ) : null}
      </div>
    );

  if (phase === "upcoming") return <Notice>Registration opens {fmtLong(c.registration_opens_at)}.</Notice>;
  if (phase !== "open") return <Notice>Registration has closed.</Notice>;

  const age = viewer.profile.date_of_birth ? ageOn(viewer.profile.date_of_birth) : null;
  if (age == null || age < c.min_age || age > c.max_age)
    return <Notice tone="bad">This challenge is for ages {c.min_age} to {c.max_age}.</Notice>;
  if (c.organisation_id && viewer.membership?.organisationId !== c.organisation_id)
    return <Notice tone="bad">This qualifier is only for members of {c.organisations?.name ?? "its organisation"}.</Notice>;
  if (c.entry_mode === "team") {
    return (
      <div className="space-y-4">
        <p className="text-sm">
          This is a team challenge for {c.team_min}–{c.team_max} people. Start a team and invite friends, or join a team
          with its code. Each member must be eligible.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {full ? (
            <Notice tone="bad">No more teams can be created: the challenge is full. You can still join a team.</Notice>
          ) : (
            <CreateTeamForm challengeId={c.id} />
          )}
          <JoinTeamForm />
        </div>
        <p className="text-xs text-muted">Free to enter. Teams form until {fmtLong(c.registration_closes_at)}.</p>
      </div>
    );
  }
  if (full) return <Notice tone="bad">This challenge is full.</Notice>;

  return (
    <div className="space-y-2">
      <StateAction action={registerForChallenge} fields={{ id: c.id }} label="Register" pendingLabel="Registering…" />
      <p className="text-xs text-muted">Free to enter. Register by {fmtLong(c.registration_closes_at)}.</p>
    </div>
  );
}

type BoardRow = { place: number; entrant_name: string; is_team: boolean; organisation_name: string | null; total: number; is_me: boolean };

// Released results: the top of the table, plus the viewer's own row.
function ResultsCard({ slug, board }: { slug: string; board: BoardRow[] }) {
  const mine = board.find((r) => r.is_me);
  const top = board.slice(0, 10);
  const shown = mine && !top.includes(mine) ? [...top, mine] : top;
  return (
    <Card className="space-y-3">
      <div id="results" className="flex scroll-mt-20 flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-lg font-bold">Results</h2>
        <span className="text-xs text-muted">
          {board.length} entr{board.length === 1 ? "y" : "ies"} · points out of 100
        </span>
      </div>
      {mine ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-brand-soft px-4 py-3">
          <p className="text-sm text-brand-strong">
            <strong>You placed {ordinal(mine.place)}</strong> with {Number(mine.total).toFixed(1)} points.
          </p>
          <ButtonLink href={`/challenges/${slug}/result`}>Scores and feedback</ButtonLink>
        </div>
      ) : null}
      <ol className="divide-y divide-line text-sm">
        {shown.map((r, i) => (
          <li
            key={`${r.place}-${r.entrant_name}-${i}`}
            className={`flex items-center justify-between gap-3 py-2 ${r.is_me ? "font-semibold text-brand-strong" : ""} ${i === top.length ? "border-t-2 border-dashed" : ""}`}
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="w-8 shrink-0 text-center font-display text-lg font-bold">{medal(r.place)}</span>
              <span className="min-w-0">
                <span className="block truncate">
                  {r.entrant_name}
                  {r.is_team ? <span className="font-normal text-muted"> (team)</span> : null}
                  {r.is_me ? " · you" : ""}
                </span>
                {r.organisation_name ? (
                  <span className="block truncate text-xs font-normal text-muted">{r.organisation_name}</span>
                ) : null}
              </span>
            </span>
            <span className="shrink-0 font-display font-bold">{Number(r.total).toFixed(1)}</span>
          </li>
        ))}
      </ol>
      <p className="text-xs text-muted">
        Each score is the average of the judges&apos; scores. Equal scores follow the tie-break rule below.{" "}
        <Link href="/leaderboards" className="font-semibold text-brand">
          Season leaderboards
        </Link>
      </p>
    </Card>
  );
}

export default async function ChallengePage({ params }: PageProps<"/challenges/[slug]">) {
  const { slug } = await params;
  if (!/^[a-z0-9-]{3,64}$/.test(slug)) notFound();
  const viewer = await requireViewer();
  const supabase = await createClient();

  const { data } = await supabase
    .from("challenges")
    .select("*, organisations(name), seasons(name)")
    .eq("slug", slug)
    .maybeSingle();
  if (!data) notFound();
  const c = data as Challenge;

  const [criteriaRes, entryRes, countRes, teamsRes, boardRes] = await Promise.all([
    supabase.from("challenge_criteria").select("name, description, max_points").eq("challenge_id", c.id).order("position"),
    supabase.from("challenge_entries").select("status, team_id").eq("challenge_id", c.id).eq("user_id", viewer.id).maybeSingle(),
    supabase.rpc("challenge_entry_counts", { p_challenges: [c.id] }),
    c.entry_mode === "team" && !viewer.isStaff ? supabase.rpc("my_teams") : Promise.resolve({ data: [] }),
    c.results_released_at ? supabase.rpc("challenge_leaderboard", { p_challenge: c.id }) : Promise.resolve({ data: [] }),
  ]);
  const board = boardRes.data ?? [];
  const criteria = criteriaRes.data ?? [];
  const registered = entryRes.data?.status === "registered";
  const people = countRes.data?.[0]?.registered ?? 0;
  const teamCount = countRes.data?.[0]?.teams ?? 0;
  const count = c.entry_mode === "team" ? teamCount : people;
  const team = (teamsRes.data ?? []).find((t) => t.challenge_id === c.id) ?? null;
  let sub: MySubmission = null;
  if (registered) {
    let q = supabase.from("submissions").select("status, version").eq("challenge_id", c.id);
    q = team ? q.eq("team_id", team.team_id) : q.eq("user_id", viewer.id);
    sub = (await q.maybeSingle()).data;
  }
  const canManage = viewer.isAdmin || viewer.organises.some((o) => o.id === c.organisation_id);
  const templateOrgs = viewer.isAdmin ? [] : viewer.organises.filter((o) => o.id !== c.organisation_id);
  const now = await requestTime();
  const track = trackOf(c.track_slug);

  const facts: [string, ReactNode][] = [
    ["Track", track.name],
    ["Stage", stageLabels[c.stage]],
    ["Entry", c.entry_mode === "team" ? `Team of ${c.team_min}–${c.team_max}` : entryModeLabels[c.entry_mode]],
    ["Who can enter", c.organisation_id ? `Members of ${c.organisations?.name ?? "the organisation"}` : "Everyone in the pilot"],
    ["Ages", `${c.min_age}–${c.max_age}`],
    c.entry_mode === "team"
      ? ["Teams", `${c.max_entries ? `${teamCount} of ${c.max_entries}` : teamCount} (${people} people)`]
      : ["Registered", c.max_entries ? `${count} of ${c.max_entries}` : String(count)],
  ];
  if (c.seasons?.name) facts.push(["Season", c.seasons.name]);
  if (c.time_limit) facts.push(["Time limit", c.time_limit]);

  const timeline: [string, string | null][] = [
    ["Registration opens", c.registration_opens_at],
    ["Registration closes", c.registration_closes_at],
    ["Submission deadline", c.submission_deadline],
    ["Results expected", c.results_at],
  ];

  return (
    <>
      <div className="space-y-3">
        <Link href="/challenges" className="text-sm font-semibold text-brand">← Challenges</Link>
        <TrackBar slug={track.slug as TrackSlug} />
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{c.title}</h1>
        {c.summary ? <p className="text-muted">{c.summary}</p> : null}
        <PhaseChip c={c} now={now} />
      </div>

      <Card className="space-y-3">
        <EntryPanel c={c} viewer={viewer} now={now} registered={registered} count={count} team={team} sub={sub} />
        {canManage && (
          <ButtonLink href={`/studio/${c.id}`} variant="secondary">Edit in studio</ButtonLink>
        )}
        {templateOrgs.length > 0 && c.status !== "draft" && (
          <div className="space-y-2 border-t border-line pt-3">
            <p className="text-sm text-muted">Run this as a qualifier for your organisation:</p>
            <div className="flex flex-wrap gap-2">
              {templateOrgs.map((o) => (
                <StateAction
                  key={o.id}
                  action={copyChallenge}
                  fields={{ id: c.id, organisation_id: o.id }}
                  label={`Use as template for ${o.name}`}
                  variant="secondary"
                  pendingLabel="Copying…"
                />
              ))}
            </div>
          </div>
        )}
      </Card>

      {c.results_released_at && <ResultsCard slug={c.slug} board={board} />}

      <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
        <div className="space-y-6">
          <Card className="space-y-5">
            <Block title="The problem" text={c.problem} />
            <Block title="Who is affected" text={c.community} />
            <Block title="Background" text={c.background} />
            <Block title="Constraints" text={c.limitations} />
            <Block title="Materials allowed" text={c.materials} />
            <Block title="What to submit" text={c.expected_submission} />
            <Block title="Safety" text={c.safety} />
            <Block title="Resources" text={c.resources} />
          </Card>

          <Card className="space-y-3">
            <h2 className="font-display text-lg font-bold">How it&apos;s judged</h2>
            <ul className="space-y-3">
              {criteria.map((k) => (
                <li key={k.name} className="space-y-1">
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="font-medium">{k.name}</span>
                    <span className="shrink-0 font-semibold">{k.max_points} pts</span>
                  </div>
                  <span className="block h-1.5 rounded-full bg-line">
                    <span className="block h-1.5 rounded-full bg-brand" style={{ width: `${k.max_points}%` }} />
                  </span>
                  {k.description ? <p className="text-xs text-muted">{k.description}</p> : null}
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted">
              At least two judges score each entry and their scores are averaged. Results are released by the league
              team.{" "}
              <Link href="/fair-judging" className="font-semibold text-brand">How judging stays fair</Link>
            </p>
          </Card>

          <Card className="space-y-5">
            <Block title="Who is eligible" text={c.eligibility} />
            <Block title="Rewards" text={c.rewards} />
            <Block title="Opportunities afterwards" text={c.opportunities} />
            {c.advance_quota ? (
              <section className="space-y-1.5">
                <h2 className="font-display text-base font-bold">Advancement</h2>
                <p className="text-sm">
                  The top {c.advance_quota} {c.stage === "national" ? "win" : "advance to the next stage"}. Everyone else
                  joins the Development League with recommended next challenges. Nobody is knocked out for good.
                </p>
              </section>
            ) : null}
            <Block title="Tie-break rule" text={c.tie_break} />
          </Card>
        </div>

        <aside className="space-y-6">
          <Card className="space-y-3">
            <h2 className="font-display text-base font-bold">At a glance</h2>
            <dl className="space-y-2 text-sm">
              {facts.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3">
                  <dt className="text-muted">{k}</dt>
                  <dd className="text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <Card className="space-y-3">
            <h2 className="font-display text-base font-bold">Timeline</h2>
            <ol className="space-y-3 border-l-2 border-line pl-4 text-sm">
              {timeline.map(([k, v]) => {
                const past = v != null && new Date(v).getTime() <= now;
                return (
                  <li key={k} className="relative">
                    <span
                      aria-hidden="true"
                      className={`absolute -left-[1.4rem] top-1 h-3 w-3 rounded-full border-2 border-surface ${past ? "bg-brand" : "bg-line"}`}
                    />
                    <p className="text-muted">{k}</p>
                    <p className="font-medium">{fmtLong(v)}</p>
                  </li>
                );
              })}
            </ol>
            <p className="text-xs text-muted">Kenya time (EAT).</p>
          </Card>
        </aside>
      </div>
    </>
  );
}
