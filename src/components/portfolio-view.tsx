import Link from "next/link";
import type { ReactNode } from "react";
import { Card, TrackDot } from "@/components/ui";
import { fmtDay, isTrackSlug, ordinal, stageLabels, trackOf } from "@/lib/challenges";
import { certificateLabels, formatCode, type Badge, type CertificateKind } from "@/lib/portfolio";
import type { Enums } from "@/lib/supabase/database.types";

export function BadgeGrid({ badges, showLocked = false }: { badges: Badge[]; showLocked?: boolean }) {
  const shown = showLocked ? badges : badges.filter((b) => b.earned);
  if (!shown.length) return <p className="text-sm text-muted">Badges appear here as results come in.</p>;
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {shown.map((b) => (
        <li
          key={b.key}
          className={`rounded-xl border p-3 ${b.earned ? "border-brand/30 bg-brand-soft" : "border-line bg-paper opacity-60"}`}
          title={b.detail}
        >
          <p className="text-xl" aria-hidden>
            {b.earned ? b.icon : "🔒"}
          </p>
          <p className="text-sm font-semibold">{b.label}</p>
          <p className="text-xs text-muted">{b.detail}</p>
          <span className="sr-only">{b.earned ? "Earned" : "Not earned yet"}</span>
        </li>
      ))}
    </ul>
  );
}

export type PortfolioEntry = {
  slug: string;
  title: string;
  track_slug: string;
  stage: Enums<"challenge_stage">;
  season_name: string | null;
  released_at: string;
  place: number | null;
  entries: number | null;
  total: number | null;
  team_name: string | null;
  advanced: boolean;
  peoples_choice: boolean;
  feedback: string[];
  certificate_code: string | null;
  certificate_kind: CertificateKind | null;
};

export function EntryCard({
  item,
  linkToChallenge,
  feedbackLimit = 2,
  footer,
  muted = false,
}: {
  item: PortfolioEntry;
  linkToChallenge: boolean;
  feedbackLimit?: number;
  footer?: ReactNode;
  muted?: boolean;
}) {
  const track = trackOf(item.track_slug);
  return (
    <Card className={`space-y-3 ${muted ? "opacity-60" : ""}`}>
      <div className="space-y-1">
        <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
          {isTrackSlug(item.track_slug) && <TrackDot slug={item.track_slug} />}
          {track?.short ?? item.track_slug} · {stageLabels[item.stage]}
          {item.season_name ? ` · ${item.season_name}` : ""} · {fmtDay(item.released_at)}
        </p>
        <h3 className="font-display text-lg font-bold leading-snug">
          {linkToChallenge ? (
            <Link href={`/challenges/${item.slug}`} className="hover:text-brand">
              {item.title}
            </Link>
          ) : (
            item.title
          )}
        </h3>
        {item.team_name && <p className="text-sm text-muted">With team {item.team_name}</p>}
      </div>

      <div className="flex flex-wrap gap-2 text-xs font-semibold">
        {item.place != null && item.entries != null && (
          <span className="rounded-full bg-accent-soft px-3 py-1">
            {ordinal(item.place)} of {item.entries}
          </span>
        )}
        {item.total != null && (
          <span className="rounded-full bg-paper px-3 py-1">{Number(item.total).toFixed(1)} / 100</span>
        )}
        {item.advanced && <span className="rounded-full bg-brand-soft px-3 py-1 text-brand-strong">Moved up a stage</span>}
        {item.peoples_choice && <span className="rounded-full bg-red-50 px-3 py-1 text-red-800">People&apos;s Choice</span>}
      </div>

      {item.feedback.length > 0 && (
        <ul className="space-y-2">
          {item.feedback.slice(0, feedbackLimit).map((f, i) => (
            <li key={i} className="border-l-2 border-brand/40 pl-3 text-sm italic text-muted">
              &ldquo;{f}&rdquo;
            </li>
          ))}
        </ul>
      )}

      {(item.certificate_code || footer) && (
        <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
          {item.certificate_code && item.certificate_kind && (
            <Link
              href={`/verify/${item.certificate_code}`}
              className="inline-flex min-h-9 items-center gap-1 rounded-full border border-line px-3 text-xs font-semibold hover:border-brand hover:text-brand"
            >
              {certificateLabels[item.certificate_kind].icon} {certificateLabels[item.certificate_kind].short} certificate ·{" "}
              {formatCode(item.certificate_code)}
            </Link>
          )}
          {footer}
        </div>
      )}
    </Card>
  );
}
