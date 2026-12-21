"use client";

import { useActionState } from "react";
import { addChallengeJudge, assignJudges } from "@/app/actions/judging";
import { Field, FormAlert, Select, SubmitButton } from "@/components/form";
import { initialFormState } from "@/lib/form";

export function AddJudgeForm({
  challengeId,
  judges,
}: {
  challengeId: string;
  judges: { user_id: string; full_name: string; organises: string | null }[];
}) {
  const [state, action, pending] = useActionState(addChallengeJudge, initialFormState);
  if (!judges.length)
    return <p className="text-xs text-muted">Everyone with the judge role is already on the panel.</p>;
  return (
    <form action={action} className="space-y-3 border-t border-line pt-4">
      <input type="hidden" name="challenge_id" value={challengeId} />
      <FormAlert error={state.error} ok={state.ok} />
      <Field label="Add a judge" htmlFor="judge_id">
        <Select id="judge_id" name="judge_id" defaultValue="" required>
          <option value="" disabled>
            Choose…
          </option>
          {judges.map((j) => (
            <option key={j.user_id} value={j.user_id}>
              {j.full_name}
              {j.organises ? ` (${j.organises})` : ""}
            </option>
          ))}
        </Select>
      </Field>
      <SubmitButton pending={pending} variant="secondary" pendingLabel="Adding…">
        Add to panel
      </SubmitButton>
    </form>
  );
}

export function AssignForm({ challengeId, disabled }: { challengeId: string; disabled: boolean }) {
  const [state, action, pending] = useActionState(assignJudges, initialFormState);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="challenge_id" value={challengeId} />
      <FormAlert error={state.error} ok={state.ok} />
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-40">
          <Field label="Judges per entry" htmlFor="per_entry">
            <Select id="per_entry" name="per_entry" defaultValue="2">
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <SubmitButton pending={pending || disabled} pendingLabel={disabled ? "Give entries" : "Giving…"}>
          Give entries
        </SubmitButton>
      </div>
      {disabled ? <p className="text-xs text-muted">Add judges to the panel first.</p> : null}
    </form>
  );
}
