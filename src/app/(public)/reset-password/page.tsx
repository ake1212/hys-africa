import type { Metadata } from "next";
import { PasswordForm } from "@/components/password-form";
import { Container } from "@/components/ui";

export const metadata: Metadata = { title: "Choose a new password" };

// Reached from the reset email: /auth/confirm signs the person in first.
export default function ResetPasswordPage() {
  return (
    <Container className="max-w-md space-y-6 py-10">
      <h1 className="font-display text-3xl font-bold tracking-tight">Choose a new password</h1>
      <PasswordForm afterSave="home" />
    </Container>
  );
}
