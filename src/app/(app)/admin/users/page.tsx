import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { setAccountType, setStaffRole, setSuspended } from "@/app/actions/admin";
import { ActionButton } from "@/components/action-button";
import { Card } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "People & roles" };

const PAGE = 50;

async function UserList({ searchParams }: { searchParams: PageProps<"/admin/users">["searchParams"] }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const page = Math.max(0, Number(sp.page) || 0);

  const supabase = await createClient();
  const { data: users, error } = await supabase.rpc("admin_list_users", {
    p_search: q,
    p_limit: PAGE + 1,
    p_offset: page * PAGE,
  });
  if (error) return <p className="text-sm text-red-700">Could not load people: {error.message}</p>;
  const rows = users.slice(0, PAGE);
  const hasMore = users.length > PAGE;

  return (
    <>
      <form className="flex gap-2" role="search">
        <input
          name="q"
          defaultValue={q}
          placeholder="Search by name or email"
          aria-label="Search by name or email"
          className="min-h-11 flex-1 rounded-full border border-line bg-surface px-4 text-sm focus:border-brand focus:outline-none"
        />
        <button className="min-h-11 rounded-full bg-brand px-5 text-sm font-semibold text-white">Search</button>
      </form>

      {rows.length === 0 ? (
        <p className="text-sm text-muted">No one found.</p>
      ) : (
        <ul className="space-y-3">
          {rows.map((u) => {
            const isSelf = u.id === me.id;
            const judge = u.roles.includes("judge");
            const admin = u.roles.includes("admin");
            return (
              <li key={u.id}>
                <Card className={`space-y-3 p-4 ${u.is_suspended ? "border-red-200 bg-red-50/40" : ""}`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold">
                        {u.full_name} {isSelf ? <span className="text-xs text-muted">(you)</span> : null}
                      </p>
                      <p className="truncate text-sm text-muted">{u.email}</p>
                      <p className="text-xs text-muted">
                        {[u.county_name, u.organisation_name].filter(Boolean).join(" · ") || "No county or organisation yet"}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Badge>{u.account_type === "staff" ? "Staff" : "Participant"}</Badge>
                      {admin && <Badge tone="brand">Admin</Badge>}
                      {judge && <Badge tone="brand">Judge</Badge>}
                      {!u.email_confirmed && <Badge tone="warn">Email not confirmed</Badge>}
                      {!u.onboarded && <Badge tone="warn">Setup unfinished</Badge>}
                      {u.is_suspended && <Badge tone="danger">Paused</Badge>}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <ActionButton action={setStaffRole} fields={{ user_id: u.id, role: "judge", grant: String(!judge) }}>
                      {judge ? "Remove judge" : "Make judge"}
                    </ActionButton>
                    {!isSelf && (
                      <ActionButton
                        action={setStaffRole}
                        fields={{ user_id: u.id, role: "admin", grant: String(!admin) }}
                        confirmText={admin ? `Remove admin rights from ${u.full_name}?` : `Give ${u.full_name} full admin rights?`}
                      >
                        {admin ? "Remove admin" : "Make admin"}
                      </ActionButton>
                    )}
                    <ActionButton
                      action={setAccountType}
                      fields={{ user_id: u.id, account_type: u.account_type === "staff" ? "participant" : "staff" }}
                      confirmText={u.account_type === "staff" ? `Change ${u.full_name} to a participant account? Participants must be 18–35.` : `Change ${u.full_name} to a staff account? They won't be able to enter challenges.`}
                    >
                      {u.account_type === "staff" ? "Make participant" : "Make staff"}
                    </ActionButton>
                    {!isSelf && (
                      <ActionButton
                        action={setSuspended}
                        fields={{ user_id: u.id, suspended: String(!u.is_suspended) }}
                        tone={u.is_suspended ? "neutral" : "danger"}
                        confirmText={u.is_suspended ? undefined : `Pause ${u.full_name}'s account? They won't be able to use the app.`}
                      >
                        {u.is_suspended ? "Reinstate" : "Pause account"}
                      </ActionButton>
                    )}
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex justify-between text-sm font-semibold">
        {page > 0 ? <Link className="text-brand" href={{ pathname: "/admin/users", query: { q, page: page - 1 } }}>← Previous</Link> : <span />}
        {hasMore ? <Link className="text-brand" href={{ pathname: "/admin/users", query: { q, page: page + 1 } }}>Next →</Link> : null}
      </div>
    </>
  );
}

function Badge({ children, tone = "plain" }: { children: React.ReactNode; tone?: "plain" | "brand" | "warn" | "danger" }) {
  const styles = {
    plain: "bg-paper text-muted",
    brand: "bg-brand-soft text-brand-strong",
    warn: "bg-accent-soft text-ink",
    danger: "bg-red-100 text-red-800",
  }[tone];
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${styles}`}>{children}</span>;
}

export default function AdminUsersPage({ searchParams }: PageProps<"/admin/users">) {
  return (
    <>
      <div className="space-y-1">
        <Link href="/admin" className="text-sm font-semibold text-brand">← Admin</Link>
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">People & roles</h1>
        <p className="text-sm text-muted">
          Organisers are assigned from each organisation&apos;s page. Every change here is recorded.
        </p>
      </div>
      <Suspense fallback={<p className="text-sm text-muted">Loading people…</p>}>
        <UserList searchParams={searchParams} />
      </Suspense>
    </>
  );
}
