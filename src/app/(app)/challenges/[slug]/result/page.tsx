import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChallengeCard } from "@/components/challenge-card";
import { ButtonLink, Card } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { appealReasonLabels, fmtLong, ordinal } from "@/lib/challenges";
import { certificateLabels, formatCode } from "@/lib/portfolio";
import { recommendedChallenges } from "@/lib/recommend";
import type { Json } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { requestTime } from "@/lib/time";
import { AppealForm } from "./appeal-form";

export const metadata: Metadata = { title: "Your result" };

type CriterionResult = { name: string; max_points: number; average: number };

function parseCriteria(v: Json): CriterionResult[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((x) => {
    if (!x || typeof x !== "object" || Array.isArray(x)) return [];
    const name = typeof x.name === "string" ? x.name : "";
    const max = Number(x.max_points);
    const avg = Number(x.average);
    return name && Number.isFinite(max) && Number.isFinite(avg) ? [{ name, max_points: max, average: avg }] : [];
  });
}

const parseFeedback = (v: Json) =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim().length > 0) : [];

export default async function ResultPage({ params }: PageProps<"/challenges/[slug]/result">) {
  const { slug } = await params;
  if (!/^[a-z0-9-]{3,64}$/.test(slug)) notFound();
  const viewer = await requireViewer();
  const supabase = await createClient();

  const { data: c } = await supabase
    .from("challenges")
    .select("id, title, slug, track_slug, results_released_at, advance_quota, advancement_published_at, appeal_days, stage")
    .eq("slug", slug)
    .maybeSingle();
  if (!c) notFound();
  const [{ data }, { data: appealRows }, { data: list }] = c.results_released_at
    ? await Promise.all([
        supabase.rpc("my_result", { p_challenge: c.id }),
        supabase.rpc("my_appeal", { p_challenge: c.id }),
        c.advancement_published_at ? supabase.rpc("advancement_list", { p_challenge: c.id }) : Promise.resolve({ data: [] }),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }];
  const r = data?.[0];

  if (!r)
    return (
      <>
        <Link href={`/challenges/${slug}`} className="text-sm font-semibold text-brand">← {c.title}</Link>
        <Card className="space-y-2">
          <h1 className="font-display text-xl font-bold">No result to show</h1>
          <p className="text-sm text-muted">
            {c.results_released_at
              ? "You didn't have a judged entry in this challenge."
              : "Results for this challenge haven't been released yet."}
          </p>
        </Card>
      </>
    );

  const [now, { data: cert }] = await Promise.all([
    requestTime(),
    supabase.from("certificates").select("code, kind, revoked_at").eq("challenge_id", c.id).eq("user_id", viewer.id).maybeSingle(),
  ]);
  const criteria = parseCriteria(r.criteria);
  const feedback = parseFeedback(r.feedback);
  const appeal = appealRows?.[0];
  const published = !!c.advancement_published_at;
  const advanced = published && (list ?? []).some((l) => l.is_me);
  const next = published && !advanced ? await recommendedChallenges(supabase, viewer, now, { track: c.track_slug }) : [];
  const nextStage = c.stage === "national" ? "one of the winners" : "through to the next stage";

  return (
    <>
      <Link href={`/challenges/${slug}#results`} className="text-sm font-semibold text-brand">← {c.title}</Link>

      <Card className="space-y-2 bg-accent-soft text-center">
        <p className="text-sm text-muted">{r.entrant_name}</p>
        <p className="font-display text-5xl font-bold">{ordinal(r.place)}</p>
        <p className="text-sm">
          out of {r.entries} entr{r.entries === 1 ? "y" : "ies"} · <strong>{Number(r.total).toFixed(1)}</strong> / 100 points
        </p>
        {c.advance_quota != null && (
          <p className="text-sm font-semibold">
            {!published
              ? `The top ${c.advance_quota} go ${c.stage === "national" ? "on to win" : "through"}. The final list is published after the appeal window.`
              : advanced
                ? c.stage === "national"
                  ? "🏆 You're one of the winners!"
                  : "🎉 You're through to the next stage."
                : "You're in the Development League: keep building, with the challenges below."}
          </p>
        )}
      </Card>

      {cert && !cert.revoked_at && (
        <Card className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-semibold">
              {certificateLabels[cert.kind].icon} {certificateLabels[cert.kind].title}
            </p>
            <p className="text-sm text-muted">
              Code {formatCode(cert.code)} · anyone can check it with the QR code
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href={`/certificates/${cert.code}/pdf`}
              className="inline-flex min-h-11 items-center rounded-full bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-strong"
            >
              Download PDF
            </a>
            <ButtonLink href={`/verify/${cert.code}`} variant="secondary">
              Verify page
            </ButtonLink>
          </div>
        </Card>
      )}

      {published && !advanced && c.advance_quota != null && (
        <Card className="space-y-3">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold">Development League</h2>
            <p className="text-sm text-muted">
              You didn&apos;t make it {nextStage} this time, but nobody is knocked out for good. Use the feedback below,
              take on a new challenge, and your scores keep counting on the leaderboards.
            </p>
          </div>
          {next.length ? (
            <ul className="space-y-3">
              {next.map((n) => (
                <li key={n.id}>
                  <ChallengeCard c={n} href={`/challenges/${n.slug}`} now={now} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No challenges are open right now. New ones are published regularly.</p>
          )}
        </Card>
      )}

      <Card className="space-y-4">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-bold">Your scores</h2>
          <p className="text-xs text-muted">
            The average of {r.judges} judge{r.judges === 1 ? "" : "s"}, for each criterion.
          </p>
        </div>
        <ul className="space-y-3">
          {criteria.map((k) => (
            <li key={k.name} className="space-y-1">
              <div className="flex justify-between gap-3 text-sm">
                <span className="font-medium">{k.name}</span>
                <span className="shrink-0 font-semibold">
                  {k.average.toFixed(1)} <span className="font-normal text-muted">/ {k.max_points}</span>
                </span>
              </div>
              <span className="block h-2 rounded-full bg-line">
                <span
                  className="block h-2 rounded-full bg-brand"
                  style={{ width: `${Math.min(100, (k.average / Math.max(1, k.max_points)) * 100)}%` }}
                />
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-display text-lg font-bold">What the judges said</h2>
        {feedback.length ? (
          <ul className="space-y-3">
            {feedback.map((f, i) => (
              <li key={i} className="space-y-1 rounded-xl bg-paper p-4 ring-1 ring-line">
                <p className="text-xs font-semibold text-muted">Judge {i + 1}</p>
                <p className="whitespace-pre-line text-sm leading-relaxed">{f}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">No written feedback.</p>
        )}
      </Card>

      {appeal && (appeal.appeal_id || appeal.can_appeal) ? (
        <Card className="space-y-3">
          <h2 className="font-display text-lg font-bold">Appeal</h2>
          {appeal.appeal_id ? (
            <div className="space-y-2 text-sm">
              <p>
                <span className="font-semibold">
                  {appeal.status === "open" ? "Under review" : appeal.status === "upheld" ? "Upheld" : "Not upheld"}
                </span>{" "}
                <span className="text-muted">· sent {fmtLong(appeal.created_at)}</span>
              </p>
              <p className="text-xs text-muted">{appealReasonLabels[appeal.reason]}</p>
              <p className="whitespace-pre-line rounded-xl bg-paper p-3 ring-1 ring-line">{appeal.details}</p>
              {appeal.status !== "open" ? (
                <div className="rounded-xl bg-brand-soft p-3">
                  <p className="text-xs font-semibold text-brand-strong">Reply from the league, {fmtLong(appeal.decided_at)}</p>
                  <p className="whitespace-pre-line">{appeal.response}</p>
                </div>
              ) : (
                <p className="text-muted">A league admin will reply here. The advancement list waits until it&apos;s decided.</p>
              )}
            </div>
          ) : (
            <>
              <p className="text-sm text-muted">
                If you think something went wrong with judging, you can appeal until {fmtLong(appeal.window_ends)}. Your
                team gets one appeal, and a league admin reviews it.
              </p>
              <AppealForm challengeId={c.id} />
            </>
          )}
        </Card>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <ButtonLink href="/challenges">Find your next challenge</ButtonLink>
        <ButtonLink href="/leaderboards" variant="secondary">Leaderboards</ButtonLink>
      </div>
    </>
  );
}
