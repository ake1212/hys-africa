"use client";

import { useActionState, useState } from "react";
import { createChallenge } from "@/app/actions/challenges";
import { Field, FormAlert, Input, Select, SubmitButton } from "@/components/form";
import { tracks } from "@/config/brand";
import { buildableStages, stageLabels } from "@/lib/challenges";
import { initialFormState } from "@/lib/form";

const stageHints: Record<string, string> = {
  discovery: "Weekly, individual, open to everyone in the pilot.",
  qualifier: "Monthly, run by a school or community group for its own members.",
  regional: "Quarterly, for teams.",
  national: "Annual championship, for selected teams.",
};

export function NewChallengeForm({
  isAdmin,
  orgs,
  defaultOrg,
}: {
  isAdmin: boolean;
  orgs: { id: string; name: string }[];
  defaultOrg: string;
}) {
  const [state, action, pending] = useActionState(createChallenge, initialFormState);
  const e = state.fieldErrors ?? {};
  const v = state.values ?? {};
  const [stage, setStage] = useState(v.stage ?? (isAdmin ? "discovery" : "qualifier"));
  const initialOrg = v.organisation_id ?? (orgs.some((o) => o.id === defaultOrg) ? defaultOrg : orgs.length === 1 && !isAdmin ? orgs[0].id : "");

  return (
    <form action={action} className="space-y-4" noValidate>
      <FormAlert error={state.error} />
      <Field label="Title" htmlFor="title" error={e.title} hint="Short and specific, e.g. “Cut tomato spoilage at Wakulima Market”.">
        <Input id="title" name="title" maxLength={120} defaultValue={v.title} invalid={!!e.title} />
      </Field>
      <Field label="Track" htmlFor="track_slug" error={e.track_slug}>
        <Select id="track_slug" name="track_slug" defaultValue={v.track_slug ?? ""} invalid={!!e.track_slug}>
          <option value="" disabled>Choose a track</option>
          {tracks.map((t) => (
            <option key={t.slug} value={t.slug}>{t.name}</option>
          ))}
        </Select>
      </Field>
      {isAdmin ? (
        <Field label="Stage" htmlFor="stage" error={e.stage} hint={stageHints[stage]}>
          <Select id="stage" name="stage" value={stage} onChange={(ev) => setStage(ev.target.value)} invalid={!!e.stage}>
            {buildableStages.map((s) => (
              <option key={s} value={s}>{stageLabels[s]}</option>
            ))}
          </Select>
        </Field>
      ) : (
        <p className="rounded-xl bg-brand-soft px-4 py-3 text-sm text-brand-strong">
          Organisers run <strong>Qualifiers</strong>: only members of your organisation can enter.
        </p>
      )}
      {(stage === "qualifier" || isAdmin) && (
        <Field
          label={stage === "qualifier" ? "Organisation" : "Only for members of (optional)"}
          htmlFor="organisation_id"
          error={e.organisation_id}
          hint={stage === "qualifier" ? undefined : "Leave blank so everyone in the pilot can enter."}
        >
          <Select id="organisation_id" name="organisation_id" defaultValue={initialOrg} invalid={!!e.organisation_id}>
            <option value="">{stage === "qualifier" ? "Choose an organisation" : "Everyone"}</option>
            {orgs.map((o) => (
              <option key={o.id} value={o.id}>{o.name}</option>
            ))}
          </Select>
        </Field>
      )}
      <SubmitButton pending={pending} pendingLabel="Creating…">Create draft</SubmitButton>
    </form>
  );
}
