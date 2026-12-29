"use client";

import { useActionState, useState } from "react";
import { lookUpCertificate, revokeCertificate } from "@/app/actions/portfolio";
import { Field, FormAlert, Input, SubmitButton, Textarea } from "@/components/form";
import { initialFormState } from "@/lib/form";

export function LookUpForm({ defaultCode = "" }: { defaultCode?: string }) {
  const [state, action, pending] = useActionState(lookUpCertificate, initialFormState);
  return (
    <form action={action} className="space-y-3">
      <FormAlert error={state.error} />
      <Field label="Certificate code" htmlFor="code" hint="Printed at the bottom of the certificate, for example ABCDE-23456.">
        <Input
          id="code"
          name="code"
          required
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          maxLength={20}
          defaultValue={state.values?.code ?? defaultCode}
          className="font-mono uppercase tracking-widest"
        />
      </Field>
      <SubmitButton pending={pending} pendingLabel="Checking…">
        Check certificate
      </SubmitButton>
    </form>
  );
}

export function RevokeForm({ code }: { code: string }) {
  const [state, action, pending] = useActionState(revokeCertificate, initialFormState);
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-11 items-center rounded-full border border-red-200 bg-surface px-5 text-sm font-semibold text-red-700 hover:bg-red-50"
      >
        Revoke this certificate
      </button>
    );
  return (
    <form
      action={action}
      className="space-y-3"
      onSubmit={(e) => {
        if (!confirm("Revoke this certificate? This can't be undone, and the page will show it as revoked.")) e.preventDefault();
      }}
    >
      <input type="hidden" name="code" value={code} />
      <FormAlert error={state.error} ok={state.ok} />
      <Field label="Reason" htmlFor="reason" hint="Shown on this page. 10 to 500 characters.">
        <Textarea id="reason" name="reason" rows={3} maxLength={500} defaultValue={state.values?.reason} />
      </Field>
      <SubmitButton pending={pending} pendingLabel="Revoking…" variant="danger">
        Revoke certificate
      </SubmitButton>
    </form>
  );
}
