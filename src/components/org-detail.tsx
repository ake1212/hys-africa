import { notFound } from "next/navigation";
import {
  regenerateJoinCode,
  removeMember,
  removeOrganiser,
  setOrganisationActive,
} from "@/app/actions/admin";
import { ActionButton } from "@/components/action-button";
import { ButtonLink, Card } from "@/components/ui";
import { orgTypeLabels } from "@/config/brand";
import { createClient } from "@/lib/supabase/server";
import { AddOrganiserForm } from "@/components/org-forms";

// Organisation page body, used by admins (/admin/organisations/[id]) and
// organisers (/organiser/[id]). Row-level security limits what each can see.
export async function OrgDetail({ orgId, asAdmin }: { orgId: string; asAdmin: boolean }) {
  const supabase = await createClient();
  const [orgRes, codeRes, membersRes] = await Promise.all([
    supabase.from("organisations").select("id, name, type, is_active, counties(name)").eq("id", orgId).maybeSingle(),
    supabase.from("organisation_join_codes").select("code").eq("organisation_id", orgId).maybeSingle(),
    supabase
      .from("organisation_members")
      .select("user_id, role, joined_at")
      .eq("organisation_id", orgId)
      .order("joined_at", { ascending: false }),
  ]);
  const org = orgRes.data;
  if (!org) notFound();

  const memberships = membersRes.data ?? [];
  const ids = [...new Set(memberships.map((m) => m.user_id))];
  const { data: profiles } = ids.length
    ? await supabase.from("profiles").select("id, full_name, county_code, interests, counties(name)").in("id", ids)
    : { data: [] };
  const byId = new Map((profiles ?? []).map((p) => [p.id, p]));

  const organisers = memberships.filter((m) => m.role === "organiser");
  const members = memberships.filter((m) => m.role === "member");
  const fmt = new Intl.DateTimeFormat("en-KE", { dateStyle: "medium", timeZone: "Africa/Nairobi" });

  return (
    <>
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{org.name}</h1>
        <p className="text-sm text-muted">
          {orgTypeLabels[org.type]} · {org.counties?.name ?? "No county"}
          {!org.is_active ? " · Inactive" : ""}
        </p>
      </div>

      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Join code</p>
          <p className="font-mono text-3xl font-bold tracking-[0.2em]">{codeRes.data?.code ?? "------"}</p>
          <p className="text-xs text-muted">Share this with your participants. They enter it in their profile.</p>
        </div>
        <ActionButton
          action={regenerateJoinCode}
          fields={{ organisation_id: org.id }}
          confirmText="Make a new join code? The old code will stop working. People who already joined stay members."
        >
          New code
        </ActionButton>
      </Card>

      <Card className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-display text-lg font-bold">Qualifiers</p>
          <p className="text-sm text-muted">
            Run a qualifier only your members can enter. Start from scratch or from a published league challenge.
          </p>
        </div>
        <ButtonLink href={`/studio/new?org=${org.id}`} variant="secondary">Run a qualifier</ButtonLink>
      </Card>

      {asAdmin && (
        <Card className="space-y-4">
          <h2 className="font-display text-lg font-bold">Organisers</h2>
          {organisers.length ? (
            <ul className="divide-y divide-line">
              {organisers.map((m) => (
                <li key={m.user_id} className="flex items-center justify-between gap-3 py-2">
                  <span className="font-medium">{byId.get(m.user_id)?.full_name ?? "Unknown"}</span>
                  <ActionButton
                    action={removeOrganiser}
                    fields={{ organisation_id: org.id, user_id: m.user_id }}
                    tone="danger"
                    confirmText="Remove this organiser?"
                  >
                    Remove
                  </ActionButton>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No organisers yet.</p>
          )}
          <AddOrganiserForm organisationId={org.id} />
        </Card>
      )}

      <Card className="space-y-3">
        <h2 className="font-display text-lg font-bold">Members ({members.length})</h2>
        {members.length ? (
          <ul className="divide-y divide-line">
            {members.map((m) => {
              const p = byId.get(m.user_id);
              return (
                <li key={m.user_id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="font-medium">{p?.full_name ?? "Unknown"}</p>
                    <p className="text-xs text-muted">
                      {p?.counties?.name ?? "No county"} · joined {fmt.format(new Date(m.joined_at))}
                    </p>
                  </div>
                  <ActionButton
                    action={removeMember}
                    fields={{ organisation_id: org.id, user_id: m.user_id }}
                    tone="danger"
                    confirmText={`Remove ${p?.full_name ?? "this member"} from ${org.name}?`}
                  >
                    Remove
                  </ActionButton>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted">No members yet. Share the join code above.</p>
        )}
      </Card>

      {asAdmin && (
        <ActionButton
          action={setOrganisationActive}
          fields={{ organisation_id: org.id, active: String(!org.is_active) }}
          tone={org.is_active ? "danger" : "neutral"}
          confirmText={org.is_active ? "Deactivate this organisation? Its join code will stop working." : undefined}
        >
          {org.is_active ? "Deactivate organisation" : "Reactivate organisation"}
        </ActionButton>
      )}
    </>
  );
}
