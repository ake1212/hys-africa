import type { Metadata } from "next";
import Link from "next/link";
import { Card, Container, Eyebrow } from "@/components/ui";
import { brand } from "@/config/brand";
import { getViewer } from "@/lib/auth";
import { fmtDay, ordinal, stageLabels, trackOf } from "@/lib/challenges";
import { certificateLabels, formatCode, isCertificateCode, normaliseCode } from "@/lib/portfolio";
import { createClient } from "@/lib/supabase/server";
import { LookUpForm, RevokeForm } from "../verify-forms";

export const metadata: Metadata = {
  title: "Certificate check",
  robots: { index: false, follow: false },
};

function NotFound({ code }: { code: string }) {
  return (
    <Container className="max-w-xl space-y-4 py-10">
      <Card className="space-y-2 border-red-200 bg-red-50">
        <p className="text-2xl" aria-hidden>
          ⚠️
        </p>
        <h1 className="font-display text-xl font-bold">No certificate has this code</h1>
        <p className="text-sm">
          We couldn&apos;t find a {brand.name} certificate with the code{" "}
          <span className="font-mono font-semibold">{code || "(empty)"}</span>. Check it was typed correctly. If it
          still isn&apos;t found, the certificate is not genuine.
        </p>
      </Card>
      <Card>
        <LookUpForm />
      </Card>
    </Container>
  );
}

export default async function CertificateCheckPage({ params }: PageProps<"/verify/[code]">) {
  const code = normaliseCode(decodeURIComponent((await params).code));
  if (!isCertificateCode(code)) return <NotFound code={code.slice(0, 20)} />;

  const supabase = await createClient();
  const [{ data }, viewer] = await Promise.all([supabase.rpc("verify_certificate", { p_code: code }), getViewer()]);
  const k = data?.[0];
  if (!k) return <NotFound code={formatCode(code)} />;

  const label = certificateLabels[k.kind];
  const revoked = !!k.revoked_at;
  const facts: [string, string][] = [
    ["Awarded to", k.recipient_name],
    ["Challenge", k.challenge_title],
    ["Track", trackOf(k.track_slug).name],
    ["Stage", stageLabels[k.stage]],
    ...(k.season_name ? ([["Season", k.season_name]] as [string, string][]) : []),
    ...(k.team_name ? ([["Team", k.team_name]] as [string, string][]) : []),
    ...(k.place != null && k.entries != null
      ? ([["Result", `${ordinal(k.place)} of ${k.entries}`]] as [string, string][])
      : []),
    ...(k.organisation_name ? ([["Organisation", k.organisation_name]] as [string, string][]) : []),
    ["Issued", fmtDay(k.issued_at)],
    ["Code", formatCode(k.code)],
  ];

  return (
    <Container className="max-w-xl space-y-4 py-10">
      <Card className={`space-y-2 ${revoked ? "border-red-200 bg-red-50" : "border-brand/30 bg-brand-soft"}`}>
        <p className="text-2xl" aria-hidden>
          {revoked ? "⛔" : "✅"}
        </p>
        <Eyebrow>{brand.name}</Eyebrow>
        <h1 className="font-display text-xl font-bold">
          {revoked ? "This certificate has been revoked" : "This certificate is genuine"}
        </h1>
        <p className="text-sm">
          {revoked
            ? `It was issued by ${brand.name} but withdrawn on ${fmtDay(k.revoked_at)}.`
            : `${label.title}, issued by ${brand.name}. The details below come straight from our records.`}
        </p>
        {revoked && k.revoke_reason && <p className="text-sm font-semibold">Reason: {k.revoke_reason}</p>}
      </Card>

      <Card>
        <dl className="divide-y divide-line text-sm">
          {facts.map(([term, value]) => (
            <div key={term} className="flex justify-between gap-4 py-2">
              <dt className="text-muted">{term}</dt>
              <dd className="text-right font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>

      {k.is_mine && !revoked && (
        <Card className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm">This is your certificate.</p>
          <a
            href={`/certificates/${k.code}/pdf`}
            className="inline-flex min-h-11 items-center rounded-full bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-strong"
          >
            Download PDF
          </a>
        </Card>
      )}

      {viewer?.isAdmin && !revoked && (
        <Card className="space-y-2">
          <p className="text-sm text-muted">Admin: revoke only if the certificate was issued in error or for work that broke the rules.</p>
          <RevokeForm code={k.code} />
        </Card>
      )}

      <p className="text-center text-sm">
        <Link href="/verify" className="font-semibold text-brand">
          Check another certificate
        </Link>
      </p>
    </Container>
  );
}
