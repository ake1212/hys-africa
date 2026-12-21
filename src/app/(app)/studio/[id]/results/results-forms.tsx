"use client";

import { useActionState } from "react";
import { addToAdvancement, decideAppeal, removeFromAdvancement } from "@/app/actions/results";
import { Field, FormAlert, Select, SubmitButton, Textarea } from "@/components/form";
import { initialFormState } from "@/lib/form";

export function DecideAppealForm({ appealId }: { appealId: string }) {
  const [state, action, pending] = useActionState(decideAppeal, initialFormState);
  return (
    <form action={action} className="space-y-3 border-t border-line pt-3">
      <input type="hidden" name="appeal_id" value={appealId} />
      <FormAlert error={state.error} ok={state.ok} />
      <fieldset className="flex flex-wrap gap-4 text-sm">
        <legend className="mb-1 text-sm font-semibold">Decision</legend>
        <label className="flex items-center gap-2">
          <input type="radio" name="decision" value="upheld" required className="h-4 w-4 accent-[var(--brand)]" /> Uphold
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" name="decision" value="dismissed" className="h-4 w-4 accent-[var(--brand)]" /> Dismiss
        </label>
      </fieldset>
      <Field label="Reply to the entrant" htmlFor={`response-${appealId}`} hint="They see this on their result page. 20 to 2,000 characters.">
        <Textarea id={`response-${appealId}`} name="response" rows={3} maxLength={2000} defaultValue={state.values?.response} />
      </Field>
      <SubmitButton pending={pending} pendingLabel="Saving…" variant="secondary">
        Record decision
      </SubmitButton>
    </form>
  );
}

export function RemoveFromListForm({
  challengeId,
  submissionId,
  earned,
}: {
  challengeId: string;
  submissionId: string;
  earned: boolean;
}) {
  const [state, action, pending] = useActionState(removeFromAdvancement, initialFormState);
  return (
    <details className="text-xs">
      <summary className="cursor-pointer font-semibold text-red-700">Remove</summary>
      <form action={action} className="mt-2 space-y-2">
        <input type="hidden" name="challenge_id" value={challengeId} />
        <input type="hidden" name="submission_id" value={submissionId} />
        <FormAlert error={state.error} />
        {earned && (
          <Textarea name="note" rows={2} maxLength={500} required minLength={10} placeholder="Why remove an entry that earned its place? (logged)" />
        )}
        <SubmitButton pending={pending} variant="danger" pendingLabel="Removing…" className="min-h-9 px-4 text-xs">
          Remove from list
        </SubmitButton>
      </form>
    </details>
  );
}

export function AddToListForm({
  challengeId,
  options,
}: {
  challengeId: string;
  options: { submission_id: string; label: string }[];
}) {
  const [state, action, pending] = useActionState(addToAdvancement, initialFormState);
  if (!options.length) return null;
  return (
    <details className="rounded-xl border border-dashed border-line p-3 text-sm">
      <summary className="cursor-pointer font-semibold">Add an entry by hand</summary>
      <form action={action} className="mt-3 space-y-3">
        <input type="hidden" name="challenge_id" value={challengeId} />
        <FormAlert error={state.error} ok={state.ok} />
        <Field label="Entry" htmlFor="add_submission">
          <Select id="add_submission" name="submission_id" defaultValue="" required>
            <option value="" disabled>
              Choose…
            </option>
            {options.map((o) => (
              <option key={o.submission_id} value={o.submission_id}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Reason" htmlFor="add_note" hint="For example, an upheld appeal. Logged, and shown only to organisers and admins.">
          <Textarea id="add_note" name="note" rows={2} maxLength={500} />
        </Field>
        <SubmitButton pending={pending} variant="secondary" pendingLabel="Adding…">
          Add to list
        </SubmitButton>
      </form>
    </details>
  );
}
