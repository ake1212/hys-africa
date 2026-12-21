import Link from "next/link";
import { brand, stages, tracks } from "@/config/brand";
import { ButtonLink, Card, Container, Eyebrow, TrackBar } from "@/components/ui";

const loop = [
  { step: "Compete", text: "Solve real problems in weekly challenges, alone at first and later in a team." },
  { step: "Learn", text: "Get scores and written feedback from trained judges on every submission." },
  { step: "Get verified", text: "Build a portfolio and certificates that show what you can actually do." },
  { step: "Reach opportunity", text: "Move up the league toward mentors, internships, training and enterprise support." },
];

const promises = [
  "Free to join, always",
  "Feedback on every submission, not just for winners",
  "No one is knocked out for good",
  "Same open scoring rules for everyone",
];

export default function HomePage() {
  return (
    <>
      {/* Hero */}
      <section className="border-b border-line bg-[radial-gradient(ellipse_at_top_right,var(--accent-soft),transparent_60%)]">
        <Container className="grid gap-10 py-12 sm:py-20 lg:grid-cols-[1.2fr_1fr] lg:items-center">
          <div className="space-y-6">
            <Eyebrow>{brand.name} · Pilot in {brand.pilot.country}</Eyebrow>
            <h1 className="font-display text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">
              Show what you can do.
              <span className="block text-brand">Grow what you can build.</span>
            </h1>
            <p className="max-w-xl text-lg text-muted">
              A year-round talent league for young people aged {brand.pilot.minAge}–{brand.pilot.maxAge}.
              Solve practical problems, get real feedback and build a verified portfolio that
              opens doors to work, training and enterprise.
            </p>
            <div className="flex flex-wrap gap-3">
              <ButtonLink href="/join">Join the league, it&apos;s free</ButtonLink>
              <ButtonLink href="/how-it-works" variant="secondary">
                How it works
              </ButtonLink>
            </div>
          </div>

          <Card className="space-y-4 shadow-[0_12px_40px_-20px_rgba(11,110,79,0.35)]">
            <p className="text-sm font-semibold text-muted">This week&apos;s discovery challenges</p>
            {tracks.map((t) => (
              <div key={t.slug} className="space-y-2">
                <TrackBar slug={t.slug} />
                <p className="font-semibold">{t.examples[0]}</p>
                <p className="text-sm text-muted">{t.name}</p>
              </div>
            ))}
            <p className="rounded-xl bg-brand-soft px-3 py-2 text-xs text-brand-strong">
              Sample challenges. Real ones open when the pilot launches.
            </p>
          </Card>
        </Container>
      </section>

      {/* The loop */}
      <section>
        <Container className="space-y-8 py-14">
          <div className="max-w-2xl space-y-3">
            <Eyebrow>More than a competition</Eyebrow>
            <h2 className="font-display text-3xl font-bold tracking-tight">
              Every challenge moves you forward
            </h2>
          </div>
          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {loop.map((item, i) => (
              <li key={item.step}>
                <Card className="h-full space-y-2">
                  <span className="font-display text-3xl font-bold text-accent">{i + 1}</span>
                  <p className="font-display text-lg font-bold">{item.step}</p>
                  <p className="text-sm text-muted">{item.text}</p>
                </Card>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* Tracks */}
      <section className="border-y border-line bg-surface">
        <Container className="space-y-8 py-14">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl space-y-3">
              <Eyebrow>Pilot tracks</Eyebrow>
              <h2 className="font-display text-3xl font-bold tracking-tight">Three ways to make a difference</h2>
            </div>
            <Link href="/tracks" className="text-sm font-semibold text-brand hover:underline">
              See example challenges →
            </Link>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {tracks.map((t) => (
              <div key={t.slug} className="space-y-3 rounded-2xl border border-line p-5">
                <TrackBar slug={t.slug} />
                <h3 className="font-display text-xl font-bold">{t.name}</h3>
                <p className="text-sm text-muted">{t.blurb}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* League ladder */}
      <section>
        <Container className="space-y-8 py-14">
          <div className="max-w-2xl space-y-3">
            <Eyebrow>The league</Eyebrow>
            <h2 className="font-display text-3xl font-bold tracking-tight">Start alone. Rise as a team.</h2>
            <p className="text-muted">
              Early rounds show what you can do on your own. Later rounds test how well you work
              with others. If you don&apos;t advance this time, you stay in the Development League
              and try again next cycle.
            </p>
          </div>
          <ol className="relative space-y-3 border-l-2 border-brand-soft pl-6">
            {stages.map((s, i) => (
              <li key={s.name} className="relative">
                <span className="absolute -left-[31px] top-4 flex h-4 w-4 items-center justify-center rounded-full border-2 border-brand bg-paper" />
                <Card className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <p className="font-display text-lg font-bold">
                      <span className="text-muted">{i + 1}. </span>
                      {s.name}
                    </p>
                    <p className="text-sm text-muted">{s.purpose}</p>
                  </div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-brand">
                    {s.when} · {s.who}
                  </p>
                </Card>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* Promises + CTA */}
      <section>
        <Container className="pb-6">
          <div className="grid gap-8 rounded-3xl bg-brand p-8 text-white sm:p-12 lg:grid-cols-2">
            <div className="space-y-4">
              <h2 className="font-display text-3xl font-bold tracking-tight">Our promise to every participant</h2>
              <ButtonLink href="/join" variant="accent">
                Join the league
              </ButtonLink>
            </div>
            <ul className="space-y-3">
              {promises.map((p) => (
                <li key={p} className="flex gap-3">
                  <span aria-hidden="true" className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent" />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </section>
    </>
  );
}
