"use client";

import { useActionState, useState } from "react";
import { cancelChallenge } from "@/app/actions/challenges";
import { Field, FormAlert, SubmitButton, Textarea } from "@/components/form";
import { initialFormState } from "@/lib/form";

export function CancelForm({ challengeId }: { challengeId: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(cancelChallenge, initialFormState);
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-sm font-semibold text-red-700">
        Cancel this challenge…
      </button>
    );
  return (
    <form
      action={action}
      className="space-y-3 rounded-xl border border-red-200 bg-red-50/40 p-4"
      onSubmit={(e) => {
        if (!confirm("Cancel this challenge? This can't be undone. Registered participants will see your reason.")) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={challengeId} />
      <FormAlert error={state.error} />
      <Field label="Reason (shown to participants)" htmlFor="reason" error={state.fieldErrors?.reason}>
        <Textarea id="reason" name="reason" rows={2} maxLength={500} defaultValue={state.values?.reason} />
      </Field>
      <div className="flex gap-3">
        <SubmitButton pending={pending} pendingLabel="Cancelling…" variant="danger">Cancel challenge</SubmitButton>
        <button type="button" onClick={() => setOpen(false)} className="text-sm font-semibold text-muted">Keep it</button>
      </div>
    </form>
  );
}
