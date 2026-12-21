"use client";

import { useActionState } from "react";
import { createSeason, updateSeason } from "@/app/actions/challenges";
import { Field, FormAlert, Input, SubmitButton } from "@/components/form";
import { initialFormState } from "@/lib/form";

type Season = { id: string; name: string; starts_on: string; ends_on: string; is_active: boolean };

function Fields({ s, e, prefix }: { s?: Partial<Season>; e: Record<string, string>; prefix: string }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Field label="Name" htmlFor={`${prefix}-name`} error={e.name}>
        <Input id={`${prefix}-name`} name="name" maxLength={80} defaultValue={s?.name} invalid={!!e.name} />
      </Field>
      <Field label="Starts" htmlFor={`${prefix}-starts`} error={e.starts_on}>
        <Input id={`${prefix}-starts`} name="starts_on" type="date" defaultValue={s?.starts_on} invalid={!!e.starts_on} />
      </Field>
      <Field label="Ends" htmlFor={`${prefix}-ends`} error={e.ends_on}>
        <Input id={`${prefix}-ends`} name="ends_on" type="date" defaultValue={s?.ends_on} invalid={!!e.ends_on} />
      </Field>
    </div>
  );
}

export function SeasonForm({ season }: { season: Season }) {
  const [state, action, pending] = useActionState(updateSeason, initialFormState);
  const v = state.values ? { ...season, ...state.values } : season;
  return (
    <form action={action} className="space-y-3" noValidate>
      <input type="hidden" name="id" value={season.id} />
      <Fields s={v} e={state.fieldErrors ?? {}} prefix={season.id} />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="is_active" defaultChecked={season.is_active} className="h-4 w-4 accent-[var(--brand)]" />
        Active (can be chosen for new challenges)
      </label>
      <FormAlert error={state.error} ok={state.ok} />
      <SubmitButton pending={pending} pendingLabel="Saving…" variant="secondary">Save</SubmitButton>
    </form>
  );
}

export function NewSeasonForm() {
  const [state, action, pending] = useActionState(createSeason, initialFormState);
  return (
    <form action={action} className="space-y-3" noValidate>
      <Fields s={state.ok ? undefined : state.values} e={state.fieldErrors ?? {}} prefix="new" />
      <FormAlert error={state.error} ok={state.ok} />
      <SubmitButton pending={pending} pendingLabel="Adding…">Add season</SubmitButton>
    </form>
  );
}
