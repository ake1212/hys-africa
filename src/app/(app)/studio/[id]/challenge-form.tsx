"use client";

import { useActionState, useState, startTransition, type ReactNode } from "react";
import { saveChallenge } from "@/app/actions/challenges";
import { Field, FormAlert, Input, Select, SubmitButton, Textarea } from "@/components/form";
import { tracks } from "@/config/brand";
import { buildableStages, stageLabels, toLocalInput } from "@/lib/challenges";
import { initialFormState } from "@/lib/form";
import type { Tables } from "@/lib/supabase/database.types";

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-2xl border border-line bg-surface p-5">
      <div className="space-y-1">
        <h2 className="font-display text-lg font-bold">{title}</h2>
        {hint ? <p className="text-sm text-muted">{hint}</p> : null}
      </div>
      {children}
    </section>
  );
}

const required = <span className="text-xs font-normal text-brand"> · needed to publish</span>;

export function ChallengeForm({
  c,
  isAdmin,
  seasons,
  orgs,
  locked,
}: {
  c: Tables<"challenges">;
  isAdmin: boolean;
  seasons: { id: string; name: string }[];
  orgs: { id: string; name: string }[];
  locked: boolean;
}) {
  const [state, action, pending] = useActionState(saveChallenge, initialFormState);
  const [entryMode, setEntryMode] = useState(c.entry_mode);
  const e = state.fieldErrors ?? {};
  const readOnly = c.status === "cancelled";

  const text = (name: keyof typeof c, label: ReactNode, opts: { rows?: number; max: number; hint?: string; input?: boolean }) => (
    <Field label={label} htmlFor={name} error={e[name]} hint={opts.hint}>
      {opts.input ? (
        <Input id={name} name={name} maxLength={opts.max} defaultValue={String(c[name] ?? "")} invalid={!!e[name]} />
      ) : (
        <Textarea id={name} name={name} rows={opts.rows ?? 4} maxLength={opts.max} defaultValue={String(c[name] ?? "")} invalid={!!e[name]} />
      )}
    </Field>
  );

  return (
    <form
      className="space-y-5"
      noValidate
      onSubmit={(ev) => {
        // Submit without React's automatic form reset, so nothing typed is lost
        // if the save is refused.
        ev.preventDefault();
        const data = new FormData(ev.currentTarget);
        startTransition(() => action(data));
      }}
    >
      <input type="hidden" name="id" value={c.id} />
      <fieldset disabled={readOnly} className="space-y-5">
        <Section title="Basics">
          <Field label="Title" htmlFor="title" error={e.title}>
            <Input id="title" name="title" maxLength={120} defaultValue={c.title} invalid={!!e.title} />
          </Field>
          {text("summary", <>One-line summary{required}</>, { max: 300, input: true, hint: "Shown on challenge cards. Up to 300 characters." })}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Track" htmlFor="track_slug" error={e.track_slug}>
              <Select id="track_slug" name="track_slug" defaultValue={c.track_slug} disabled={locked}>
                {tracks.map((t) => (
                  <option key={t.slug} value={t.slug}>{t.name}</option>
                ))}
              </Select>
            </Field>
            <Field label="Season" htmlFor="season_id" error={e.season_id}>
              <Select id="season_id" name="season_id" defaultValue={c.season_id ?? ""}>
                <option value="">No season yet</option>
                {seasons.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </Select>
            </Field>
            <Field label="Stage" htmlFor="stage" error={e.stage}>
              <Select id="stage" name="stage" defaultValue={c.stage} disabled={locked || !isAdmin}>
                {buildableStages.map((s) => (
                  <option key={s} value={s}>{stageLabels[s]}</option>
                ))}
              </Select>
            </Field>
            <Field label="Who can enter" htmlFor="organisation_id" error={e.organisation_id}>
              <Select id="organisation_id" name="organisation_id" defaultValue={c.organisation_id ?? ""} disabled={locked}>
                {isAdmin && <option value="">Everyone in the pilot</option>}
                {orgs.map((o) => (
                  <option key={o.id} value={o.id}>Members of {o.name}</option>
                ))}
              </Select>
            </Field>
            <Field label="Entry type" htmlFor="entry_mode" error={e.entry_mode} hint="Discovery is individual; Regional and National are for teams.">
              <Select
                id="entry_mode"
                name="entry_mode"
                defaultValue={c.entry_mode}
                disabled={locked}
                onChange={(ev) => setEntryMode(ev.target.value as typeof entryMode)}
              >
                <option value="individual">Individual</option>
                <option value="team">Team</option>
              </Select>
            </Field>
            {entryMode === "team" && (
              <div className="grid grid-cols-2 gap-3">
                <Field label="Smallest team" htmlFor="team_min" error={e.team_min}>
                  <Input id="team_min" name="team_min" type="number" min={2} max={5} defaultValue={c.team_min ?? 3} invalid={!!e.team_min} />
                </Field>
                <Field label="Largest team" htmlFor="team_max" error={e.team_max}>
                  <Input id="team_max" name="team_max" type="number" min={2} max={5} defaultValue={c.team_max ?? 5} invalid={!!e.team_max} />
                </Field>
              </div>
            )}
          </div>
          {locked && (
            <p className="text-xs text-muted">Track, stage, entry type and who can enter are locked because people have registered.</p>
          )}
        </Section>

        <Section title="The brief" hint="What participants read before they decide to enter. Plain text; line breaks are kept and links work.">
          {text("problem", <>The problem{required}</>, { max: 6000, rows: 6, hint: "What needs solving, in plain words." })}
          {text("community", <>Who is affected{required}</>, { max: 3000, hint: "The people or community who live with this problem." })}
          {text("background", "Background", { max: 6000, hint: "Facts, numbers or context that help." })}
          {text("limitations", "Constraints", { max: 3000, hint: "Budget, materials, tools or rules the solution must respect." })}
          {text("materials", "Materials allowed", { max: 3000 })}
          {text("expected_submission", <>What to submit{required}</>, { max: 3000, hint: "For example: a 1-page plan, 3 photos of a prototype and a 2-minute video link." })}
          {text("time_limit", "Time limit", { max: 500, input: true, hint: "Optional, e.g. “Work at your own pace until the deadline”." })}
          {text("safety", "Safety requirements", { max: 3000 })}
          {text("resources", "Resources & links", { max: 3000, hint: "One per line. Links become clickable." })}
        </Section>

        <Section title="Eligibility">
          {text("eligibility", <>Who is eligible{required}</>, { max: 2000, rows: 3 })}
          <div className="grid grid-cols-3 gap-3">
            <Field label="Min age" htmlFor="min_age" error={e.min_age}>
              <Input id="min_age" name="min_age" type="number" min={18} max={35} defaultValue={c.min_age} invalid={!!e.min_age} />
            </Field>
            <Field label="Max age" htmlFor="max_age" error={e.max_age}>
              <Input id="max_age" name="max_age" type="number" min={18} max={35} defaultValue={c.max_age} invalid={!!e.max_age} />
            </Field>
            <Field label="Entry limit" htmlFor="max_entries" error={e.max_entries} hint="Blank = no limit">
              <Input id="max_entries" name="max_entries" type="number" min={1} defaultValue={c.max_entries ?? ""} invalid={!!e.max_entries} />
            </Field>
          </div>
        </Section>

        <Section title="Timeline" hint="Kenya time (EAT). Registration must close on or before the deadline, and results come after it.">
          <div className="grid gap-4 sm:grid-cols-2">
            {(
              [
                ["registration_opens_at", "Registration opens"],
                ["registration_closes_at", "Registration closes"],
                ["submission_deadline", "Submission deadline"],
                ["results_at", "Results expected"],
              ] as const
            ).map(([name, label]) => (
              <Field key={name} label={label} htmlFor={name} error={e[name]}>
                <Input id={name} name={name} type="datetime-local" defaultValue={toLocalInput(c[name])} invalid={!!e[name]} />
              </Field>
            ))}
          </div>
        </Section>

        <Section title="Advancement & rewards">
          <Field
            label="Places that advance (or win)"
            htmlFor="advance_quota"
            error={e.advance_quota}
            hint="How many top entries move to the next stage. At the National Championship, the number of winners."
          >
            <Input id="advance_quota" name="advance_quota" type="number" min={1} defaultValue={c.advance_quota ?? ""} invalid={!!e.advance_quota} className="max-w-40" />
          </Field>
          {text("rewards", <>Rewards{required}</>, { max: 2000, rows: 3, hint: "Certificates, prizes, mentoring, visits…" })}
          {text("opportunities", "Opportunities after the challenge", { max: 3000, rows: 3, hint: "Internships, incubation, partner introductions…" })}
          {text("tie_break", <>Tie-break rule{required}</>, { max: 1000, rows: 3, hint: "Published with the challenge so everyone knows the rule in advance." })}
        </Section>

        <Section
          title="Entry rules, appeals & People's Choice"
          hint={locked ? "Locked because people have registered: they entered under these rules." : "Entrants agree to these when they register, so they lock after the first registration."}
        >
          <fieldset disabled={locked} className="space-y-4">
            {!locked && <input type="hidden" name="rules_present" value="1" />}
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" name="requires_advancement" defaultChecked={c.requires_advancement} className="mt-1 h-5 w-5 accent-[var(--brand)]" />
              <span>
                <span className="font-semibold">Only for people who advanced</span>
                <span className="block text-xs text-muted">
                  Entrants must be on a published advancement list from an earlier stage of this track, in the same
                  season. In team challenges, every member must have advanced.
                </span>
              </span>
            </label>
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" name="peoples_choice" defaultChecked={c.peoples_choice} className="mt-1 h-5 w-5 accent-[var(--brand)]" />
              <span>
                <span className="font-semibold">People&apos;s Choice vote</span>
                <span className="block text-xs text-muted">
                  After the deadline, submitted entries are shown to other participants, who each get one vote until
                  results are released. It&apos;s a separate award and doesn&apos;t affect scores or advancement.
                </span>
              </span>
            </label>
            <Field label="Appeal window (days)" htmlFor="appeal_days" error={e.appeal_days} hint="Days after results are released when entrants can appeal. 0 means no appeals.">
              <Input id="appeal_days" name="appeal_days" type="number" min={0} max={30} defaultValue={c.appeal_days} invalid={!!e.appeal_days} className="max-w-40" />
            </Field>
          </fieldset>
        </Section>
      </fieldset>

      {!readOnly && (
        <div className="sticky bottom-20 z-20 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-paper/95 p-3 backdrop-blur md:bottom-4">
          <SubmitButton pending={pending} pendingLabel="Saving…">Save changes</SubmitButton>
          <div className="min-w-0 flex-1">
            <FormAlert error={state.error} ok={state.ok} />
          </div>
        </div>
      )}
    </form>
  );
}
