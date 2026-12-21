import type { Metadata } from "next";
import Link from "next/link";
import { ComingSoon } from "@/components/coming-soon";
import { Container } from "@/components/ui";
import { brand } from "@/config/brand";

export const metadata: Metadata = { title: "Join" };

export default function JoinPage() {
  return (
    <Container className="max-w-lg space-y-6 py-12">
      <h1 className="font-display text-3xl font-bold tracking-tight">Join the league</h1>
      <p className="text-muted">
        Open to young people aged {brand.pilot.minAge}–{brand.pilot.maxAge} in {brand.pilot.country}. Free, always.
      </p>
      <ComingSoon phase={1} title="Sign-up opens soon">
        You&apos;ll create an account with your email and a password, confirm you are{" "}
        {brand.pilot.minAge}–{brand.pilot.maxAge}, agree to the privacy notice, and link to your
        school or community group if you have one.
      </ComingSoon>
      <p className="text-sm text-muted">
        Want a look around? <Link href="/home" className="font-semibold text-brand hover:underline">Preview the participant app</Link>
      </p>
    </Container>
  );
}
