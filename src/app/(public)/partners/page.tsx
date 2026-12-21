import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { Card, Container } from "@/components/ui";
import { brand } from "@/config/brand";

export const metadata: Metadata = { title: "For partners" };

const groups = [
  {
    who: "Schools, colleges & training centres",
    points: [
      "Ready-made challenge templates you can adapt",
      "Manage participants, teams, judges and events in one place",
      "Practical assessment beyond exams",
      "Institution leaderboards and progress reports",
    ],
  },
  {
    who: "Community groups",
    points: [
      "Include young people outside formal education",
      "Run local challenges based on community needs",
      "Team formation and mentorship support",
      "Pilot useful local solutions",
    ],
  },
  {
    who: "Sponsors & employers",
    points: [
      "A structured way to support youth development",
      "Sponsor a challenge track or season",
      "A pipeline to internships, apprenticeships and recruitment",
      "Reports on participation and outcomes",
    ],
  },
];

export default function PartnersPage() {
  return (
    <>
      <PageHeader eyebrow="For partners" title="Run your own league, or back the flagship one">
        {brand.name} runs the flagship competition. Schools, institutions, companies and community
        groups can organise their own qualifiers on the same platform.
      </PageHeader>
      <Container className="grid gap-4 py-12 md:grid-cols-3">
        {groups.map((g) => (
          <Card key={g.who} className="space-y-4">
            <h2 className="font-display text-xl font-bold">{g.who}</h2>
            <ul className="space-y-2 text-sm text-muted">
              {g.points.map((p) => (
                <li key={p} className="flex gap-2">
                  <span aria-hidden="true" className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                  {p}
                </li>
              ))}
            </ul>
          </Card>
        ))}
        <p className="text-sm text-muted md:col-span-3">
          Sponsors may support challenges and provide experts, but commercial interests never
          influence judging. Partner sign-up opens with the pilot.
        </p>
      </Container>
    </>
  );
}
