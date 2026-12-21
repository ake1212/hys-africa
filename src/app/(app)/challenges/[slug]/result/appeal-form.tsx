"use client";

import { useActionState, useState } from "react";
import { fileAppeal } from "@/app/actions/results";
import { Field, FormAlert, Select, SubmitButton, Textarea } from "@/components/form";
import { initialFormState } from "@/lib/form";

const reasons = [
  { value: "scoring", label: "The scores or feedback don't match my work" },
  { value: "conflict", label: "A judge had a conflict of interest" },
  { value: "process", label: "The rules or process weren't followed" },
  { value: "other", label: "Something else" },
];

export function AppealForm({ challengeId }: { challengeId: string }) {
  const [state, action, pending] = useActionState(fileAppeal, initialFormState);
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-5 text-sm font-semibold hover:border-brand hover:text-brand"
      >
        Appeal this result
      </button>
    );
  return (
    <form
      action={action}
      className="space-y-3"
      onSubmit={(e) => {
        if (!confirm("Send your appeal? You can only appeal once for this challenge.")) e.preventDefault();
      }}
    >
      <input type="hidden" name="challenge_id" value={challengeId} />
      <FormAlert error={state.error} ok={state.ok} />
      <Field label="What's the problem?" htmlFor="reason">
        <Select id="reason" name="reason" defaultValue={state.values?.reason ?? ""} required>
          <option value="" disabled>
            Choose…
          </option>
          {reasons.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field
        label="Explain what happened"
        htmlFor="details"
        hint="Point to the part of your work or the feedback you mean. 30 to 2,000 characters."
      >
        <Textarea id="details" name="details" rows={5} maxLength={2000} defaultValue={state.values?.details} />
      </Field>
      <SubmitButton pending={pending} pendingLabel="Sending…">
        Send appeal
      </SubmitButton>
    </form>
  );
}
