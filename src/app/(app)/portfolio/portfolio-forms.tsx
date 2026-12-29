"use client";

import { useActionState, useState } from "react";
import { updatePortfolio } from "@/app/actions/portfolio";
import { Field, FormAlert, SubmitButton, Textarea } from "@/components/form";
import { initialFormState } from "@/lib/form";

function Toggle({ name, label, hint, defaultChecked }: { name: string; label: string; hint: string; defaultChecked: boolean }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-1 h-5 w-5 shrink-0 accent-[var(--brand)]" />
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        <span className="block text-xs text-muted">{hint}</span>
      </span>
    </label>
  );
}

export function ShareSettingsForm({
  isPublic,
  bio,
  showScores,
  showFeedback,
}: {
  isPublic: boolean;
  bio: string;
  showScores: boolean;
  showFeedback: boolean;
}) {
  const [state, action, pending] = useActionState(updatePortfolio, initialFormState);
  return (
    <form action={action} className="space-y-4">
      <FormAlert error={state.error} ok={state.ok} />
      <Toggle
        name="is_public"
        label="Share my portfolio with a link"
        hint="Anyone with the link can see it, for example an employer or mentor. It isn't listed or searchable."
        defaultChecked={isPublic}
      />
      <Toggle
        name="show_scores"
        label="Show my places and scores"
        hint="Turn off to show only the challenges, badges and certificates."
        defaultChecked={showScores}
      />
      <Toggle
        name="show_feedback"
        label="Show judges' feedback"
        hint="Judges stay anonymous either way."
        defaultChecked={showFeedback}
      />
      <Field label="A short introduction" htmlFor="bio" hint="Optional. Up to 300 characters, shown at the top of your shared page.">
        <Textarea id="bio" name="bio" rows={3} maxLength={300} defaultValue={state.values?.bio ?? bio} />
      </Field>
      <SubmitButton pending={pending} pendingLabel="Saving…">
        Save
      </SubmitButton>
    </form>
  );
}

export function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <code className="min-w-0 flex-1 truncate rounded-xl border border-line bg-paper px-3 py-2 text-sm">{url}</code>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          } catch {
            window.prompt("Copy this link:", url);
          }
        }}
        className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold hover:border-brand hover:text-brand"
      >
        {copied ? "Copied" : "Copy link"}
      </button>
    </div>
  );
}
