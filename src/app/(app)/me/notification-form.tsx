"use client";

import { useActionState } from "react";
import { updateNotificationSettings } from "@/app/actions/notifications";
import { Field, FormAlert, Input, SubmitButton } from "@/components/form";
import { initialFormState } from "@/lib/form";

export type NotificationPrefs = {
  email_results: boolean;
  email_judging: boolean;
  email_teams: boolean;
  email_reminders: boolean;
  whatsapp_opt_in: boolean;
  whatsapp_number: string | null;
};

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

// Shows a saved +2547… number the way people write it: 0712 345 678.
const localNumber = (n: string | null) => (n ? `0${n.slice(4, 7)} ${n.slice(7, 10)} ${n.slice(10)}` : "");

export function NotificationSettingsForm({
  prefs,
  isJudgeOrAdmin,
  whatsapp,
}: {
  prefs: NotificationPrefs;
  isJudgeOrAdmin: boolean;
  whatsapp: boolean;
}) {
  const [state, action, pending] = useActionState(updateNotificationSettings, initialFormState);
  return (
    <form action={action} className="space-y-4">
      <FormAlert error={state.error} ok={state.ok} />
      <p className="text-sm text-muted">Everything always shows under the bell. Choose what we also email you.</p>
      <Toggle
        name="email_results"
        label="Results and appeals"
        hint="When results are out, whether you advanced, and appeal decisions."
        defaultChecked={prefs.email_results}
      />
      <Toggle
        name="email_reminders"
        label="Deadline reminders"
        hint="One reminder a day before a challenge closes, if you haven't submitted yet."
        defaultChecked={prefs.email_reminders}
      />
      <Toggle
        name="email_teams"
        label="Team news"
        hint="When someone joins your team, or you're removed from one."
        defaultChecked={prefs.email_teams}
      />
      {isJudgeOrAdmin ? (
        <Toggle
          name="email_judging"
          label="Judging work"
          hint="When entries are assigned to you, or a new appeal needs a decision."
          defaultChecked={prefs.email_judging}
        />
      ) : (
        <input type="hidden" name="email_judging" value={prefs.email_judging ? "on" : ""} />
      )}

      {whatsapp && (
        <div className="space-y-3 rounded-xl border border-line p-4">
          <input type="hidden" name="has_whatsapp" value="1" />
          <Toggle
            name="whatsapp_opt_in"
            label="Also send results and reminders on WhatsApp"
            hint="Only results and deadline reminders. Turn off at any time."
            defaultChecked={prefs.whatsapp_opt_in}
          />
          <Field label="WhatsApp number" htmlFor="whatsapp_number" hint="A Kenyan mobile number, for example 0712 345 678.">
            <Input
              id="whatsapp_number"
              name="whatsapp_number"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              defaultValue={state.values?.whatsapp_number ?? localNumber(prefs.whatsapp_number)}
            />
          </Field>
        </div>
      )}

      <SubmitButton pending={pending} pendingLabel="Saving…">
        Save
      </SubmitButton>
    </form>
  );
}
