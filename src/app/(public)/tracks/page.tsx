import type { Metadata } from "next";
import { tracks } from "@/config/brand";
import { PageHeader } from "@/components/page-header";
import { Container, TrackBar } from "@/components/ui";

export const metadata: Metadata = { title: "Tracks" };

const everyChallengeHas = [
  "A clearly defined problem",
  "Who is affected",
  "Background and constraints",
  "Materials, data or tools you can use",
  "What to submit",
  "Time and resource limits",
  "Safety requirements",
  "How it is scored",
  "Learning resources",
  "What could happen next",
];

export default function TracksPage() {
  return (
    <>
      <PageHeader eyebrow="Pilot tracks" title="Real problems from Kenyan communities">
        The pilot opens with three tracks. More will follow as partners join.
      </PageHeader>

      <Container className="space-y-6 py-12">
        {tracks.map((t) => (
          <section key={t.slug} className="grid gap-6 rounded-2xl border border-line bg-surface p-6 md:grid-cols-[1fr_1.2fr]">
            <div className="space-y-3">
              <TrackBar slug={t.slug} />
              <h2 className="font-display text-2xl font-bold">{t.name}</h2>
              <p className="text-muted">{t.blurb}</p>
            </div>
            <div>
              <p className="mb-2 text-sm font-semibold text-muted">Example challenges</p>
              <ul className="space-y-2">
                {t.examples.map((e) => (
                  <li key={e} className="rounded-xl bg-paper px-4 py-3 text-sm font-medium">
                    {e}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ))}

        <section className="space-y-4 pt-6">
          <h2 className="font-display text-2xl font-bold">Every challenge tells you</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {everyChallengeHas.map((x) => (
              <li key={x} className="flex gap-3 text-sm">
                <span aria-hidden="true" className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand" />
                {x}
              </li>
            ))}
          </ul>
        </section>
      </Container>
    </>
  );
}
