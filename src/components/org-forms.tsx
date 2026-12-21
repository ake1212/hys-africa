"use client";

import { useActionState } from "react";
import { addOrganiser, createOrganisation } from "@/app/actions/admin";
import { Field, FormAlert, Input, Select, SubmitButton } from "@/components/form";
import { orgTypeLabels } from "@/config/brand";
import { initialFormState } from "@/lib/form";

export function AddOrganiserForm({ organisationId }: { organisationId: string }) {
  const [state, action, pending] = useActionState(addOrganiser, initialFormState);
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-3" noValidate>
      <FormAlert ok={state.ok} />
      <input type="hidden" name="organisation_id" value={organisationId} />
      <Field label="Add an organiser by email" htmlFor="org-email" error={e.email} hint="They need an account first (sign up as Staff or partner).">
        <Input id="org-email" name="email" type="email" inputMode="email" defaultValue={state.values?.email} invalid={!!e.email} />
      </Field>
      <SubmitButton pending={pending} pendingLabel="Adding…" variant="secondary">Add organiser</SubmitButton>
    </form>
  );
}

export function CreateOrganisationForm({ counties }: { counties: { code: number; name: string }[] }) {
  const [state, action, pending] = useActionState(createOrganisation, initialFormState);
  const e = state.fieldErrors ?? {};
  const v = state.values ?? {};
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormAlert error={state.error} />
      <Field label="Name" htmlFor="name" error={e.name}>
        <Input id="name" name="name" maxLength={120} defaultValue={v.name} invalid={!!e.name} />
      </Field>
      <Field label="Type" htmlFor="type" error={e.type}>
        <Select id="type" name="type" defaultValue={v.type ?? ""} invalid={!!e.type}>
          <option value="" disabled>Choose a type</option>
          {Object.entries(orgTypeLabels).map(([k, label]) => (
            <option key={k} value={k}>{label}</option>
          ))}
        </Select>
      </Field>
      <Field label="County" htmlFor="county_code" error={e.county_code}>
        <Select id="county_code" name="county_code" defaultValue={v.county_code ?? ""} invalid={!!e.county_code}>
          <option value="" disabled>Choose a county</option>
          {counties.map((c) => (
            <option key={c.code} value={c.code}>{c.name}</option>
          ))}
        </Select>
      </Field>
      <SubmitButton pending={pending} pendingLabel="Creating…">Create organisation</SubmitButton>
    </form>
  );
}
