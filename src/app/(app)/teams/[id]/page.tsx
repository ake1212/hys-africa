import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { leaveTeam, makeTeamCaptain, newTeamCode, removeTeamMember } from "@/app/actions/teams";
import { StateAction } from "@/components/state-action";
import { RenameTeamForm, ShareCode } from "@/components/team-forms";
import { ButtonLink, Card } from "@/components/ui";
import { brand } from "@/config/brand";
import { requireViewer } from "@/lib/auth";
import { fmtLong, timeLeft } from "@/lib/challenges";
import { siteUrl } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Team" };

export default async function TeamPage({ params, searchParams }: PageProps<"/teams/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const sp = await searchParams;
  const viewer = await requireViewer();
  const supabase = await createClient();

  const { data: teams } = await supabase.rpc("my_teams");
  const team = (teams ?? []).find((t) => t.team_id === id);
  if (!team) notFound();

  const [{ data: roster }, base, now] = await Promise.all([
    supabase.rpc("team_roster", { p_team: id }),
    siteUrl(),
    requestTime(),
  ]);
  const members = roster ?? [];
  const left = timeLeft(team.submission_deadline, now);
  const locked = left === null;
  const canJoin = team.registration_closes_at != null && new Date(team.registration_closes_at).getTime() > now;
  const full = team.team_max != null && team.members >= team.team_max;
  const needed = team.team_min != null ? Math.max(0, team.team_min - team.members) : 0;
  const inviteLink = `${base}/teams?code=${team.invite_code}`;
  const isLast = members.length === 1;

  return (
    <>
      <Link href="/teams" className="text-sm font-semibold text-brand">← Teams</Link>
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{team.name}</h1>
        <p className="text-sm text-muted">
          Team for{" "}
          <Link href={`/challenges/${team.challenge_slug}`} className="font-semibold text-brand">{team.challenge_title}</Link>
        </p>
      </div>

      {sp.new === "1" ? (
        <p role="status" className="rounded-xl border border-brand/20 bg-brand-soft px-4 py-3 text-sm text-brand-strong">
          Team created and registered. You&apos;re the captain. Share the code below with your teammates.
        </p>
      ) : null}

      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold">Submission</h2>
          <p className="text-xs text-muted">
            {locked ? "Deadline passed" : `Deadline ${fmtLong(team.submission_deadline)} · ${left}`}
          </p>
        </div>
        {needed > 0 && !locked ? (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Your team needs {needed} more member{needed > 1 ? "s" : ""} before it can submit (at least {team.team_min}).
          </p>
        ) : null}
        <p className="text-sm text-muted">
          Everyone in the team can work on the draft. {team.is_captain ? "You" : "The captain"} press
          {team.is_captain ? "" : "es"} Submit.
        </p>
        <ButtonLink href={`/challenges/${team.challenge_slug}/submit`}>
          {locked ? "View submission" : "Open team submission"}
        </ButtonLink>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-display text-lg font-bold">
          Members ({team.members} of {team.team_max})
        </h2>
        <ul className="divide-y divide-line">
          {members.map((m) => (
            <li key={m.user_id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="font-medium">
                  {m.full_name}
                  {m.user_id === viewer.id ? <span className="text-muted"> (you)</span> : null}
                </p>
                <p className="text-xs text-muted">{m.is_captain ? "Captain" : `Joined ${fmtLong(m.joined_at)}`}</p>
              </div>
              {team.is_captain && !m.is_captain && !locked ? (
                <div className="flex flex-wrap gap-2">
                  <StateAction
                    action={makeTeamCaptain}
                    fields={{ team_id: id, user_id: m.user_id }}
                    label="Make captain"
                    variant="secondary"
                    confirmText={`Make ${m.full_name} the captain? Only the captain can submit and manage the team.`}
                  />
                  <StateAction
                    action={removeTeamMember}
                    fields={{ team_id: id, user_id: m.user_id }}
                    label="Remove"
                    variant="danger"
                    confirmText={`Remove ${m.full_name} from the team?`}
                  />
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      </Card>

      {!locked && (
        <Card className="space-y-3">
          <h2 className="font-display text-lg font-bold">Invite teammates</h2>
          {!canJoin ? (
            <p className="text-sm text-muted">Registration has closed, so nobody new can join.</p>
          ) : full ? (
            <p className="text-sm text-muted">Your team is full.</p>
          ) : (
            <>
              <p className="text-sm text-muted">
                Teammates sign up, then enter this code on the Teams page, or open the invite link. They must also be
                eligible for the challenge.
              </p>
              <ShareCode
                code={team.invite_code}
                link={inviteLink}
                message={`Join my team "${team.name}" for "${team.challenge_title}" on the ${brand.name}. Code ${team.invite_code}:`}
              />
              {team.is_captain && (
                <StateAction
                  action={newTeamCode}
                  fields={{ team_id: id }}
                  label="Get a new code"
                  variant="secondary"
                  confirmText="Make a new code? The old code and link will stop working."
                />
              )}
            </>
          )}
        </Card>
      )}

      {team.is_captain && !locked && (
        <Card>
          <RenameTeamForm teamId={id} name={team.name} />
        </Card>
      )}

      {!locked && (
        <Card className="space-y-2">
          <h2 className="font-display text-base font-bold">Leave the team</h2>
          <p className="text-sm text-muted">
            {isLast
              ? "You're the only member. Leaving deletes the team and its submission."
              : team.is_captain
                ? "The longest-standing member becomes captain. You'll no longer be entered in this challenge."
                : "You'll no longer be entered in this challenge. You can join another team while registration is open."}
          </p>
          <StateAction
            action={leaveTeam}
            fields={{ team_id: id }}
            label={isLast ? "Leave and delete team" : "Leave team"}
            variant="danger"
            confirmText={
              isLast
                ? "Leave and delete the team? Its submission will be deleted too. This can't be undone."
                : "Leave this team?"
            }
          />
        </Card>
      )}
    </>
  );
}
