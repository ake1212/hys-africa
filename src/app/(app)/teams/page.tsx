import type { Metadata } from "next";
import Link from "next/link";
import { JoinTeamForm } from "@/components/team-forms";
import { ButtonLink, Card, TrackDot } from "@/components/ui";
import type { TrackSlug } from "@/config/brand";
import { requireViewer } from "@/lib/auth";
import { fmtLong, trackOf } from "@/lib/challenges";
import { createClient } from "@/lib/supabase/server";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Teams" };

export default async function TeamsPage({ searchParams }: PageProps<"/teams">) {
  const sp = await searchParams;
  const code = typeof sp.code === "string" ? sp.code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6) : "";
  const viewer = await requireViewer();

  if (viewer.isStaff)
    return (
      <>
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Teams</h1>
        <Card className="text-sm text-muted">
          Teams are for participants. Organisers and admins see each challenge&apos;s teams in the Challenge studio.
        </Card>
      </>
    );

  const supabase = await createClient();
  const { data } = await supabase.rpc("my_teams");
  const now = await requestTime();
  const teams = data ?? [];
  const active = teams.filter((t) => !t.submission_deadline || new Date(t.submission_deadline).getTime() > now);
  const past = teams.filter((t) => !active.includes(t));

  return (
    <>
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Teams</h1>
        <p className="text-muted">
          Regional and National challenges are for teams. Bring together different strengths: building, research,
          design, business and presenting.
        </p>
      </div>

      {sp.left === "1" ? (
        <p role="status" className="rounded-xl border border-brand/20 bg-brand-soft px-4 py-3 text-sm text-brand-strong">
          You&apos;ve left the team.
        </p>
      ) : null}

      {active.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold">Your teams</h2>
          <ul className="space-y-3">
            {active.map((t) => (
              <li key={t.team_id}>
                <Link href={`/teams/${t.team_id}`} className="block">
                  <Card className="flex items-start gap-4 p-4 hover:border-brand">
                    <span className="mt-1.5">
                      <TrackDot slug={trackOf(t.track_slug).slug as TrackSlug} />
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="font-semibold">
                        {t.name}
                        {t.is_captain ? <span className="ml-2 rounded-full bg-accent-soft px-2 py-0.5 text-xs font-semibold">Captain</span> : null}
                      </p>
                      <p className="text-sm text-muted">{t.challenge_title}</p>
                      <p className="text-xs text-muted">
                        {t.members} of {t.team_max} members
                        {t.team_min && t.members < t.team_min ? ` · needs ${t.team_min - t.members} more to submit` : ""} · deadline{" "}
                        {fmtLong(t.submission_deadline)}
                      </p>
                    </div>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <JoinTeamForm defaultCode={code} label={code ? "You've been invited to a team" : "Join a team"} />
        </Card>
        <Card className="space-y-3">
          <p className="text-sm font-semibold">Start a team</p>
          <p className="text-sm text-muted">
            Open a team challenge and choose <strong>Create team</strong>. You&apos;ll be the captain and get a code to share
            with your teammates.
          </p>
          <ButtonLink href="/challenges" variant="secondary">Find a team challenge</ButtonLink>
        </Card>
      </div>

      {past.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-display text-base font-bold">Past teams</h2>
          <ul className="space-y-1 text-sm">
            {past.map((t) => (
              <li key={t.team_id}>
                <Link href={`/teams/${t.team_id}`} className="font-semibold text-brand">{t.name}</Link>
                <span className="text-muted"> · {t.challenge_title}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
