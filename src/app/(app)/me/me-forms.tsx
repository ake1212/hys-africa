"use client";

import { useActionState } from "react";
import { joinOrganisation, leaveOrganisation, updateProfile } from "@/app/actions/profile";
import { Field, FormAlert, Input, SubmitButton } from "@/components/form";
import { ProfileFields, type County, type ProfileDefaults } from "@/components/profile-fields";
import { initialFormState } from "@/lib/form";

export function ProfileForm({
  counties,
  isStaff,
  defaults,
}: {
  counties: County[];
  isStaff: boolean;
  defaults: ProfileDefaults;
}) {
  const [state, action, pending] = useActionState(updateProfile, initialFormState);
  const merged: ProfileDefaults = state.values
    ? {
        ...defaults,
        ...state.values,
        interests: state.values.interests?.split(",").filter(Boolean),
        skills: state.values.skills?.split(",").filter(Boolean),
      }
    : defaults;
  return (
    <form action={action} className="space-y-6" noValidate>
      <FormAlert error={state.error} ok={state.ok} />
      <ProfileFields counties={counties} defaults={merged} errors={state.fieldErrors ?? {}} isStaff={isStaff} />
      <SubmitButton pending={pending} pendingLabel="Saving…">Save changes</SubmitButton>
    </form>
  );
}

export function JoinOrganisationForm() {
  const [state, action, pending] = useActionState(joinOrganisation, initialFormState);
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-3" noValidate>
      <FormAlert ok={state.ok} />
      <Field label="Join code" htmlFor="join_code" error={e.join_code} hint="6 letters and numbers, from your organiser.">
        <Input id="join_code" name="join_code" maxLength={6} autoCapitalize="characters" autoComplete="off" className="uppercase" defaultValue={state.values?.join_code} invalid={!!e.join_code} />
      </Field>
      <SubmitButton pending={pending} pendingLabel="Joining…" variant="secondary">Join</SubmitButton>
    </form>
  );
}

export function LeaveOrganisationButton({ name }: { name: string }) {
  return (
    <form
      action={leaveOrganisation}
      onSubmit={(e) => {
        if (!confirm(`Leave ${name}? You can rejoin later with their join code.`)) e.preventDefault();
      }}
    >
      <button type="submit" className="min-h-11 text-sm font-semibold text-red-700 hover:underline">
        Leave organisation
      </button>
    </form>
  );
}
