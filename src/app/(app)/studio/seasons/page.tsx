import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { NewSeasonForm, SeasonForm } from "./season-forms";

export const metadata: Metadata = { title: "Seasons" };

export default async function SeasonsPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase
    .from("seasons")
    .select("id, name, starts_on, ends_on, is_active")
    .order("starts_on", { ascending: false });

  return (
    <>
      <div className="space-y-1">
        <Link href="/studio" className="text-sm font-semibold text-brand">← Challenge studio</Link>
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Seasons</h1>
        <p className="text-sm text-muted">
          A season groups a year (or term) of challenges, from Discovery to the National Championship.
        </p>
      </div>
      {(data ?? []).map((s) => (
        <Card key={s.id}>
          <SeasonForm season={s} />
        </Card>
      ))}
      <Card className="space-y-3">
        <h2 className="font-display text-lg font-bold">Add a season</h2>
        <NewSeasonForm />
      </Card>
    </>
  );
}
