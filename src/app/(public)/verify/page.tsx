import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { Card, Container } from "@/components/ui";
import { brand } from "@/config/brand";
import { LookUpForm } from "./verify-forms";

export const metadata: Metadata = { title: "Check a certificate" };

export default function VerifyPage() {
  return (
    <>
      <PageHeader eyebrow="Certificates" title="Check a certificate">
        Every {brand.name} certificate has a code and a QR code. Scan the QR code, or type the code below, to see
        whether it&apos;s genuine.
      </PageHeader>
      <Container className="max-w-xl py-10">
        <Card>
          <LookUpForm />
        </Card>
      </Container>
    </>
  );
}
