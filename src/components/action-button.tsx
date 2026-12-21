"use client";

import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";

function Inner({ children, tone }: { children: ReactNode; tone: "neutral" | "danger" | "primary" }) {
  const { pending } = useFormStatus();
  const styles = {
    neutral: "border border-line bg-surface text-ink hover:border-brand hover:text-brand",
    danger: "border border-red-200 bg-surface text-red-700 hover:bg-red-50",
    primary: "bg-brand text-white hover:bg-brand-strong",
  }[tone];
  return (
    <button
      type="submit"
      disabled={pending}
      className={`inline-flex min-h-9 items-center rounded-full px-3 text-xs font-semibold disabled:opacity-50 ${styles}`}
    >
      {pending ? "…" : children}
    </button>
  );
}

// A one-button form for an admin action, with optional confirmation.
export function ActionButton({
  action,
  fields,
  confirmText,
  tone = "neutral",
  children,
}: {
  action: (formData: FormData) => Promise<void>;
  fields: Record<string, string>;
  confirmText?: string;
  tone?: "neutral" | "danger" | "primary";
  children: ReactNode;
}) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (confirmText && !confirm(confirmText)) e.preventDefault();
      }}
    >
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <Inner tone={tone}>{children}</Inner>
    </form>
  );
}
