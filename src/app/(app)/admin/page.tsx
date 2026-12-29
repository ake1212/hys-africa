import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { emailConfigured, whatsappEnabled } from "@/lib/notify/channels";
import { dispatchSecret } from "@/lib/notify/dispatch";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminPage() {
  await requireAdmin();
  const supabase = await createClient();
  const count = (q: PromiseLike<{ count: number | null }>) => q.then((r) => r.count ?? 0);

  const [participants, staff, onboarded, orgs, members, recent, published, registrations, appealsRes, pendingRes, deliveriesRes] = await Promise.all([
    count(supabase.from("profiles").select("*", { count: "exact", head: true }).eq("account_type", "participant")),
    count(supabase.from("profiles").select("*", { count: "exact", head: true }).eq("account_type", "staff")),
    count(supabase.from("profiles").select("*", { count: "exact", head: true }).eq("account_type", "participant").not("onboarded_at", "is", null)),
    count(supabase.from("organisations").select("*", { count: "exact", head: true }).eq("is_active", true)),
    count(supabase.from("organisation_members").select("*", { count: "exact", head: true }).eq("role", "member")),
    supabase.from("audit_log").select("id, action, created_at").order("created_at", { ascending: false }).limit(8),
    count(supabase.from("challenges").select("*", { count: "exact", head: true }).eq("status", "published")),
    count(supabase.from("challenge_entries").select("*", { count: "exact", head: true }).eq("status", "registered")),
    supabase.rpc("open_appeals"),
    supabase
      .from("challenges")
      .select("id, title, results_released_at")
      .eq("status", "published")
      .not("results_released_at", "is", null)
      .not("advance_quota", "is", null)
      .is("advancement_published_at", null)
      .order("results_released_at"),
    supabase.rpc("delivery_stats"),
  ]);
  const appeals = appealsRes.data ?? [];
  const pending = pendingRes.data ?? [];
  const deliveries = deliveriesRes.data ?? [];
  const channels = [
    { key: "email", label: "Email", on: emailConfigured() && Boolean(dispatchSecret()) },
    { key: "whatsapp", label: "WhatsApp", on: whatsappEnabled() && Boolean(dispatchSecret()) },
  ];
  const statusLabel: Record<string, string> = { pending: "waiting", sending: "sending", sent: "sent", failed: "failed", skipped: "not sent" };

  const stats = [
    { label: "Participants", value: participants },
    { label: "Finished setup", value: onboarded },
    { label: "Staff accounts", value: staff },
    { label: "Organisations", value: orgs },
    { label: "In an organisation", value: members },
    { label: "Published challenges", value: published },
    { label: "Registrations", value: registrations },
  ];

  return (
    <>
      <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Admin</h1>
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {stats.map((s) => (
          <Card key={s.label} className="p-4">
            <p className="font-display text-2xl font-bold">{s.value}</p>
            <p className="text-xs text-muted">{s.label}</p>
          </Card>
        ))}
      </section>
      <div className="grid gap-3 sm:grid-cols-3">
        <Link href="/studio" className="block">
          <Card className="h-full space-y-1 hover:border-brand">
            <p className="font-display text-lg font-bold">Challenges →</p>
            <p className="text-sm text-muted">Build, publish and manage challenges and seasons.</p>
          </Card>
        </Link>
        <Link href="/admin/users" className="block">
          <Card className="h-full space-y-1 hover:border-brand">
            <p className="font-display text-lg font-bold">People & roles →</p>
            <p className="text-sm text-muted">Find anyone, make judges and admins, pause accounts.</p>
          </Card>
        </Link>
        <Link href="/admin/organisations" className="block">
          <Card className="h-full space-y-1 hover:border-brand">
            <p className="font-display text-lg font-bold">Organisations →</p>
            <p className="text-sm text-muted">Add schools and community groups, assign organisers, share join codes.</p>
          </Card>
        </Link>
      </div>
      {(appeals.length > 0 || pending.length > 0) && (
        <Card className="space-y-3">
          <h2 className="font-display text-lg font-bold">Waiting for you</h2>
          <ul className="divide-y divide-line text-sm">
            {appeals.map((a) => (
              <li key={a.appeal_id}>
                <Link href={`/studio/${a.challenge_id}/results`} className="flex justify-between gap-3 py-2 hover:text-brand">
                  <span>
                    <span className="font-medium">Appeal from {a.entrant_name}</span>
                    <span className="block text-xs text-muted">{a.challenge_title}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted">Decide →</span>
                </Link>
              </li>
            ))}
            {pending.map((c) => (
              <li key={c.id}>
                <Link href={`/studio/${c.id}/results`} className="flex justify-between gap-3 py-2 hover:text-brand">
                  <span>
                    <span className="font-medium">Advancement list to publish</span>
                    <span className="block text-xs text-muted">{c.title}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted">Review →</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card className="space-y-3">
        <h2 className="font-display text-lg font-bold">Messages in the last 7 days</h2>
        <ul className="space-y-3 text-sm">
          {channels.map((c) => {
            const rows = deliveries.filter((d) => d.channel === c.key);
            const problem = rows.find((d) => d.status === "failed" || d.status === "skipped")?.last_error;
            return (
              <li key={c.key} className="space-y-1">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{c.label}</span>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${c.on ? "bg-brand-soft text-brand-strong" : "bg-line/60 text-muted"}`}>
                    {c.on ? "On" : "Off"}
                  </span>
                  <span className="text-muted">
                    {rows.length ? rows.map((d) => `${d.n} ${statusLabel[d.status] ?? d.status}`).join(" · ") : "None"}
                  </span>
                </p>
                {problem && <p className="text-xs text-muted">Latest problem: {problem}</p>}
              </li>
            );
          })}
        </ul>
        <p className="text-xs text-muted">In-app notifications always work. Email and WhatsApp need their keys set in the hosting settings.</p>
      </Card>
      <Card className="space-y-3">
        <h2 className="font-display text-lg font-bold">Recent activity</h2>
        {recent.data?.length ? (
          <ul className="divide-y divide-line text-sm">
            {recent.data.map((r) => (
              <li key={r.id} className="flex justify-between gap-3 py-2">
                <span className="font-medium">{r.action.replace(/[._]/g, " ")}</span>
                <span className="shrink-0 text-muted">
                  {new Intl.DateTimeFormat("en-KE", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Nairobi" }).format(new Date(r.created_at))}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">Nothing yet.</p>
        )}
      </Card>
    </>
  );
}
