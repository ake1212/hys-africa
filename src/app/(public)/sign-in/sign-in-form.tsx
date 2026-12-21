"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn } from "@/app/actions/auth";
import { Field, FormAlert, Input, SubmitButton } from "@/components/form";
import { initialFormState } from "@/lib/form";

export function SignInForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(signIn, initialFormState);
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormAlert error={state.error} />
      <input type="hidden" name="next" value={next ?? "/home"} />
      <Field label="Email" htmlFor="email">
        <Input id="email" name="email" type="email" inputMode="email" autoComplete="email" required defaultValue={state.values?.email} />
      </Field>
      <Field label="Password" htmlFor="password">
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </Field>
      <div className="flex justify-end">
        <Link href="/forgot-password" className="text-sm font-semibold text-brand hover:underline">
          Forgot your password?
        </Link>
      </div>
      <SubmitButton pending={pending} pendingLabel="Signing in…" className="w-full">
        Sign in
      </SubmitButton>
      <p className="text-center text-sm text-muted">
        New here?{" "}
        <Link href="/join" className="font-semibold text-brand hover:underline">
          Join free
        </Link>
      </p>
    </form>
  );
}
