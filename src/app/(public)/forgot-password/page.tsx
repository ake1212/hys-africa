"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestPasswordReset } from "@/app/actions/auth";
import { Field, FormAlert, Input, SubmitButton } from "@/components/form";
import { Container } from "@/components/ui";
import { initialFormState } from "@/lib/form";

export default function ForgotPasswordPage() {
  const [state, action, pending] = useActionState(requestPasswordReset, initialFormState);
  return (
    <Container className="max-w-md space-y-6 py-10">
      <title>Reset your password · Talent League</title>
      <h1 className="font-display text-3xl font-bold tracking-tight">Reset your password</h1>
      <p className="text-muted">Enter the email you joined with and we&apos;ll send you a reset link.</p>
      <form action={action} className="space-y-5" noValidate>
        <FormAlert error={state.error} ok={state.ok} />
        <Field label="Email" htmlFor="email" error={state.fieldErrors?.email}>
          <Input id="email" name="email" type="email" inputMode="email" autoComplete="email" required defaultValue={state.values?.email} invalid={!!state.fieldErrors?.email} />
        </Field>
        <SubmitButton pending={pending} pendingLabel="Sending…" className="w-full">
          Send reset link
        </SubmitButton>
      </form>
      <p className="text-center text-sm text-muted">
        <Link href="/sign-in" className="font-semibold text-brand hover:underline">Back to sign in</Link>
      </p>
    </Container>
  );
}
