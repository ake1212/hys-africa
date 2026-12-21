import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui";
import { requireViewer } from "@/lib/auth";

export const metadata: Metadata = { title: "My organisation" };

export default async function OrganiserHome() {
  const viewer = await requireViewer();
  if (viewer.organises.length === 0) redirect("/home");
  if (viewer.organises.length === 1) redirect(`/organiser/${viewer.organises[0].id}`);
  return (
    <>
      <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Your organisations</h1>
      <ul className="space-y-3">
        {viewer.organises.map((o) => (
          <li key={o.id}>
            <Link href={`/organiser/${o.id}`} className="block">
              <Card className="p-4 font-semibold hover:border-brand">{o.name} →</Card>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
