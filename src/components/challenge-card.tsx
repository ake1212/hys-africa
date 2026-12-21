import Link from "next/link";
import type { ReactNode } from "react";
import { Card, TrackDot } from "@/components/ui";
import type { TrackSlug } from "@/config/brand";
import {
  challengePhase,
  entryModeLabels,
  phaseLabel,
  phaseTone,
  stageLabels,
  trackOf,
  type ChallengeStatus,
  type EntryMode,
  type Stage,
} from "@/lib/challenges";

export type ChallengeSummary = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  status: ChallengeStatus;
  stage: Stage;
  track_slug: string;
  entry_mode: EntryMode;
  registration_opens_at: string | null;
  registration_closes_at: string | null;
  submission_deadline: string | null;
  results_at: string | null;
  results_released_at: string | null;
  organisations: { name: string } | null;
};

export const challengeSummaryColumns =
  "id, slug, title, summary, status, stage, track_slug, entry_mode, registration_opens_at, registration_closes_at, submission_deadline, results_at, results_released_at, organisations(name)";

export function PhaseChip({ c, now }: { c: ChallengeSummary; now: number }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${phaseTone[challengePhase(c, now)]}`}>
      {phaseLabel(c, now)}
    </span>
  );
}

export function ChallengeCard({
  c,
  href,
  now,
  aside,
}: {
  c: ChallengeSummary;
  href: string;
  now: number;
  aside?: ReactNode;
}) {
  const track = trackOf(c.track_slug);
  return (
    <Link href={href} className="block">
      <Card className="flex items-start gap-4 p-4 hover:border-brand">
        <span className="mt-1.5">
          <TrackDot slug={track.slug as TrackSlug} />
        </span>
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="font-semibold leading-snug">{c.title}</p>
          {c.summary ? <p className="line-clamp-2 text-sm text-muted">{c.summary}</p> : null}
          <p className="text-xs text-muted">
            {track.short} · {stageLabels[c.stage]} · {entryModeLabels[c.entry_mode]}
            {c.organisations?.name ? ` · ${c.organisations.name}` : ""}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <PhaseChip c={c} now={now} />
            {aside}
          </div>
        </div>
      </Card>
    </Link>
  );
}
