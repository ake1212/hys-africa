import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Card, TrackDot } from "@/components/ui";
import { tracks } from "@/config/brand";
import { requireViewer } from "@/lib/auth";
import { isTrackSlug, medal } from "@/lib/challenges";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Leaderboards" };

const fmt = (n: number) => Number(n).toFixed(1);

function Row({ place, me, name, sub, value }: { place: number; me: boolean; name: ReactNode; sub: ReactNode; value: string }) {
  return (
    <li className={`flex items-center justify-between gap-3 py-2.5 ${me ? "font-semibold text-brand-strong" : ""}`}>
      <span className="flex min-w-0 items-center gap-3">
        <span className="w-8 shrink-0 text-center font-display text-lg font-bold">{medal(place)}</span>
        <span className="min-w-0">
          <span className="block truncate">
            {name}
            {me ? " · you" : ""}
          </span>
          <span className="block truncate text-xs font-normal text-muted">{sub}</span>
        </span>
      </span>
      <span className="shrink-0 font-display text-lg font-bold">{value}</span>
    </li>
  );
}

export default async function LeaderboardsPage({ searchParams }: PageProps<"/leaderboards">) {
  const viewer = await requireViewer();
  const { view: viewParam, season: seasonParam } = await searchParams;
  const supabase = await createClient();

  const { data: seasonRows } = await supabase
    .from("seasons")
    .select("id, name, is_active")
    .order("starts_on", { ascending: false });
  const seasons = seasonRows ?? [];
  const season =
    seasons.find((s) => typeof seasonParam === "string" && s.id === seasonParam) ??
    seasons.find((s) => s.is_active) ??
    seasons[0];

  const firstInterest = viewer.profile.interests.find((t) => isTrackSlug(t));
  const view =
    viewParam === "organisations" ? "organisations" : typeof viewParam === "string" && isTrackSlug(viewParam) ? viewParam : (firstInterest ?? tracks[0].slug);

  const [trackRes, orgRes] = await Promise.all([
    season && view !== "organisations" ? supabase.rpc("track_leaderboard", { p_track: view, p_season: season.id }) : Promise.resolve({ data: [] }),
    season && view === "organisations" ? supabase.rpc("organisation_leaderboard", { p_season: season.id }) : Promise.resolve({ data: [] }),
  ]);
  const people = trackRes.data ?? [];
  const orgs = orgRes.data ?? [];

  const q = (v: string) => `/leaderboards?view=${v}${season && !season.is_active ? `&season=${season.id}` : ""}`;
  const chip = (v: string, children: ReactNode) => (
    <Link
      key={v}
      href={q(v)}
      aria-current={view === v ? "page" : undefined}
      className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-medium ${
        view === v ? "bg-ink text-white" : "border border-line bg-surface"
      }`}
    >
      {children}
    </Link>
  );

  return (
    <>
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Leaderboards</h1>
        <p className="text-sm text-muted">
          {season ? season.name : "No season yet"} · from released challenge results only.
        </p>
      </div>

      <nav aria-label="Leaderboard" className="flex gap-2 overflow-x-auto pb-1">
        {tracks.map((t) =>
          chip(t.slug, (
            <>
              <TrackDot slug={t.slug} /> {t.short}
            </>
          )),
        )}
        {chip("organisations", "Organisations")}
      </nav>

      {view === "organisations" ? (
        <Card className="space-y-2">
          <p className="text-xs text-muted">
            Ranked by the average score of their members&apos; entries this season, across all tracks.
          </p>
          {orgs.length ? (
            <ol className="divide-y divide-line text-sm">
              {orgs.map((o) => (
                <Row
                  key={o.organisation_id}
                  place={o.place}
                  me={o.is_mine}
                  name={o.organisation_name}
                  sub={`${o.members} participant${o.members === 1 ? "" : "s"} · ${o.entries} entr${o.entries === 1 ? "y" : "ies"} · best ${fmt(o.best)}`}
                  value={fmt(o.average)}
                />
              ))}
            </ol>
          ) : (
            <p className="py-4 text-sm text-muted">No results yet this season.</p>
          )}
        </Card>
      ) : (
        <Card className="space-y-2">
          <p className="text-xs text-muted">
            League points: the total of each person&apos;s challenge scores in this track this season. Top 100 shown.
          </p>
          {people.length ? (
            <ol className="divide-y divide-line text-sm">
              {people.map((p, i) => (
                <Row
                  key={`${p.place}-${p.full_name}-${i}`}
                  place={p.place}
                  me={p.is_me}
                  name={p.full_name}
                  sub={`${p.organisation_name ? `${p.organisation_name} · ` : ""}${p.challenges} challenge${p.challenges === 1 ? "" : "s"} · best ${fmt(p.best)}`}
                  value={fmt(p.points)}
                />
              ))}
            </ol>
          ) : (
            <p className="py-4 text-sm text-muted">No results in this track yet this season.</p>
          )}
        </Card>
      )}

      {seasons.length > 1 && (
        <p className="text-xs text-muted">
          Other seasons:{" "}
          {seasons
            .filter((s) => s.id !== season?.id)
            .map((s, i) => (
              <span key={s.id}>
                {i ? ", " : ""}
                <Link href={`/leaderboards?view=${view}&season=${s.id}`} className="font-semibold text-brand">
                  {s.name}
                </Link>
              </span>
            ))}
        </p>
      )}
    </>
  );
}
