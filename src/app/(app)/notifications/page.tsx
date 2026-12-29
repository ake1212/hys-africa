import type { Metadata } from "next";
import Link from "next/link";
import { markAllNotificationsRead, openNotification } from "@/app/actions/notifications";
import { StateAction } from "@/components/state-action";
import { Card } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Notifications" };

const icons: Record<string, string> = {
  results_released: "🏁",
  advanced: "🎉",
  development_league: "🌱",
  appeal_filed: "📨",
  appeal_decided: "⚖️",
  judging_assigned: "📝",
  team_joined: "👋",
  team_removed: "👥",
  deadline_soon: "⏰",
};

function when(iso: string, now: number) {
  const mins = Math.round((now - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  return new Intl.DateTimeFormat("en-KE", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Africa/Nairobi",
  }).format(new Date(iso));
}

export default async function NotificationsPage() {
  await requireViewer();
  const supabase = await createClient();
  const [{ data }, now] = await Promise.all([
    supabase
      .from("notifications")
      .select("id, kind, title, body, link, created_at, read_at")
      .order("created_at", { ascending: false })
      .limit(50),
    requestTime(),
  ]);
  const items = data ?? [];
  const unread = items.filter((n) => !n.read_at).length;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Notifications</h1>
          <p className="text-sm text-muted">
            {unread ? `${unread} unread` : "You're all caught up."}{" "}
            <Link href="/me#notifications" className="font-semibold text-brand underline">
              Choose which emails you get
            </Link>
          </p>
        </div>
        {unread > 0 && (
          <StateAction action={markAllNotificationsRead} fields={{}} label="Mark all as read" variant="secondary" />
        )}
      </div>

      {items.length === 0 ? (
        <Card className="space-y-2 text-center">
          <p className="text-3xl" aria-hidden="true">🔔</p>
          <p className="font-semibold">Nothing yet</p>
          <p className="text-sm text-muted">
            Results, team news, judging work and deadline reminders will show up here.
          </p>
        </Card>
      ) : (
        <ul className="space-y-2">
          {items.map((n) => (
            <li key={n.id}>
              <form action={openNotification}>
                <input type="hidden" name="id" value={n.id} />
                <button
                  type="submit"
                  className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition-colors hover:border-brand ${
                    n.read_at ? "border-line bg-surface" : "border-brand/30 bg-brand-soft/60"
                  }`}
                >
                  <span className="text-xl leading-6" aria-hidden="true">{icons[n.kind] ?? "🔔"}</span>
                  <span className="min-w-0 flex-1 space-y-1">
                    <span className="flex items-start justify-between gap-3">
                      <span className={`text-sm ${n.read_at ? "font-semibold" : "font-bold"}`}>{n.title}</span>
                      {!n.read_at && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand" aria-label="Unread" />}
                    </span>
                    {n.body && <span className="block text-sm text-muted">{n.body}</span>}
                    <span className="block text-xs text-muted">{when(n.created_at, now)}</span>
                  </span>
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
