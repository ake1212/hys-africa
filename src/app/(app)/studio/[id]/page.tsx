import { requestTime } from "@/lib/time";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  copyChallenge,
  deleteChallenge,
  publishChallenge,
  unpublishChallenge,
} from "@/app/actions/challenges";
import { PhaseChip } from "@/components/challenge-card";
import { StateAction } from "@/components/state-action";
import { Card } from "@/components/ui";
import { requireStudio } from "@/lib/auth";
import { fmtDay, fmtShort, stageLabels, trackOf } from "@/lib/challenges";
import { createClient } from "@/lib/supabase/server";
import { CancelForm } from "./cancel-form";
import { ChallengeForm } from "./challenge-form";
import { CriteriaEditor } from "./criteria-editor";

export const metadata: Metadata = { title: "Edit challenge" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function StudioChallengePage({ params }: PageProps<"/studio/[id]">) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const viewer = await requireStudio();
  const supabase = await createClient();

  const { data: c } = await supabase
    .from("challenges")
    .select("*, organisations(name)")
    .eq("id", id)
    .maybeSingle();
  if (!c) notFound();
  const canManage = viewer.isAdmin || viewer.organises.some((o) => o.id === c.organisation_id);
  if (!canManage) notFound();

  const [criteriaRes, checklistRes, entrantsRes, seasonsRes, orgsRes] = await Promise.all([
    supabase
      .from("challenge_criteria")
      .select("name, description, max_points")
      .eq("challenge_id", id)
      .order("position"),
    supabase.rpc("challenge_publish_checklist", { p_challenge: id }),
    supabase.rpc("challenge_entrants", { p_challenge: id }),
    supabase.from("seasons").select("id, name, is_active").order("starts_on", { ascending: false }),
    viewer.isAdmin
      ? supabase.from("organisations").select("id, name").eq("is_active", true).order("name")
      : Promise.resolve({ data: viewer.organises }),
  ]);

  const criteria = criteriaRes.data ?? [];
  const problems = checklistRes.data ?? [];
  const entrants = entrantsRes.data ?? [];
  const registered = entrants.filter((e) => e.status === "registered");
  const seasons = (seasonsRes.data ?? []).filter((s) => s.is_active || s.id === c.season_id);
  const orgs = [...(orgsRes.data ?? [])];
  if (c.organisation_id && c.organisations && !orgs.some((o) => o.id === c.organisation_id)) {
    orgs.push({ id: c.organisation_id, name: c.organisations.name });
  }
  const now = await requestTime();
  const track = trackOf(c.track_slug);

  return (
    <>
      <div className="space-y-2">
        <Link href="/studio" className="text-sm font-semibold text-brand">← Challenge studio</Link>
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{c.title}</h1>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <PhaseChip c={c} now={now} />
          <span>
            {track.name} · {stageLabels[c.stage]}
            {c.organisations?.name ? ` · ${c.organisations.name}` : ""}
          </span>
        </div>
        <div className="flex flex-wrap gap-4 text-sm font-semibold">
          <Link href={`/challenges/${c.slug}`} className="text-brand">
            {c.status === "draft" ? "Preview as a participant →" : "View public page →"}
          </Link>
        </div>
      </div>

      {/* Publishing */}
      <Card className="space-y-4">
        {c.status === "draft" && (
          <>
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold">Ready to publish?</h2>
              <p className="text-sm text-muted">
                Publishing makes it visible to participants. Judging criteria lock once it&apos;s published.
              </p>
            </div>
            {problems.length ? (
              <ul className="space-y-1.5 text-sm">
                {problems.map((p) => (
                  <li key={p} className="flex gap-2">
                    <span aria-hidden="true" className="text-red-700">○</span>
                    {p}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-xl bg-brand-soft px-4 py-3 text-sm font-semibold text-brand-strong">
                ✓ Everything needed is filled in.
              </p>
            )}
            <div className="flex flex-wrap items-start gap-3">
              <StateAction
                action={publishChallenge}
                fields={{ id: c.id }}
                label="Publish"
                pendingLabel="Publishing…"
                disabled={problems.length > 0}
                confirmText="Publish this challenge? Participants will see it straight away."
              />
              <StateAction
                action={deleteChallenge}
                fields={{ id: c.id }}
                label="Delete draft"
                variant="danger"
                confirmText="Delete this draft for good?"
              />
            </div>
          </>
        )}
        {c.status === "published" && (
          <>
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold">Published</h2>
              <p className="text-sm text-muted">
                Live since {fmtDay(c.published_at)}. {registered.length} registered. You can still edit the brief and
                dates; everything needed to publish must stay filled in.
              </p>
            </div>
            {registered.length === 0 ? (
              <StateAction
                action={unpublishChallenge}
                fields={{ id: c.id }}
                label="Back to draft"
                variant="secondary"
                confirmText="Hide this challenge from participants and return it to draft?"
              />
            ) : null}
            <CancelForm challengeId={c.id} />
          </>
        )}
        {c.status === "cancelled" && (
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-red-800">Cancelled</h2>
            <p className="text-sm text-muted">
              Cancelled on {fmtDay(c.cancelled_at)}: {c.cancel_reason}
            </p>
          </div>
        )}
        <div className="border-t border-line pt-4">
          <StateAction
            action={copyChallenge}
            fields={viewer.isAdmin || !c.organisation_id ? { id: c.id } : { id: c.id, organisation_id: c.organisation_id }}
            label="Make a copy"
            variant="secondary"
            pendingLabel="Copying…"
          />
          <p className="mt-1 text-xs text-muted">Creates a new draft with the same brief and criteria, without dates.</p>
        </div>
      </Card>

      <ChallengeForm c={c} isAdmin={viewer.isAdmin} seasons={seasons} orgs={orgs} locked={registered.length > 0} />

      <Card className="space-y-4">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-bold">Judging criteria</h2>
          <p className="text-sm text-muted">
            The league&apos;s 100-point rubric is filled in for you. Adjust it if this challenge needs different weights;
            the points must add up to 100.
          </p>
        </div>
        {c.status === "draft" ? (
          <CriteriaEditor challengeId={c.id} initial={criteria} />
        ) : (
          <ul className="divide-y divide-line text-sm">
            {criteria.map((k) => (
              <li key={k.name} className="flex justify-between gap-3 py-2">
                <span>
                  <span className="font-medium">{k.name}</span>
                  {k.description ? <span className="block text-xs text-muted">{k.description}</span> : null}
                </span>
                <span className="shrink-0 font-semibold">{k.max_points}</span>
              </li>
            ))}
            <li className="pt-2 text-xs text-muted">Locked because the challenge is published.</li>
          </ul>
        )}
      </Card>

      <Card className="space-y-3">
        <h2 className="font-display text-lg font-bold">
          Registered <span className="text-sm font-normal text-muted">({registered.length})</span>
        </h2>
        {entrants.length ? (
          <ul className="divide-y divide-line text-sm">
            {entrants.map((e) => (
              <li key={e.user_id} className={`flex flex-wrap justify-between gap-2 py-2 ${e.status === "withdrawn" ? "opacity-50" : ""}`}>
                <span>
                  <span className="font-medium">{e.full_name}</span>
                  <span className="block text-xs text-muted">
                    {e.age != null ? `${e.age} · ` : ""}
                    {e.county_name ?? "No county"}
                    {e.organisation_name ? ` · ${e.organisation_name}` : ""}
                  </span>
                </span>
                <span className="text-xs text-muted">
                  {e.status === "withdrawn" ? "Withdrew" : `Registered ${fmtShort(e.registered_at)}`}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">Nobody yet.</p>
        )}
      </Card>
    </>
  );
}
