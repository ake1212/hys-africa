import type { Metadata } from "next";
import Link from "next/link";
import { tracks } from "@/config/brand";
import { ButtonLink, Card, TrackBar } from "@/components/ui";
import { ComingSoon } from "@/components/coming-soon";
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
            An HYS Africa admin will give you a judge or organiser role. You&apos;ll see your tools
            here as soon as they do.
          </p>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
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
            <ComingSoon phase={4} title="Judging">
              Submissions assigned to you will appear here for scoring.
            </ComingSoon>
          )}
        </div>
      )}
    </>
  );
}

function ParticipantHome({ viewer }: { viewer: Viewer }) {
  const myTracks = tracks.filter((t) => viewer.profile.interests.includes(t.slug));
  return (
    <>
      <section className="space-y-1">
        <p className="text-sm text-muted">Habari, {firstName(viewer)} 👋</p>
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Your league so far</h1>
      </section>

      <section className="grid grid-cols-3 gap-3">
        {[
          { label: "Challenges done", value: "0" },
          { label: "Best score", value: "–" },
          { label: "Discovery League", value: "Lvl 1" },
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

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold">Your tracks</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {myTracks.map((t) => (
            <Card key={t.slug} className="space-y-2 p-4">
              <TrackBar slug={t.slug} />
              <p className="font-semibold leading-snug">{t.name}</p>
              <p className="text-xs text-muted">{t.blurb}</p>
            </Card>
          ))}
        </div>
      </section>

      <ComingSoon phase={2} title="This week's challenges">
        When the first discovery challenges are published, they&apos;ll appear here, starting
        with your tracks.
      </ComingSoon>
    </>
  );
}

export default async function AppHomePage() {
  const viewer = await requireViewer();
  return viewer.isStaff ? <StaffHome viewer={viewer} /> : <ParticipantHome viewer={viewer} />;
}
