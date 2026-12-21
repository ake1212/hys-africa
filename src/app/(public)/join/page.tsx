import type { Metadata } from "next";
import { Container } from "@/components/ui";
import { brand } from "@/config/brand";
import { JoinForm } from "./join-form";

export const metadata: Metadata = { title: "Join" };

export default function JoinPage() {
  return (
    <Container className="max-w-lg space-y-6 py-10">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-bold tracking-tight">Join the league</h1>
        <p className="text-muted">
          Free, always. Open to young people aged {brand.pilot.minAge}–{brand.pilot.maxAge} in{" "}
          {brand.pilot.country}.
        </p>
      </div>
      <JoinForm />
    </Container>
  );
}
