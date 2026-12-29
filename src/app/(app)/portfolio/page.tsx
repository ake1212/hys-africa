import type { Metadata } from "next";
import Link from "next/link";
import { resetPortfolioLink, setPortfolioHidden } from "@/app/actions/portfolio";
import { BadgeGrid, EntryCard } from "@/components/portfolio-view";
import { StateAction } from "@/components/state-action";
import { ButtonLink, Card } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { badgesFor, certificateLabels, formatCode } from "@/lib/portfolio";
import { siteUrl } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import { CopyLink, ShareSettingsForm } from "./portfolio-forms";

export const metadata: Metadata = { title: "Portfolio" };

export default async function PortfolioPage() {
  await requireViewer();
  const supabase = await createClient();
  const [{ data: settingsRows, error }, { data: itemRows }] = await Promise.all([
    supabase.rpc("my_portfolio_settings"),
    supabase.rpc("my_portfolio_items"),
  ]);
  if (error) throw new Error(error.message);
  const settings = settingsRows?.[0];
  const items = itemRows ?? [];
  const hidden = new Set(settings?.hidden_challenges ?? []);
  const shareUrl = settings ? `${await siteUrl()}/p/${settings.share_token}` : "";
  const badges = badgesFor(items);
  const certificates = items.filter((i) => i.certificate_code && i.certificate_kind);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Portfolio</h1>
        <span
          className={`rounded-full border px-3 py-1 text-xs font-semibold ${
            settings?.is_public ? "border-brand/30 bg-brand-soft text-brand-strong" : "border-line bg-surface text-muted"
          }`}
        >
          {settings?.is_public ? "🔗 Shared by link" : "🔒 Private"}
        </span>
      </div>

      <Card className="space-y-4">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-bold">Sharing</h2>
          <p className="text-sm text-muted">
            {settings?.is_public
              ? "Anyone with your link can see your shared page. You choose what it shows."
              : "Only you can see your portfolio. Turn on a share link to show employers, mentors or sponsors."}
          </p>
        </div>
        {settings?.is_public && (
          <div className="space-y-2">
            <CopyLink url={shareUrl} />
            <div className="flex flex-wrap gap-2">
              <ButtonLink href={`/p/${settings.share_token}`} variant="secondary" target="_blank">
                See what others see
              </ButtonLink>
              <StateAction
                action={resetPortfolioLink}
                fields={{}}
                label="Make a new link"
                variant="secondary"
                confirmText="Make a new link? Anyone with the old link will no longer be able to see your portfolio."
              />
            </div>
          </div>
        )}
        {settings && (
          <ShareSettingsForm
            isPublic={settings.is_public}
            bio={settings.bio}
            showScores={settings.show_scores}
            showFeedback={settings.show_feedback}
          />
        )}
      </Card>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold">Badges</h2>
        <BadgeGrid badges={badges} showLocked />
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold">Certificates</h2>
        {certificates.length ? (
          <ul className="space-y-2">
            {certificates.map((c) => {
              const label = certificateLabels[c.certificate_kind!];
              return (
                <li key={c.certificate_code}>
                  <Card className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold">
                        {label.icon} {label.title}
                      </p>
                      <p className="truncate text-sm text-muted">
                        {c.title} · Code {formatCode(c.certificate_code!)}
                      </p>
                      {c.certificate_revoked && <p className="text-sm font-semibold text-red-700">Revoked</p>}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {!c.certificate_revoked && (
                        <a
                          href={`/certificates/${c.certificate_code}/pdf`}
                          className="inline-flex min-h-11 items-center rounded-full bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-strong"
                        >
                          Download PDF
                        </a>
                      )}
                      <ButtonLink href={`/verify/${c.certificate_code}`} variant="secondary">
                        Verify page
                      </ButtonLink>
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        ) : (
          <Card>
            <p className="text-sm text-muted">
              You get a certificate for every challenge you complete, once its results are released.{" "}
              <Link href="/challenges" className="font-semibold text-brand">
                Find a challenge
              </Link>
            </p>
          </Card>
        )}
      </section>

      <section className="space-y-3">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-bold">Completed challenges</h2>
          {items.length > 0 && (
            <p className="text-sm text-muted">Hide any you don&apos;t want on your shared page. They stay here for you.</p>
          )}
        </div>
        {items.length ? (
          <ul className="space-y-3">
            {items.map((i) => {
              const isHidden = hidden.has(i.challenge_id);
              return (
                <li key={i.challenge_id}>
                  <EntryCard
                    item={i}
                    linkToChallenge
                    muted={isHidden}
                    footer={
                      <>
                        <Link
                          href={`/challenges/${i.slug}/result`}
                          className="inline-flex min-h-9 items-center rounded-full border border-line px-3 text-xs font-semibold hover:border-brand hover:text-brand"
                        >
                          Full result
                        </Link>
                        <StateAction
                          action={setPortfolioHidden}
                          fields={{ challenge_id: i.challenge_id, hidden: isHidden ? "0" : "1" }}
                          label={isHidden ? "Show on shared page" : "Hide from shared page"}
                          variant="secondary"
                          className="[&_button]:min-h-9 [&_button]:px-3 [&_button]:text-xs"
                        />
                      </>
                    }
                  />
                </li>
              );
            })}
          </ul>
        ) : (
          <Card>
            <p className="text-sm text-muted">
              Challenges appear here once their results are released, with your place, score and the judges&apos; feedback.
            </p>
          </Card>
        )}
      </section>
    </>
  );
}
