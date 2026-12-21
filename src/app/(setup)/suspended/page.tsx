import type { Metadata } from "next";
import { Container } from "@/components/ui";
import { brand } from "@/config/brand";

export const metadata: Metadata = { title: "Account paused" };

export default function SuspendedPage() {
  return (
    <Container className="max-w-md space-y-4 py-12">
      <h1 className="font-display text-3xl font-bold tracking-tight">Your account is paused</h1>
      <p className="text-muted">
        An administrator has paused this account, so you can&apos;t take part in challenges right
        now. If you think this is a mistake, please contact the {brand.name} team.
      </p>
    </Container>
  );
}
