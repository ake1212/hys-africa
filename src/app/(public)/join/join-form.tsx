"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signUp } from "@/app/actions/auth";
import { Field, FormAlert, Input, SubmitButton } from "@/components/form";
import { initialFormState } from "@/lib/form";
import { brand } from "@/config/brand";

export function JoinForm() {
  const [state, action, pending] = useActionState(signUp, initialFormState);
  const v = state.values ?? {};
  const e = state.fieldErrors ?? {};

  return (
    <form action={action} className="space-y-5" noValidate>
      <FormAlert error={state.error} />

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">I&apos;m joining as</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="flex cursor-pointer gap-3 rounded-xl border border-line bg-surface p-4 has-[:checked]:border-brand has-[:checked]:bg-brand-soft">
            <input type="radio" name="account_type" value="participant" defaultChecked={v.account_type !== "staff"} className="mt-1 accent-[var(--brand)]" />
            <span>
              <span className="block font-semibold">Participant</span>
              <span className="block text-xs text-muted">Aged {brand.pilot.minAge}–{brand.pilot.maxAge}, taking part in challenges</span>
            </span>
          </label>
          <label className="flex cursor-pointer gap-3 rounded-xl border border-line bg-surface p-4 has-[:checked]:border-brand has-[:checked]:bg-brand-soft">
            <input type="radio" name="account_type" value="staff" defaultChecked={v.account_type === "staff"} className="mt-1 accent-[var(--brand)]" />
            <span>
              <span className="block font-semibold">Staff or partner</span>
              <span className="block text-xs text-muted">Judge, organiser or HYS Africa team (18+)</span>
            </span>
          </label>
        </div>
      </fieldset>

      <Field label="Full name" htmlFor="full_name" error={e.full_name} hint="As it should appear on certificates.">
        <Input id="full_name" name="full_name" autoComplete="name" required defaultValue={v.full_name} invalid={!!e.full_name} />
      </Field>

      <Field label="Email" htmlFor="email" error={e.email}>
        <Input id="email" name="email" type="email" inputMode="email" autoComplete="email" required defaultValue={v.email} invalid={!!e.email} />
      </Field>

      <Field label="Date of birth" htmlFor="date_of_birth" error={e.date_of_birth} hint="Used only to check eligibility. You can't change it later.">
        <Input id="date_of_birth" name="date_of_birth" type="date" required defaultValue={v.date_of_birth} invalid={!!e.date_of_birth} />
      </Field>

      <Field label="Password" htmlFor="password" error={e.password} hint="At least 8 characters.">
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required invalid={!!e.password} />
      </Field>

      <div className="space-y-1.5">
        <label className="flex gap-3 text-sm">
          <input type="checkbox" name="consent" className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand)]" />
          <span>
            I have read the{" "}
            <Link href="/privacy" target="_blank" className="font-semibold text-brand underline">
              privacy notice
            </Link>{" "}
            and agree to {brand.org} using my information to run the programme.
          </span>
        </label>
        {e.consent ? <p className="text-sm text-red-700">{e.consent}</p> : null}
      </div>

      <SubmitButton pending={pending} pendingLabel="Creating your account…" className="w-full">
        Create my account
      </SubmitButton>

      <p className="text-center text-sm text-muted">
        Already joined?{" "}
        <Link href="/sign-in" className="font-semibold text-brand hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
