import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";
import { Container } from "@/components/ui";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <Container className="max-w-lg space-y-6 py-12">
      <h1 className="font-display text-3xl font-bold tracking-tight">Sign in</h1>
      <ComingSoon phase={1} title="Accounts are being set up">
        Participants, judges, organisers and admins will sign in here with their email and
        password. Password reset by email is included.
      </ComingSoon>
    </Container>
  );
}
