"use client";

import { useActionState } from "react";
import { completeOnboarding } from "@/app/actions/profile";
import { Field, FormAlert, Input, SubmitButton } from "@/components/form";
import { ProfileFields, type County, type ProfileDefaults } from "@/components/profile-fields";
import { initialFormState } from "@/lib/form";

export function OnboardingForm({
  counties,
  isStaff,
  defaults,
}: {
  counties: County[];
  isStaff: boolean;
  defaults: ProfileDefaults;
}) {
  const [state, action, pending] = useActionState(completeOnboarding, initialFormState);
  const merged: ProfileDefaults = state.values
    ? {
        ...defaults,
        ...state.values,
        interests: state.values.interests?.split(",").filter(Boolean),
        skills: state.values.skills?.split(",").filter(Boolean),
      }
    : defaults;
  const e = state.fieldErrors ?? {};

  return (
    <form action={action} className="space-y-6" noValidate>
      <FormAlert error={state.error} />
      <ProfileFields counties={counties} defaults={merged} errors={e} isStaff={isStaff} />

      {!isStaff && (
        <Field
          label="Organisation join code (optional)"
          htmlFor="join_code"
          error={e.join_code}
          hint="If your school, college or community group gave you a 6-character code, enter it here. You can also add it later."
        >
          <Input
            id="join_code"
            name="join_code"
            autoCapitalize="characters"
            autoComplete="off"
            maxLength={6}
            defaultValue={state.values?.join_code}
            invalid={!!e.join_code}
            className="uppercase"
          />
        </Field>
      )}

      <SubmitButton pending={pending} pendingLabel="Saving…" className="w-full">
        {isStaff ? "Finish setup" : "Start competing"}
      </SubmitButton>
    </form>
  );
}
