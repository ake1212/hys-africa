import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, TrackDot } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { fmtShort, trackOf } from "@/lib/challenges";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";

export const metadata: Metadata = { title: "Judging" };

type Row = Database["public"]["Functions"]["my_assignments"]["Returns"][number];

function StatusChip({ a }: { a: Row }) {
  if (a.status === "conflict")
    return <span className="rounded-full bg-surface px-2.5 py-1 text-xs font-semibold text-muted ring-1 ring-line">Conflict declared</span>;
  if (a.status === "scored")
    return <span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand-strong">✓ Scored {a.total}</span>;
  if (!a.no_conflict)
    return <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900">Check for conflicts</span>;
  return (
    <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900">
      {a.total != null ? `Draft · ${a.total} so far` : "To score"}
    </span>
  );
}

export default async function JudgingPage() {
  const viewer = await requireViewer();
  if (!viewer.isJudge) redirect("/home");
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_assignments");
  const rows = data ?? [];

  // Group by challenge, keeping the order the server gave (open judging first).
  const groups: { id: string; rows: Row[] }[] = [];
  for (const r of rows) {
    const g = groups.find((x) => x.id === r.challenge_id);
    if (g) g.rows.push(r);
    else groups.push({ id: r.challenge_id, rows: [r] });
  }
  const todo = rows.filter((r) => !r.results_released && r.status === "assigned").length;

  return (
    <>
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Judging</h1>
        <p className="text-sm text-muted">
          {todo
            ? `${todo} entr${todo === 1 ? "y" : "ies"} waiting for your scores.`
            : rows.length
              ? "You're up to date. Thank you!"
              : "Entries assigned to you will appear here after a challenge's submission deadline."}
        </p>
      </div>

      <Card className="space-y-2 bg-accent-soft text-sm">
        <p className="font-semibold">How judging works</p>
        <ol className="list-decimal space-y-1 pl-5 text-muted">
          <li>Check who the entry is from. If you know them personally, teach them, or work with them, declare a conflict.</li>
          <li>Score each criterion using the rubric, and write feedback the participant will read. Your name isn&apos;t shown to them.</li>
          <li>You can change your scores until the organisers release the results.</li>
        </ol>
      </Card>

      {groups.map((g) => {
        const first = g.rows[0];
        const track = trackOf(first.track_slug);
        const done = g.rows.filter((r) => r.status !== "assigned").length;
        return (
          <section key={g.id} className="space-y-3">
            <div className="space-y-0.5">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold">
                <TrackDot slug={track.slug} />
                {first.challenge_title}
              </h2>
              <p className="text-xs text-muted">
                {first.results_released
                  ? "Results released · scores are locked"
                  : `${done} of ${g.rows.length} done${first.results_at ? ` · results planned ${fmtShort(first.results_at)}` : ""}`}
              </p>
            </div>
            <ul className="space-y-2">
              {g.rows.map((a) => (
                <li key={a.assignment_id}>
                  <Link href={`/judging/${a.assignment_id}`} className="block">
                    <Card className="flex items-center justify-between gap-3 p-4 hover:border-brand">
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{a.submission_title}</span>
                        <span className="block truncate text-xs text-muted">
                          {a.is_team ? `Team ${a.entrant_name}` : a.entrant_name}
                        </span>
                      </span>
                      <StatusChip a={a} />
                    </Card>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
