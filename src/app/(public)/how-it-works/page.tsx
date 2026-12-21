import type { Metadata } from "next";
import { stages } from "@/config/brand";
import { PageHeader } from "@/components/page-header";
import { ButtonLink, Card, Container } from "@/components/ui";

export const metadata: Metadata = { title: "How it works" };

const journey = [
  { title: "Join and build your profile", text: "Sign up free with your email and tell us about yourself." },
  { title: "Take the interests & skills check", text: "A short quiz that helps us suggest the right first challenge." },
  { title: "Enter a discovery challenge", text: "Weekly practical problems you can solve with what you have." },
  { title: "Get scores and feedback", text: "Every submission is scored on the same open rubric, with written comments." },
  { title: "Qualify for your institution or community round", text: "Top performers move up each month." },
  { title: "Form or join a team", text: "Teams of 3–5 people with different strengths take on bigger problems." },
  { title: "Advance through regional and national rounds", text: "Present and defend your solution in front of partners." },
  { title: "Build a verified portfolio", text: "Your challenges, scores and certificates in one place: private, or public if you choose." },
  { title: "Step into an opportunity", text: "Internships, apprenticeships, training and enterprise support for selected participants." },
];

export default function HowItWorksPage() {
  return (
    <>
      <PageHeader eyebrow="How it works" title="A league that runs all year, not a one-off event">
        Compete, learn, get verified and reach opportunity. Every round leaves you with something
        useful, whether or not you win.
      </PageHeader>

      <Container className="grid gap-12 py-12 lg:grid-cols-2">
        <section className="space-y-5">
          <h2 className="font-display text-2xl font-bold">Your journey</h2>
          <ol className="space-y-3">
            {journey.map((j, i) => (
              <li key={j.title} className="flex gap-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand font-display text-sm font-bold text-white">
                  {i + 1}
                </span>
                <div>
                  <p className="font-semibold">{j.title}</p>
                  <p className="text-sm text-muted">{j.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="space-y-5">
          <h2 className="font-display text-2xl font-bold">The stages</h2>
          <div className="space-y-3">
            {stages.map((s) => (
              <Card key={s.name} className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-brand">
                  {s.when} · {s.who}
                </p>
                <p className="font-display text-lg font-bold">{s.name}</p>
                <p className="text-sm text-muted">{s.purpose}</p>
              </Card>
            ))}
          </div>
          <Card className="space-y-2 bg-accent-soft">
            <p className="font-display text-lg font-bold">Didn&apos;t advance? You&apos;re still in.</p>
            <p className="text-sm text-muted">
              You join the Development League, get learning recommendations and can qualify again
              in the next cycle. No one is eliminated for good.
            </p>
          </Card>
          <p className="text-sm text-muted">
            Before registration opens, every challenge publishes its eligibility rules, how many
            people advance, judging criteria, timeline and rewards.
          </p>
        </section>
      </Container>

      <Container>
        <ButtonLink href="/join">Join the league</ButtonLink>
      </Container>
    </>
  );
}
