import type { Metadata } from "next";
import Link from "next/link";
import { CreateOrganisationForm } from "@/components/org-forms";
import { Card } from "@/components/ui";
import { orgTypeLabels } from "@/config/brand";
import { requireAdmin } from "@/lib/auth";
import { getCounties } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Organisations" };

export default async function AdminOrganisationsPage() {
  await requireAdmin();
  const supabase = await createClient();
  const [orgsRes, membersRes, counties] = await Promise.all([
    supabase
      .from("organisations")
      .select("id, name, type, is_active, counties(name), organisation_join_codes(code)")
      .order("name"),
    supabase.from("organisation_members").select("organisation_id, role"),
    getCounties(),
  ]);

  const counts = new Map<string, { members: number; organisers: number }>();
  for (const m of membersRes.data ?? []) {
    const c = counts.get(m.organisation_id) ?? { members: 0, organisers: 0 };
    if (m.role === "member") c.members += 1;
    else c.organisers += 1;
    counts.set(m.organisation_id, c);
  }
  const orgs = orgsRes.data ?? [];

  return (
    <>
      <div className="space-y-1">
        <Link href="/admin" className="text-sm font-semibold text-brand">← Admin</Link>
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Organisations</h1>
      </div>

      {orgs.length ? (
        <ul className="space-y-3">
          {orgs.map((o) => {
            const c = counts.get(o.id) ?? { members: 0, organisers: 0 };
            return (
              <li key={o.id}>
                <Link href={`/admin/organisations/${o.id}`} className="block">
                  <Card className={`flex flex-wrap items-center justify-between gap-3 p-4 hover:border-brand ${o.is_active ? "" : "opacity-60"}`}>
                    <div>
                      <p className="font-semibold">{o.name}</p>
                      <p className="text-xs text-muted">
                        {orgTypeLabels[o.type]} · {o.counties?.name ?? "No county"} · {c.members} members · {c.organisers} organisers
                        {o.is_active ? "" : " · Inactive"}
                      </p>
                    </div>
                    <span className="font-mono text-sm font-bold tracking-widest">{o.organisation_join_codes?.code}</span>
                  </Card>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted">No organisations yet. Add the pilot partners below.</p>
      )}

      <Card className="space-y-4">
        <h2 className="font-display text-lg font-bold">Add an organisation</h2>
        <CreateOrganisationForm counties={counties} />
      </Card>
    </>
  );
}
