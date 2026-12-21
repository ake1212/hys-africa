"use client";

import { useActionState, useState } from "react";
import { createTeam, joinTeam, renameTeam } from "@/app/actions/teams";
import { Field, FormAlert, Input, SubmitButton } from "@/components/form";
import { initialFormState } from "@/lib/form";

export function CreateTeamForm({ challengeId }: { challengeId: string }) {
  const [state, action, pending] = useActionState(createTeam, initialFormState);
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-3" noValidate>
      <FormAlert error={state.error} />
      <input type="hidden" name="challenge_id" value={challengeId} />
      <Field label="Start a team" htmlFor="team-name" error={e.name} hint="You'll be the captain and get a code to share.">
        <Input id="team-name" name="name" maxLength={60} placeholder="Team name" defaultValue={state.values?.name} invalid={!!e.name} />
      </Field>
      <SubmitButton pending={pending} pendingLabel="Creating…">Create team</SubmitButton>
    </form>
  );
}

export function JoinTeamForm({ defaultCode = "", label = "Join a team" }: { defaultCode?: string; label?: string }) {
  const [state, action, pending] = useActionState(joinTeam, initialFormState);
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-3" noValidate>
      <FormAlert error={state.error} />
      <Field label={label} htmlFor="team-code" error={e.code} hint="Ask your captain for the 6-character team code.">
        <Input
          id="team-code"
          name="code"
          maxLength={8}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          placeholder="e.g. K7M2QX"
          defaultValue={state.values?.code ?? defaultCode}
          invalid={!!e.code}
          className="font-mono uppercase tracking-[0.2em]"
        />
      </Field>
      <SubmitButton pending={pending} pendingLabel="Joining…" variant="secondary">Join team</SubmitButton>
    </form>
  );
}

export function RenameTeamForm({ teamId, name }: { teamId: string; name: string }) {
  const [state, action, pending] = useActionState(renameTeam, initialFormState);
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-3" noValidate>
      <FormAlert error={state.error} ok={state.ok} />
      <input type="hidden" name="team_id" value={teamId} />
      <Field label="Team name" htmlFor="rename" error={e.name}>
        <Input id="rename" name="name" maxLength={60} defaultValue={state.values?.name ?? name} invalid={!!e.name} />
      </Field>
      <SubmitButton pending={pending} pendingLabel="Saving…" variant="secondary">Rename</SubmitButton>
    </form>
  );
}

export function ShareCode({ code, link, message }: { code: string; link: string; message: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      prompt("Copy this link:", link);
    }
  }
  return (
    <div className="space-y-3">
      <p className="font-mono text-3xl font-bold tracking-[0.3em]">{code}</p>
      <div className="flex flex-wrap gap-2">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(`${message} ${link}`)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center rounded-full bg-[#25D366] px-5 text-sm font-semibold text-white"
        >
          Share on WhatsApp
        </a>
        <button
          type="button"
          onClick={copy}
          className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-5 text-sm font-semibold hover:border-brand hover:text-brand"
        >
          {copied ? "✓ Link copied" : "Copy invite link"}
        </button>
      </div>
    </div>
  );
}
