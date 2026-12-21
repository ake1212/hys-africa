import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OrgDetail } from "@/components/org-detail";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Organisation" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AdminOrganisationPage({ params }: PageProps<"/admin/organisations/[id]">) {
  await requireAdmin();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  return (
    <>
      <Link href="/admin/organisations" className="text-sm font-semibold text-brand">← Organisations</Link>
      <OrgDetail orgId={id} asAdmin />
    </>
  );
}
