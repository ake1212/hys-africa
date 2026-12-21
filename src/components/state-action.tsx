"use client";

import { useActionState, type ReactNode } from "react";
import { FormAlert, SubmitButton } from "@/components/form";
import { initialFormState, type FormState } from "@/lib/form";

// A one-button form whose action reports success or an error message inline.
export function StateAction({
  action,
  fields,
  label,
  pendingLabel = "Please wait…",
  variant = "primary",
  confirmText,
  disabled = false,
  className = "",
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  fields: Record<string, string>;
  label: ReactNode;
  pendingLabel?: string;
  variant?: "primary" | "secondary" | "danger";
  confirmText?: string;
  disabled?: boolean;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(action, initialFormState);
  return (
    <form
      action={formAction}
      className={`space-y-2 ${className}`}
      onSubmit={(e) => {
        if (confirmText && !confirm(confirmText)) e.preventDefault();
      }}
    >
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <FormAlert error={state.error} ok={state.ok} />
      <SubmitButton pending={pending || disabled} pendingLabel={disabled ? String(label) : pendingLabel} variant={variant}>
        {label}
      </SubmitButton>
    </form>
  );
}
