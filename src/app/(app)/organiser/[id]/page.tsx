import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OrgDetail } from "@/components/org-detail";
import { requireOrganiserOf } from "@/lib/auth";

export const metadata: Metadata = { title: "My organisation" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function OrganiserOrgPage({ params }: PageProps<"/organiser/[id]">) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  await requireOrganiserOf(id);
  return <OrgDetail orgId={id} asAdmin={false} />;
}
