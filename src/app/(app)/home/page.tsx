import type { Metadata } from "next";
import Link from "next/link";
import { tracks } from "@/config/brand";
import { Card, TrackBar } from "@/components/ui";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Home" };

export default function AppHomePage() {
  return (
    <>
      <section className="space-y-1">
        <p className="text-sm text-muted">Habari, Amani 👋</p>
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Ready for this week&apos;s challenge?</h1>
      </section>

      <section className="grid grid-cols-3 gap-3">
        {[
          { label: "Challenges done", value: "3" },
          { label: "Best score", value: "78" },
          { label: "Discovery League", value: "Lvl 1" },
        ].map((s) => (
          <Card key={s.label} className="p-4">
            <p className="font-display text-2xl font-bold">{s.value}</p>
            <p className="text-xs text-muted">{s.label}</p>
          </Card>
        ))}
      </section>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-lg font-bold">Open this week</h2>
          <Link href="/challenges" className="text-sm font-semibold text-brand">See all</Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {tracks.map((t, i) => (
            <Card key={t.slug} className="space-y-2 p-4">
              <TrackBar slug={t.slug} />
              <p className="text-xs font-medium text-muted">{t.short}</p>
              <p className="font-semibold leading-snug">{t.examples[0]}</p>
              <p className="text-xs text-muted">Closes in {i + 2} days</p>
            </Card>
          ))}
        </div>
      </section>

      <ComingSoon phase={4} title="Your latest feedback">
        Scores and written feedback from judges will show here as soon as results are released.
      </ComingSoon>
    </>
  );
}
