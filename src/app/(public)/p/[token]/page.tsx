import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BadgeGrid, EntryCard } from "@/components/portfolio-view";
import { Card, Container, Eyebrow } from "@/components/ui";
import { brand, skillOptions } from "@/config/brand";
import { fmtDay, isTrackSlug, trackOf } from "@/lib/challenges";
import { badgesFor, isShareToken } from "@/lib/portfolio";
import { createClient } from "@/lib/supabase/server";

// Shared links are for the people they're sent to, not for search engines.
export const metadata: Metadata = {
  title: "Portfolio",
  robots: { index: false, follow: false },
};

const skillLabel = new Map<string, string>(skillOptions.map((s) => [s.key, s.label]));

export default async function SharedPortfolioPage({ params }: PageProps<"/p/[token]">) {
  const { token } = await params;
  if (!isShareToken(token)) notFound();
  const supabase = await createClient();
  const [{ data: who }, { data: itemRows }] = await Promise.all([
    supabase.rpc("public_portfolio", { p_token: token }),
    supabase.rpc("public_portfolio_items", { p_token: token }),
  ]);
  const p = who?.[0];
  if (!p) notFound();
  const items = itemRows ?? [];
  const badges = badgesFor(items).filter((b) => b.earned);
  const skills = p.skills.map((s) => skillLabel.get(s)).filter(Boolean);
  const interests = p.interests.filter(isTrackSlug).map((t) => trackOf(t).name);
  const certificates = items.filter((i) => i.certificate_code).length;

  return (
    <Container className="max-w-3xl space-y-6 py-10">
      <div className="space-y-2">
        <Eyebrow>{brand.name} portfolio</Eyebrow>
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{p.full_name}</h1>
        <p className="text-sm text-muted">
          {[p.organisation_name, p.county ? `${p.county} County` : null, `Member since ${fmtDay(p.member_since)}`]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {p.bio && <p className="text-base">{p.bio}</p>}
      </div>

      <div className="grid grid-cols-3 gap-2 text-center">
        <Card className="p-3">
          <p className="font-display text-2xl font-bold">{items.length}</p>
          <p className="text-xs text-muted">Challenges completed</p>
        </Card>
        <Card className="p-3">
          <p className="font-display text-2xl font-bold">{certificates}</p>
          <p className="text-xs text-muted">Certificates</p>
        </Card>
        <Card className="p-3">
          <p className="font-display text-2xl font-bold">{badges.length}</p>
          <p className="text-xs text-muted">Badges</p>
        </Card>
      </div>

      {(skills.length > 0 || interests.length > 0) && (
        <div className="space-y-2">
          {interests.length > 0 && (
            <p className="text-sm">
              <span className="font-semibold">Interested in:</span> {interests.join(", ")}
            </p>
          )}
          {skills.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {skills.map((s) => (
                <li key={s} className="rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium">
                  {s}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {badges.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold">Badges</h2>
          <BadgeGrid badges={badges} />
        </section>
      )}

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold">Challenges</h2>
        {items.length ? (
          <ul className="space-y-3">
            {items.map((i) => (
              <li key={i.slug}>
                <EntryCard item={i} linkToChallenge={false} feedbackLimit={3} />
              </li>
            ))}
          </ul>
        ) : (
          <Card>
            <p className="text-sm text-muted">No completed challenges to show yet.</p>
          </Card>
        )}
      </section>

      <p className="text-xs text-muted">
        Results come from independent judges using a published 100-point rubric. Each certificate can be checked on
        its verification page.
      </p>
    </Container>
  );
}
