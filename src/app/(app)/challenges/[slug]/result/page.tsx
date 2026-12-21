import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ButtonLink, Card } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { ordinal } from "@/lib/challenges";
import type { Json } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";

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
  await requireViewer();
  const supabase = await createClient();

  const { data: c } = await supabase
    .from("challenges")
    .select("id, title, slug, results_released_at, advance_quota, stage")
    .eq("slug", slug)
    .maybeSingle();
  if (!c) notFound();
  const { data } = c.results_released_at ? await supabase.rpc("my_result", { p_challenge: c.id }) : { data: [] };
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

  const criteria = parseCriteria(r.criteria);
  const feedback = parseFeedback(r.feedback);
  const advanced = c.advance_quota != null && r.place <= c.advance_quota;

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
            {advanced
              ? c.stage === "national"
                ? "🏆 You're one of the winners!"
                : "🎉 You advance to the next stage."
              : "You join the Development League, with recommended next challenges. Keep going!"}
          </p>
        )}
      </Card>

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

      <div className="flex flex-wrap gap-3">
        <ButtonLink href="/challenges">Find your next challenge</ButtonLink>
        <ButtonLink href="/leaderboards" variant="secondary">Leaderboards</ButtonLink>
      </div>
    </>
  );
}
