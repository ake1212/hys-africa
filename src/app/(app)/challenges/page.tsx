import type { Metadata } from "next";
import { tracks } from "@/config/brand";
import { Card, TrackDot } from "@/components/ui";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Challenges" };

export default function ChallengesPage() {
  return (
    <>
      <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Challenges</h1>

      <div className="flex gap-2 overflow-x-auto pb-1">
        <span className="shrink-0 rounded-full bg-ink px-4 py-2 text-sm font-medium text-white">All</span>
        {tracks.map((t) => (
          <span key={t.slug} className="flex shrink-0 items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-sm font-medium">
            <TrackDot slug={t.slug} /> {t.short}
          </span>
        ))}
      </div>

      <div className="space-y-3">
        {tracks.flatMap((t) =>
          t.examples.slice(0, 2).map((e, i) => (
            <Card key={e} className="flex items-start gap-4 p-4">
              <TrackDot slug={t.slug} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{e}</p>
                <p className="text-xs text-muted">
                  {t.short} · Discovery · Individual · {i === 0 ? "Closes Friday" : "Opens Monday"}
                </p>
              </div>
            </Card>
          )),
        )}
      </div>

      <ComingSoon phase={2} title="Real challenges">
        Admins and organisers will create and publish challenges with full briefs, rules,
        deadlines and rewards. You&apos;ll register and submit from here.
      </ComingSoon>
    </>
  );
}
