import type { Metadata } from "next";
import { rubric } from "@/config/brand";
import { PageHeader } from "@/components/page-header";
import { Card, Container } from "@/components/ui";

export const metadata: Metadata = { title: "Fair judging" };

const safeguards = [
  "Every judge uses the same scoring rubric",
  "Scores and written feedback are recorded for every entry",
  "Live demonstrations or short oral defences at advanced stages",
  "Judges declare any conflict of interest",
  "Checks for copied or misrepresented work",
  "A clear appeals process",
  "Results and tie-break rules are published",
  "Sponsors can never buy a place in the next round",
];

export default function FairJudgingPage() {
  return (
    <>
      <PageHeader eyebrow="Fair judging" title="Scored on what you can do, not who you know">
        Public votes reward popularity and strong internet access. So the main competition uses
        a transparent 100-point assessment. Public voting only decides a separate People&apos;s
        Choice award.
      </PageHeader>

      <Container className="grid gap-10 py-12 lg:grid-cols-[1.3fr_1fr]">
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-bold">The 100-point rubric</h2>
          <Card className="divide-y divide-line p-0">
            {rubric.map((r) => (
              <div key={r.area} className="flex items-center gap-4 px-5 py-3.5">
                <div className="flex-1">
                  <p className="text-sm font-medium">{r.area}</p>
                  <div className="mt-2 h-1.5 rounded-full bg-paper">
                    <div className="h-1.5 rounded-full bg-brand" style={{ width: `${(r.weight / 25) * 100}%` }} />
                  </div>
                </div>
                <span className="w-10 text-right font-display text-xl font-bold">{r.weight}</span>
              </div>
            ))}
            <div className="flex items-center justify-between bg-brand-soft px-5 py-3.5 font-semibold">
              <span>Total</span>
              <span className="font-display text-xl">100</span>
            </div>
          </Card>
        </section>

        <section className="space-y-4">
          <h2 className="font-display text-2xl font-bold">Safeguards</h2>
          <ul className="space-y-3">
            {safeguards.map((s) => (
              <li key={s} className="flex gap-3 text-sm">
                <span aria-hidden="true" className="mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-brand text-[10px] text-white">✓</span>
                {s}
              </li>
            ))}
          </ul>
        </section>
      </Container>
    </>
  );
}
