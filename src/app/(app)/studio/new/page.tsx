import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/ui";
import { requireStudio } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { NewChallengeForm } from "./new-challenge-form";

export const metadata: Metadata = { title: "New challenge" };

export default async function NewChallengePage({ searchParams }: PageProps<"/studio/new">) {
  const viewer = await requireStudio();
  const { org } = await searchParams;

  let orgs = viewer.organises;
  if (viewer.isAdmin) {
    const supabase = await createClient();
    const { data } = await supabase.from("organisations").select("id, name").eq("is_active", true).order("name");
    orgs = data ?? [];
  }

  return (
    <>
      <div className="space-y-1">
        <Link href="/studio" className="text-sm font-semibold text-brand">← Challenge studio</Link>
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">New challenge</h1>
        <p className="text-sm text-muted">
          Start with the basics. You&apos;ll write the full brief, rules and timeline on the next page.
          Nothing is visible to participants until you publish.
        </p>
      </div>
      <Card>
        <NewChallengeForm
          isAdmin={viewer.isAdmin}
          orgs={orgs}
          defaultOrg={typeof org === "string" ? org : ""}
        />
      </Card>
    </>
  );
}
