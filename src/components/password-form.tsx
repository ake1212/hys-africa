"use client";

import { useActionState } from "react";
import { updatePassword } from "@/app/actions/auth";
import { Field, FormAlert, Input, SubmitButton } from "@/components/form";
import { initialFormState } from "@/lib/form";

export function PasswordForm({ afterSave }: { afterSave: "home" | "stay" }) {
  const [state, action, pending] = useActionState(updatePassword, initialFormState);
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormAlert error={state.error} ok={state.ok} />
      <input type="hidden" name="redirect" value={afterSave} />
      <Field label="New password" htmlFor="password" error={e.password} hint="At least 8 characters.">
        <Input id="password" name="password" type="password" autoComplete="new-password" required invalid={!!e.password} />
      </Field>
      <Field label="Type it again" htmlFor="confirm" error={e.confirm}>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required invalid={!!e.confirm} />
      </Field>
      <SubmitButton pending={pending} pendingLabel="Saving…" className={afterSave === "home" ? "w-full" : ""}>
        Save new password
      </SubmitButton>
    </form>
  );
}
